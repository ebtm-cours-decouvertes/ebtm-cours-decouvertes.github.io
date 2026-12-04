import { moinsDeMouvement } from "../outils/appareil.js";
import { montrerNavigation } from "./barre-du-bas.js";

const CLE_PILE = "cours-decouvertes-pile";

function lirePile() {
  try {
    return JSON.parse(sessionStorage.getItem(CLE_PILE)) || [];
  } catch {
    return [];
  }
}

export const pile = lirePile();

export function noterPile() {
  try {
    sessionStorage.setItem(CLE_PILE, JSON.stringify(pile));
  } catch {

  }
}

const LISTES = new Set(["/", "/eglise"]);

export const estListe = (cle) => LISTES.has(cle) || /^\/notes(\/|$)/.test(cle);

export let ecranCourant = null;

export let rangCourant = 0;

export let cheminRoute = null;

export function situer(chemin) {
  const lecon = chemin.match(/^\/lecon\/(\d+)/);
  if (lecon) return { cle: `/lecon/${lecon[1]}`, niveau: 1, onglet: "/" };
  if (/^\/documents\/[a-z0-9-]+/.test(chemin))
    return { cle: chemin.replace(/\/$/, ""), niveau: 1, onglet: "/eglise" };
  if (/^\/(eglise|documents)\/?$/.test(chemin)) return { cle: "/eglise", niveau: 0, onglet: "/eglise" };
  if (chemin === "/a-propos") return { cle: "/a-propos", niveau: 1, onglet: "/" };
  if (chemin === "/plus") return { cle: "/plus", niveau: 0, onglet: "/plus" };
  if (/^\/notes\/supprimees\/?$/.test(chemin)) return { cle: "/notes/supprimees", niveau: 1, onglet: "/notes" };
  const notes = chemin.match(/^\/notes(?:\/(\d+)(?:\/([a-z]+))?)?\/?$/);
  if (notes) {
    const [, numero, type] = notes;
    if (type) return { cle: `/notes/${numero}/${type}`, niveau: 2, onglet: "/notes" };
    if (numero) return { cle: `/notes/${numero}`, niveau: 1, onglet: "/notes" };
    return { cle: "/notes", niveau: 0, onglet: "/notes" };
  }
  return { cle: "/", niveau: 0, onglet: "/" };
}

let remplacementEnCours = false;

export function remplacerParAdresse(adresse) {
  remplacementEnCours = true;
  location.replace(adresse);
}

export function poserRang(rang) {
  rangCourant = rang;
}

export function poserCheminRoute(chemin) {
  cheminRoute = chemin;
}

export function corrigerAdresse(chemin) {
  history.replaceState(history.state, "", `#${chemin}`);
  cheminRoute = chemin;
  ecranCourant = situer(chemin);
  pile[rangCourant] = ecranCourant.cle;
  noterPile();
}

export function remonterVers(cle) {
  for (let rang = rangCourant - 1; rang >= 0; rang--) {
    if (pile[rang] === cle) {
      history.go(rang - rangCourant);
      return true;
    }
  }
  return false;
}

let changementDOnglet = false;

function remonterDansLeCours() {
  for (let rang = rangCourant - 1; rang >= 0; rang--) {
    const ecran = situer(pile[rang] || "/");
    if (ecran.onglet !== "/") continue;
    if (ecran.cle === "/") return false;
    history.go(rang - rangCourant);
    return true;
  }
  return false;
}

export function allerVersOnglet(chemin) {
  const cible = situer(chemin);
  if (!ecranCourant) return;
  if (cible.cle === ecranCourant.cle) {
    window.scrollTo({ top: 0, behavior: moinsDeMouvement.matches ? "auto" : "smooth" });
    return;
  }
  changementDOnglet = true;

  montrerNavigation(cible);
  if (cible.cle === "/" && ecranCourant.onglet !== "/" && remonterDansLeCours()) return;
  if (remonterVers(cible.cle)) return;
  if (ecranCourant.onglet === "/" || cible.cle === "/") {
    location.hash = `#${chemin}`;
  } else {
    remplacerParAdresse(`#${chemin}`);
  }
}

export function changementDEcran(chemin) {
  const ecran = situer(chemin);
  const precedent = ecranCourant;
  ecranCourant = ecran;
  const etat = history.state;
  const revisitee = Boolean(etat) && typeof etat.rang === "number";
  let sens = null;
  if (revisitee) {
    rangCourant = etat.rang;
  } else {

    if (precedent && !remplacementEnCours) rangCourant += 1;
    history.replaceState({ ...(etat || {}), rang: rangCourant }, "");
    if (precedent && precedent.cle !== ecran.cle) sens = ecran.niveau < precedent.niveau ? "arriere" : "avant";

    if (changementDOnglet) sens = null;
    pile.length = rangCourant;
  }
  remplacementEnCours = false;
  changementDOnglet = false;
  pile[rangCourant] = ecran.cle;
  noterPile();
  const autreEcran = Boolean(precedent) && precedent.cle !== ecran.cle;
  return { ecran, sens, retour: autreEcran && (revisitee || sens === "arriere") };
}
