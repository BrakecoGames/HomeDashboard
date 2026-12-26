// Weerstation op de schuur van de buren rechts. De waarden komen van hun website, via Home Assistant (instelling in 03. Installatie/weerstation).
// Rechtstreeks ophalen kan niet: die website geeft haar gegevens niet vrij aan andere pagina's. Alleen uitlezen.
import { entities, session } from './store.js';
import { STATION } from './plan.js';

export const PRE = 'sensor.weerstation_buren_';
const raw = (k) => (session.live ? session.raw : entities)[PRE + k];
const text = (k) => { const s = raw(k)?.state; return s == null || s === 'unknown' || s === 'unavailable' ? null : s; };
const num = (k) => { const s = text(k); return s === null || s === '' || !Number.isFinite(Number(s)) ? null : Number(s); };
const nl = (v, n = 1) => v.toLocaleString('nl-NL', { minimumFractionDigits: n, maximumFractionDigits: n });

// Staat de regen over het hele jaar op nul, dan geeft de website vrijwel zeker geen regen door. Dan niet doen alsof het droog is.
export function station() {
  const s = { temp: num('temperatuur'), damp: num('luchtvochtigheid'), wind: num('windsnelheid'), gust: num('windvlaag'), from: text('windrichting'), rain: num('regen_vandaag'), year: num('regen_dit_jaar') };
  return { ...s, known: ['temperatuur', 'windsnelheid', 'regen_vandaag'].some(raw), noRain: s.rain === 0 && s.year === 0 };
}
export function stationText() {
  const s = station(), l = [s.temp != null && `${nl(s.temp)}°`, s.wind != null && `${nl(s.wind, 0)} km/u`, s.rain != null && !s.noRain && `${nl(s.rain)} mm`].filter(Boolean);
  return l.join(' · ') || (s.known ? 'Geen verbinding' : 'Bekijk de website');
}
function now() {
  const s = station(); if (!s.known) return 'De metingen staan nog niet in Home Assistant. Op de website kun je ze wel bekijken.';
  const l = [s.temp != null && `${nl(s.temp)}°`, s.damp != null && `${nl(s.damp, 0)}% luchtvochtigheid`, s.wind != null && `wind ${nl(s.wind)} km/u${s.from ? ` uit ${s.from}` : ''}`, s.gust != null && `vlagen tot ${nl(s.gust)} km/u`, s.rain != null && !s.noRain && `vandaag ${nl(s.rain)} mm regen`].filter(Boolean);
  if (!l.length) return 'Het weerstation geeft nu niets door.';
  return `Nu ${l.join(', ')}.${s.noRain ? ' De website meldt dit jaar 0 mm regen: waarschijnlijk wordt regen niet doorgegeven.' : ''}`;
}
export function openStation(energy) {
  const id = (k) => raw(k) && PRE + k, card = (title, unit, rows, more) => { const r = rows.filter(([k]) => id(k)).map(([k, name, color]) => ({ id: id(k), name, color, unit })); return r.length && { head: null, title, free: true, stats: false, hours: 2, period: 'hour', types: [], bars: false, rows: r, ...more }; };
  energy.open({ title: 'Weerstation van de buren', span: '24u', about: now, link: { text: 'Voorbeeldlink: waarnemingen van het KNMI', url: STATION.url }, cards: [
    card('Temperatuur', '°C', [['temperatuur', 'Temperatuur', '#338ced']]),
    card('Wind', 'km/u', [['windsnelheid', 'Wind', '#00a888'], ['windvlaag', 'Vlagen', '#e76624']], { zero: true }),
    card('Regen', 'mm', [['regen_vandaag', 'Regen', '#338ced']], { free: false, stats: true, period: '5minute', types: ['change'], bars: true, total: 'Vandaag' }),
  ].filter(Boolean) });
}
