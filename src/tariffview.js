// Energieprijzen invullen: de lijst in de instellingen, en het venster om een leverancier toe te voegen of te wijzigen.
import { tariffs, timeline, PRICES, NET_END } from './tariffs.js';
import { changeTariffs } from './ha.js';

const pad = (n) => String(n).padStart(2, '0'), iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const date = (t) => new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' });
const euro = (v, most = 5) => `€ ${v.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: most })}`;
const comma = (v) => (v == null ? '' : v.toLocaleString('nl-NL', { useGrouping: false, maximumFractionDigits: 8 }));
// "0,28", "€ 0.28" -> 0.28; leeg -> null; iets anders -> NaN
export const amount = (text) => { const t = text.replace(/[€\s]/g, '').replace(',', '.'); return t === '' ? null : /^(\d{1,4}(\.\d{0,8})?|\.\d{1,8})$/.test(t) ? Number(t) : NaN; };
const make = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };

const FIELD = (k, label, unit, hint = '') => `<div class="price"><label for="t-${k}">${label}</label><span><i>€</i><input id="t-${k}" name="${k}" type="text" inputmode="decimal" autocomplete="off" placeholder="0,00" aria-describedby="t-${k}-hint"><i>${unit}</i></span><small id="t-${k}-hint">${hint}</small></div>`;

