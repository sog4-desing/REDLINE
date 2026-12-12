import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getDatabase, ref, get, update, runTransaction } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBt4XrlAywCIcHL2V8z-icvMlZwSa4YKS8',
  authDomain: 'autoscope-7a117.firebaseapp.com',
  databaseURL: 'https://autoscope-7a117-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'autoscope-7a117',
  storageBucket: 'autoscope-7a117.firebasestorage.app',
  messagingSenderId: '1026610662570',
  appId: '1:1026610662570:web:451db642cdf2dfa09e14d3'
};

const firebaseApp = initializeApp(firebaseConfig);
const firebaseAuth = getAuth(firebaseApp);
const firebaseDb = getDatabase(firebaseApp);

let activeUser = null;
let profileReady = Promise.resolve(null);

const $ = id => document.getElementById(id);
const accountStatus = $('accountStatus');
const accountNavLabel = $('accountNavLabel');
const aboutModal = $('aboutModal');
const carDetailModal = $('carDetailModal');

function notice(message) {
  const toast = $('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(notice._timer);
  notice._timer = setTimeout(() => toast.classList.remove('show'), 2900);
}

function updateAccountNav(pseudo) {
  if (accountNavLabel) {
    accountNavLabel.textContent = pseudo ? 'MON COMPTE · ' + pseudo : 'CRÉER UN COMPTE';
  }
}

function safeModelKey(value) {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 70);
}

function setAccountStatus(message, isError = false) {
  if (!accountStatus) return;
  accountStatus.textContent = message;
  accountStatus.classList.toggle('account-error', isError);
}

/* =========================================================
   CATALOGUE & SPECIFICATIONS AUTOMOBILES
   ========================================================= */
const CARS = [
  ['Abarth', '500e', 'citadine'], ['Alfa Romeo', 'Giulia', 'berline'], ['Alfa Romeo', 'Tonale', 'SUV'],
  ['Audi', 'A1', 'citadine'], ['Audi', 'A3', 'compacte'], ['Audi', 'A4', 'berline'], ['Audi', 'A6', 'berline'], ['Audi', 'Q3', 'SUV'], ['Audi', 'Q5', 'SUV'], ['Audi', 'TT', 'sportive'],
  ['BMW', 'Série 1', 'compacte'], ['BMW', 'Série 3', 'berline'], ['BMW', 'Série 5', 'berline'], ['BMW', 'X1', 'SUV'], ['BMW', 'X3', 'SUV'], ['BMW', 'M3', 'sportive'],
  ['Citroën', 'C1', 'citadine'], ['Citroën', 'C2', 'citadine'], ['Citroën', 'C3', 'citadine'], ['Citroën', 'C4', 'compacte'], ['Citroën', 'C4 Picasso', 'monospace'], ['Citroën', 'C5 Aircross', 'SUV'], ['Citroën', 'Saxo', 'citadine'], ['Citroën', 'Xsara', 'compacte'],
  ['Cupra', 'Formentor', 'SUV'], ['Cupra', 'Leon', 'compacte'],
  ['Dacia', 'Sandero', 'citadine'], ['Dacia', 'Logan', 'berline'], ['Dacia', 'Duster I (2010–2017)', 'SUV'], ['Dacia', 'Duster II (2017–2024)', 'SUV'], ['Dacia', 'Duster III (depuis 2024)', 'SUV'], ['Dacia', 'Spring', 'citadine'], ['Dacia', 'Jogger', 'break'],
  ['DS Automobiles', 'DS 3', 'citadine'], ['Fiat', '500', 'citadine'], ['Fiat', 'Panda', 'citadine'], ['Fiat', 'Punto', 'citadine'], ['Fiat', 'Tipo', 'compacte'],
  ['Ford', 'Ka', 'citadine'], ['Ford', 'Fiesta', 'citadine'], ['Ford', 'Focus', 'compacte'], ['Ford', 'Mondeo', 'berline'], ['Ford', 'Puma', 'SUV'], ['Ford', 'Kuga', 'SUV'], ['Ford', 'Mustang', 'sportive'],
  ['Honda', 'Jazz', 'citadine'], ['Honda', 'Civic', 'compacte'], ['Honda', 'Accord', 'berline'], ['Honda', 'CR-V', 'SUV'],
  ['Hyundai', 'i10', 'citadine'], ['Hyundai', 'i20', 'citadine'], ['Hyundai', 'i30', 'compacte'], ['Hyundai', 'Tucson', 'SUV'], ['Hyundai', 'Ioniq 5', 'SUV'],
  ['Kia', 'Picanto', 'citadine'], ['Kia', 'Rio', 'citadine'], ['Kia', 'Ceed', 'compacte'], ['Kia', 'Sportage', 'SUV'], ['Kia', 'EV6', 'SUV'],
  ['Mazda', 'Mazda 2', 'citadine'], ['Mazda', 'Mazda 3', 'compacte'], ['Mazda', 'Mazda 6', 'berline'], ['Mazda', 'CX-5', 'SUV'],
  ['Mercedes-Benz', 'Classe A', 'compacte'], ['Mercedes-Benz', 'Classe C', 'berline'], ['Mercedes-Benz', 'Classe E', 'berline'], ['Mercedes-Benz', 'GLA', 'SUV'], ['Mercedes-Benz', 'GLC', 'SUV'],
  ['MINI', 'Cooper', 'citadine'], ['Nissan', 'Micra', 'citadine'], ['Nissan', 'Juke', 'SUV'], ['Nissan', 'Qashqai', 'SUV'], ['Nissan', 'Leaf', 'compacte'],
  ['Opel', 'Corsa', 'citadine'], ['Opel', 'Astra', 'compacte'], ['Opel', 'Meriva', 'monospace'], ['Opel', 'Zafira', 'monospace'], ['Opel', 'Mokka', 'SUV'],
  ['Peugeot', '106', 'citadine'], ['Peugeot', '107', 'citadine'], ['Peugeot', '108', 'citadine'], ['Peugeot', '206', 'citadine'], ['Peugeot', '207', 'citadine'], ['Peugeot', '208', 'citadine'], ['Peugeot', '306', 'compacte'], ['Peugeot', '307', 'compacte'], ['Peugeot', '308', 'compacte'], ['Peugeot', '407', 'berline'], ['Peugeot', '508', 'berline'], ['Peugeot', 'RCZ', 'sportive'], ['Peugeot', '2008', 'SUV'], ['Peugeot', '3008', 'SUV'], ['Peugeot', '5008', 'SUV'],
  ['Porsche', '911', 'sportive'], ['Porsche', 'Cayenne', 'SUV'], ['Porsche', 'Macan', 'SUV'], ['Porsche', 'Taycan', 'sportive'],
  ['Renault', 'Twingo', 'citadine'], ['Renault', 'Clio II', 'citadine'], ['Renault', 'Clio III', 'citadine'], ['Renault', 'Clio IV (2012–2019)', 'citadine'], ['Renault', 'Clio V (depuis 2019)', 'citadine'], ['Renault', 'Modus', 'monospace'], ['Renault', 'Mégane', 'compacte'], ['Renault', 'Laguna', 'berline'], ['Renault', 'Scénic', 'monospace'], ['Renault', 'Zoe', 'citadine'], ['Renault', 'Captur', 'SUV'], ['Renault', 'Arkana', 'SUV'],
  ['SEAT', 'Ibiza', 'citadine'], ['SEAT', 'Leon', 'compacte'], ['Škoda', 'Fabia', 'citadine'], ['Škoda', 'Octavia', 'berline'], ['Škoda', 'Kodiaq', 'SUV'],
  ['Tesla', 'Model 3', 'berline'], ['Tesla', 'Model Y', 'SUV'], ['Tesla', 'Model S', 'berline'],
  ['Toyota', 'Aygo', 'citadine'], ['Toyota', 'Aygo X', 'citadine'], ['Toyota', 'Yaris', 'citadine'], ['Toyota', 'Auris', 'compacte'], ['Toyota', 'Corolla', 'compacte'], ['Toyota', 'Prius', 'berline'], ['Toyota', 'Avensis', 'berline'], ['Toyota', 'C-HR', 'SUV'], ['Toyota', 'RAV4', 'SUV'],
  ['Volkswagen', 'Up!', 'citadine'], ['Volkswagen', 'Polo', 'citadine'], ['Volkswagen', 'Golf', 'compacte'], ['Volkswagen', 'Scirocco', 'sportive'], ['Volkswagen', 'Passat', 'berline'], ['Volkswagen', 'Touran', 'monospace'], ['Volkswagen', 'Tiguan', 'SUV'], ['Volkswagen', 'T-Roc', 'SUV'], ['Volkswagen', 'ID.3', 'compacte'], ['Volkswagen', 'ID.4', 'SUV'],
  ['Volvo', 'XC40', 'SUV'], ['Volvo', 'XC60', 'SUV']
].map(([make, model, body]) => ({ make, model, body, label: make + ' ' + model }));

