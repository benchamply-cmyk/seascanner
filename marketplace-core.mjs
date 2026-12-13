const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const isoDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
const url = v => {
  try { const u = new URL(v); return u.protocol === 'https:' ? u.href : ''; }
  catch { return ''; }
};
export function validateListing(input) {
  const listing = {
    from: str(input.from, 80), to: str(input.to, 80),
    departureFrom: str(input.departureFrom, 10), departureTo: str(input.departureTo, 10),
    boat: str(input.boat, 100), boatType: input.boatType,
    mode: input.mode, availableSeats: Number(input.availableSeats),
    durationDays: input.durationDays === '' || input.durationDays == null ? null : Number(input.durationDays),
    operator: str(input.operator, 100), conditions: str(input.conditions, 1500),
    included: str(input.included, 1000), notes: str(input.notes, 1500),
    costs: Array.isArray(input.costs) ? input.costs.slice(0, 12).map(c => ({
      label: str(c.label, 150), scope: c.scope, unit: c.unit === 'booking' ? 'booking' : 'person',
      amount: c.amount === '' || c.amount == null ? null : Number(c.amount),
      currency: c.currency || 'EUR',
    })) : [],
    fare: input.fare?.amount === '' || input.fare?.amount == null ? null :
      { amount: Number(input.fare.amount), currency: input.fare.currency || 'EUR' },
  };
  const evidence = { skipperUrl: url(input.evidence?.skipperUrl), boatUrl: url(input.evidence?.boatUrl),
    operatorUrl: url(input.evidence?.operatorUrl), skipperNote: str(input.evidence?.skipperNote, 500),
    boatNote: str(input.evidence?.boatNote, 500), operatorNote: str(input.evidence?.operatorNote, 500) };
  if (!listing.from || !listing.to || listing.from.toLowerCase() === listing.to.toLowerCase() ||
      !isoDate(listing.departureFrom) || !isoDate(listing.departureTo) || listing.departureFrom > listing.departureTo ||
      !listing.boat || !['mono', 'cat'].includes(listing.boatType) || !['co', 'pro'].includes(listing.mode) ||
      !Number.isInteger(listing.availableSeats) || listing.availableSeats < 1 || listing.availableSeats > 30 ||
      (listing.durationDays !== null && (!Number.isInteger(listing.durationDays) || listing.durationDays < 1 || listing.durationDays > 180)) ||
      (listing.fare && (!Number.isFinite(listing.fare.amount) || listing.fare.amount < 0 || !['EUR', 'GBP', 'USD'].includes(listing.fare.currency))) ||
      listing.costs.some(c => !c.label || !['passage', 'external'].includes(c.scope) ||
        (c.amount !== null && (!Number.isFinite(c.amount) || c.amount < 0)) || !['EUR', 'GBP', 'USD'].includes(c.currency)) ||
      !listing.costs.some(c => c.scope === 'passage') ||
      (listing.mode === 'co' && !listing.conditions) ||
      (listing.mode === 'pro' && (!listing.operator || !listing.conditions))) {
    throw new Error('Annonce incomplète ou invalide.');
  }
  if (!evidence.skipperUrl && !evidence.skipperNote) throw new Error('Justificatif du skipper requis.');
  if (!evidence.boatUrl && !evidence.boatNote) throw new Error('Justificatif du bateau requis.');
  if (listing.mode === 'pro' && !evidence.operatorUrl && !evidence.operatorNote)
    throw new Error('Justificatif de l’opérateur commercial requis.');
  return { listing, evidence };
}
export function publicListing(row) {
  const { from, to, departureFrom, departureTo, boat, boatType, mode, availableSeats,
    durationDays, operator, conditions, included, notes, costs, fare } = row.listing;
  return { id: row.id, from, to, departureFrom, departureTo, boat, boatType, mode,
    availableSeats, durationDays, operator, conditions, included, notes, costs, fare,
    lifecycle: row.lifecycle, position: row.position,
    positionAt: row.position_at, skipperVerified: row.skipper_review === 'approved',
    boatVerified: row.boat_review === 'approved', operatorVerified: row.operator_review === 'approved', updatedAt: row.updated_at,
    source: 'Propriétaire SEASCANNER', verifiedBy: 'SEASCANNER' };
}
export function canPublish(row) { return row.skipper_review === 'approved' && row.boat_review === 'approved' &&
  (row.mode === 'co' || row.operator_review === 'approved') && !['completed', 'cancelled'].includes(row.lifecycle); }
