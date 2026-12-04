import { annoncer } from "../interface/annonce.js";
import { hauteurBarre, principal } from "../interface/page.js";
import { t } from "../outils/textes.js";
import { etiquetteDe, notesValides } from "./donnees.js";

export const espacesSimples = (texte) => texte.replace(/\s+/g, " ").trim();

function noeudsTexte(bloc) {
  const marcheur = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement && n.parentElement.closest(".hors-texte") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const noeuds = [];
  while (marcheur.nextNode()) noeuds.push(marcheur.currentNode);
  return noeuds;
}

export function texteDuBloc(bloc) {
  return noeudsTexte(bloc)
    .map((n) => n.data)
    .join("")
    .replace(/\u00a0/g, " ");
}

export function positionDans(bloc, noeud, decalage) {
  const plage = document.createRange();
  plage.setStart(bloc, 0);
  plage.setEnd(noeud, decalage);
  const copie = plage.cloneContents();
  copie.querySelectorAll(".hors-texte").forEach((e) => e.remove());
  return copie.textContent.length;
}

const ENGLOBABLES = new Set(["EM", "STRONG"]);

function envelopper(bloc, debut, fin, note) {
  const couverts = new Set();
  let cumul = 0;
  for (const noeud of noeudsTexte(bloc)) {
    const d = cumul;
    const f = cumul + noeud.data.length;
    cumul = f;
    if (f <= debut || d >= fin) continue;
    let morceau = noeud;
    const a = Math.max(debut, d) - d;
    const b = Math.min(fin, f) - d;
    if (b < morceau.data.length) morceau.splitText(b);
    if (a > 0) morceau = morceau.splitText(a);

    if (!morceau.data.trim() && morceau.data.includes("\n")) continue;
    couverts.add(morceau);
  }

  const rempli = (element) =>
    ENGLOBABLES.has(element.tagName) && noeudsTexte(element).every((n) => couverts.has(n));
  const hauts = [];
  for (const noeud of couverts) {
    let haut = noeud;
    while (haut.parentElement !== bloc && rempli(haut.parentElement)) haut = haut.parentElement;
    if (!hauts.includes(haut)) hauts.push(haut);
  }

  const groupes = [];
  for (const haut of hauts) {
    let precedent = haut.previousSibling;
    while (precedent && precedent.nodeName === "BR") precedent = precedent.previousSibling;
    const dernier = groupes[groupes.length - 1];
    if (dernier && precedent === dernier[dernier.length - 1]) dernier.push(haut);
    else groupes.push([haut]);
  }
  const marques = groupes.map((groupe) => {
    const marque = document.createElement("mark");
    marque.className = `note-passage note--${note.etiquette}`;
    marque.dataset.note = note.id;
    const dernier = groupe[groupe.length - 1];
    groupe[0].before(marque);
    for (let n = marque.nextSibling; n; ) {
      const suivant = n.nextSibling;
      marque.append(n);
      if (n === dernier) break;
      n = suivant;
    }
    return marque;
  });
  if (marques.length) {
    const nom = document.createElement("span");
    nom.className = "visuellement-cache hors-texte";
    nom.textContent = t("notes.passage", { sorte: etiquetteDe(note.etiquette).nom });
    marques[0].prepend(nom);

    marques[0].tabIndex = 0;
    marques[0].setAttribute("role", "button");
  }
}

function effacerMarques(racine) {
  racine.querySelectorAll("mark.note-passage").forEach((marque) => {
    marque.querySelectorAll(".hors-texte").forEach((e) => e.remove());
    marque.replaceWith(...marque.childNodes);
  });
  racine.querySelectorAll("[data-bloc]").forEach((bloc) => bloc.normalize());
}

function trouverPres(texte, cherche, pres) {
  let meilleure = -1;
  for (let i = texte.indexOf(cherche); i >= 0; i = texte.indexOf(cherche, i + 1)) {
    if (meilleure < 0 || Math.abs(i - pres) < Math.abs(meilleure - pres)) meilleure = i;
  }
  return meilleure;
}

function situerNote(article, note) {

  const bloc = [...article.querySelectorAll("[data-bloc]")].find((b) => b.dataset.bloc === note.bloc);
  note = { ...note, texte: String(note.texte).replace(/\u00a0/g, " ") };
  if (bloc) {
    const texte = texteDuBloc(bloc);
    if (texte.slice(note.debut, note.fin) === note.texte) return { bloc, debut: note.debut, fin: note.fin };
    const i = trouverPres(texte, note.texte, note.debut);
    if (i >= 0) return { bloc, debut: i, fin: i + note.texte.length };
  }
  for (const autre of article.querySelectorAll("[data-bloc]")) {
    const i = texteDuBloc(autre).indexOf(note.texte);
    if (i >= 0) return { bloc: autre, debut: i, fin: i + note.texte.length };
  }
  return null;
}

export function articleDeLecture() {
  return principal.querySelector("#panneau-lecture .lecture");
}

export function peindreNotes() {
  const article = articleDeLecture();
  if (!article) return;
  const numero = Number(article.closest("[data-lecon]").dataset.lecon);
  effacerMarques(article);
  for (const note of notesValides()) {
    if (note.lecon !== numero) continue;
    const place = situerNote(article, note);
    if (place) envelopper(place.bloc, place.debut, place.fin, note);
  }
}

export function rendreFocusAuPassage(id) {
  const marque = principal.querySelector(`mark.note-passage[tabindex="0"][data-note="${CSS.escape(id)}"]`);
  (marque || principal).focus({ preventScroll: true });
}

export function montrerNoteDansLecon(id) {
  const marques = principal.querySelectorAll(`mark.note-passage[data-note="${id}"]`);
  if (!marques.length) {
    annoncer(t("notes.passageIntrouvable"));
    return;
  }
  const y = marques[0].getBoundingClientRect().top + window.scrollY - hauteurBarre - window.innerHeight * 0.2;
  window.scrollTo(0, Math.max(0, y));
  marques.forEach((marque) => {
    marque.classList.add("note-passage--montre");
    const eteindre = () => marque.classList.remove("note-passage--montre");
    marque.addEventListener("animationend", eteindre, { once: true });
    setTimeout(eteindre, 2500);
  });
}

