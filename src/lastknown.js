// Laatste gegevens van een apparaat dat offline is. Home Assistant wist die dan van het scherm, maar kent ze nog uit de geschiedenis.
// We zoeken op wanneer het apparaat voor het laatst iets doorgaf en nemen de waarden van dat moment. Omdat Home Assistant de
// geschiedenis maar ongeveer tien dagen bewaart, zetten we die laatste stand ook bij je gebruiker neer. Alleen gegevens opvragen, niets bedienen.
import { session, notify } from './store.js';

const KEY = 'thuis_dashboard_laatst', DAYS = 10 * 864e5, MIN = 6e4, GONE = ['unknown', 'unavailable', ''], found = {};
const SHOWN = ['unit_of_measurement', 'name', 'color', 'cols', 'remain', 'remain_enabled', 'active', 'empty']; // meer kenmerken bewaren we niet
const good = (s) => s != null && !GONE.includes(s);
async function kept() { try { const v = (await session.ask({ type: 'frontend/get_user_data', key: KEY }))?.value; return v && typeof v === 'object' ? v : {}; } catch { return null; } }

async function look(name, job, status, ids, off) {
  const now = Date.now(), ask = (from, to, entity_ids, bare) => session.ask({ type: 'history/history_during_period', start_time: new Date(from).toISOString(), end_time: new Date(to).toISOString(), entity_ids, minimal_response: bare, no_attributes: bare, significant_changes_only: false });
  let hit = null; const time = (x) => (x.lu ?? x.lc) * 1000;
  try {
    const rows = (await ask(now - DAYS, now, [status], true))?.[status] ?? [], i = rows.findLastIndex((x) => good(x.s) && !off.includes(x.s));
    if (i >= 0) {
      const t = rows[i + 1] ? time(rows[i + 1]) : now, got = await ask(t - 5 * MIN, t, ids, false), by = {};
      for (const id of ids) { const x = (got?.[id] ?? []).findLast((r) => good(r.s) && time(r) <= t && !(id === status && off.includes(r.s))); if (x) by[id] = { state: x.s, attributes: Object.fromEntries(Object.entries(x.a ?? {}).filter(([k]) => SHOWN.includes(k))) }; }
      if (Object.keys(by).length) hit = { t, by };
    }
  } catch { /* dan de bewaarde stand */ }
  const all = await kept(), old = all?.[name]?.by ? all[name] : null;
  if (hit && all && !(old?.t >= hit.t)) session.ask({ type: 'frontend/set_user_data', key: KEY, value: { ...all, [name]: hit } }).catch(() => {});
  if (found[name] !== job) return; const best = old && !(hit?.t > old.t) ? old : hit;
  Object.assign(job, { busy: false, at: Date.now(), t: best?.t ?? null, by: best?.by ?? null }); if (best) notify();
}
// Geeft { t, by } als het apparaat offline is en de laatste stand bekend is, anders null. off = standen die ook 'offline' betekenen.
export function lastKnown(name, status, ids, off = []) {
  if (!session.live || !status) return null; const s = session.raw[status]?.state;
  if (good(s) && !off.includes(s)) { delete found[name]; return null; }
  const job = (found[name] ??= { busy: false, at: 0, t: null, by: null });
  if (!job.by && !job.busy && session.link === 'ok' && Date.now() - job.at > MIN) { job.busy = true; look(name, job, status, ids.filter(Boolean), off); }
  return job.by ? job : null;
}
export const stamp = (t) => { const d = new Date(t); return `${d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })} om ${d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}`; };
export const brisk = (t) => { const d = new Date(t); return `${d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })} ${d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })}`; };
