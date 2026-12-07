import { moinsDeMouvement } from "../outils/appareil.js";
import { pageFigee } from "./lecture.js";
import { barre } from "./page.js";

export const zoneVisible = window.visualViewport || null;

const MARGE_CLAVIER = 16;

function montrerAuDessusDuClavier(zone) {

  if (pageFigee !== null || !zoneVisible || document.activeElement !== zone) return;
  const cadre = zone.getBoundingClientRect();
  const basLibre = zoneVisible.offsetTop + zoneVisible.height - MARGE_CLAVIER;
  const hautLibre = barre.getBoundingClientRect().bottom + 8;

  const ecart = Math.min(cadre.bottom - basLibre, cadre.top - hautLibre);
  if (ecart > 0) window.scrollBy({ top: ecart, behavior: moinsDeMouvement.matches ? "auto" : "smooth" });
}

function apresClavier(action) {
  if (!zoneVisible || window.innerHeight - zoneVisible.height > 100) return action();
  let minuterie = null;
  const lancer = () => {
    zoneVisible.removeEventListener("resize", lancer);
    clearTimeout(minuterie);
    action();
  };
  zoneVisible.addEventListener("resize", lancer);
  minuterie = setTimeout(lancer, 600);
}

let toucherEcrit = null;

export function installerClavier() {
  document.addEventListener("touchstart", (evenement) => {
    const zone = evenement.target instanceof Element ? evenement.target.closest("textarea") : null;
    const doigt = evenement.touches[0];
    toucherEcrit = zone && document.activeElement !== zone && evenement.touches.length === 1
      ? { zone, x: doigt.clientX, y: doigt.clientY }
      : null;
  }, { passive: true, capture: true });

  document.addEventListener("touchend", (evenement) => {
    const toucher = toucherEcrit;
    toucherEcrit = null;
    if (!toucher || document.activeElement === toucher.zone) return;
    const doigt = evenement.changedTouches[0];
    if (Math.hypot(doigt.clientX - toucher.x, doigt.clientY - toucher.y) > 10) return;
    evenement.preventDefault();
    toucher.zone.focus({ preventScroll: true });
    const fin = toucher.zone.value.length;
    toucher.zone.setSelectionRange(fin, fin);
    apresClavier(() => montrerAuDessusDuClavier(toucher.zone));
  }, { capture: true });
}

export function ajusterHauteur(zone) {
  zone.style.height = "auto";

  const bords = zone.offsetHeight - zone.clientHeight;
  zone.style.height = `${Math.max(zone.scrollHeight + bords, 88)}px`;
}
