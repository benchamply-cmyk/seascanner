const { test } = require('node:test');
const assert = require('node:assert/strict');
const search = require('../search.js');

const valid = {
  from: 'La Rochelle', to: 'Le Marin', departureFrom: '2027-01-10', departureTo: '2027-01-13',
  boat: 'Oceanis 45', boatType: 'mono', mode: 'co', availableSeats: 2, durationDays: 23,
  conditions: 'Avitaillement partagé à parts égales.', fare: { amount: 0, currency: 'EUR' },
  costs: [{ label: 'Avitaillement', scope: 'passage', amount: null, currency: 'EUR' }],
  evidence: { skipperNote: 'Brevet contrôlable auprès du port.', boatNote: 'Immatriculation et assurance contrôlables.' },
};

test('regional and nearby searches include related ports only when requested', () => {
  assert.equal(search.portMatches('Le Marin', 'Antilles'), true);
  assert.equal(search.portMatches('Le Marin', 'Martinique', false), false);
  assert.equal(search.portMatches('Le Marin', 'Martinique', true), true);
  assert.equal(search.portMatches('Las Palmas', 'Martinique', true), false);
});

test('date flexibility expands a departure window by the selected days', () => {
  const trip = { departureFrom: '2027-01-10', departureTo: '2027-01-13' };
  assert.equal(search.datesMatch(trip, '2027-01-15', '2027-01-16', 0), false);
  assert.equal(search.datesMatch(trip, '2027-01-15', '2027-01-16', 3), true);
});

test('publication validation separates evidence, costs, and commercial terms', async () => {
  const { validateListing } = await import('../marketplace-core.mjs');
  const result = validateListing(valid);
  assert.equal(result.listing.mode, 'co');
  assert.equal(result.listing.costs[0].amount, null);
  assert.ok(result.evidence.skipperNote);
  assert.throws(() => validateListing({ ...valid, evidence: {} }), /Justificatif/);
  assert.throws(() => validateListing({ ...valid, departureFrom: '2027-02-31' }), /invalide/);
  assert.throws(() => validateListing({ ...valid, costs: [] }), /invalide/);
  assert.throws(() => validateListing({ ...valid, mode: 'pro' }), /invalide/);
});

test('public records never contain private evidence', async () => {
  const { publicListing, canPublish } = await import('../marketplace-core.mjs');
  const row = { id: 'id', mode: 'co', listing: valid, evidence: { skipperNote: 'private' },
    skipper_review: 'approved', boat_review: 'approved', lifecycle: 'underway',
    position: { latitude: 12, longitude: -23 }, position_at: '2027-01-12T10:00:00Z' };
  assert.equal(canPublish(row), true);
  assert.equal(publicListing(row).evidence, undefined);
  assert.equal(canPublish({ ...row, boat_review: 'pending' }), false);
  assert.equal(canPublish({ ...row, mode: 'pro', operator_review: 'pending' }), false);
});
