const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { quote, fitsEuroBudget } = require("../pricing.js");

const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, "../data/catalog.json"), "utf8"));
const byId = (id) => catalog.find((item) => item.id === id);

test("the sourced catalog has unique direct listings and explicit classifications", () => {
  assert.equal(catalog.length, 8);
  assert.equal(new Set(catalog.map((item) => item.id)).size, catalog.length);
  assert.equal(new Set(catalog.map((item) => `${item.source}|${item.sourceId}|${item.departureFrom}`)).size, catalog.length);
  for (const item of catalog) {
    assert.match(item.sourceUrl, /^https:\/\//);
    assert.ok(["co", "pro"].includes(item.mode));
    assert.ok(item.checkedAt);
  }
});

test("unknown shared expenses prevent a false complete total", () => {
  const item = byId("crewseekers-26659-2027");
  const result = quote(item, 2);
  assert.equal(result.knownTotal, 0);
  assert.equal(result.complete, false);
  assert.equal(result.unknownCosts.length, 1);
  assert.equal(fitsEuroBudget(item, 2, 1000), false);
});

test("a published fare with an unpriced onboard kitty remains incomplete", () => {
  const item = byId("veruda-2027-01-10");
  const result = quote(item, 1);
  assert.equal(result.knownTotal, 1999);
  assert.equal(result.complete, false);
  assert.equal(fitsEuroBudget(item, 1, 3000), false);
});

test("currency is preserved and non-euro fares do not pass the euro filter", () => {
  const item = byId("navaia-arc-2027-11-21");
  const result = quote(item, 2);
  assert.equal(result.knownTotal, 16000);
  assert.equal(result.currency, "GBP");
  assert.equal(result.complete, true);
  assert.equal(fitsEuroBudget(item, 2, 20000), false);
});

test("priced per-person and per-booking fees are counted once at the right level", () => {
  const item = {
    fare: { amount: 100, currency: "EUR" },
    costs: [
      { label: "Food", scope: "passage", amount: 25, unit: "person" },
      { label: "Port", scope: "passage", amount: 30, unit: "booking" },
      { label: "Flights", scope: "external", amount: null },
    ],
  };
  assert.equal(quote(item, 2).knownTotal, 280);
  assert.equal(quote(item, 2).complete, true);
  assert.equal(fitsEuroBudget(item, 2, 279), false);
  assert.equal(fitsEuroBudget(item, 2, 280), true);
});