const SPECS = {
  'Abarth 500e': ['Électrique', '155 ch', '17–18 kWh/100 km', '7,0 s', 'Citadine sportive électrique'],
  'Alfa Romeo Giulia': ['Essence · diesel', '160–520 ch', '4,8–10,1 L/100 km', '3,9–8,2 s', 'Berline sportive'],
  'Alfa Romeo Tonale': ['Hybride · hybride rechargeable', '130–280 ch', '1,4–6,0 L/100 km', '6,2–9,9 s', 'SUV compact'],
  'Audi A1': ['Essence', '95–207 ch', '5,2–6,8 L/100 km', '6,5–11,0 s', 'Citadine premium'],
  'Audi A3': ['Essence · diesel · hybride rechargeable', '116–400 ch', '1,1–8,3 L/100 km', '3,8–10,1 s', 'Compacte premium'],
  'Audi A4': ['Essence · diesel · micro-hybride', '150–450 ch', '4,7–9,5 L/100 km', '4,1–8,9 s', 'Berline / break premium'],
  'Audi TT': ['Essence', '197–400 ch', '6,8–9,2 L/100 km', '3,7–6,6 s', 'Coupé sportif'],
  'BMW Série 1': ['Essence · diesel', '116–306 ch', '4,5–7,8 L/100 km', '4,8–10,6 s', 'Compacte dynamique'],
  'BMW Série 3': ['Essence · diesel · hybride rechargeable', '150–530 ch', '0,8–10,5 L/100 km', '3,5–8,4 s', 'Berline / break premium'],
  'BMW M3': ['Essence biturbo', '480–530 ch', '9,8–10,2 L/100 km', '3,5–4,2 s', 'Berline haute performance'],
  'Citroën C3': ['Essence · diesel · électrique', '83–113 ch', '4,5–6,0 L/100 km', '10–15 s', 'Citadine polyvalente'],
  'Cupra Formentor': ['Essence · hybride rechargeable', '150–390 ch', '1,4–8,9 L/100 km', '4,2–8,9 s', 'SUV coupé sportif'],
  'Dacia Sandero': ['Essence · GPL', '65–110 ch', '5,2–6,8 L/100 km', '10,0–16,7 s', 'Citadine essentielle'],
  'Dacia Duster I (2010–2017)': ['Essence · diesel · GPL selon version', '85–125 ch env.', 'environ 4,7–7,5 L/100 km', 'environ 10–15 s', 'SUV compact · 4x2 ou 4x4'],
  'Dacia Duster II (2017–2024)': ['Essence · diesel · GPL selon version', '90–150 ch env.', 'environ 4,5–7,5 L/100 km', 'environ 9–15 s', 'SUV compact · 4x2 ou 4x4'],
  'Dacia Duster III (depuis 2024)': ['Essence · GPL · hybridation légère · hybride', '100–155 ch selon version', 'environ 5–6,5 L/100 km', 'selon moteur', 'SUV compact · 4x2 ou 4x4'],
  'Dacia Duster (génération à confirmer)': ['Essence · diesel · GPL ou hybride selon génération', '85–155 ch selon génération', 'environ 4,5–7,5 L/100 km selon moteur', 'environ 9–15 s selon version', 'SUV compact · génération à confirmer'],
  'Dacia Spring': ['Électrique', '45–65 ch', '13,5–14,5 kWh/100 km', '13,7–19,1 s', 'Citadine électrique'],
  'Fiat 500': ['Essence · micro-hybride · électrique', '69–118 ch', '4,6–5,4 L/100 km', '9,0–13,8 s', 'Citadine iconique'],
  'Ford Puma': ['Essence micro-hybride · électrique', '125–200 ch', '5,3–6,5 L/100 km', '6,7–9,8 s', 'SUV urbain'],
  'Ford Mustang': ['Essence V8 / EcoBoost', '317–453 ch', '9,0–12,5 L/100 km', '4,3–5,8 s', 'Coupé sportif mythique'],
  'Hyundai Ioniq 5': ['Électrique', '170–650 ch', '16–19 kWh/100 km', '3,4–8,5 s', 'SUV électrique'],
  'Kia EV6': ['Électrique', '170–585 ch', '16–20 kWh/100 km', '3,5–8,5 s', 'Crossover électrique'],
  'Mercedes-Benz Classe A': ['Essence · diesel · hybride rechargeable', '116–421 ch', '1,0–8,8 L/100 km', '3,9–10,5 s', 'Compacte premium'],
  'MINI Cooper': ['Essence · électrique', '136–218 ch', '5,5–6,8 L/100 km', '6,6–8,7 s', 'Citadine premium'],
  'Nissan Qashqai': ['Essence micro-hybride · e-POWER', '140–190 ch', '4,5–6,8 L/100 km', '7,9–10,2 s', 'SUV compact'],
  'Peugeot 208': ['Essence · diesel · électrique', '75–156 ch', '4,1–6,0 L/100 km', '8,2–13,2 s', 'Citadine polyvalente'],
  'Peugeot 308': ['Essence · diesel · hybride · électrique', '110–225 ch', '1,1–6,1 L/100 km', '7,5–10,5 s', 'Compacte'],
  'Peugeot 508': ['Essence · diesel · hybride rechargeable', '130–360 ch', '1,3–6,5 L/100 km', '5,2–10,0 s', 'Berline fastback'],
  'Peugeot RCZ': ['Essence · diesel', '156–270 ch', '5,3–7,3 L/100 km', '5,9–8,4 s', 'Coupé sportif'],
  'Peugeot 2008': ['Essence · diesel · électrique', '100–156 ch', '4,5–6,2 L/100 km', '8,3–11,8 s', 'SUV urbain'],
  'Peugeot 3008': ['Hybride · hybride rechargeable · électrique', '136–325 ch', '1,3–6,4 L/100 km', '6,0–10,2 s', 'SUV familial'],
  'Porsche 911': ['Essence flat-6', '385–650 ch', '9,4–12,0 L/100 km', '2,7–4,2 s', 'Coupé sportif de référence'],
  'Porsche Taycan': ['Électrique', '408–1034 ch', '17–21 kWh/100 km', '2,2–4,8 s', 'Berline sportive électrique'],
  'Renault Clio': ['Essence · hybride', '65–145 ch', '4,1–6,5 L/100 km', '8,3–17,1 s', 'Citadine polyvalente'],
  'Renault Clio (génération à confirmer)': ['Essence · hybride selon génération', '65–145 ch selon génération', 'environ 3,2–7,5 L/100 km selon moteur', 'environ 6,6–17 s selon version', 'Citadine polyvalente · génération à confirmer'],
  'Renault Clio IV (2012–2019)': ['Essence · diesel', '75–220 ch selon version', '3,2–7,5 L/100 km selon moteur', '6,6–15 s selon version', 'Citadine polyvalente · 5 portes ou break'],
  'Renault Clio V (depuis 2019)': ['Essence · GPL · hybride', '65–145 ch selon version', 'environ 4–6,5 L/100 km', 'environ 8–17 s', 'Citadine polyvalente'],
  'Renault Mégane': ['Essence · diesel · électrique E-Tech', '115–300 ch', '4,2–7,9 L/100 km', '5,7–10,6 s', 'Compacte / E-Tech'],
  'Renault Captur': ['Essence · GPL · hybride', '90–160 ch', '4,6–6,2 L/100 km', '8,5–13,3 s', 'SUV urbain'],
  'Renault Zoe': ['Électrique', '110–135 ch', '17,2 kWh/100 km', '9,5–11,4 s', 'Citadine électrique'],
  'Tesla Model 3': ['Électrique', '283–460 ch env.', '13–17 kWh/100 km', '3,1–6,1 s', 'Berline électrique'],
  'Tesla Model Y': ['Électrique', '295–514 ch env.', '14–18 kWh/100 km', '3,7–6,9 s', 'SUV électrique'],
  'Tesla Model S': ['Électrique', '670–1020 ch', '17–20 kWh/100 km', '2,1–3,2 s', 'Grande berline électrique'],
  'Toyota Yaris': ['Essence · hybride', '72–280 ch', '3,8–6,8 L/100 km', '5,5–14,9 s', 'Citadine'],
  'Toyota Corolla': ['Hybride', '140–196 ch', '4,4–5,1 L/100 km', '7,4–9,2 s', 'Compacte hybride'],
  'Toyota RAV4': ['Hybride · hybride rechargeable', '218–306 ch', '1,0–5,9 L/100 km', '6,0–8,4 s', 'SUV hybride'],
  'Volkswagen Polo': ['Essence', '80–207 ch', '5,1–6,9 L/100 km', '6,5–15,4 s', 'Citadine polyvalente'],
  'Volkswagen Golf': ['Essence · diesel · hybride rechargeable', '116–333 ch', '1,0–7,5 L/100 km', '4,6–10,2 s', 'Compacte'],
  'Volkswagen ID.3': ['Électrique', '170–326 ch', '15–17 kWh/100 km', '5,6–8,2 s', 'Compacte électrique'],
  'Volkswagen ID.4': ['Électrique', '170–340 ch', '16–18 kWh/100 km', '5,4–9,0 s', 'SUV électrique'],
  'Volkswagen Tiguan': ['Essence · diesel · hybride rechargeable', '130–272 ch', '1,5–7,5 L/100 km', '7,2–9,9 s', 'SUV polyvalent'],
  'Volvo XC40': ['Essence micro-hybride · électrique', '163–408 ch', '16–18 kWh/100 km', '4,8–9,4 s', 'SUV compact premium']
};

const BODY_DEFAULTS = {
  citadine: ['Essence · hybride selon version', '65–130 ch env.', '4,5–6,0 L/100 km', '9,5–15,0 s', 'Citadine'],
  compacte: ['Essence · diesel · hybride selon version', '110–200 ch env.', '4,5–6,8 L/100 km', '7,5–11,0 s', 'Compacte'],
  berline: ['Essence · diesel · hybride selon version', '130–300 ch env.', '4,8–7,8 L/100 km', '5,5–9,8 s', 'Berline'],
  SUV: ['Essence · hybride · diesel selon version', '130–250 ch env.', '5,0–7,5 L/100 km', '7,0–11,0 s', 'SUV / Crossover'],
  sportive: ['Essence · électrique haute performance', '250–500 ch env.', '7,5–11,5 L/100 km', '3,5–6,2 s', 'Coupé / Sportive'],
  break: ['Essence · GPL · hybride selon version', '100–160 ch env.', '5,0–6,8 L/100 km', '9,5–12,0 s', 'Break familial'],
  monospace: ['Essence · diesel selon version', '100–160 ch env.', '5,2–7,0 L/100 km', '9,8–13,0 s', 'Monospace familial']
};

