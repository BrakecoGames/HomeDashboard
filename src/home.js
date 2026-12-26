// Is dit een adres binnen het eigen netwerk? Bij twijfel is het antwoord nee: dan kun je alleen kijken.
// Tailscale (100.64 t/m 100.127, *.ts.net en losse namen zoals "homeassistant") telt dus als buitenshuis.
export function atHome(url) {
  let h; try { h = new URL(url).hostname.toLowerCase(); } catch { return false; }
  if (h === 'localhost' || h === '[::1]' || /^\[fe[89ab]/.test(h)) return true;
  if (/^\d+(\.\d+){3}$/.test(h)) { const [a, b] = h.split('.').map(Number); return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31); }
  return /\.(local|lan|home|internal|home\.arpa|test)$/.test(h); // deze namen bestaan nooit op internet
}
