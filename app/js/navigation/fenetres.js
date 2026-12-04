import { ecranCourant, noterPile, pile, poserRang, rangCourant } from "./historique.js";

export let fenetreActive = null;

let retourEnCours = null;

const fenetresInscrites = new Map();

export function inscrireFenetre(type, { fermer, rouvrir }) {
  fenetresInscrites.set(type, { fermer, rouvrir });
}

const pourChaqueFermeture = [];

export function aLaFermetureDesFenetres(faire) {
  pourChaqueFermeture.push(faire);
}

export function entrerFenetre(fenetre) {
  fenetreActive = fenetre;
  const poser = () => {
    const etape = { rang: rangCourant, fenetre, y: window.scrollY };

    if (history.state && history.state.fenetre) {
      history.replaceState(etape, "");
      return;
    }
    etape.rang = rangCourant + 1;
    history.pushState(etape, "");
    poserRang(etape.rang);
    pile.length = rangCourant;
    pile[rangCourant] = ecranCourant ? ecranCourant.cle : "/";
    noterPile();
  };

  if (retourEnCours) retourEnCours.then(() => fenetreActive === fenetre && poser());
  else poser();
}

export function sortirFenetre() {
  fenetreActive = null;
  if (retourEnCours) return retourEnCours;
  if (!(history.state && history.state.fenetre)) return Promise.resolve();
  retourEnCours = new Promise((suite) => {
    const fin = () => {
      window.removeEventListener("popstate", fin);
      clearTimeout(secours);
      retourEnCours = null;
      suite();
    };

    const secours = setTimeout(fin, 1000);
    window.addEventListener("popstate", fin);
  });
  history.back();
  return retourEnCours;
}

export function fermerFenetreActive({ memeEcran = false } = {}) {
  const fenetre = fenetreActive;
  fenetreActive = null;
  pourChaqueFermeture.forEach((faire) => faire());
  if (!fenetre) return;
  const inscrite = fenetresInscrites.get(fenetre.type);
  if (inscrite) inscrite.fermer({ aussitot: true, parHistorique: true }, { memeEcran });
}

function rouvrirFenetre(fenetre, y) {
  if (typeof y === "number" && Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
  const inscrite = fenetresInscrites.get(fenetre.type);
  if (!inscrite || !inscrite.rouvrir(fenetre, { aussitot: true, parHistorique: true })) return false;
  fenetreActive = fenetre;
  return true;
}

export function suivreFenetreDeLEtape(sens) {
  const etape = history.state || {};
  const voulue = etape.fenetre || null;
  if (fenetreActive && (!voulue || JSON.stringify(voulue) !== JSON.stringify(fenetreActive))) {
    fermerFenetreActive({ memeEcran: true });
  }
  if (!voulue || fenetreActive) return;
  if (!rouvrirFenetre(voulue, etape.y)) {

    history.replaceState({ ...etape, fenetre: undefined }, "");
    if (sens) history.go(sens);
  }
}
