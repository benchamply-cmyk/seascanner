(function (root) {
  "use strict";

  function quote(listing, passengers) {
    if (!Number.isInteger(passengers) || passengers < 1) {
      throw new RangeError("passengers must be a positive integer");
    }
    const fare = listing.fare;
    const currency = fare?.currency || null;
    const passageCosts = (listing.costs || []).filter((cost) => cost.scope === "passage");
    const externalCosts = (listing.costs || []).filter((cost) => cost.scope === "external");
    const knownCosts = passageCosts.filter((cost) => cost.amount !== null);
    const unknownCosts = passageCosts.filter((cost) => cost.amount === null);
    const compatible = knownCosts.every((cost) => !cost.currency || cost.currency === currency);
    const knownTotal = fare && compatible
      ? fare.amount * passengers + knownCosts.reduce(
          (sum, cost) => sum + cost.amount * (cost.unit === "booking" ? 1 : passengers),
          0,
        )
      : null;
    return {
      currency,
      knownTotal,
      complete: knownTotal !== null && unknownCosts.length === 0,
      knownCosts,
      unknownCosts,
      externalCosts,
    };
  }

  function fitsEuroBudget(listing, passengers, budget) {
    const result = quote(listing, passengers);
    return Number.isFinite(budget) && budget >= 0 && result.complete && result.currency === "EUR" && result.knownTotal <= budget;
  }

  const api = Object.freeze({ quote, fitsEuroBudget });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.SeascannerPricing = api;
})(globalThis);
