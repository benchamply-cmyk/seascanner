const { test } = require('node:test');
const assert = require('node:assert/strict');

test('database migration gates public listings by all required reviews', async () => {
  const { NetlifyDB } = await import('@netlify/database-dev');
  const db = new NetlifyDB({ logger: () => {} });
  await db.start();
  try {
    await db.applyMigrations('./netlify/database/migrations');
    const id = '00000000-0000-4000-8000-000000000001';
    await db.query(`INSERT INTO marketplace_listings (id, owner_id, mode, listing, evidence, operator_review)
      VALUES ($1, 'owner-1', 'pro', '{}'::jsonb, '{}'::jsonb, 'pending')`, [id]);
    let rows = await db.query(`SELECT id FROM marketplace_listings WHERE skipper_review = 'approved'
      AND boat_review = 'approved' AND (mode = 'co' OR operator_review = 'approved')`);
    assert.equal(rows.rows.length, 0);
    await db.query(`UPDATE marketplace_listings SET skipper_review = 'approved', boat_review = 'approved' WHERE id = $1`, [id]);
    rows = await db.query(`SELECT id FROM marketplace_listings WHERE skipper_review = 'approved'
      AND boat_review = 'approved' AND (mode = 'co' OR operator_review = 'approved')`);
    assert.equal(rows.rows.length, 0);
    await db.query(`UPDATE marketplace_listings SET operator_review = 'approved' WHERE id = $1`, [id]);
    rows = await db.query(`SELECT id FROM marketplace_listings WHERE skipper_review = 'approved'
      AND boat_review = 'approved' AND (mode = 'co' OR operator_review = 'approved')`);
    assert.equal(rows.rows.length, 1);
  } finally { await db.stop(); }
});