export function makeTariffs(toast) {
  const el = document.createElement('dialog'); el.id = 'tariff'; el.setAttribute('aria-labelledby', 'tariff-title');
  el.innerHTML = `<form novalidate><header><h2 id="tariff-title"></h2><button class="act" type="button" data-close>Annuleren</button></header><div class="body">
    <div class="price full"><label for="t-name">Leverancier</label><input id="t-name" name="name" type="text" maxlength="60" autocomplete="off" autocorrect="off"></div>
    <div class="price"><label for="t-from">Vanaf</label><input id="t-from" name="from" type="date"></div>
    <div class="price"><label for="t-to">Tot en met</label><input id="t-to" name="to" type="date" aria-describedby="t-to-hint"><small id="t-to-hint">Leeg: tot de volgende leverancier begint</small></div>
    <p class="hint full">Vul de prijzen in zoals op je contract, inclusief btw en energiebelasting. Leeg laten mag: dan telt dat deel niet mee.</p>
    ${FIELD('normal', 'Stroom, normaal tarief', 'per kWh')}${FIELD('low', 'Stroom, daltarief', 'per kWh', 'Leeg: gelijk aan het normale tarief')}
    <label class="opt full"><span>Salderen<small>Teruggeleverde stroom gaat tegen je eigen tarief van de rekening af. Dat kan tot en met 31 december 2026.</small></span><input name="net" type="checkbox"></label>
    ${FIELD('back', 'Vergoeding teruglevering', 'per kWh', 'Zonder salderen, en vanaf 2027')}${FIELD('gas', 'Gas', 'per m³')}${FIELD('water', 'Water', 'per m³')}
    <p class="error full" role="alert"></p></div>
    <footer><button class="act" type="button" data-remove>Verwijderen</button><button class="act main" type="submit">Opslaan</button></footer></form>`;
  document.body.append(el);
  const form = el.querySelector('form'), f = form.elements, error = el.querySelector('.error'), drop = el.querySelector('[data-remove]'), save = el.querySelector('[type=submit]'), seen = new Set(), listeners = new Set();
  let id = null, sure = false;

  // Water staat op de rekening per m³; de app bewaart en rekent met de prijs per liter.
  const cubic = (v) => (v == null ? null : Number((v * 1000).toPrecision(10)));
  const water = () => { const v = amount(f.water.value), h = el.querySelector('#t-water-hint'); const odd = v > 0 && v < 0.05; h.textContent = odd ? 'Klopt dat? Vul de prijs per m³ in, niet per liter' : v > 0 ? `Dat is ${euro(v / 1000, 6)} per liter` : 'Zoals op je waterrekening'; h.classList.toggle('error', odd); };
  function open(which) {
    const c = tariffs.list.find((x) => x.id === which), last = tariffs.list.at(-1); id = c?.id ?? null; sure = false; error.textContent = ''; form.reset();
    el.querySelector('h2').textContent = c ? 'Leverancier wijzigen' : 'Leverancier toevoegen'; drop.hidden = !c; drop.textContent = 'Verwijderen';
    const next = last?.to ? new Date(`${last.to}T12:00`) : null; next?.setDate(next.getDate() + 1);
    f.name.value = c?.name ?? ''; f.from.value = c?.from ?? (next ? iso(next) : ''); f.to.value = c?.to ?? ''; f.net.checked = c ? c.net : Date.now() < NET_END;
    for (const k of PRICES) f[k].value = comma(k === 'water' ? cubic(c?.[k]) : c?.[k]); if (!c && last) f.water.value = comma(cubic(last.water)); // water komt meestal van een ander bedrijf
    water(); el.showModal(); el.querySelector('.body').scrollTop = 0;
  }
  const fail = (text, field) => { error.textContent = text; field?.focus(); };
  async function send(change, done) {
    save.disabled = drop.disabled = true; const wrong = await changeTariffs(change); save.disabled = drop.disabled = false;
    if (wrong) return fail(wrong); el.close(); draw(); listeners.forEach((fn) => fn()); toast(done);
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault(); const c = { id: id ?? `${Date.now()}`, name: f.name.value.trim(), from: f.from.value, to: f.to.value || null, net: f.net.checked };
    if (!c.name) return fail('Vul de naam van de leverancier in.', f.name);
    if (!c.from) return fail('Kies vanaf welke datum deze prijzen gelden.', f.from);
    if (c.to && c.to < c.from) return fail('De einddatum ligt voor de begindatum.', f.to);
    const same = tariffs.list.find((x) => x.id !== c.id && x.from === c.from); if (same) return fail(`${same.name} begint al op deze datum.`, f.from);
    for (const k of PRICES) { c[k] = amount(f[k].value); if (Number.isNaN(c[k])) return fail('Deze prijs klopt niet. Een voorbeeld: 0,28', f[k]); }
    if (c.water != null) c.water = Number((c.water / 1000).toPrecision(10));
    if (PRICES.every((k) => c[k] == null)) return fail('Vul minstens één prijs in.', f.normal);
    if (c.normal == null && c.low != null) return fail('Vul ook het normale tarief in.', f.normal);
    send((list) => [...list.filter((x) => x.id !== c.id), c], 'De energieprijzen zijn opgeslagen.');
  });
  form.addEventListener('input', (e) => { error.textContent = ''; if (e.target === f.water) water(); });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return el.close();
    if (e.target !== drop) return; if (!sure) { sure = true; drop.textContent = 'Tik nog een keer'; return; }
    const gone = id; send((list) => list.filter((x) => x.id !== gone), 'De leverancier is verwijderd.');
  });

  // ---------------------------------------------------------------- lijst in de instellingen
  function fill(box) {
    const now = Date.now(), rows = timeline().reverse().map((c) => {
      const b = make('button', null, 'supplier'), on = c.start <= now && now < c.end; b.type = 'button'; b.dataset.tariff = c.id;
      const top = make('b', c.name); if (on) top.append(make('em', 'Nu'));
      b.append(top, make('small', c.end === Infinity ? `${on ? 'Sinds' : 'Vanaf'} ${date(c.start)}` : `${date(c.start)} t/m ${date(c.end - 432e5)}`),
        make('small', [c.normal != null && `${euro(c.normal)}${c.low != null ? ` normaal, ${euro(c.low)} dal` : ''} per kWh`, c.gas != null && `gas ${euro(c.gas)} per m³`, c.water != null && `water ${euro(cubic(c.water))} per m³`].filter(Boolean).join(' · ')));
      return b;
    });
    const add = make('button', 'Leverancier toevoegen', 'act'); add.type = 'button'; add.dataset.tariff = '';
    box.replaceChildren(make('h3', 'Energieprijzen'), make('p', rows.length ? 'Met deze prijzen rekent de app de kosten uit bij Energie. Tik op een leverancier om te wijzigen.' : 'Vul je leverancier en prijzen in. Dan zie je bij Energie wat je verbruik kost, per dag, week, maand of jaar.', 'hint'), ...rows, add);
  }
  function draw() { for (const b of seen) if (b.isConnected) fill(b); else seen.delete(b); }
  return {
    open, onChange: (fn) => listeners.add(fn),
    mount(box) { seen.clear(); seen.add(box); fill(box); box.addEventListener('click', (e) => { const b = e.target.closest('[data-tariff]'); if (b) open(b.dataset.tariff); }); },
  };
}
