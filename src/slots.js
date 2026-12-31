// Alles in het huis dat aan een apparaat van Home Assistant gekoppeld kan worden.
import { ROOMS, LAMPS, CAMERAS, PLUGS, UNITS, APPLIANCES, DOORS } from './plan.js';

const HEAT = ['woonkamer', 'keuken', 'hal', 'slaapkamer1', 'slaapkamer2', 'badkamer', 'zolderkamer', 'zolder', 'gameroom'];
const AIRCO = ['woonkamer', 'slaapkamer1', 'zolderkamer'];
export const SLOTS = [];
// all: ook metingen tonen die Home Assistant als 'diagnose' bewaart (de status van een laadpaal staat vaak daar).
const add = (id, name, group, domains, cls, words = '', all = false) => SLOTS.push({ id, name, group, domains, cls, words, all });

add('weather.thuis', 'Weer', 'Algemeen', ['weather']);
add('sensor.zon', 'Zonnepanelen, vermogen nu', 'Algemeen', ['sensor'], 'power', 'solar pv omvormer inverter zonnepanelen');
add('sensor.zon_totaal', 'Zonnepanelen, opgewekt in totaal (kWh, voor de grafiek)', 'Algemeen', ['sensor'], 'energy', 'solaredge lifetime', true);
add('sensor.net', 'Slimme meter, vermogen nu', 'Algemeen', ['sensor'], 'power', 'p1 dsmr net grid');
add('sensor.net_terug', 'Teruglevering nu (alleen als dit apart staat)', 'Algemeen', ['sensor'], 'power');
add('sensor.laadpaal', 'Laadpaal, vermogen nu (kW)', 'Algemeen', ['sensor'], 'power', 'laadpaal wallbox wall connector', true);
add('sensor.laadpaal_status', 'Laadpaal, status of auto aangesloten', 'Algemeen', ['sensor', 'binary_sensor'], ['enum', 'plug', 'battery_charging'], 'laadpaal wallbox wall connector', true);
add('sensor.laadpaal_sessie', 'Laadpaal, geladen deze beurt (kWh)', 'Algemeen', ['sensor'], 'energy', '', true);
add('sensor.laadpaal_auto', 'Laadpaal, welke auto laadt (tekst met Tesla of Cupra)', 'Algemeen', ['sensor', 'input_select', 'select'], null, '', true);
add('sensor.tesla_accu', 'Tesla Model Y, accu (komt vanzelf mee met Tesla Fleet)', 'Algemeen', ['sensor'], 'battery', '', true);
add('sensor.cupra_accu', 'Cupra Raval, accu', 'Algemeen', ['sensor'], 'battery', 'cupra', true);
add('sensor.water', 'Water, stroomt nu (liter per minuut)', 'Algemeen', ['sensor'], 'volume_flow_rate', 'water', true);
add('sensor.water_totaal', 'Water, meterstand (m³, voor de grafiek)', 'Algemeen', ['sensor'], 'water', 'water', true);
add('lock.voordeur', 'Slot voordeur', 'Algemeen', ['lock'], null, 'voordeur');
for (const [room, r] of Object.entries(ROOMS)) {
  for (const [id, l] of Object.entries(LAMPS)) if (l.room === room) add(id, l.plug ? `${l.name} (stekker)` : l.name, r.name, ['light', 'switch'], null, l.plug ? '' : l.words ?? l.name); // stekkers kies je altijd zelf
  if (HEAT.includes(room)) {
    add(`sensor.${room}_temperatuur`, 'Temperatuur', r.name, ['sensor'], 'temperature', r.name);
    add(`sensor.${room}_vocht`, 'Luchtvochtigheid', r.name, ['sensor'], 'humidity', r.name);
    add(`climate.${room}`, 'Verwarming', r.name, ['climate'], null, `${r.name} thermostaat`);
  }
  if (room === 'kast') { add('sensor.kast_temperatuur', 'Temperatuur', r.name, ['sensor'], 'temperature', r.name); add('sensor.kast_vocht', 'Luchtvochtigheid', r.name, ['sensor'], 'humidity', r.name); }
  if (AIRCO.includes(room)) add(`climate.airco_${room}`, 'Airco', r.name, ['climate'], null, 'airco');
  for (const [id, c] of Object.entries(CAMERAS)) if (c.room === room) add(id, c.bell ? 'Deurbel, camerabeeld' : c.name, r.name, ['camera'], null, c.bell ? 'deurbel doorbell voordeur' : r.name);
  for (const [id, p] of Object.entries(PLUGS)) if (p.room === room) {
    add(id, `${p.name}, stroomverbruik nu`, r.name, ['sensor'], 'power', p.auto && !p.hint ? '' : p.words); if (p.total) add(p.total, `${p.name}, verbruikt ${p.tail ? 'deze maand' : 'in totaal'} (kWh)`, r.name, ['sensor'], 'energy');
    if (p.temp) { add(p.temp, `${p.name}, temperatuur`, r.name, ['sensor'], 'temperature'); add(p.damp, `${p.name}, luchtvochtigheid`, r.name, ['sensor'], 'humidity'); }
    if (p.toggle) add(p.toggle, `${p.name}, aan en uit`, r.name, ['switch']);
  }
  for (const a of Object.values(APPLIANCES)) if (a.room === room) add(a.slot, `${a.name}, status (de rest komt vanzelf mee)`, r.name, ['sensor'], 'enum');
  if (room === 'buiten') for (const [id, u] of Object.entries(UNITS)) { add(`${id}_temperatuur`, `${u.long}, temperatuur`, r.name, ['sensor'], 'temperature'); add(`${id}_energie`, `${u.long}, verbruikt in totaal (kWh)`, r.name, ['sensor'], 'energy'); }
  if (room === 'buiten') add('binary_sensor.deurbel', 'Deurbel, er wordt aangebeld (bezoeker)', r.name, ['binary_sensor'], null, 'bezoeker visitor');
  for (const [id, d] of Object.entries(DOORS)) if (d.room === room) add(id, `${d.name}, open of dicht`, r.name, ['binary_sensor'], ['door', 'opening']);
  if (['slaapkamer2', 'zolderkamer'].includes(room)) add(`cover.${room}`, 'Rolluik', r.name, ['cover'], null, r.name);
}

