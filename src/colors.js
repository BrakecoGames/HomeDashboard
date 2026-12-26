// Kleurkeuze voor een lamp die kleur kan. Wit gaat als kleurtemperatuur naar de lamp, de rest als kleur.
export const SWATCHES = [
  { name: 'Warm wit', kelvin: 2200, css: '#ffb866' }, { name: 'Wit', kelvin: 4000, css: '#fff1dc' }, { name: 'Rood', rgb: [255, 0, 0] }, { name: 'Oranje', rgb: [255, 110, 0] }, { name: 'Geel', rgb: [255, 205, 0] },
  { name: 'Groen', rgb: [0, 255, 0] }, { name: 'Lichtblauw', rgb: [0, 200, 255] }, { name: 'Blauw', rgb: [0, 40, 255] }, { name: 'Paars', rgb: [150, 0, 255] }, { name: 'Roze', rgb: [255, 0, 150] },
];
export const css = (s) => s.css ?? `rgb(${s.rgb.join()})`;
const hue = ([r, g, b]) => { const hi = Math.max(r, g, b), c = hi - Math.min(r, g, b); if (c < 0.25 * hi || !hi) return null; return ((hi === r ? (g - b) / c : hi === g ? 2 + (b - r) / c : 4 + (r - g) / c) * 60 + 360) % 360; };
export const hex = (rgb) => `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export const fromHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Welk vakje hoort bij de stand van de lamp? Een lamp geeft een kleur nooit precies zo terug; -1 = een eigen kleur.
export function chosen(a) {
  if (!a.color) { const k = a.kelvin ?? 2200; return k < 3000 ? 0 : 1; }
  const h = hue(a.color); if (h == null) return -1; let best = -1, off = 14;
  SWATCHES.forEach((s, i) => { if (!s.rgb) return; const d = Math.abs(((h - hue(s.rgb)) + 540) % 360 - 180); if (d < off) { off = d; best = i; } }); return best;
}
