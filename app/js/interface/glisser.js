import { grandEcran } from "../outils/appareil.js";
import { feuilleOuverte } from "./feuilles.js";

const SEUIL_FERMETURE = 0.25;

const VITESSE_FERMETURE = 0.4;

const DEPART_GESTE = 8;

export function glisserPourFermer(fenetre, fermer) {
  const carte = fenetre.querySelector(".feuille__carte");
  let geste = null;
  const vider = (duree) => {

    carte.style.transition = fenetre.style.transition = "";
    carte.style.transitionDuration = fenetre.style.transitionDuration = `${duree}ms`;
    carte.style.transform = fenetre.style.backgroundColor = "";
    setTimeout(() => {
      carte.style.transitionDuration = fenetre.style.transitionDuration = "";
    }, duree + 50);
  };

  carte.addEventListener(
    "touchstart",
    (evenement) => {
      geste = null;
      if (grandEcran.matches || evenement.touches.length !== 1 || !feuilleOuverte(fenetre)) return;
      if (evenement.target.closest("textarea, input, select")) return;
      const corps = carte.querySelector(".feuille__corps");
      const toucher = evenement.touches[0];
      geste = {
        x: toucher.clientX,
        y: toucher.clientY,
        parLeHaut: !corps || !corps.contains(evenement.target),
        corps,
        etat: "attente",
        traces: [],
      };
    },
    { passive: true }
  );

  carte.addEventListener(
    "touchmove",
    (evenement) => {
      if (!geste || geste.etat === "abandon") return;
      const toucher = evenement.touches[0];
      if (geste.etat === "attente") {
        const dx = toucher.clientX - geste.x;
        const dy = toucher.clientY - geste.y;
        if (Math.abs(dx) < DEPART_GESTE && Math.abs(dy) < DEPART_GESTE) return;
        const versLeBas = dy > 0 && dy > Math.abs(dx);
        const enHaut = geste.parLeHaut || geste.corps.scrollTop <= 0;
        if (!versLeBas || !enHaut) {
          geste.etat = "abandon";
          return;
        }
        geste.etat = "glisse";
        geste.y = toucher.clientY;
        geste.hauteur = carte.offsetHeight;

        const voile = getComputedStyle(fenetre).backgroundColor.match(/[\d.]+/g) || [];
        geste.voile = voile.length >= 4 ? voile.slice(0, 3).join(", ") : null;
        geste.opacite = voile.length >= 4 ? Number(voile[3]) : 0;
        carte.style.transition = fenetre.style.transition = "none";
      }
      evenement.preventDefault();
      const decalage = Math.max(0, toucher.clientY - geste.y);
      geste.decalage = decalage;
      carte.style.transform = `translate3d(0, ${decalage}px, 0)`;
      if (geste.voile) {
        const part = 1 - Math.min(1, decalage / geste.hauteur);
        fenetre.style.backgroundColor = `rgba(${geste.voile}, ${(geste.opacite * part).toFixed(3)})`;
      }
      geste.traces.push({ y: toucher.clientY, t: evenement.timeStamp });
      if (geste.traces.length > 8) geste.traces.shift();
    },
    { passive: false }
  );

  const finir = (annule) => {
    const fin = geste;
    geste = null;
    if (!fin || fin.etat !== "glisse") return;

    const derniere = fin.traces[fin.traces.length - 1];
    const recentes = derniere ? fin.traces.filter((p) => derniere.t - p.t <= 100) : [];
    const premiere = recentes[0];
    const vitesse = premiere && derniere.t > premiere.t ? (derniere.y - premiere.y) / (derniere.t - premiere.t) : 0;
    const fermerLa =
      !annule && fin.decalage > 0 && (fin.decalage > fin.hauteur * SEUIL_FERMETURE || vitesse > VITESSE_FERMETURE);
    if (fermerLa) {

      const reste = fin.hauteur - fin.decalage;
      vider(Math.round(Math.min(400, Math.max(180, reste / Math.max(vitesse, 0.8)))));
      fermer();
    } else {
      vider(320);
    }
  };
  carte.addEventListener("touchend", () => finir(false));
  carte.addEventListener("touchcancel", () => finir(true));
}
