// Home Assistant laat browsers bestanden uit /local een maand bewaren. Daarom kijkt de app zelf
// of er een nieuwere versie staat, en haalt die dan een keer opnieuw op.
export async function checkUpdate() {
  if (!import.meta.env.PROD || location.search) return;
  try {
    const { build } = await (await fetch('./version.json', { cache: 'no-store' })).json();
    if (!build || build === __BUILD__ || sessionStorage.getItem('thuis.versie') === build) return;
    sessionStorage.setItem('thuis.versie', build); // nooit in een lus blijven herladen
    await fetch(location.pathname, { cache: 'reload' });
    location.reload();
  } catch { /* geen verbinding: gewoon doorgaan met deze versie */ }
}
