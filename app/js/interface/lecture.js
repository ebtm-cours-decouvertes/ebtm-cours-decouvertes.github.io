import { enregistrerEtat, etat } from "../donnees/enregistrement.js";
import {
  ajusterHauteurBarre,
  barre,
  hauteurBarre,
  navigationBas,
  principal,
  zoneOnglets,
} from "./page.js";

const ALIGNEMENT_MS = 120;

const SEUIL_OMBRE = 4;

let minuterieAlignement = null;

const COURSE_RANGER = 16;

const COURSE_MONTRER = 10;

const COURSE_MONTRER_EXERCICES = 120;

let seuilMontrer = COURSE_MONTRER;

let barresRangeables = false;

let derniereY = 0;

let course = 0;

let defilementDuLecteur = false;

const gesteDuLecteur = () => {
  defilementDuLecteur = true;
};

function montrerOnglets() {
  barre.classList.remove("barre--onglets-rangees");
}

export function rendreOngletsRangeables(onglet) {
  const avecRangee = Boolean(zoneOnglets.querySelector(".onglets"));
  const lecture = onglet === "lecture" || onglet === "document";
  barre.classList.toggle("barre--onglets", avecRangee);
  barre.classList.toggle("barre--rangee-mobile", avecRangee && onglet === "lecture");
  barresRangeables = avecRangee || lecture;
  seuilMontrer = lecture ? COURSE_MONTRER : COURSE_MONTRER_EXERCICES;
  derniereY = Math.max(0, window.scrollY);
  course = 0;
}

export function reposerBarre() {
  barre.classList.remove("barre--flottante", "barre--onglets", "barre--onglets-rangees", "barre--rangee-mobile");
  barresRangeables = false;
  defilementDuLecteur = false;
  derniereY = 0;
  course = 0;
  lectureEnCours = null;
}

function auRepos() {
  memoriserLecture();
}

const PREMIERS_BLOCS_IGNORES = 2;

let lectureEnCours = null;

let minuterieLecture = null;

export function blocsDuPanneau() {
  let conteneur = principal.querySelector(".panneau:not([hidden])");
  if (!conteneur) return [];

  const article = conteneur.querySelector(":scope > article.lecture");
  if (article) return [...article.children, ...[...conteneur.children].filter((enfant) => enfant !== article)];

  while (conteneur.children.length === 1 && conteneur.firstElementChild.children.length > 1) {
    conteneur = conteneur.firstElementChild;
  }
  return [...conteneur.children];
}

function blocEnHautDeLEcran(blocs) {
  const limite = hauteurBarre + 8;
  for (let i = 0; i < blocs.length; i++) {
    if (blocs[i].getBoundingClientRect().bottom > limite) return i;
  }
  return blocs.length - 1;
}

function memoriserLecture() {
  if (!lectureEnCours) return;
  const blocs = blocsDuPanneau();
  if (blocs.length === 0) return;

  const finAtteinte = window.scrollY + window.innerHeight >= document.body.scrollHeight - 24;
  const index = blocEnHautDeLEcran(blocs);

  if (finAtteinte || index < PREMIERS_BLOCS_IGNORES) delete etat.lectures[lectureEnCours];
  else etat.lectures[lectureEnCours] = index;

  clearTimeout(minuterieLecture);
  minuterieLecture = setTimeout(enregistrerEtat, 500);
}

export function reprendreLecture(cle) {
  lectureEnCours = cle;
  const index = etat.lectures[cle];
  if (typeof index !== "number") return;
  const blocs = blocsDuPanneau();
  const cible = blocs[index];
  if (!cible) return;

  ajusterHauteurBarre();
  const y = cible.getBoundingClientRect().top + window.scrollY - hauteurBarre - 8;
  window.scrollTo(0, Math.max(0, y));
}

const rvb = (valeur) => {
  const m = /^#([0-9a-f]{6})$/i.exec(valeur.trim());
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null;
};
let teintesLueur = null;
let derniereCouleurTheme = null;

const RELECTURE_MS = 100;
let pointFixe = null;
let derniereRelecture = 0;
let relectureDifferee = null;

