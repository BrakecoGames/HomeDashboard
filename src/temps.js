// Temperatuur en luchtvochtigheid per kamer, voor de grafieken: welke meter hoort bij welke kamer, en welke kleur.
import { ROOMS, UNITS, PLUGS } from './plan.js';
import { entities, session, linkOf } from './store.js';

// Elke kamer houdt altijd zijn eigen kleur. Meer dan acht kleuren zijn niet goed uit elkaar te houden: de laatste twee zijn gestippeld.
const LINE = { woonkamer: '#338ced', slaapkamer1: '#e76624', slaapkamer2: '#00a888', badkamer: '#d28e05', zolderkamer: '#e24d8b', zolder: '#0aac23', gameroom: '#9887ef', kast: '#eb6263', keuken: '#338ced', hal: '#d28e05' };
const DASHED = new Set(['keuken', 'hal']);

// De meter van een kamer: een eigen meter, of anders de meting in de thermostaat of airco (attr).
function meter(room, kind) {
  const slot = `sensor.${room}_${kind}`; if (!session.live) return entities[slot] ? { id: slot } : null;
  if (session.map[slot]) return { id: session.map[slot] };
  const attr = kind === 'temperatuur' ? 'current_temperature' : 'current_humidity';
  for (const c of [`climate.${room}`, `climate.airco_${room}`]) { const id = session.map[c]; if (id && Number.isFinite(session.raw[id]?.attributes[attr])) return { id, attr }; }
  return null;
}
const card = (title, rows, unit) => ({ head: null, title, free: true, stats: false, hours: 2, period: 'hour', types: [], bars: false, rows: rows.map((r) => ({ ...r, unit })) });

// De sensor die bij een apparaat ligt, zoals bij de server in de meterkast.
export const nearby = (t, h) => [t && card('Temperatuur', [{ id: t, name: 'Temperatuur', color: '#338ced' }], '°C'), h && card('Luchtvochtigheid', [{ id: h, name: 'Luchtvochtigheid', color: '#00a888' }], '%')].filter(Boolean);

// Buitendeel van een airco: temperatuur buiten en verbruikte stroom per uur of dag.
export function outUnit(id) {
  const real = (k) => { const s = `${id}_${k}`; return session.live ? session.map[s] : s; }, t = real('temperatuur'), e = real('energie');
  return { title: UNITS[id].long, span: '24u', cards: [t && card('Temperatuur bij de buitenunit', [{ id: t, name: 'Temperatuur', color: '#338ced' }], '°C'),
    e && { head: null, title: 'Stroomverbruik', stats: true, hours: 2, period: '5minute', types: ['change'], bars: true, rows: [{ id: e, name: 'Stroomverbruik', color: '#d28e05' }] }].filter(Boolean) };
}

export function everyRoom() {
  const rows = [];
  for (const room of Object.keys(LINE)) {
    const m = meter(room, 'temperatuur'); if (!m) continue;
    const same = rows.find((r) => r.id === m.id && r.attr === m.attr); // één meter voor twee kamers is één lijn
    if (same) same.name = `${same.name.replace(' en ', ', ')} en ${ROOMS[room].name}`; else rows.push({ ...m, name: ROOMS[room].name, color: LINE[room], dash: DASHED.has(room) });
  }
  for (const p of Object.values(PLUGS)) { const id = p.temp && (session.live ? linkOf(p.temp) : entities[p.temp] && p.temp); if (id && !rows.some((r) => r.id === id)) rows.push({ id, name: p.name, color: '#e24d8b', dash: true }); }
  return { title: 'Temperatuur', span: '24u', cards: rows.length ? [card('Alle kamers', rows, '°C')] : [] };
}
export function oneRoom(room) {
  const name = ROOMS[room].name, t = meter(room, 'temperatuur'), h = meter(room, 'vocht');
  return { title: name, span: '24u', cards: [t && card('Temperatuur', [{ ...t, name: 'Temperatuur', color: LINE[room] }], '°C'), h && card('Luchtvochtigheid', [{ ...h, name: 'Luchtvochtigheid', color: '#00a888' }], '%')].filter(Boolean),
    scopes: [[name, () => oneRoom(room)], ['Alle kamers', () => ({ ...everyRoom(), scopes: [[name, () => oneRoom(room)], ['Alle kamers']], scope: 1 })]], scope: 0 };
}
