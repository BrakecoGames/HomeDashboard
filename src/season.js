// Het seizoen van huis en tuin. Een seizoen bepaalt de kleuren van alles wat groeit en of de kerstspullen er staan.
// WINTER is op 24 december 2026 vastgelegd zoals de gebruiker het goedkeurde: niet aanpassen voor een ander seizoen.
// Een nieuw seizoen maken: geef het hieronder eigen kleuren (alleen wat afwijkt) en zet own op true.
const WINTER = {
  grass: ['#4f6a2c', 84, 112, 46], turf: ['#4a7a2c', 84, 134, 52], field: ['#5d8038', 100, 136, 62], // gazon, kunstgras, weiland: ondergrond en sprieten
  hedge: '#3c5a29', leaf: '#7f9a3d', twig: '#5a4f2c', leafGold: '#97793a', // hagen: groen, licht blad, takken en geel winterblad
  ivy: '#36552a', beech: '#8a4527', conifer: '#a3ab2c', silver: '#7f8a78', dry: '#7a4f34', dryTwig: '#6e4c40',
  straw: '#a08a5c', plume: '#d3b98c', bark: '#77695a', bank: '#57512f', soil: '#5a4a40',
  canopy: '#77695a', reed: '#a08a5c', // bomenrij in de verte en riet langs de sloot
};
// Zomer, naar foto's van de achtertuin (2026-12-25). Van de voorkant zijn er nog geen zomerfoto's: daar is het groen een aanname.
const ZOMER = {
  grass: ['#567d2e', 96, 142, 50], turf: ['#4c8a2e', 88, 150, 54], field: ['#5c9438', 104, 158, 62],
  hedge: '#3f6f2c', leaf: '#6a9a3a', twig: '#36552a', leafGold: '#5f8f38',
  ivy: '#3c6b2c', beech: '#4a7434', conifer: '#b3bd34', silver: '#86a07c', dry: '#5b8538', dryTwig: '#5f5646',
  straw: '#a9a35c', plume: '#d9cda6', bark: '#6f5f4e', bank: '#50702f', soil: '#6d9444', canopy: '#3d6231', reed: '#6f9640',
};
export const SEASONS = {
  winter: { name: 'Winter', own: true, xmas: true, plants: WINTER, note: 'Winter is het huis met kerstbomen, lichtjes en winterkleuren in de tuin.' },
  lente: { name: 'Lente', own: false, xmas: false, plants: {} },
  zomer: { name: 'Zomer', own: true, xmas: false, plants: ZOMER, note: 'Zomer is het huis zonder kerstspullen, met het zwembad, het barbecuemeubel en alles in blad en bloei.' },
  herfst: { name: 'Herfst', own: false, xmas: false, plants: {} },
};

const KEY = 'thuis.seizoen';
const valid = (k) => (Object.hasOwn(SEASONS, k ?? '') ? k : null);
const stored = () => { try { return valid(localStorage.getItem(KEY)); } catch { return null; } };
export const season = stored() ?? 'winter';
export const SUMMER = season === 'zomer'; // zwembad, barbecuemeubel, bloemen en bomen in blad
export const XMAS = SEASONS[season].xmas;
export const PLANTS = { ...WINTER, ...SEASONS[season].plants };

// Het huis wordt bij het openen één keer gebouwd, dus een ander seizoen vraagt een verse start.
// Geeft false als er niets verandert of het hier niet bewaard kan worden (dan ook niet herladen: nooit in een lus).
export function applySeason(key) {
  if (!valid(key) || key === season) return false;
  try { localStorage.setItem(KEY, key); } catch { return false; }
  if (stored() !== key) return false;
  location.reload(); return true;
}
