const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { JSDOM } = require('jsdom');

test('homepage loads sourced offers and filters by region, date and underway status', () => {
  const dom = new JSDOM(fs.readFileSync('index.html', 'utf8'), { url: 'https://seascanner.example', runScripts: 'outside-only' });
  for (const file of ['pricing.js', 'search.js', 'catalog.js', 'app.js'])
    dom.window.eval(fs.readFileSync(file, 'utf8'));
  const doc = dom.window.document;
  const count = () => doc.querySelectorAll('#cards .card').length;
  assert.equal(count(), 8);
  doc.querySelector('#from').value = 'Canaries';
  doc.querySelector('#to').value = 'Antilles';
  dom.window.SEASCANNER_APP.render();
  assert.ok(count() >= 2);
  const remote = { id: 'remote-1', from: 'Las Palmas', to: 'Le Marin', date: '2027-01-15',
    departureFrom: '2027-01-15', departureTo: '2027-01-15', boat: 'Oceanis 45', type: 'mono', mode: 'co',
    seats: 2, duration: 25, price: 100, currency: 'EUR', fare: { amount: 100, currency: 'EUR' },
    costs: [{ label: 'Avitaillement', scope: 'passage', amount: 50, currency: 'EUR' }],
    source: 'Propriétaire SEASCANNER', verifiedBy: 'SEASCANNER', lifecycle: 'underway' };
  dom.window.SEASCANNER_APP.base.push(remote);
  doc.querySelector('#underway').checked = true;
  doc.querySelector('#start').value = '2027-01-17';
  doc.querySelector('#end').value = '2027-01-18';
  doc.querySelector('#flexDays').value = '3';
  dom.window.SEASCANNER_APP.render();
  assert.equal(count(), 1);
  assert.match(doc.querySelector('#cards').textContent, /En déplacement/);
  dom.window.close();
});
