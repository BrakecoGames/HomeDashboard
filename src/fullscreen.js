// Volledig scherm, zodat het dashboard eruitziet als een app.
// Op iPhone en iPad kan een website dat niet zelf aanzetten: daar gaat het via "Zet op beginscherm". Elders is er een knop.
const root = document.documentElement, change = ['fullscreenchange', 'webkitfullscreenchange'];
const isApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, full = () => !!(document.fullscreenElement ?? document.webkitFullscreenElement);
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // een iPad noemt zich vaak Mac
const can = () => !!(document.fullscreenEnabled ?? document.webkitFullscreenEnabled);
const SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Deel"><path d="M12 15V3.5M8 7l4-4 4 4M7 10.5H5.5v10h13v-10H17"/></svg>';

export function mountFullscreen(el) {
  const draw = () => {
    if (!el.isConnected) { change.forEach((c) => document.removeEventListener(c, draw)); return; }
    el.innerHTML = `<h3>Volledig scherm</h3>${isApp() ? '<p class="hint" id="full-note">Staat aan. Het dashboard is als app geopend.</p>'
      : apple() ? `<p class="hint" id="full-note">Zet het dashboard één keer op je beginscherm. Daarna opent het schermvullend, zonder adresbalk.</p>
        <ol class="steps"><li>Tik in Safari op Deel ${SHARE}. Zie je die niet, tik dan eerst op de drie puntjes.</li><li>Kies <b>Zet op beginscherm</b>.</li><li>Laat <b>Open als webapp</b> aanstaan als je die ziet, en tik op <b>Voeg toe</b>.</li><li>Open het dashboard voortaan met het nieuwe icoon. De eerste keer log je opnieuw in.</li></ol>`
        : can() ? `<button class="act" id="full">${full() ? 'Volledig scherm uitzetten' : 'Volledig scherm aanzetten'}</button><p class="hint" id="full-note" role="status"></p>`
          : '<p class="hint" id="full-note">Deze browser kan geen volledig scherm tonen. Zet het dashboard via het menu van de browser op je beginscherm.</p>'}`;
    el.querySelector('#full')?.addEventListener('click', async () => {
      try { await (full() ? (document.exitFullscreen ?? document.webkitExitFullscreen).call(document) : (root.requestFullscreen ?? root.webkitRequestFullscreen).call(root)); } catch { el.querySelector('#full-note').textContent = 'Volledig scherm kon niet worden aangezet.'; }
    });
  };
  change.forEach((c) => document.addEventListener(c, draw)); draw();
}
