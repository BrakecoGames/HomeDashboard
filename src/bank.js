// De grond achter de tuinen, naar een luchtfoto: de tegels eindigen op één lijn, dan een flauw aflopende strook gras, de rietkant en het water.
export const END = 23.4; // hier eindigen onze tegels en die van de buren
export const BANK = { top: 23.7, reed: 26, wet: 28, far: 30.9, land: 32.3 }; // begin van de helling, begin van het riet, water van wet tot far, en het weiland
export const TOP = -0.26, WATER = -0.85, REED = -0.42;
const line = (d, a, ya, b, yb) => ya + (yb - ya) * (d - a) / (b - a);
// Hoogte van de grond op diepte d, aan onze kant van het water.
export const groundY = (d) => (d <= BANK.top ? TOP : d <= BANK.reed ? line(d, BANK.top, TOP, BANK.reed, REED) : line(d, BANK.reed, REED, BANK.wet, WATER));