function getSpecsForLabel(label, body = 'berline') {
  if (SPECS[label]) return SPECS[label];
  const baseLabel = (label || '').replace(/\s*\([^)]*\)/g, '').trim();
  if (SPECS[baseLabel]) return SPECS[baseLabel];
  return BODY_DEFAULTS[body] || BODY_DEFAULTS.berline;
}

function findCardByTitle(title) {
  const norm = safeModelKey(title);
  return CARS.find(c => safeModelKey(c.label) === norm)
    || CARS.find(c => norm.includes(safeModelKey(c.make)) && norm.includes(safeModelKey(c.model.replace(/\([^)]*\)/g, ''))))
    || null;
}

function isElectricOrHybrid(card, specs) {
  const fuel = (specs?.[0] || '').toLowerCase();
  return /électrique|hybride|e-power/.test(fuel) || /500e|spring|ioniq|ev6|leaf|zoe|model\s|taycan|id\.|prius/i.test(card.model);
}

/* =========================================================
   SMOOTH PANELS, MODALS & SCROLL REVEAL
   ========================================================= */
let lastPanelTrigger = null;
let closingTimer = null;

function openPanel(id, trigger, fromHistory = false) {
  const panel = $(id);
  if (!panel) return;
  clearTimeout(closingTimer);
  document.querySelectorAll('.panel-view').forEach(item => {
    item.classList.remove('panel-open', 'panel-closing');
  });
  panel.classList.add('panel-open');
  document.body.classList.add('panel-lock');
  if (!fromHistory) {
    const st = { panel: id };
    if (history.state && history.state.panel) history.replaceState(st, '', '#' + id);
    else history.pushState(st, '', '#' + id);
  }
  document.querySelectorAll('[data-open-panel]').forEach(el => {
    el.classList.toggle('is-current', el.dataset.openPanel === id);
    if (el.classList.contains('nav-action')) el.setAttribute('aria-current', el.dataset.openPanel === id ? 'page' : 'false');
  });
  lastPanelTrigger = trigger || lastPanelTrigger;
  panel.scrollTop = 0;

  if (id === 'garage') showGarage();
  if (id === 'leaderboard') renderLeaderboardView();

  panel.querySelector('[data-close-panel]')?.focus({ preventScroll: true });
}

function closePanels() {
  const openPanels = [...document.querySelectorAll('.panel-view.panel-open')];
  if (!openPanels.length) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish = () => {
    openPanels.forEach(item => item.classList.remove('panel-open', 'panel-closing'));
    document.body.classList.remove('panel-lock');
    document.querySelectorAll('[data-open-panel].is-current').forEach(el => { el.classList.remove('is-current'); el.setAttribute('aria-current', 'false'); });
    if (['#account', '#leaderboard', '#garage'].includes(location.hash)) {
      history.replaceState(null, '', location.pathname + location.search);
    }
    lastPanelTrigger?.focus({ preventScroll: true });
    lastPanelTrigger = null;
  };

  if (reduced) {
    finish();
    return;
  }

  openPanels.forEach(item => item.classList.add('panel-closing'));
  clearTimeout(closingTimer);
  closingTimer = setTimeout(finish, 180);
}

document.querySelectorAll('[data-open-panel]').forEach(el => {
  el.addEventListener('click', event => {
    event.preventDefault();
    openPanel(el.dataset.openPanel, el);
  });
});

function requestClose() {
  if (history.state && history.state.panel) history.back();
  else closePanels();
}

document.querySelectorAll('.panel-view [data-close-panel]').forEach(el => {
  el.addEventListener('click', event => {
    event.preventDefault();
    requestClose();
  });
});

$('accountNav')?.addEventListener('click', event => {
  event.preventDefault();
  openPanel('account', event.currentTarget);
});

document.querySelectorAll('[data-open-leaderboard-cat]').forEach(btn => {
  btn.addEventListener('click', () => {
    lbState.filter = btn.dataset.openLeaderboardCat || 'all';
    lbState.tab = 'catalog';
    syncLeaderboardControls();
    openPanel('leaderboard', btn);
  });
});

if (['#account', '#leaderboard', '#garage'].includes(location.hash)) {
  openPanel(location.hash.slice(1), null, true);
}

window.addEventListener('hashchange', () => {
  if (['#account', '#leaderboard', '#garage'].includes(location.hash)) {
    openPanel(location.hash.slice(1), null, true);
  }
});

/* Bouton Retour : ferme le panneau au lieu de quitter le site */
window.addEventListener('popstate', () => {
  if (!['#account', '#leaderboard', '#garage'].includes(location.hash) && document.body.classList.contains('panel-lock')) closePanels();
});

/* Le focus reste dans le panneau ouvert */
document.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const panel = document.querySelector('.panel-view.panel-open');
  if (!panel || (carDetailModal && !carDetailModal.hidden)) return;
  const items = [...panel.querySelectorAll('a[href], button:not([disabled]), input:not([hidden]), select, textarea, [tabindex="0"]')].filter(el => el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
});

/* Halo lumineux qui suit le curseur sur les boutons premium */
document.querySelectorAll('.btn-primary, .btn-secondary, .find-btn, .save-car-btn').forEach(el => {
  el.addEventListener('pointermove', event => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', (event.clientX - r.left) + 'px');
    el.style.setProperty('--my', (event.clientY - r.top) + 'px');
  });
});

/* About modal */
$('learnMoreOpen')?.addEventListener('click', () => {
  if (!aboutModal) return;
  aboutModal.hidden = false;
  $('learnMoreClose')?.focus();
});

function closeAbout() {
  if (aboutModal) aboutModal.hidden = true;
  $('learnMoreOpen')?.focus();
}

$('learnMoreClose')?.addEventListener('click', closeAbout);
aboutModal?.querySelectorAll('[data-close-about]').forEach(node => node.addEventListener('click', closeAbout));

/* Car Detail Modal */
let detailObjectUrls = [];
function closeCarDetail() {
  if (carDetailModal) carDetailModal.hidden = true;
  detailObjectUrls.forEach(URL.revokeObjectURL);
  detailObjectUrls = [];
}

$('carDetailClose')?.addEventListener('click', closeCarDetail);
carDetailModal?.querySelectorAll('[data-close-car-detail]').forEach(node => node.addEventListener('click', closeCarDetail));

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (carDetailModal && !carDetailModal.hidden) {
    closeCarDetail();
    return;
  }
  if (aboutModal && !aboutModal.hidden) {
    closeAbout();
    return;
  }
  if (document.body.classList.contains('panel-lock')) {
    requestClose();
  }
});

/* Scroll Reveal */
const revealEls = document.querySelectorAll('.reveal-section');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealEls.forEach(el => observer.observe(el));
} else {
  revealEls.forEach(el => el.classList.add('is-visible'));
}

/* =========================================================
   FIREBASE AUTH & CLASSEMENT STATE
   ========================================================= */
const lbState = {
  tab: 'community',
  filter: 'all',
  query: '',
  users: [],
  popular: [],
  loaded: false,
  error: false
};

function syncLeaderboardControls() {
  document.querySelectorAll('[data-lb-tab]').forEach(btn => {
    const active = btn.dataset.lbTab === lbState.tab;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('[data-lb-filter]').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.lbFilter === lbState.filter);
  });
  const commView = $('leaderboardCommunityView');
  const catView = $('leaderboardCatalogView');
  if (commView) commView.hidden = lbState.tab !== 'community';
  if (catView) catView.hidden = lbState.tab !== 'catalog';
}

document.querySelectorAll('[data-lb-tab]').forEach(btn => {
  btn.addEventListener('click', () => {
    lbState.tab = btn.dataset.lbTab;
    syncLeaderboardControls();
    renderLeaderboardView();
  });
});

document.querySelectorAll('[data-lb-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    lbState.filter = btn.dataset.lbFilter;
    syncLeaderboardControls();
    renderLeaderboardView();
  });
});

$('leaderboardSearch')?.addEventListener('input', event => {
  lbState.query = event.target.value.trim().toLowerCase();
  renderLeaderboardView();
});

function matchesCategoryFilter(card, specs, filter) {
  if (filter === 'all') return true;
  if (filter === 'other') return card.body === 'break' || card.body === 'monospace';
  if (filter === 'electric') return isElectricOrHybrid(card, specs);
  return card.body === filter;
}

function renderCatalogGrid() {
  const grid = $('catalogGrid');
  const countLabel = $('catalogCountLabel');
  if (!grid) return;

  const filtered = CARS.filter(card => {
    const specs = getSpecsForLabel(card.label, card.body);
    if (!matchesCategoryFilter(card, specs, lbState.filter)) return false;
    if (!lbState.query) return true;
    return card.label.toLowerCase().includes(lbState.query) || card.body.toLowerCase().includes(lbState.query) || specs[0].toLowerCase().includes(lbState.query);
  });

  if (countLabel) {
    countLabel.textContent = filtered.length + ' modèle' + (filtered.length > 1 ? 's' : '') + ' affiché' + (filtered.length > 1 ? 's' : '');
  }

  grid.replaceChildren();
  if (!filtered.length) {
    const empty = document.createElement('div');
    empty.className = 'ranking-empty';
    empty.textContent = 'Aucun modèle ne correspond à ce filtre.';
    grid.append(empty);
    return;
  }

  filtered.forEach(card => {
    const specs = getSpecsForLabel(card.label, card.body);
    const el = document.createElement('article');
    el.className = 'catalog-card';
    el.tabIndex = 0;

    const top = document.createElement('div');
    top.className = 'catalog-card-top';
    const titleBox = document.createElement('div');
    const small = document.createElement('small');
    small.textContent = card.make;
    const h3 = document.createElement('h3');
    h3.textContent = card.model;
    titleBox.append(small, h3);

    const cat = document.createElement('span');
    cat.className = 'ranking-cat-pill';
    cat.textContent = card.body;
    top.append(titleBox, cat);

    const specRow = document.createElement('div');
    specRow.className = 'ranking-car-specs';
    [specs[0], specs[1], specs[3]].filter(Boolean).forEach(val => {
      const chip = document.createElement('span');
      chip.textContent = val;
      specRow.append(chip);
    });

    el.append(top, specRow);
    el.addEventListener('click', () => openCatalogCarDetail(card, specs));
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openCatalogCarDetail(card, specs);
      }
    });
    grid.append(el);
  });
}

