// Weersverwachting van Home Assistant: komt er sneeuw? De app luistert mee, dus een nieuwe verwachting komt vanzelf binnen.
import { session, subscribe, notify } from './store.js';

const SNOW = ['snowy', 'snowy-rainy'], HOUR = 36e5, AHEAD = 12 * HOUR; // zo ver vooruit ligt er alvast sneeuw
const lists = { hourly: [], daily: [] };
let watching = null, stops = [];

// { white: er komt of viel vandaag sneeuw, from: begin van de eerste bui die nog moet komen }
export function snowAhead(now = Date.now()) {
  if (!session.live) return { white: false, from: null };
  const snow = (f) => SNOW.includes(f.condition), at = (f) => Date.parse(f.datetime);
  const hit = lists.hourly.find((f) => snow(f) && at(f) + HOUR > now && at(f) < now + AHEAD), today = lists.daily.some((f) => snow(f) && new Date(at(f)).toDateString() === new Date(now).toDateString());
  return { white: !!hit || today, from: hit && at(hit) > now ? new Date(at(hit)) : null };
}

async function watch(id) {
  watching = id; for (const stop of stops.splice(0)) Promise.resolve(stop()).catch(() => {});
  lists.hourly = []; lists.daily = []; if (!id) return;
  const can = session.raw[id]?.attributes.supported_features ?? 0; // 1 = per dag, 2 = per uur
  for (const [bit, type] of [[2, 'hourly'], [1, 'daily']]) if (can & bit) try {
    const stop = await session.follow({ type: 'weather/subscribe_forecast', forecast_type: type, entity_id: id }, (e) => { if (watching !== id) return; lists[type] = e?.forecast ?? []; notify(); });
    if (watching === id) stops.push(stop); else stop();
  } catch { setTimeout(() => { if (watching === id) { watching = null; follow(); } }, 6e4); return; } // over een minuut nog eens
}
function follow() { const id = session.map['weather.thuis']; if (session.live && session.link === 'ok' && session.raw[id] && id !== watching) watch(id); }
subscribe(follow);
