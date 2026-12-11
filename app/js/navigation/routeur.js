import { chargerVersets } from "../donnees/contenu.js";
import { enregistrerReponseEnAttente } from "../donnees/enregistrement.js";
import { garderAllumee } from "../interface/appui.js";
import { pageFigee } from "../interface/lecture.js";
import { principal, zoneOnglets } from "../interface/page.js";
import { attendre, dureeDuStyle, moinsDeMouvement, prochaineImage } from "../outils/appareil.js";
import { afficherErreur, poserRetourVersListe } from "./ecran.js";
import { fenetreActive, fermerFenetreActive, suivreFenetreDeLEtape } from "./fenetres.js";
import {
  allerVersOnglet,
  changementDEcran,
  cheminRoute,
  ecranCourant,
  estListe,
  poserCheminRoute,
  poserRang,
  rangCourant,
  remonterVers,
  remplacerParAdresse,
  situer,
} from "./historique.js";

const DUREE_ALLUMAGE = 90;

let ligneDepart = null;

const CLASSES_ECRAN = ["ecran--attente", "ecran--entre"];

const positionsQuittees = new Map();

const lignesQuittees = new Map();

let navigation = 0;

const pourChaqueEcran = [];

export function avantChaqueEcran(faire) {
  pourChaqueEcran.push(faire);
}

let calque = null;

function retirerCalque() {
  if (calque) calque.remove();
  calque = null;
}

function poserCalque() {
  retirerCalque();
  calque = document.createElement("div");
  calque.className = "calque-quitte";
  calque.setAttribute("aria-hidden", "true");
  calque.inert = true;
  calque.style.top = `${principal.getBoundingClientRect().top}px`;

  const marges = getComputedStyle(principal);
  calque.style.padding = `${marges.paddingTop} ${marges.paddingRight} 0 ${marges.paddingLeft}`;
  for (const enfant of principal.children) calque.append(enfant.cloneNode(true));
  calque.querySelectorAll("[id]").forEach((noeud) => noeud.removeAttribute("id"));
  principal.before(calque);
}

let afficherEcran = null;

export async function afficherChemin(chemin) {
  try {
    await chargerVersets();
    return await afficherEcran(chemin);
  } catch (erreur) {
    console.error(erreur);
    afficherErreur(erreur.message);
  }
}

async function router(evenement) {
  const chemin = location.hash.replace(/^#/, "") || "/";

  if (evenement && evenement.type === "popstate" && chemin === cheminRoute) {
    const etape = history.state || {};
    const avant = rangCourant;
    if (typeof etape.rang === "number") poserRang(etape.rang);
    suivreFenetreDeLEtape(Math.sign(rangCourant - avant));
    return;
  }

  if (evenement && chemin === cheminRoute) return;
  poserCheminRoute(chemin);

  enregistrerReponseEnAttente();

  fermerFenetreActive();
  pourChaqueEcran.forEach((faire) => faire());
  const jeton = ++navigation;
  const rangAvant = rangCourant;
  const { ecran, sens, retour } = changementDEcran(chemin);
  const anime = sens === "avant" && !moinsDeMouvement.matches;

  principal.classList.remove(...CLASSES_ECRAN);
  principal.style.clipPath = "";
  retirerCalque();
  const ligne = ligneDepart;
  ligneDepart = null;
  if (sens === "avant" && ligne && principal.contains(ligne)) {
    if (!ligne.classList.contains("ligne--touchee")) {

      await prochaineImage();
      if (jeton !== navigation) return;
      ligne.classList.add("ligne--touchee");
    }
    await attendre(DUREE_ALLUMAGE);
    if (jeton !== navigation) return;
  }
  if (anime) {

    poserCalque();
    principal.classList.add("ecran--attente");
  }

  poserRetourVersListe(retour && estListe(ecran.cle) && positionsQuittees.has(ecran.cle));
  await afficherChemin(chemin);
  poserRetourVersListe(false);
  if (jeton !== navigation) return;

  principal.classList.remove(...CLASSES_ECRAN);
  if (retour && estListe(ecran.cle) && positionsQuittees.has(ecran.cle)) {
    const y = positionsQuittees.get(ecran.cle);
    if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);

    requestAnimationFrame(() => {
      if (jeton === navigation && pageFigee === null && Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y);
    });
  }

  suivreFenetreDeLEtape(evenement ? Math.sign(rangCourant - rangAvant) : 0);
  const rouverte = fenetreActive !== null;
  if (retour && lignesQuittees.has(ecran.cle)) {
    const adresse = lignesQuittees.get(ecran.cle);
    lignesQuittees.delete(ecran.cle);
    const ligne = [...principal.querySelectorAll("a.ligne-lecon, a.ligne-note")].find(
      (a) => (a.dataset.ouvrirNote || a.dataset.allerNote || a.getAttribute("href")) === adresse
    );

    if (ligne && !rouverte) {
      ligne.classList.add("ligne--revient");

      const retirer = () => ligne.classList.remove("ligne--revient");
      ligne.addEventListener("animationend", retirer, { once: true });
      setTimeout(retirer, 1000);
    }
  }
  if (anime) {

    const depasse = -principal.getBoundingClientRect().top;
    principal.style.clipPath = depasse > 0 ? `inset(${Math.ceil(depasse)}px 0 0 0)` : "";

    principal.style.setProperty("--haut-ecran", `${Math.round(window.scrollY - depasse)}px`);
    principal.classList.add("ecran--entre");
    if (calque) calque.classList.add("calque-quitte--part");
    await attendre(dureeDuStyle("--ecran-entree") + 40);
    if (jeton === navigation) {
      principal.classList.remove(...CLASSES_ECRAN);
      principal.style.clipPath = "";
      principal.style.removeProperty("--haut-ecran");
      retirerCalque();
    }
  }
}

