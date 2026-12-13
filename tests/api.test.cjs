const { test } = require('node:test');
const assert = require('node:assert/strict');

test('public API exposes only approved listings without private evidence', async () => {
  const { NetlifyDB } = await import('@netlify/database-dev');
  const db = new NetlifyDB({ logger: () => {} });
  const connectionString = await db.start();
  const previous = process.env.NETLIFY_DB_URL;
  process.env.NETLIFY_DB_URL = connectionString;
  try {
    await db.applyMigrations('./netlify/database/migrations');
    await db.query(`INSERT INTO marketplace_listings
      (id, owner_id, mode, listing, evidence, skipper_review, boat_review)
      VALUES ('00000000-0000-4000-8000-000000000001', 'owner-1', 'co',
      '{"from":"Lorient","to":"Le Marin","boat":"Oceanis"}'::jsonb,
      '{"skipperNote":"private"}'::jsonb, 'approved', 'approved')`);
    await db.query(`INSERT INTO marketplace_listings
      (id, owner_id, mode, listing, evidence)
      VALUES ('00000000-0000-4000-8000-000000000002', 'owner-2', 'co',
      '{"from":"Brest","to":"Horta","boat":"Private"}'::jsonb,
      '{}'::jsonb)`);
    const { default: handler } = await import('../netlify/functions/marketplace.mjs');
    const response = await handler(new Request('https://seascanner.example/api/listings'));
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.listings.length, 1);
    assert.equal(body.listings[0].from, 'Lorient');
    assert.equal(body.listings[0].evidence, undefined);
    assert.equal(JSON.stringify(body).includes('private'), false);
  } finally {
    if (previous === undefined) delete process.env.NETLIFY_DB_URL;
    else process.env.NETLIFY_DB_URL = previous;
    const { getMarketplaceDatabase } = await import('../server/database.mjs');
    await getMarketplaceDatabase().pool.end();
    await db.stop();
  }
});
