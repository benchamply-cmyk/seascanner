import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const records = JSON.parse(fs.readFileSync(path.join(root, "data/catalog.json"), "utf8"));
const iso = /^\d{4}-\d{2}-\d{2}$/;
const seenIds = new Set();
const seenSources = new Set();
const seenJourneys = new Set();
const errors = [];

for (const [index, item] of records.entries()) {
  const ref = `record ${index + 1} (${item.id || "no id"})`;
  for (const key of ["id", "source", "sourceId", "sourceUrl", "checkedAt", "status", "from", "to", "dateLabel", "boat", "operator", "conditions", "included", "verification"]) {
    if (typeof item[key] !== "string" || !item[key].trim()) errors.push(`${ref}: missing ${key}`);
  }
  if (!/^https:\/\//.test(item.sourceUrl || "")) errors.push(`${ref}: sourceUrl must be HTTPS`);
  for (const key of ["checkedAt", "departureFrom", "departureTo"]) {
    if (!iso.test(item[key] || "") || Number.isNaN(Date.parse(`${item[key]}T00:00:00Z`))) errors.push(`${ref}: invalid ${key}`);
  }
  if (item.departureFrom > item.departureTo) errors.push(`${ref}: inverted departure window`);
  if (item.expiresAt && (!iso.test(item.expiresAt) || item.expiresAt < item.checkedAt)) errors.push(`${ref}: expired at verification`);
  if (!["co", "pro"].includes(item.mode)) errors.push(`${ref}: invalid mode`);
  if (!["mono", "cat"].includes(item.boatType)) errors.push(`${ref}: invalid boatType`);
  if (item.durationDays !== null && (!Number.isInteger(item.durationDays) || item.durationDays < 1)) errors.push(`${ref}: invalid duration`);
  if (item.availableSeats !== null && (!Number.isInteger(item.availableSeats) || item.availableSeats < 1)) errors.push(`${ref}: invalid availableSeats`);
  if (item.fare !== null && (!Number.isFinite(item.fare?.amount) || item.fare.amount < 0 || !["EUR", "GBP", "USD"].includes(item.fare?.currency))) errors.push(`${ref}: invalid fare`);
  if (!Array.isArray(item.costs) || !item.costs.length) errors.push(`${ref}: costs must list exclusions or extras`);
  for (const cost of item.costs || []) {
    if (typeof cost.label !== "string" || !cost.label || !["passage", "external"].includes(cost.scope) || (cost.amount !== null && (!Number.isFinite(cost.amount) || cost.amount < 0))) errors.push(`${ref}: invalid cost`);
  }
  if (seenIds.has(item.id)) errors.push(`${ref}: duplicate id`);
  seenIds.add(item.id);
  const sourceKey = `${item.source.toLowerCase()}|${item.sourceId.toLowerCase()}|${item.departureFrom}`;
  if (seenSources.has(sourceKey)) errors.push(`${ref}: duplicate source departure`);
  seenSources.add(sourceKey);
  const journeyKey = [item.boat, item.from, item.to, item.departureFrom].map((s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "")).join("|");
  if (seenJourneys.has(journeyKey)) errors.push(`${ref}: possible cross-source duplicate`);
  seenJourneys.add(journeyKey);
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  const generated = `// Generated from data/catalog.json. Run: node scripts/build-catalog.mjs\nglobalThis.SEASCANNER_CATALOG = ${JSON.stringify(records, null, 2)};\n`;
  fs.writeFileSync(path.join(root, "catalog.js"), generated);
  const columns = [
    ["id", (r) => r.id], ["source", (r) => r.source], ["reference_source", (r) => r.sourceId], ["lien_direct", (r) => r.sourceUrl],
    ["verifie_le", (r) => r.checkedAt], ["expire_le", (r) => r.expiresAt], ["statut", (r) => r.status],
    ["depart", (r) => r.from], ["arrivee", (r) => r.to], ["date_debut", (r) => r.departureFrom], ["date_fin", (r) => r.departureTo], ["dates_publiees", (r) => r.dateLabel],
    ["duree_jours", (r) => r.durationDays], ["type_bateau", (r) => r.boatType], ["bateau", (r) => r.boat], ["cadre", (r) => r.mode],
    ["places_annoncees", (r) => r.availableSeats], ["prix_personne", (r) => r.fare?.amount], ["devise", (r) => r.fare?.currency], ["note_prix", (r) => r.fareNote],
    ["frais_passage", (r) => r.costs.filter((c) => c.scope === "passage").map((c) => c.label).join(" ; ")],
    ["frais_externes", (r) => r.costs.filter((c) => c.scope === "external").map((c) => c.label).join(" ; ")],
    ["operateur_declare", (r) => r.operator], ["conditions", (r) => r.conditions], ["inclus", (r) => r.included], ["verification", (r) => r.verification],
  ];
  const cell = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = "\uFEFF" + [columns.map(([label]) => cell(label)).join(";"), ...records.map((item) => columns.map(([, get]) => cell(get(item))).join(";"))].join("\r\n") + "\r\n";
  fs.writeFileSync(path.join(root, "catalogue-traversees.csv"), csv);
  console.log(`${records.length} annonces validées ; catalog.js et catalogue-traversees.csv générés.`);
}