function faireRelireCouleurHeure() {
  clearTimeout(relectureDifferee);
  const ecart = performance.now() - derniereRelecture;
  if (ecart < RELECTURE_MS) {
    relectureDifferee = setTimeout(faireRelireCouleurHeure, RELECTURE_MS - ecart);
    return;
  }
  derniereRelecture = performance.now();
  if (!pointFixe) {
    pointFixe = document.createElement("div");
    pointFixe.className = "relecture-heure";
    pointFixe.setAttribute("aria-hidden", "true");
    document.body.append(pointFixe);
  }
  pointFixe.style.display = pointFixe.style.display === "none" ? "" : "none";
}

export function suivreLueurMaintenant() {
  suivreLueur(Math.max(0, window.scrollY));
}

const MI_RANGEE = 28;

let hauteurEntete = 0;

function suivreLueur(y) {
  barre.style.setProperty("--defile", `${y}px`);
  const racine = document.documentElement;
  const apparence = racine.dataset.apparence || "clair";
  if (!teintesLueur || teintesLueur.apparence !== apparence) {
    const styles = getComputedStyle(racine);
    teintesLueur = {
      apparence,
      haut: rvb(styles.getPropertyValue("--lueur-haut")),
      fond: rvb(styles.getPropertyValue("--fond")),
      hauteur: parseFloat(styles.getPropertyValue("--lueur-hauteur")) || 440,
    };
  }
  const { haut, fond, hauteur } = teintesLueur;
  if (!haut || !fond) return;
  const teinte = (decalage) => {
    const part = Math.min(1, decalage / hauteur);
    return `rgb(${haut.map((v, i) => Math.round(v + (fond[i] - v) * part)).join(" ")})`;
  };
  const couleur = teinte(y);
  barre.style.setProperty("--lueur-ici", couleur);

  barre.style.setProperty("--lueur-rangee", teinte(y + hauteurEntete + MI_RANGEE));
  racine.style.backgroundColor = couleur;
  document.body.style.backgroundColor = couleur;

  if (couleur !== derniereCouleurTheme) {
    derniereCouleurTheme = couleur;
    const theme = document.querySelector('meta[name="theme-color"]');
    if (theme) theme.setAttribute("content", couleur);
    faireRelireCouleurHeure();
  }
}

function surDefilement() {

  if (pageFigee !== null) return;
  const y = Math.max(0, window.scrollY);
  barre.classList.toggle("barre--flottante", y > SEUIL_OMBRE);
  suivreLueur(y);

  clearTimeout(minuterieAlignement);
  minuterieAlignement = setTimeout(auRepos, ALIGNEMENT_MS);

  if (!barresRangeables) return;
  const delta = y - derniereY;
  derniereY = y;
  if (delta === 0) return;
  if (!defilementDuLecteur) {
    course = 0;
    return;
  }
  if (y <= 0) {
    course = 0;
    montrerOnglets();
    return;
  }

  if (delta > 0 !== course > 0) course = 0;
  course += delta;
  if (course > COURSE_RANGER) {
    barre.classList.add("barre--onglets-rangees");
    course = 0;
  } else if (course < -seuilMontrer) {
    montrerOnglets();
    course = 0;
  }
}

export let pageFigee = null;

export function figerPage() {
  if (pageFigee !== null) return;
  pageFigee = window.scrollY;
  Object.assign(document.body.style, { position: "fixed", top: `-${pageFigee}px`, left: "0", right: "0" });
}

export function noterPositionSansDefilement(y = window.scrollY) {
  derniereY = y;
}

export function libererPage() {
  if (pageFigee === null) return;
  const y = pageFigee;
  Object.assign(document.body.style, { position: "", top: "", left: "", right: "" });
  derniereY = y;
  window.scrollTo(0, y);
  pageFigee = null;
}

export function installerLecture() {
  for (const type of ["touchstart", "wheel", "keydown", "pointerdown"])
    window.addEventListener(type, gesteDuLecteur, { passive: true, capture: true });

  zoneOnglets.addEventListener("focusin", montrerOnglets);

  navigationBas.addEventListener("focusin", montrerOnglets);

  window.addEventListener("scroll", surDefilement, { passive: true });

  new MutationObserver(() => suivreLueur(Math.max(0, window.scrollY))).observe(document.documentElement, { attributes: true, attributeFilter: ["data-apparence"] });
  suivreLueur(Math.max(0, window.scrollY));
  const entete = barre.querySelector(".entete");
  if (entete && "ResizeObserver" in window) {
    new ResizeObserver(() => {
      hauteurEntete = entete.getBoundingClientRect().height;
      suivreLueur(Math.max(0, window.scrollY));
    }).observe(entete, { box: "border-box" });
  }
}
