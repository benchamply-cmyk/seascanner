import { getUser, getSettings, login, signup, logout, handleAuthCallback, acceptInvite } from '@netlify/identity';

const app = window.SEASCANNER_APP;
const $ = s => document.querySelector(s);
const e = app.esc;
let user = null, inviteToken = null, mine = [], reviewQueue = [];

async function api(path, method = 'GET', body) {
  const res = await fetch(`/api/${path}`, { method, credentials: 'same-origin',
    headers: body ? { 'content-type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`);
  return data;
}
const fail = err => { $('#marketplaceBar').textContent = err.message || String(err); };
const input = (id, label, type = 'text', attrs = '') => `<label>${label}<input id="${id}" type="${type}" ${attrs}></label>`;
const area = (id, label) => `<label class="wide">${label}<textarea id="${id}" maxlength="1500"></textarea></label>`;
const value = id => $(`#${id}`)?.value.trim() || '';
const set = (id, value) => { if ($(`#${id}`)) $(`#${id}`).value = value ?? ''; };

function renderBar(message = '') {
  $('#marketplaceBar').innerHTML = `<span>${message ? e(message) : user ? `Connecté : ${e(user.email)}` : 'Connectez-vous pour publier une traversée.'}</span>
    <div><button id="marketPublish">Publier un itinéraire</button>
    <button class="ghost" id="marketAccount">${user ? 'Mes annonces' : 'Connexion / inscription'}</button>
    ${user?.roles?.includes('admin') ? '<button class="ghost" id="marketReview">Vérifications</button>' : ''}
    ${user ? '<button class="ghost" id="marketLogout">Déconnexion</button>' : ''}</div>`;
  $('#marketPublish').onclick = () => user ? publishForm() : authForm();
  $('#marketAccount').onclick = () => user ? dashboard() : authForm();
  $('#marketReview')?.addEventListener('click', reviews);
  $('#marketLogout')?.addEventListener('click', async () => { await logout(); user = null; renderBar(); });
}

function authForm() {
  app.show(inviteToken ? 'Accepter l’invitation' : 'Connexion à SEASCANNER',
    `<p>Un compte confirmé est nécessaire pour publier et suivre une annonce.</p><form id="authForm" class="form-grid">
      ${inviteToken ? '' : input('authEmail', 'Adresse courriel', 'email', 'required autocomplete="email"')}
      ${input('authPassword', inviteToken ? 'Choisissez un mot de passe' : 'Mot de passe', 'password', 'required minlength="8" autocomplete="current-password"')}
      <p class="wide" id="authError" role="alert"></p><div class="actions wide">
      <button>${inviteToken ? 'Accepter' : 'Se connecter'}</button>
      ${inviteToken ? '' : '<button type="button" class="ghost" id="authSignup">Créer un compte</button>'}</div></form>`);
  $('#authForm').onsubmit = async ev => {
    ev.preventDefault();
    try {
      if (inviteToken) { await acceptInvite(inviteToken, value('authPassword')); inviteToken = null; }
      else await login(value('authEmail'), value('authPassword'));
      user = await getUser(); $('#modal').close(); renderBar();
    } catch (err) { $('#authError').textContent = err.message; }
  };
  $('#authSignup')?.addEventListener('click', async () => {
    try { await signup(value('authEmail'), value('authPassword')); $('#authError').textContent = 'Compte créé. Confirmez votre adresse avec le courriel reçu, puis connectez-vous.'; }
    catch (err) { $('#authError').textContent = err.message; }
  });
}

function publishForm(existing = {}) {
  if (!user) return authForm();
  const co = existing.mode !== 'pro';
  app.show(existing.id ? 'Modifier l’itinéraire' : 'Publier un itinéraire',
    `<p class="notice">L’annonce devient publique après vérification séparée du skipper et du bateau. Une modification déclenche une nouvelle vérification.</p>
    <form id="remoteForm"><div class="form-grid">
      ${input('pFrom', 'Port de départ', 'text', 'required maxlength="80"')}
      ${input('pTo', 'Port d’arrivée', 'text', 'required maxlength="80"')}
      ${input('pDateFrom', 'Départ au plus tôt', 'date', 'required')}
      ${input('pDateTo', 'Départ au plus tard', 'date', 'required')}
      ${input('pBoat', 'Nom et modèle du bateau', 'text', 'required maxlength="100"')}
      <label>Type de bateau<select id="pType"><option value="mono">Monocoque</option><option value="cat">Catamaran</option></select></label>
      ${input('pSeats', 'Places disponibles', 'number', 'required min="1" max="30"')}
      ${input('pDuration', 'Durée en jours, si connue', 'number', 'min="1" max="180"')}
      <label>Cadre de l’offre<select id="pMode"><option value="co">Co-navigation, partage des frais</option><option value="pro">Offre commerciale</option></select></label>
      ${input('pOperator', 'Nom de l’opérateur commercial', 'text', 'maxlength="100"')}
      ${area('pConditions', co ? 'Frais partagés et répartition' : 'Conditions commerciales et suppléments')}
      ${area('pIncluded', 'Ce qui est inclus')}
      ${input('pFare', 'Tarif par personne en € (vide si inconnu)', 'number', 'min="0" step="0.01"')}
      ${input('pCostLabel', 'Frais de traversée, libellé (indiquer « Aucun supplément » et 0 € si inclus)', 'text', 'required maxlength="150"')}
      ${input('pCost', 'Frais de traversée par personne en € (vide si inconnu)', 'number', 'min="0" step="0.01"')}
      ${input('pExternalLabel', 'Frais externes, libellé', 'text', 'maxlength="150"')}
      ${input('pExternal', 'Frais externes par personne en € (vide si inconnu)', 'number', 'min="0" step="0.01"')}
      ${area('pNotes', 'Informations utiles')}
      ${input('pSkipperUrl', 'Lien vers un justificatif skipper (facultatif)', 'url')}
      ${area('pSkipperNote', 'Informations de vérification du skipper (privées)')}
      ${input('pBoatUrl', 'Lien vers un justificatif bateau (facultatif)', 'url')}
      ${area('pBoatNote', 'Informations de vérification du bateau (privées)')}
      <div class="wide" id="pOperatorEvidence">${input('pOperatorUrl', 'Lien vers un justificatif de l’opérateur (facultatif)', 'url')}
      ${area('pOperatorNote', 'Immatriculation, assurance et autorisations de l’opérateur (privées)')}</div>
    </div><p class="notice">Les justificatifs sont visibles uniquement par l’équipe de vérification. Évitez les documents contenant des données sensibles dans un lien public.</p>
    <p id="publishError" role="alert"></p><button>${existing.id ? 'Enregistrer et soumettre à nouveau' : 'Soumettre pour vérification'}</button></form>`);
  const values = { pFrom: existing.from, pTo: existing.to, pDateFrom: existing.departureFrom,
    pDateTo: existing.departureTo, pBoat: existing.boat, pType: existing.boatType, pSeats: existing.availableSeats,
    pDuration: existing.durationDays, pMode: existing.mode, pOperator: existing.operator, pConditions: existing.conditions,
    pIncluded: existing.included, pFare: existing.fare?.amount, pCostLabel: existing.costs?.find(c => c.scope === 'passage')?.label,
    pCost: existing.costs?.find(c => c.scope === 'passage')?.amount,
    pExternalLabel: existing.costs?.find(c => c.scope === 'external')?.label,
    pExternal: existing.costs?.find(c => c.scope === 'external')?.amount,
    pNotes: existing.notes, pSkipperUrl: existing.evidence?.skipperUrl,
    pSkipperNote: existing.evidence?.skipperNote, pBoatUrl: existing.evidence?.boatUrl,
    pBoatNote: existing.evidence?.boatNote, pOperatorUrl: existing.evidence?.operatorUrl,
    pOperatorNote: existing.evidence?.operatorNote };
  Object.entries(values).forEach(([id, v]) => set(id, v));
  $('#pMode').onchange = () => {
    $('#pOperator').required = value('pMode') === 'pro';
    $('#pOperatorEvidence').classList.toggle('hidden', value('pMode') !== 'pro');
    $('#pConditions').previousSibling.textContent = value('pMode') === 'pro' ? 'Conditions commerciales et suppléments' : 'Frais partagés et répartition';
  };
  $('#pMode').onchange();
  $('#pConditions').required = true;
  $('#remoteForm').onsubmit = async ev => {
    ev.preventDefault();
    const costs = [];
    if (value('pCostLabel')) costs.push({ label: value('pCostLabel'), scope: 'passage', unit: 'person', amount: value('pCost') === '' ? null : Number(value('pCost')), currency: 'EUR' });
    if (value('pExternalLabel')) costs.push({ label: value('pExternalLabel'), scope: 'external', unit: 'person', amount: value('pExternal') === '' ? null : Number(value('pExternal')), currency: 'EUR' });
    const body = { from: value('pFrom'), to: value('pTo'), departureFrom: value('pDateFrom'), departureTo: value('pDateTo'),
      boat: value('pBoat'), boatType: value('pType'), availableSeats: value('pSeats'), durationDays: value('pDuration'),
      mode: value('pMode'), operator: value('pOperator'), conditions: value('pConditions'), included: value('pIncluded'),
      fare: value('pFare') === '' ? null : { amount: Number(value('pFare')), currency: 'EUR' }, costs, notes: value('pNotes'),
      evidence: { skipperUrl: value('pSkipperUrl'), skipperNote: value('pSkipperNote'), boatUrl: value('pBoatUrl'),
        boatNote: value('pBoatNote'), operatorUrl: value('pOperatorUrl'), operatorNote: value('pOperatorNote') } };
    try {
      await api(existing.id ? `listings/${existing.id}` : 'listings', existing.id ? 'PUT' : 'POST', body);
      await dashboard(); renderBar('Annonce soumise. Vérifications en attente.');
    } catch (err) { $('#publishError').textContent = err.message; }
  };
}

async function dashboard() {
  try { mine = (await api('mine')).listings; }
  catch (err) { return fail(err); }
  app.show('Mes annonces', `<p>Les annonces sont publiques après deux validations. Les positions en mer sont déclaratives et horodatées.</p>
    ${mine.length ? mine.map(r => `<article class="saved-item"><h3>${e(r.from)} → ${e(r.to)}</h3>
      <p>${e(r.boat)} · ${e(r.mode === 'co' ? 'Co-navigation' : 'Commercial')}</p>
      <p>Skipper : ${e(r.review.skipper)} · Bateau : ${e(r.review.boat)}${r.mode === 'pro' ? ` · Opérateur : ${e(r.review.operator)}` : ''} · Navigation : ${e(r.lifecycle)}</p>
      <div class="actions"><button data-edit-remote="${e(r.id)}">Modifier</button>
      ${r.review.skipper === 'approved' && r.review.boat === 'approved' && (r.mode === 'co' || r.review.operator === 'approved') ? `<button class="ghost" data-position="${e(r.id)}">Mettre à jour la navigation</button>` : ''}</div></article>`).join('') : '<p>Aucune annonce soumise.</p>'}
    <button id="newRemote">Nouvel itinéraire</button>`);
  $('#newRemote').onclick = () => publishForm();
  document.querySelectorAll('[data-edit-remote]').forEach(b => b.onclick = () => publishForm(mine.find(r => r.id === b.dataset.editRemote)));
  document.querySelectorAll('[data-position]').forEach(b => b.onclick = () => positionForm(mine.find(r => r.id === b.dataset.position)));
}

function positionForm(r) {
  app.show('État de navigation', `<p>${e(r.from)} → ${e(r.to)}</p><form id="positionForm">
    <label>État<select id="lifecycle"><option value="planned">À venir</option><option value="underway">En déplacement</option>
    <option value="completed">Terminée</option><option value="cancelled">Annulée</option></select></label>
    <div class="form-grid">${input('latitude', 'Latitude décimale', 'number', 'step="any" min="-90" max="90"')}
    ${input('longitude', 'Longitude décimale', 'number', 'step="any" min="-180" max="180"')}
    ${input('positionNote', 'Note de position', 'text', 'maxlength="160"')}</div>
    <p class="notice">Position déclarée par vous, visible publiquement avec son heure de mise à jour. Pas de suivi AIS.</p>
    <p id="positionError" role="alert"></p><button>Enregistrer</button></form>`);
  set('lifecycle', r.lifecycle); set('latitude', r.position?.latitude); set('longitude', r.position?.longitude); set('positionNote', r.position?.note);
  $('#positionForm').onsubmit = async ev => {
    ev.preventDefault();
    try {
      await api(`listings/${r.id}/position`, 'POST', { lifecycle: value('lifecycle'), latitude: value('latitude'),
        longitude: value('longitude'), note: value('positionNote') });
      await loadPublic(); await dashboard();
    } catch (err) { $('#positionError').textContent = err.message; }
  };
}

async function reviews() {
  try { reviewQueue = (await api('reviews')).listings; }
  catch (err) { return fail(err); }
  app.show('Vérifications', reviewQueue.length ? reviewQueue.map(r => `<article class="saved-item">
    <h3>${e(r.from)} → ${e(r.to)} · ${e(r.boat)}</h3><p>${e(r.mode === 'co' ? 'Co-navigation' : 'Commercial')} · ${e(r.operator)}</p>
    <p>Skipper : ${e(r.review.skipper)} · Bateau : ${e(r.review.boat)}${r.mode === 'pro' ? ` · Opérateur : ${e(r.review.operator)}` : ''}</p>
    <p>Skipper : ${e(r.evidence?.skipperNote || '')} ${r.evidence?.skipperUrl ? `<a href="${e(r.evidence.skipperUrl)}" target="_blank" rel="noopener">Justificatif</a>` : ''}</p>
    <p>Bateau : ${e(r.evidence?.boatNote || '')} ${r.evidence?.boatUrl ? `<a href="${e(r.evidence.boatUrl)}" target="_blank" rel="noopener">Justificatif</a>` : ''}</p>
    ${r.mode === 'pro' ? `<p>Opérateur : ${e(r.evidence?.operatorNote || '')} ${r.evidence?.operatorUrl ? `<a href="${e(r.evidence.operatorUrl)}" target="_blank" rel="noopener">Justificatif</a>` : ''}</p>` : ''}
    <div class="actions"><button data-review="${e(r.id)}:skipper">Décider pour le skipper</button>
    <button data-review="${e(r.id)}:boat">Décider pour le bateau</button>
    ${r.mode === 'pro' ? `<button data-review="${e(r.id)}:operator">Décider pour l’opérateur</button>` : ''}</div></article>`).join('') : '<p>Aucune vérification en attente.</p>');
  document.querySelectorAll('[data-review]').forEach(b => b.onclick = () => {
    const [id, subject] = b.dataset.review.split(':'); reviewForm(id, subject);
  });
}
function reviewForm(id, subject) {
  app.show(`Vérifier ${subject === 'boat' ? 'le bateau' : subject === 'operator' ? 'l’opérateur' : 'le skipper'}`, `<form id="reviewForm">
    <label>Décision<select id="decision"><option value="approved">Approuver</option><option value="rejected">Refuser</option></select></label>
    ${area('reviewNote', 'Motif et éléments contrôlés (journal privé)')}
    <p id="reviewError" role="alert"></p><button>Enregistrer la décision</button></form>`);
  $('#reviewNote').required = true;
  $('#reviewForm').onsubmit = async ev => {
    ev.preventDefault();
    try { await api(`reviews/${id}`, 'POST', { subject, decision: value('decision'), note: value('reviewNote') });
      await loadPublic(); await reviews(); }
    catch (err) { $('#reviewError').textContent = err.message; }
  };
}

async function loadPublic() {
  try {
    const { listings } = await api('listings');
    const remoteIds = new Set(app.base.filter(r => r.verifiedBy).map(r => r.id));
    for (let i = app.base.length - 1; i >= 0; i--) if (remoteIds.has(app.base[i].id)) app.base.splice(i, 1);
    app.base.push(...listings.map(r => ({ ...r, date: r.departureFrom, type: r.boatType,
      duration: r.durationDays, seats: r.availableSeats, price: r.fare?.amount ?? null,
      currency: r.fare?.currency || 'EUR', verification: 'Skipper et bateau vérifiés par SEASCANNER',
      status: r.lifecycle === 'underway' ? 'En déplacement' : 'À venir' })));
    app.render();
  } catch (err) { renderBar('Catalogue partagé indisponible : ' + err.message); }
}

async function init() {
  window.SEASCANNER_REMOTE_PUBLISH = () => user ? publishForm() : authForm();
  $('#navPublish').onclick = () => user ? publishForm() : authForm();
  $('#publishCta').onclick = () => user ? publishForm() : authForm();
  renderBar();
  try {
    await getSettings();
    const callback = await handleAuthCallback();
    if (callback?.type === 'invite' && callback.token) inviteToken = callback.token;
    user = await getUser(); renderBar();
    if (inviteToken) authForm();
  } catch (err) { fail(err); }
  await loadPublic();
}
init();
