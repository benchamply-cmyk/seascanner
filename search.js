(function (root) {
  const groups = {
    canaries: ['Las Palmas', 'San Miguel (Tenerife)'],
    caribbean: ["St. John's", 'Rodney Bay', 'English Harbour', 'Martinique', 'Le Marin', 'Pointe-à-Pitre'],
    'atlantic-france': ['La Rochelle', 'Lorient', 'Brest'],
    mediterranean: ['Marseille', 'La Grande-Motte', 'Ajaccio', 'Palma', 'Athènes'],
    'cape-verde': ['Mindelo'], azores: ['Horta'], 'portugal-spain': ['Lisbonne', 'Cadix'],
    panama: ['Linton Bay Marina', 'Colón (Panama)'],
  };
  const aliases = { canaries: 'canaries', 'iles canaries': 'canaries', caraibes: 'caribbean', antilles: 'caribbean',
    'france atlantique': 'atlantic-france', atlantique: 'atlantic-france', mediterranee: 'mediterranean',
    'cap vert': 'cape-verde', acores: 'azores', panama: 'panama' };
  const normalize = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function portMatches(port, query, nearby = false) {
    const q = normalize(query), p = normalize(port);
    if (!q || p.includes(q)) return true;
    const group = aliases[q];
    if (group && groups[group].some(name => normalize(name) === p)) return true;
    if (!nearby) return false;
    return Object.values(groups).some(names => names.some(name => normalize(name).includes(q)) && names.some(name => normalize(name) === p));
  }
  function datesMatch(listing, start, end, flexDays = 0) {
    const offset = Number(flexDays) * 86400000;
    const day = value => new Date(`${value}T12:00:00Z`).getTime();
    return (!start || day(listing.departureTo || listing.date) >= day(start) - offset) &&
      (!end || day(listing.departureFrom || listing.date) <= day(end) + offset);
  }
  const api = { portMatches, datesMatch };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SeascannerSearch = api;
})(globalThis);