function renderLeaderboardView() {
  syncLeaderboardControls();
  if (lbState.tab === 'catalog') {
    renderCatalogGrid();
    return;
  }

  const popularList = $('popularLeaderboard');
  const userList = $('modelLeaderboard');

  if (popularList) {
    popularList.replaceChildren();
    const filteredPopular = lbState.popular.filter(entry => {
      const card = entry.card || { make: '', model: entry.label, body: 'berline', label: entry.label };
      const specs = entry.specs;
      if (!matchesCategoryFilter(card, specs, lbState.filter)) return false;
      if (!lbState.query) return true;
      return entry.label.toLowerCase().includes(lbState.query) || card.body.toLowerCase().includes(lbState.query);
    });

    if (!filteredPopular.length) {
      const li = document.createElement('li');
      li.className = 'ranking-empty';
      li.textContent = lbState.error
        ? 'Classement en attente de configuration.'
        : (lbState.popular.length ? 'Aucun modèle classé ne correspond à ce filtre.' : 'Aucun modèle enregistré pour le moment.');
      popularList.append(li);
    } else {
      const maxCount = Math.max(...filteredPopular.map(x => x.count), 1);
      filteredPopular.slice(0, 10).forEach((entry, index) => {
        const li = document.createElement('li');
        li.className = 'ranking-car-card' + (index < 3 ? ' is-podium' : '');
        li.tabIndex = 0;

        const top = document.createElement('div');
        top.className = 'ranking-car-top';

        const rank = document.createElement('b');
        rank.className = 'ranking-rank';
        rank.textContent = String(index + 1).padStart(2, '0');

        const meta = document.createElement('div');
        meta.className = 'ranking-car-meta';
        const strong = document.createElement('strong');
        strong.textContent = entry.label;
        const small = document.createElement('small');
        small.textContent = entry.specs[4] || entry.card?.body || 'Automobile';
        meta.append(strong, small);

        const cat = document.createElement('span');
        cat.className = 'ranking-cat-pill';
        cat.textContent = entry.card?.body || 'Modèle';

        top.append(rank, meta, cat);

        const specRow = document.createElement('div');
        specRow.className = 'ranking-car-specs';
        [entry.specs[0], entry.specs[1], entry.specs[3]].filter(Boolean).forEach(val => {
          const chip = document.createElement('span');
          chip.textContent = val;
          specRow.append(chip);
        });

        const barWrap = document.createElement('div');
        barWrap.className = 'ranking-bar-wrap';
        const track = document.createElement('div');
        track.className = 'ranking-bar-track';
        const bar = document.createElement('div');
        bar.className = 'ranking-bar';
        bar.style.width = Math.max(12, Math.round((entry.count / maxCount) * 100)) + '%';
        track.append(bar);
        const countLabel = document.createElement('strong');
        countLabel.textContent = entry.count + ' personne' + (entry.count > 1 ? 's' : '');
        barWrap.append(track, countLabel);

        li.append(top, specRow, barWrap);
        li.addEventListener('click', () => {
          openCatalogCarDetail(entry.card || { make: '', model: entry.label, body: 'Modèle', label: entry.label }, entry.specs, countLabel.textContent);
        });
        li.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            li.click();
          }
        });
        popularList.append(li);
      });
    }
  }

  if (userList) {
    userList.replaceChildren();
    const filteredUsers = lbState.users.filter(u => !lbState.query || u.pseudo.toLowerCase().includes(lbState.query));
    if (!filteredUsers.length) {
      const li = document.createElement('li');
      li.className = 'ranking-empty';
      li.textContent = lbState.error
        ? 'Classement en attente de configuration.'
        : (lbState.users.length ? 'Aucun pseudo ne correspond à cette recherche.' : 'Aucun compte classé pour le moment.');
      userList.append(li);
    } else {
      filteredUsers.slice(0, 10).forEach((u, index) => {
        const li = document.createElement('li');
        li.className = 'ranking-user-row' + (index < 3 ? ' is-podium' : '');

        const rank = document.createElement('b');
        rank.className = 'ranking-rank';
        rank.textContent = String(index + 1).padStart(2, '0');

        const avatar = document.createElement('span');
        avatar.className = 'ranking-avatar';
        avatar.textContent = (u.pseudo[0] || 'A').toUpperCase();

        const name = document.createElement('span');
        name.className = 'ranking-user-name';
        name.textContent = u.pseudo;

        const score = document.createElement('strong');
        score.className = 'ranking-user-score';
        score.textContent = u.count + ' modèle' + (u.count > 1 ? 's' : '');

        li.append(rank, avatar, name, score);
        userList.append(li);
      });
    }
  }
}

async function loadLeaderboards() {
  try {
    const snapshot = await get(ref(firebaseDb, 'profiles'));
    const profiles = snapshot.val() || {};
    const modelCounts = {};

    const users = Object.values(profiles)
      .filter(p => p && typeof p.pseudo === 'string')
      .map(p => {
        const models = p.models && typeof p.models === 'object' ? Object.keys(p.models) : [];
        for (const key of models) {
          const title = p.models[key]?.title || key;
          modelCounts[title] = (modelCounts[title] || 0) + 1;
        }
        return { pseudo: p.pseudo, count: models.length };
      })
      .sort((a, b) => b.count - a.count || a.pseudo.localeCompare(b.pseudo));

    const popular = Object.entries(modelCounts)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([label, count]) => {
        const card = findCardByTitle(label);
        const specs = getSpecsForLabel(card ? card.label : label, card?.body || 'berline');
        return { label, count, card, specs };
      });

    lbState.users = users;
    lbState.popular = popular;
    lbState.loaded = true;
    lbState.error = false;

    const badge = $('rankingCountBadge');
    if (badge) {
      badge.textContent = popular.length ? popular.length + ' MODÈLE' + (popular.length > 1 ? 'S' : '') : 'CLASSEMENT';
    }
  } catch (error) {
    console.warn('Classement indisponible', error);
    lbState.users = [];
    lbState.popular = [];
    lbState.error = true;
  }
  renderLeaderboardView();
}

onAuthStateChanged(firebaseAuth, user => {
  activeUser = user || null;
  if (!user) {
    setAccountStatus('Connexion anonyme indisponible. Réessaie quand tu es en ligne.', true);
    return;
  }
  profileReady = get(ref(firebaseDb, 'profiles/' + user.uid))
    .then(snapshot => {
      const profile = snapshot.val();
      if (profile?.pseudo) {
        $('nicknameInput').value = profile.pseudo;
        updateAccountNav(profile.pseudo);
        setAccountStatus('Connecté sous le pseudo ' + profile.pseudo + '.');
      } else {
        updateAccountNav('');
        setAccountStatus('Choisis un pseudo pour participer au classement.');
      }
      loadLeaderboards();
      return profile || null;
    })
    .catch(error => {
      console.warn('Lecture du profil refusée', error);
      setAccountStatus('Connexion prête. Configure les règles de la base pour utiliser le classement.', true);
      return null;
    });
});

signInAnonymously(firebaseAuth).catch(error => {
  console.error(error);
  setAccountStatus('Connexion anonyme indisponible sur ce site. Vérifie les domaines autorisés.', true);
});

$('accountForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const inputEl = $('nicknameInput');
  const pseudo = inputEl.value.trim().replace(/\s+/g, ' ');
  if (pseudo.length < 3 || pseudo.length > 20) {
    setAccountStatus('Choisis un pseudo de 3 à 20 caractères.', true);
    return;
  }
  if (!activeUser) {
    setAccountStatus('La connexion se prépare. Réessaie dans un instant.', true);
    return;
  }
  const btn = $('nicknameSave');
  btn.disabled = true;
  try {
    const prior = (await profileReady) || {};
    const next = { ...prior, pseudo, updatedAt: Date.now() };
    await update(ref(firebaseDb, 'profiles/' + activeUser.uid), { pseudo, updatedAt: next.updatedAt });
    profileReady = Promise.resolve(next);
    updateAccountNav(pseudo);
    setAccountStatus('Bienvenue, ' + pseudo + '.');
    notice('Compte enregistré.');
    loadLeaderboards();
  } catch (error) {
    console.error(error);
    setAccountStatus('Impossible d’enregistrer le pseudo. La base doit autoriser ton compte.', true);
  } finally {
    btn.disabled = false;
  }
});

async function recordRankedModel(result) {
  if (!activeUser || !result || !result.make || !result.model || result.model === 'Photos enregistrées') return;
  const profile = (await profileReady) || {};
  if (!profile.pseudo) return;
  const key = safeModelKey(result.make + '_' + result.model);
  if (!key) return;
  const transaction = await runTransaction(ref(firebaseDb, 'profiles/' + activeUser.uid + '/models'), current => ({
    ...current,
    [key]: { title: result.make + ' ' + result.model, addedAt: Date.now() }
  }));
  const latest = (await profileReady) || {};
  profileReady = Promise.resolve({ ...latest, models: transaction.snapshot.val() || {} });
  await profileReady;
  await loadLeaderboards();
}