export function marquerOnglet(nom) {
  for (const bouton of zoneOnglets.querySelectorAll('[role="tab"]')) {
    const choisi = bouton.id === `onglet-${nom}`;
    bouton.setAttribute("aria-selected", String(choisi));
    bouton.tabIndex = choisi ? 0 : -1;
  }
}

export function demarrerRouteur(tableDesAdresses) {
  afficherEcran = tableDesAdresses;
  window.addEventListener("popstate", router);
  window.addEventListener("hashchange", router);
  router();
}

export function installerRouteur() {

  document.addEventListener("click", (evenement) => {
    const lien = evenement.target.closest('a[href^="#/"]');
    if (!lien || !ecranCourant || evenement.button || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey) return;
    const chemin = lien.getAttribute("href").replace(/^#/, "") || "/";
    if (lien.closest("#navigation")) {
      evenement.preventDefault();
      allerVersOnglet(chemin);
      return;
    }
    const cible = situer(chemin);
    if (cible.cle === ecranCourant.cle) {

      evenement.preventDefault();
      if (location.hash !== `#${chemin}`) remplacerParAdresse(`#${chemin}`);
      return;
    }

    if (
      (cible.niveau < ecranCourant.niveau || "retour" in lien.dataset) &&
      !("allerNote" in lien.dataset) &&
      remonterVers(cible.cle)
    ) {
      evenement.preventDefault();
      return;
    }

    ligneDepart = lien.closest("a.ligne-lecon, a.ligne-note");
    if (ligneDepart) garderAllumee(ligneDepart);
  });

  principal.addEventListener("click", (evenement) => {
    const ligne = evenement.target.closest("a.ligne-lecon, a.ligne-note");
    if (!ligne || evenement.button || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey) return;
    if (!ecranCourant) return;

    positionsQuittees.set(ecranCourant.cle, pageFigee !== null ? pageFigee : window.scrollY);

    lignesQuittees.set(ecranCourant.cle, ligne.dataset.ouvrirNote || ligne.dataset.allerNote || ligne.getAttribute("href"));
  });

  if ("scrollRestoration" in history) history.scrollRestoration = "auto";

  zoneOnglets.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest('[role="tab"]');
    if (!bouton) return;
    marquerOnglet(bouton.id.replace("onglet-", ""));
    const adresse = bouton.dataset.adresse;
    if (adresse && location.hash !== adresse) remplacerParAdresse(adresse);
  });

  zoneOnglets.addEventListener("keydown", (evenement) => {
    const onglets = [...zoneOnglets.querySelectorAll('[role="tab"]')];
    if (!onglets.length) return;
    const courant = onglets.indexOf(document.activeElement);
    if (courant < 0) return;
    const deplacements = {
      ArrowRight: courant + 1,
      ArrowLeft: courant - 1,
      Home: 0,
      End: onglets.length - 1,
    };
    if (!(evenement.key in deplacements)) return;
    evenement.preventDefault();
    const cible = onglets[(deplacements[evenement.key] + onglets.length) % onglets.length];
    cible.focus();
    cible.click();
  });
}