const words = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1);
const SKIP = new Set(['spots', 'lamp', 'licht', 'van', 'de', 'het', 'nu', 'zijn', 'haar', 'kamer']);

export const fits = (slot, id, s) => slot.domains.includes(id.split('.')[0]) && (!slot.cls || [slot.cls].flat().includes(s.attributes.device_class));

// Voorstel op basis van namen en ruimtes. De gebruiker controleert dit altijd zelf.
export function suggest(slot, states, areas, taken) {
  if (slot.id === 'weather.thuis') return Object.keys(states).find((id) => id.startsWith('weather.'));
  const own = (s) => words(s).filter((w) => !SKIP.has(w)), want = own(slot.words), room = own(slot.group);
  if (!want.length) return undefined;
  let best, top = 0;
  const same = (a, b) => a.length === b.length && a.every((w) => b.includes(w));
  const wholeRoom = slot.group !== 'Algemeen' && (slot.cls || slot.id.startsWith('climate.') || want.every((w) => room.includes(w)));
  for (const [id, s] of Object.entries(states)) {
    if (Object.values(PLUGS).some((p) => p.temp && id.startsWith(p.auto))) continue; // de sensor bij de server is niet de temperatuur van de gang
    // Schakelaars nooit zelf voorstellen: dat kan ook een instelling van een speaker of camera zijn.
    if (taken.has(id) || id.startsWith('switch.') || !fits(slot, id, s)) continue;
    const name = words(`${s.attributes.friendly_name} ${id}`), area = own(areas[id]);
    // 'Slaapkamer' mag niet uitkomen bij de slaapkamer van iemand anders.
    if (wholeRoom && area.length && !same(area, room)) continue;
    const hit = want.filter((w) => name.includes(w) || area.includes(w)).length; if (!hit) continue;
    const score = hit / want.length * 3 + room.filter((w) => area.includes(w)).length * 2 + room.filter((w) => name.includes(w)).length;
    // Bij kamergegevens moet de hele kamernaam kloppen, anders krijgt de zolder de waarden van een andere kamer.
    if (slot.group !== 'Algemeen' && slot.cls && !room.every((w) => name.includes(w) || area.includes(w))) continue;
    if (slot.id.startsWith('climate.') && !room.every((w) => name.includes(w) || area.includes(w))) continue;
    if (score > top) { top = score; best = id; }
  }
  return best;
}