loadLeaderboards();

/* =========================================================
   PHOTO SELECTION, OCR BADGE & VISUAL AI RECOGNITION
   ========================================================= */
const input = $('photoInput');
const drop = $('photoDrop');
const preview = $('photoPreview');
const button = $('analyzeBtn');

let selectedFiles = [];
let previewUrl = null;
let photoObjectUrls = [];
let classifierPromise = null;
let ocrPromise = null;
let lastResult = null;
let pendingSavedId = null;

function setImageBadgeCount(count) {
  const badge = $('imageBadge');
  if (!badge) return;
  badge.replaceChildren();
  const text = document.createTextNode(count + ' PHOTO' + (count > 1 ? 'S' : '') + ' PRÊTE' + (count > 1 ? 'S' : '') + ' ');
  const check = document.createElement('i');
  check.textContent = '✓';
  badge.append(text, check);
}

function renderPhotoSelection() {
  photoObjectUrls.forEach(URL.revokeObjectURL);
  photoObjectUrls = [];
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;

  const gallery = $('photoGallery');
  gallery.replaceChildren();

  if (!selectedFiles.length) {
    preview.removeAttribute('src');
    preview.hidden = true;
    $('photoEmpty').hidden = false;
    $('imageBadge').hidden = true;
    $('addMorePhotos').hidden = true;
    gallery.hidden = true;
    button.disabled = true;
    button.innerHTML = 'IDENTIFIER CETTE VOITURE <span>↗</span>';
    $('saveCarBtn').disabled = true;
    $('saveCarBtn').innerHTML = 'ENREGISTRER CETTE PHOTO <span>＋</span>';
    return;
  }

  previewUrl = URL.createObjectURL(selectedFiles[0]);
  preview.src = previewUrl;
  preview.hidden = false;
  $('photoEmpty').hidden = true;
  $('imageBadge').hidden = false;
  $('addMorePhotos').hidden = false;
  setImageBadgeCount(selectedFiles.length);

  selectedFiles.forEach((file, index) => {
    const item = document.createElement('div');
    item.className = 'photo-thumb';
    const image = document.createElement('img');
    image.alt = 'Photo ' + (index + 1);
    image.src = URL.createObjectURL(file);
    photoObjectUrls.push(image.src);

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Retirer la photo ' + (index + 1));
    remove.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      selectedFiles.splice(index, 1);
      lastResult = null;
      pendingSavedId = null;
      renderPhotoSelection();
    });

    item.append(image, remove);
    gallery.append(item);
  });

  gallery.hidden = false;
  button.disabled = false;
  button.innerHTML = 'ANALYSER ' + selectedFiles.length + ' PHOTO' + (selectedFiles.length > 1 ? 'S' : '') + ' <span>↗</span>';
  $('saveCarBtn').disabled = false;
  $('saveCarBtn').innerHTML = 'ENREGISTRER ' + (selectedFiles.length > 1 ? 'CES PHOTOS' : 'CETTE PHOTO') + ' <span>＋</span>';
  pendingSavedId = null;
  lastResult = null;
  $('errorBox').hidden = true;
  $('results').hidden = true;
}

function addPhotos(files) {
  const incoming = Array.from(files || []);
  if (!incoming.length) return;
  let added = 0;
  for (const file of incoming) {
    if (file.type && !file.type.startsWith('image/')) continue;
    if (file.size > 15 * 1024 * 1024) {
      notice('Chaque photo doit faire moins de 15 Mo.');
      continue;
    }
    if (selectedFiles.length >= 5) {
      notice('Maximum 5 photos pour une voiture.');
      break;
    }
    selectedFiles.push(file);
    added++;
  }
  if (!added) {
    notice('Choisis des photos depuis ta galerie ou ton appareil.');
    return;
  }
  renderPhotoSelection();
  notice(selectedFiles.length + ' photo' + (selectedFiles.length > 1 ? 's' : '') + ' prête' + (selectedFiles.length > 1 ? 's' : '') + ' à analyser.');
}

input.addEventListener('change', () => {
  addPhotos(input.files);
  input.value = '';
});

['dragenter', 'dragover'].forEach(n => drop.addEventListener(n, e => {
  e.preventDefault();
  drop.classList.add('drag');
}));

['dragleave', 'drop'].forEach(n => drop.addEventListener(n, e => {
  e.preventDefault();
  drop.classList.remove('drag');
}));

drop.addEventListener('drop', e => addPhotos(e.dataTransfer.files));

function setProgress(info) {
  const status = $('progressText');
  if (!status) return;
  if (info.status === 'initiate') status.textContent = 'Préparation du modèle d’analyse…';
  else if (info.status === 'progress') {
    const pct = Number.isFinite(info.progress) ? Math.round(info.progress) : null;
    status.textContent = pct === null ? 'Téléchargement du modèle d’IA…' : 'Téléchargement du modèle d’IA… ' + pct + '%';
  }
  else if (info.status === 'done') status.textContent = 'Modèle prêt · analyse locale de la photo…';
  else if (info.status === 'ready') status.textContent = 'Modèle chargé · comparaison en cours…';
}

async function getClassifier() {
  if (!classifierPromise) {
    classifierPromise = (async function () {
      const lib = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
      lib.env.allowLocalModels = false;
      lib.env.useBrowserCache = true;
      if (lib.env.backends?.onnx?.wasm) lib.env.backends.onnx.wasm.numThreads = 1;
      return await lib.pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', { progress_callback: setProgress });
    })();
    classifierPromise.catch(() => { classifierPromise = null; });
  }
  return classifierPromise;
}

async function getOCR() {
  if (!ocrPromise) {
    ocrPromise = (async function () {
      const lib = await import('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/+esm');
      return await lib.createWorker('eng', 1, {
        logger: info => {
          if (info.status === 'recognizing text') $('progressText').textContent = 'Lecture des badges sur les photos…';
        }
      });
    })();
    ocrPromise.catch(() => { ocrPromise = null; });
  }
  return ocrPromise;
}

function normalizeText(value) {
  return (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
}

function closeBadgeRead(read, known) {
  if (read === known) return true;
  if (read.length < 4 || known.length < 4 || Math.abs(read.length - known.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < read.length && j < known.length) {
    if (read[i] === known[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (read.length > known.length) i++;
    else if (known.length > read.length) j++;
    else { i++; j++; }
  }
  return edits + (i < read.length || j < known.length ? 1 : 0) <= 1;
}

function withTimeout(promise, milliseconds, message) {
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(message)), milliseconds))]);
}

function identifyFromBadge(tokens) {
  const words = [...tokens];
  const has = value => words.includes(value);
  const generation = has('IV') || (has('4') && has('CLIO')) ? 'IV' : has('III') ? 'III' : has('II') ? 'II' : has('V') ? 'V' : has('I') ? 'I' : null;
  if (has('DUSTER')) {
    return {
      make: 'Dacia',
      model: 'Duster' + (generation ? ' ' + generation : ' (génération à confirmer)'),
      body: 'SUV',
      key: generation === 'I' ? 'Dacia Duster I (2010–2017)' : generation === 'II' ? 'Dacia Duster II (2017–2024)' : generation === 'III' ? 'Dacia Duster III (depuis 2024)' : 'Dacia Duster (génération à confirmer)'
    };
  }
  if (has('CLIO')) {
    return {
      make: 'Renault',
      model: 'Clio' + (generation ? ' ' + generation : ' (génération à confirmer)'),
      body: 'citadine',
      key: generation === 'IV' ? 'Renault Clio IV (2012–2019)' : generation === 'V' ? 'Renault Clio V (depuis 2019)' : 'Renault Clio (génération à confirmer)'
    };
  }
  const matches = CARS.filter(card => {
    const model = normalizeText(card.model.replace(/\([^)]*\)/g, '')).split(' ').filter(x => x.length >= 2);
    return model.length > 0 && model.some(token => has(token));
  });
  if (matches.length === 1) return { make: matches[0].make, model: matches[0].model, body: matches[0].body, key: matches[0].label };
  return null;
}

function makeResult(card, score, alternatives, extra = {}) {
  const s = getSpecsForLabel(card.label, card.body);
  return {
    make: card.make,
    model: card.model,
    bodyCategory: card.body,
    similarity: Math.round(score * 100),
    body: s[4] || card.body || null,
    fuel: s[0] || null,
    power: s[1] || null,
    consumption: s[2] || null,
    acceleration: s[3] || null,
    alternatives,
    ...extra
  };
}

