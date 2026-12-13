import { getUser } from '@netlify/identity';
import { randomUUID } from 'node:crypto';
import { validateListing, publicListing } from '../../marketplace-core.mjs';
import { getMarketplaceDatabase } from '../../server/database.mjs';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const error = (message, status) => json({ error: message }, status);
const uuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');
const clean = row => ({ ...publicListing(row), review: { skipper: row.skipper_review, boat: row.boat_review, operator: row.operator_review } });
const mine = row => ({ ...clean(row), evidence: row.evidence, reviewEvents: row.review_events || [] });

export default async function handler(req) {
  const path = new URL(req.url).pathname.split('/').filter(Boolean);
  if (path[0] !== 'api') return error('Route inconnue.', 404);
  if (!['GET', 'POST', 'PUT'].includes(req.method)) return error('Méthode interdite.', 405);
  if (req.method !== 'GET' && req.headers.get('origin') !== new URL(req.url).origin)
    return error('Origine non autorisée.', 403);
  try {
    const db = getMarketplaceDatabase();
    if (req.method === 'GET' && path[1] === 'listings' && path.length === 2) {
      const rows = await db.sql`SELECT * FROM marketplace_listings WHERE skipper_review = 'approved' AND boat_review = 'approved' AND (mode = 'co' OR operator_review = 'approved') AND lifecycle IN ('planned', 'underway') ORDER BY updated_at DESC LIMIT 300`;
      return json({ listings: rows.map(publicListing) });
    }
    const user = await getUser();
    if (!user) return error('Connectez-vous pour continuer.', 401);
    if (req.method === 'GET' && path[1] === 'mine') {
      const rows = await db.sql`SELECT * FROM marketplace_listings WHERE owner_id = ${user.id} ORDER BY updated_at DESC LIMIT 100`;
      return json({ listings: rows.map(mine) });
    }
    if (req.method === 'GET' && path[1] === 'reviews') {
      if (!user.roles?.includes('admin')) return error('Accès réservé à la vérification.', 403);
      const rows = await db.sql`SELECT * FROM marketplace_listings WHERE skipper_review = 'pending' OR boat_review = 'pending' OR operator_review = 'pending' ORDER BY created_at ASC LIMIT 100`;
      return json({ listings: rows.map(mine) });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return error('Corps JSON requis.', 400);
    if (req.method === 'POST' && path[1] === 'listings' && path.length === 2) {
      const { listing, evidence } = validateListing(body);
      const id = randomUUID();
      const rows = await db.sql`INSERT INTO marketplace_listings (id, owner_id, mode, listing, evidence, operator_review)
        VALUES (${id}, ${user.id}, ${listing.mode}, ${JSON.stringify(listing)}::jsonb, ${JSON.stringify(evidence)}::jsonb,
        ${listing.mode === 'pro' ? 'pending' : 'not_applicable'}) RETURNING *`;
      return json({ listing: mine(rows[0]) }, 201);
    }
    const id = path[2];
    if (!uuid(id)) return error('Identifiant invalide.', 400);
    if (req.method === 'PUT' && path[1] === 'listings' && path.length === 3) {
      const { listing, evidence } = validateListing(body);
      const rows = await db.sql`UPDATE marketplace_listings SET mode = ${listing.mode},
        listing = ${JSON.stringify(listing)}::jsonb, evidence = ${JSON.stringify(evidence)}::jsonb,
        skipper_review = 'pending', boat_review = 'pending', operator_review = ${listing.mode === 'pro' ? 'pending' : 'not_applicable'}, lifecycle = 'planned',
        position = NULL, position_at = NULL, updated_at = now()
        WHERE id = ${id} AND owner_id = ${user.id} RETURNING *`;
      return rows.length ? json({ listing: mine(rows[0]) }) : error('Annonce introuvable.', 404);
    }
    if (req.method === 'POST' && path[1] === 'listings' && path[3] === 'position') {
      const lifecycle = body.lifecycle;
      if (!['planned', 'underway', 'completed', 'cancelled'].includes(lifecycle)) return error('Statut invalide.', 400);
      let position = null;
      if (lifecycle === 'underway') {
        if (body.latitude === '' || body.longitude === '' || body.latitude == null || body.longitude == null)
          return error('Coordonnées requises.', 400);
        const latitude = Number(body.latitude), longitude = Number(body.longitude);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180)
          return error('Coordonnées invalides.', 400);
        position = { latitude, longitude, note: String(body.note || '').trim().slice(0, 160) };
      }
      const rows = await db.sql`UPDATE marketplace_listings SET lifecycle = ${lifecycle},
        position = ${position ? JSON.stringify(position) : null}::jsonb,
        position_at = ${position ? new Date().toISOString() : null}::timestamptz, updated_at = now()
        WHERE id = ${id} AND owner_id = ${user.id} AND skipper_review = 'approved' AND boat_review = 'approved'
          AND (mode = 'co' OR operator_review = 'approved')
        RETURNING *`;
      return rows.length ? json({ listing: mine(rows[0]) }) : error('Annonce non validée ou introuvable.', 403);
    }
    if (req.method === 'POST' && path[1] === 'reviews' && path.length === 3) {
      if (!user.roles?.includes('admin')) return error('Accès réservé à la vérification.', 403);
      const subject = body.subject, decision = body.decision, note = String(body.note || '').trim().slice(0, 1000);
      if (!['skipper', 'boat', 'operator'].includes(subject) || !['approved', 'rejected'].includes(decision) || !note)
        return error('Sujet, décision et motif requis.', 400);
      const column = subject === 'skipper' ? 'skipper_review' : subject === 'boat' ? 'boat_review' : 'operator_review';
      const client = await db.pool.connect();
      try {
        await client.query('BEGIN');
        const result = await client.query(`UPDATE marketplace_listings SET ${column} = $1, updated_at = now() WHERE id = $2 AND owner_id <> $3 AND ($4 <> 'operator' OR mode = 'pro') RETURNING *`, [decision, id, user.id, subject]);
        if (!result.rows.length) { await client.query('ROLLBACK'); return error('Annonce introuvable ou auto-vérification interdite.', 403); }
        await client.query('INSERT INTO marketplace_review_events (listing_id, reviewer_id, subject, decision, note) VALUES ($1, $2, $3, $4, $5)', [id, user.id, subject, decision, note]);
        await client.query('COMMIT');
        return json({ listing: mine(result.rows[0]) });
      } catch (e) { await client.query('ROLLBACK'); throw e; }
      finally { client.release(); }
    }
    return error('Route inconnue.', 404);
  } catch (e) {
    if (e.message?.includes('Annonce') || e.message?.includes('Justificatif')) return error(e.message, 400);
    console.error('marketplace:', e);
    return error('Service temporairement indisponible.', 503);
  }
}

export const config = { path: '/api/*' };