function render(result) {
  lastResult = result;
  const saveButton = $('saveCarBtn');
  saveButton.disabled = Boolean(pendingSavedId);
  if (pendingSavedId) saveButton.innerHTML = 'PHOTO ENREGISTRÉE <span>✓</span>';

  $('resultName').textContent = result.make + ' ' + result.model;
  $('resultSub').textContent = 'Analyse croisée de ' + selectedFiles.length + ' photo' + (selectedFiles.length > 1 ? 's' : '') + (result.recognizedWords ? ' · badge ou texte repéré' : '');
  $('confidence').className = 'confidence ' + (result.similarity >= 25 ? 'high' : result.similarity >= 15 ? '' : 'low');
  $('confidence').textContent = result.identificationMethod === 'badge' ? 'NOM REPÉRÉ SUR LE BADGE' : 'CORRESPONDANCE VISUELLE · ' + result.similarity + '%';

  $('ocrResult').hidden = !result.recognizedWords;
  $('ocrText').textContent = result.recognizedWords || '';
  $('ocrMatchNote').textContent = result.badgeMatched ? 'Le texte lu a renforcé les modèles correspondants.' : '';

  const specs = [
    ['TYPE', result.body],
    ['MOTORISATION', result.fuel],
    ['PUISSANCE', result.power],
    ['CONSOMMATION', result.consumption]
  ];
  const specGrid = $('specGrid');
  specGrid.replaceChildren();
  specs.filter(([, value]) => value).forEach(([a, b]) => {
    const div = document.createElement('div');
    div.className = 'spec';
    const small = document.createElement('small');
    small.textContent = a;
    const strong = document.createElement('strong');
    strong.textContent = b;
    div.append(small, strong);
    specGrid.append(div);
  });

  $('aboutText').textContent = result.identificationMethod === 'badge'
    ? 'Le nom du modèle a été lu sur le badge visible.'
    : result.similarity < 15
      ? 'La photo ressemble à ce modèle parmi les possibilités comparées.'
      : 'La silhouette et les détails visibles correspondent à ce modèle.';

  const tagRow = $('tagRow');
  tagRow.replaceChildren();
  result.alternatives.forEach(x => {
    const span = document.createElement('span');
    span.textContent = x.card.make + ' ' + x.card.model + ' · ' + Math.round(x.score * 100) + '%';
    tagRow.append(span);
  });

  const rows = [
    ['Puissance', result.power],
    ['0–100 km/h', result.acceleration],
    ['Motorisation', result.fuel],
    ['Carrosserie', result.body]
  ];
  const perfRows = $('performanceRows');
  perfRows.replaceChildren();
  rows.filter(([, value]) => value).forEach(([a, b]) => {
    const div = document.createElement('div');
    div.className = 'perf-row';
    const span = document.createElement('span');
    span.textContent = a;
    const strong = document.createElement('strong');
    strong.textContent = b;
    div.append(span, strong);
    perfRows.append(div);
  });

  $('performanceCard').hidden = !rows.some(([, value]) => value);
  $('alternativesCard').hidden = !result.alternatives.length;
  $('knowText').textContent = result.identificationMethod === 'badge'
    ? 'Le nom du modèle provient du badge lu sur la photo. Les caractéristiques affichées décrivent la gamme et peuvent varier selon la motorisation et la finition.'
    : 'Les caractéristiques affichées décrivent la gamme proposée à partir de la comparaison des photos.';

  if (pendingSavedId) refreshSavedResult(pendingSavedId, result);
  $('results').hidden = false;
  $('results').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

function fail(message) {
  $('errorBox').textContent = message;
  $('errorBox').hidden = false;
  $('errorBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

button.addEventListener('click', async function () {
  if (!selectedFiles.length) return;
  let analysisSucceeded = false;
  button.disabled = true;
  $('errorBox').hidden = true;
  $('results').hidden = true;
  $('loading').hidden = false;

  if (location.protocol === 'file:') {
    $('loading').hidden = true;
    button.disabled = false;
    fail('La photo fonctionne dans cet aperçu. Pour lancer la reconnaissance IA, ouvre le site avec son lien publié en HTTPS ou un serveur local.');
    return;
  }

  button.innerHTML = 'ANALYSE EN COURS <span>◌</span>';
  $('progressText').textContent = 'Démarrage du modèle d’analyse…';

  try {
    let ocrWorker = null;
    try {
      ocrWorker = await withTimeout(getOCR(), 45000, 'La lecture des badges a pris trop de temps.');
    } catch (ocrError) {
      console.warn('Lecture des badges indisponible', ocrError);
    }

    const files = [...selectedFiles];
    const knownWords = new Set();
    for (const card of CARS) {
      for (const word of normalizeText(card.make + ' ' + card.model.replace(/\([^)]*\)/g, '')).split(' ')) {
        if (word.length >= 2) knownWords.add(word);
      }
    }
    ['4', 'IV', 'III', 'II', 'I', 'V'].forEach(t => knownWords.add(t));

    const recognizedWords = new Set();
    for (let index = 0; index < files.length; index++) {
      if (!ocrWorker) break;
      try {
        $('progressText').textContent = 'Lecture des badges sur la photo ' + (index + 1) + ' sur ' + files.length + '…';
        const textResult = await withTimeout(ocrWorker.recognize(files[index]), 25000, 'Lecture du badge trop longue.');
        for (const raw of normalizeText(textResult.data.text).split(' ')) {
          if (!raw) continue;
          if (knownWords.has(raw)) {
            recognizedWords.add(raw);
            continue;
          }
          const wordInfo = (textResult.data.words || []).find(item => normalizeText(item.text) === raw);
          if (raw.length >= 4 && (!wordInfo || wordInfo.confidence >= 55)) {
            const near = [...knownWords].find(known => closeBadgeRead(raw, known));
            if (near) recognizedWords.add(near);
          }
        }
      } catch (ocrError) {
        console.warn('Lecture de cette photo impossible', ocrError);
      }
    }

    const badge = identifyFromBadge(recognizedWords);
    if (badge) {
      const card = { make: badge.make, model: badge.model, label: badge.key, body: badge.body };
      const result = makeResult(card, 0.92, [], {
        recognizedWords: [...recognizedWords].join(' · '),
        badgeMatched: true,
        identificationMethod: 'badge'
      });
      analysisSucceeded = true;
      render(result);
      return;
    }

    $('progressText').textContent = 'Premier téléchargement du modèle visuel (une seule fois sur cet appareil)…';
    const model = await Promise.race([
      getClassifier(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Le téléchargement du modèle prend trop de temps. Réessaie avec le Wi-Fi.')), 120000))
    ]);

    const lib = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
    const candidates = CARS.map(card => ({ card, label: 'A photo of a ' + card.label }));
    const candidateByLabel = new Map(candidates.map(item => [item.label, item.card]));
    const bodyCandidates = [
      { body: 'citadine', label: 'A photo of a small city hatchback car' },
      { body: 'compacte', label: 'A photo of a compact hatchback car' },
      { body: 'berline', label: 'A photo of a sedan car' },
      { body: 'break', label: 'A photo of a station wagon estate car' },
      { body: 'monospace', label: 'A photo of a minivan MPV' },
      { body: 'SUV', label: 'A photo of an SUV crossover' },
      { body: 'sportive', label: 'A photo of a sports coupe' }
    ];
    const bodyByLabel = new Map(bodyCandidates.map(item => [item.label, item.body]));
    const labels = [...candidates.map(item => item.label), ...bodyCandidates.map(item => item.label)];
    const scoreSums = new Map(CARS.map(card => [card.label, 0]));
    const bodyScores = new Map(bodyCandidates.map(item => [item.body, 0]));
    const imageFiles = files.length > 3 ? [files[0], files[Math.floor((files.length - 1) / 2)], files[files.length - 1]] : files;

    for (let index = 0; index < imageFiles.length; index++) {
      $('progressText').textContent = 'Comparaison de la photo ' + (index + 1) + ' sur ' + imageFiles.length + '…';
      const image = await lib.RawImage.read(imageFiles[index]);
      const raw = await withTimeout(
        model(image, labels, { top_k: labels.length, hypothesis_template: '{}' }),
        60000,
        'La comparaison visuelle a pris trop de temps. Essaie une photo avec un badge bien lisible.'
      );
      for (const item of (Array.isArray(raw) ? raw : [])) {
        const card = candidateByLabel.get(item.label);
        const body = bodyByLabel.get(item.label);
        if (card) scoreSums.set(card.label, scoreSums.get(card.label) + item.score);
        if (body) bodyScores.set(body, Math.max(bodyScores.get(body) || 0, item.score));
      }
    }

    const mostLikelyBody = [...bodyScores].sort((a, b) => b[1] - a[1])[0]?.[0];
    const tokens = recognizedWords;
    const ranked = CARS.map(card => {
      const baseTokens = normalizeText(card.model.replace(/\([^)]*\)/g, '')).split(' ').filter(word => word.length >= 2 && !/^(I|II|III|IV|V|1|2|3|4|5)$/.test(word));
      const baseHit = baseTokens.some(word => tokens.has(word));
      const makeHit = normalizeText(card.make).split(' ').some(word => word.length >= 3 && tokens.has(word));
      const generation = (card.model.match(/\b(IV|III|II|V|I)\b/) || [])[0];
      const generationHit = generation && (tokens.has(generation) || (generation === 'IV' && tokens.has('4')));
      const boost = baseHit ? (0.2 + (makeHit ? 0.12 : 0) + (generationHit ? 0.12 : 0)) : 0;
      const visual = (scoreSums.get(card.label) || 0) / imageFiles.length;
      return { card, score: Math.min(0.98, visual + boost), boost };
    }).sort((a, b) => b.score - a.score);

    const sameBody = ranked.filter(item => item.card.body === mostLikelyBody);
    const alternatives = (sameBody.length ? sameBody : ranked).slice(0, 3);
    if (!alternatives.length) throw new Error('Aucun modèle correspondant trouvé. Essaie avec une photo plus nette.');

    analysisSucceeded = true;
    render(makeResult(
      alternatives[0].card,
      alternatives[0].score,
      alternatives.slice(1).map(({ card, score }) => ({ card, score })),
      {
        recognizedWords: [...recognizedWords].join(' · '),
        badgeMatched: Boolean(alternatives[0].boost),
        identificationMethod: 'visual'
      }
    ));
  } catch (err) {
    console.error(err);
    const message = /fetch|network|load|wasm|onnx|model/i.test(err.message || '')
      ? 'Le modèle gratuit n’a pas pu se télécharger. Vérifie la connexion Wi-Fi puis réessaie.'
      : (err.message || 'Analyse impossible sur cet appareil.');
    fail(message);
  } finally {
    $('loading').hidden = true;
    button.disabled = false;
    button.innerHTML = (analysisSucceeded ? 'RELANCER L’ANALYSE' : 'RÉESSAYER') + (selectedFiles.length > 1 ? ' CES PHOTOS' : ' CETTE PHOTO') + ' <span>↗</span>';
  }
});

$('resetBtn').addEventListener('click', function () {
  $('results').hidden = true;
  $('errorBox').hidden = true;
  input.value = '';
  selectedFiles = [];
  lastResult = null;
  pendingSavedId = null;
  renderPhotoSelection();
  $('ocrResult').hidden = true;
  $('recognition').scrollIntoView({ behavior: 'smooth' });
});

/* =========================================================
   GARAGE / VOTRE COLLECTION (INDEXEDDB)
   ========================================================= */
const GARAGE_DB = 'redline-garage';
let garageObjectUrls = [];

const garageState = {
  cars: [],
  filter: 'all',
  query: '',
  sort: 'newest'
};

function openGarageDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Local storage is unavailable.'));
      return;
    }
    const request = indexedDB.open(GARAGE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('cars')) {
        request.result.createObjectStore('cars', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function garageAction(mode, action) {
  const db = await openGarageDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('cars', mode);
    const store = tx.objectStore('cars');
    const req = action(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

function updateGarageBadges(cars) {
  const total = cars.length;
  const navCount = $('navGarageCount');
  if (navCount) navCount.textContent = String(total);

  const shortcutPill = $('collectionCountBadge');
  if (shortcutPill) shortcutPill.textContent = total + ' véhicule' + (total > 1 ? 's' : '');

  const statTotal = $('statTotalCars');
  const statUnique = $('statUniqueModels');
  const statFav = $('statFavoriteCars');
  const statAnalyzed = $('statAnalyzedCars');

  if (statTotal) statTotal.textContent = String(total);
  if (statUnique) {
    const unique = new Set(cars.filter(c => c.make && c.make !== 'Voiture à identifier').map(c => c.make + ' ' + c.model));
    statUnique.textContent = String(unique.size);
  }
  if (statFav) statFav.textContent = String(cars.filter(c => Boolean(c.favorite)).length);
  if (statAnalyzed) statAnalyzed.textContent = String(cars.filter(c => c.similarity > 0).length);
}

function getCarBodyCategory(car) {
  if (car.bodyCategory) return car.bodyCategory;
  const matched = findCardByTitle((car.make || '') + ' ' + (car.model || ''));
  if (matched) return matched.body;
  const text = (car.body || '').toLowerCase();
  if (text.includes('suv')) return 'SUV';
  if (text.includes('sport') || text.includes('coupé')) return 'sportive';
  if (text.includes('citadine')) return 'citadine';
  if (text.includes('compact')) return 'compacte';
  if (text.includes('berline')) return 'berline';
  return 'autre';
}

function openCatalogCarDetail(card, specs, extraStat = '') {
  if (!carDetailModal) return;
  detailObjectUrls.forEach(URL.revokeObjectURL);
  detailObjectUrls = [];

  const img = $('carDetailMainImg');
  const body = card.body || 'berline';
  img.src = body === 'SUV' ? 'assets/showcase-suv.jpg' : body === 'sportive' ? 'assets/hero-gt.jpg' : 'assets/showcase-fastback.jpg';
  img.alt = card.label || card.model;

  $('carDetailThumbs').replaceChildren();
  $('carDetailEyebrow').textContent = 'FICHE CATALOGUE AUTOSCOPE';
  $('carDetailTitle').textContent = card.make ? card.make + ' ' + card.model : card.model;
  $('carDetailSub').textContent = (specs[4] || body) + (extraStat ? ' · Repérée par ' + extraStat : '');

  const specList = $('carDetailSpecs');
  specList.replaceChildren();
  [
    ['CARROSSERIE', specs[4] || body],
    ['MOTORISATION', specs[0]],
    ['PUISSANCE', specs[1]],
    ['CONSOMMATION', specs[2]],
    ['0–100 KM/H', specs[3]]
  ].filter(([, v]) => v).forEach(([k, v]) => {
    const box = document.createElement('div');
    box.className = 'car-detail-spec';
    const small = document.createElement('small');
    small.textContent = k;
    const strong = document.createElement('strong');
    strong.textContent = v;
    box.append(small, strong);
    specList.append(box);
  });

  $('carDetailNoteBox').hidden = true;
  const actions = $('carDetailActions');
  actions.replaceChildren();

  const analyzeCta = document.createElement('a');
  analyzeCta.href = '#recognition';
  analyzeCta.className = 'cta btn-primary';
  analyzeCta.innerHTML = '<span>ANALYSER UN EXEMPLAIRE</span><i>↗</i>';
  analyzeCta.addEventListener('click', () => {
    closeCarDetail();
    closePanels();
  });
  actions.append(analyzeCta);

  carDetailModal.hidden = false;
  $('carDetailClose')?.focus();
}

function openSavedCarDetail(car) {
  if (!carDetailModal) return;
  detailObjectUrls.forEach(URL.revokeObjectURL);
  detailObjectUrls = [];

  const photos = (car.photos && car.photos.length ? car.photos : [car.photo]).filter(Boolean);
  const img = $('carDetailMainImg');
  const thumbs = $('carDetailThumbs');
  thumbs.replaceChildren();

  photos.forEach((blob, idx) => {
    const url = URL.createObjectURL(blob);
    detailObjectUrls.push(url);
    if (idx === 0) {
      img.src = url;
      img.alt = 'Photo de ' + car.make + ' ' + car.model;
    }
    if (photos.length > 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'car-detail-thumb' + (idx === 0 ? ' is-active' : '');
      const tImg = document.createElement('img');
      tImg.src = url;
      tImg.alt = 'Vue ' + (idx + 1);
      btn.append(tImg);
      btn.addEventListener('click', () => {
        img.src = url;
        thumbs.querySelectorAll('.car-detail-thumb').forEach(b => b.classList.remove('is-active'));
        btn.classList.add('is-active');
      });
      thumbs.append(btn);
    }
  });

  $('carDetailEyebrow').textContent = car.similarity ? 'CORRESPONDANCE · ' + car.similarity + '%' : 'PHOTO ENREGISTRÉE';
  $('carDetailTitle').textContent = car.make + ' ' + car.model;
  $('carDetailSub').textContent = photos.length + ' photo(s) · Enregistrée le ' + new Date(car.savedAt).toLocaleDateString('fr-FR');

  const specList = $('carDetailSpecs');
  specList.replaceChildren();
  [
    ['TYPE', car.body],
    ['MOTORISATION', car.fuel],
    ['PUISSANCE', car.power],
    ['CONSOMMATION', car.consumption],
    ['0–100 KM/H', car.acceleration]
  ].filter(([, v]) => v && v !== '—').forEach(([k, v]) => {
    const box = document.createElement('div');
    box.className = 'car-detail-spec';
    const small = document.createElement('small');
    small.textContent = k;
    const strong = document.createElement('strong');
    strong.textContent = v;
    box.append(small, strong);
    specList.append(box);
  });

  const noteBox = $('carDetailNoteBox');
  const noteInput = $('carDetailNoteInput');
  noteBox.hidden = false;
  noteInput.value = car.note || '';

  const saveNoteBtn = $('carDetailSaveNote');
  saveNoteBtn.onclick = async () => {
    const nextNote = noteInput.value.trim();
    try {
      await garageAction('readwrite', store => store.put({ ...car, note: nextNote }));
      car.note = nextNote;
      notice('Note enregistrée dans votre collection.');
      await showGarage();
    } catch (e) {
      notice('Impossible de sauvegarder la note.');
    }
  };

  const actions = $('carDetailActions');
  actions.replaceChildren();

  const loadBtn = document.createElement('button');
  loadBtn.type = 'button';
  loadBtn.className = 'card-btn';
  loadBtn.textContent = 'CHARGER DANS L’ANALYSEUR';
  loadBtn.addEventListener('click', () => {
    selectedFiles = [...photos];
    renderPhotoSelection();
    closeCarDetail();
    closePanels();
    $('recognition').scrollIntoView({ behavior: 'smooth' });
    notice('Photos chargées dans l’analyseur.');
  });

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = 'card-btn';
  favBtn.textContent = car.favorite ? '★ RETIRER DES FAVORIS' : '☆ AJOUTER AUX FAVORIS';
  favBtn.addEventListener('click', async () => {
    const nextFav = !car.favorite;
    await garageAction('readwrite', store => store.put({ ...car, favorite: nextFav }));
    car.favorite = nextFav;
    favBtn.textContent = nextFav ? '★ RETIRER DES FAVORIS' : '☆ AJOUTER AUX FAVORIS';
    await showGarage();
  });

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'remove-car-btn';
  delBtn.textContent = 'SUPPRIMER';
  delBtn.addEventListener('click', async () => {
    await garageAction('readwrite', store => store.delete(car.id));
    closeCarDetail();
    notice('Voiture supprimée du garage.');
    await showGarage();
  });

  actions.append(loadBtn, favBtn, delBtn);
  carDetailModal.hidden = false;
  $('carDetailClose')?.focus();
}

function renderGarageCards() {
  const grid = $('savedCarsGrid');
  const empty = $('garageEmpty');
  const emptyText = $('garageEmptyText');
  const emptyCta = $('garageEmptyCta');
  if (!grid || !empty) return;

  garageObjectUrls.forEach(URL.revokeObjectURL);
  garageObjectUrls = [];
  grid.replaceChildren();

  const allCars = garageState.cars;
  updateGarageBadges(allCars);

  const filtered = allCars.filter(car => {
    if (garageState.filter === 'favorites' && !car.favorite) return false;
    else if (garageState.filter === 'pending' && car.similarity > 0) return false;
    else if (!['all', 'favorites', 'pending'].includes(garageState.filter)) {
      if (getCarBodyCategory(car) !== garageState.filter) return false;
    }

    if (garageState.query) {
      const hay = [car.make, car.model, car.body, car.fuel, car.note].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(garageState.query)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (garageState.sort === 'oldest') return (a.savedAt || '').localeCompare(b.savedAt || '');
    if (garageState.sort === 'name') return (a.make + ' ' + a.model).localeCompare(b.make + ' ' + b.model);
    if (garageState.sort === 'score') return (b.similarity || 0) - (a.similarity || 0);
    return (b.savedAt || '').localeCompare(a.savedAt || '');
  });

  if (!filtered.length) {
    empty.hidden = false;
    if (emptyText) {
      emptyText.textContent = allCars.length
        ? 'Aucune voiture de ta collection ne correspond à ce filtre.'
        : 'Aucune voiture enregistrée pour le moment. Choisis une photo puis appuie sur « Enregistrer cette photo » pour la garder dans ta collection.';
    }
    if (emptyCta) emptyCta.hidden = allCars.length > 0;
    return;
  }

  empty.hidden = true;

  filtered.forEach(car => {
    const card = document.createElement('article');
    card.className = 'saved-car';

    const media = document.createElement('div');
    media.className = 'saved-car-media';
    const image = document.createElement('img');
    image.alt = 'Photo de ' + car.make + ' ' + car.model;
    image.loading = 'lazy';
    image.src = URL.createObjectURL(car.photo);
    garageObjectUrls.push(image.src);

    const badges = document.createElement('div');
    badges.className = 'saved-car-badges';
    const photoCount = (car.photos && car.photos.length) || 1;
    const countPill = document.createElement('span');
    countPill.className = 'saved-pill';
    countPill.textContent = photoCount + ' photo' + (photoCount > 1 ? 's' : '');
    const statusPill = document.createElement('span');
    statusPill.className = 'saved-pill saved-pill--accent';
    statusPill.textContent = car.similarity ? (car.identificationMethod === 'badge' ? 'Badge · ' : 'IA · ') + car.similarity + '%' : 'À analyser';
    badges.append(countPill, statusPill);

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'saved-fav-btn' + (car.favorite ? ' is-fav' : '');
    favBtn.setAttribute('aria-label', car.favorite ? 'Retirer des favoris' : 'Ajouter aux favoris');
    favBtn.textContent = car.favorite ? '★' : '☆';
    favBtn.addEventListener('click', async event => {
      event.stopPropagation();
      try {
        await garageAction('readwrite', store => store.put({ ...car, favorite: !car.favorite }));
        await showGarage();
      } catch (e) {
        notice('Impossible de mettre à jour le favori.');
      }
    });

    media.append(image, badges, favBtn);
    media.addEventListener('click', () => openSavedCarDetail(car));

    const body = document.createElement('div');
    body.className = 'saved-car-body';

    const title = document.createElement('h3');
    title.textContent = car.make + ' ' + car.model;

    const info = document.createElement('p');
    info.className = 'saved-car-meta';
    info.textContent = getCarBodyCategory(car).toUpperCase() + ' · ' + new Date(car.savedAt).toLocaleDateString('fr-FR');

    const specs = document.createElement('div');
    specs.className = 'saved-car-specs';
    [car.power, car.fuel, car.acceleration].filter(value => value && value !== '—').forEach(value => {
      const chip = document.createElement('span');
      chip.textContent = value;
      specs.append(chip);
    });

    body.append(title, info, specs);

    if (car.note) {
      const noteP = document.createElement('p');
      noteP.className = 'saved-car-note';
      noteP.textContent = car.note;
      body.append(noteP);
    }

    const actions = document.createElement('div');
    actions.className = 'saved-car-actions';

    const detailBtn = document.createElement('button');
    detailBtn.type = 'button';
    detailBtn.className = 'card-btn';
    detailBtn.textContent = 'VOIR LA FICHE';
    detailBtn.addEventListener('click', () => openSavedCarDetail(car));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-car-btn';
    remove.textContent = 'SUPPRIMER';
    remove.addEventListener('click', async () => {
      try {
        await garageAction('readwrite', store => store.delete(car.id));
        notice('Voiture supprimée du garage.');
        showGarage();
      } catch (e) {
        notice('Impossible de supprimer cette fiche.');
      }
    });

    actions.append(detailBtn, remove);
    body.append(actions);
    card.append(media, body);
    grid.append(card);
  });
}

async function showGarage() {
  try {
    garageState.cars = await garageAction('readonly', store => store.getAll());
    renderGarageCards();
  } catch (e) {
    const empty = $('garageEmpty');
    const emptyText = $('garageEmptyText');
    if (empty) empty.hidden = false;
    if (emptyText) emptyText.textContent = 'Le garage ne peut pas être ouvert dans ce navigateur.';
    console.error(e);
  }
}

document.querySelectorAll('[data-garage-filter]').forEach(btn => {
  btn.addEventListener('click', () => {
    garageState.filter = btn.dataset.garageFilter;
    document.querySelectorAll('[data-garage-filter]').forEach(b => b.classList.toggle('is-active', b === btn));
    renderGarageCards();
  });
});

$('garageSearch')?.addEventListener('input', event => {
  garageState.query = event.target.value.trim().toLowerCase();
  renderGarageCards();
});

$('garageSort')?.addEventListener('change', event => {
  garageState.sort = event.target.value;
  renderGarageCards();
});

$('garageEmptyCta')?.addEventListener('click', event => {
  event.preventDefault();
  requestClose();
  $('recognition')?.scrollIntoView({ behavior: 'smooth' });
});

async function refreshSavedResult(id, result) {
  try {
    const saved = await garageAction('readonly', store => store.get(id));
    if (!saved) return;
    await garageAction('readwrite', store => store.put({
      ...saved,
      make: result.make,
      model: result.model,
      bodyCategory: result.bodyCategory,
      similarity: result.similarity,
      body: result.body,
      fuel: result.fuel,
      power: result.power,
      consumption: result.consumption,
      acceleration: result.acceleration,
      recognizedWords: result.recognizedWords,
      badgeMatched: result.badgeMatched,
      identificationMethod: result.identificationMethod
    }));
    await showGarage();
  } catch (e) {
    console.error(e);
  }
}

$('saveCarBtn').addEventListener('click', async () => {
  if (!selectedFiles.length || pendingSavedId) return;
  const saveButton = $('saveCarBtn');
  saveButton.disabled = true;
  try {
    const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    pendingSavedId = id;
    const result = lastResult || {
      make: 'Voiture à identifier',
      model: 'Photos enregistrées',
      similarity: 0,
      body: 'Identification en attente',
      fuel: 'À compléter après analyse',
      power: '—'
    };
    await garageAction('readwrite', store => store.add({
      id,
      ...result,
      savedAt: new Date().toISOString(),
      photo: selectedFiles[0],
      photos: [...selectedFiles]
    }));
    if (result.make !== 'Voiture à identifier' && result.model !== 'Photos enregistrées') {
      try {
        await recordRankedModel(result);
      } catch (error) {
        console.warn('Score non synchronisé', error);
        notice('Voiture gardée ici ; classement indisponible pour le moment.');
      }
    }
    saveButton.innerHTML = 'PHOTO ENREGISTRÉE <span>✓</span>';
    saveButton.disabled = true;
    notice('Photo enregistrée dans Votre collection sur cet appareil.');
    await showGarage();
  } catch (e) {
    pendingSavedId = null;
    console.error(e);
    notice('Enregistrement impossible. Vérifie l’espace disponible sur cet appareil.');
    saveButton.disabled = false;
  }
});

showGarage();

/* =========================================================
   ACTUALISER LE CLASSEMENT · EXPORT / IMPORT DE LA COLLECTION
   ========================================================= */
$('leaderboardRefresh')?.addEventListener('click', async () => {
  const btn = $('leaderboardRefresh');
  btn.disabled = true;
  await loadLeaderboards();
  btn.disabled = false;
  notice(lbState.error ? 'Classement indisponible pour le moment.' : 'Classement actualisé.');
});

const blobToDataUrl = blob => new Promise(resolve => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.readAsDataURL(blob);
});

$('garageExport')?.addEventListener('click', async () => {
  try {
    const cars = await garageAction('readonly', store => store.getAll());
    if (!cars.length) { notice('Aucune voiture à exporter.'); return; }
    const out = [];
    for (const car of cars) {
      out.push({ ...car, photo: await blobToDataUrl(car.photo), photos: await Promise.all((car.photos || [car.photo]).map(blobToDataUrl)) });
    }
    const blob = new Blob([JSON.stringify({ app: 'autoscope', version: 1, cars: out })], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'autoscope-collection-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    notice('Collection exportée.');
  } catch (error) {
    console.error(error);
    notice('Export impossible.');
  }
});

$('garageImportBtn')?.addEventListener('click', () => $('garageImport')?.click());

$('garageImport')?.addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'autoscope' || !Array.isArray(data.cars)) throw new Error('format');
    let count = 0;
    for (const car of data.cars) {
      const photos = await Promise.all((car.photos || [car.photo]).map(async url => (await fetch(url)).blob()));
      await garageAction('readwrite', store => store.put({ ...car, photo: photos[0], photos }));
      count++;
    }
    notice(count + ' voiture' + (count > 1 ? 's' : '') + ' importée' + (count > 1 ? 's' : '') + '.');
    showGarage();
  } catch (error) {
    console.error(error);
    notice('Fichier de sauvegarde invalide.');
  }
});
