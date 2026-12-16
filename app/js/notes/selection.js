import { enregistrerEtat, estObjet, etat } from "../donnees/enregistrement.js";
import { annonceGardee, annoncer, cacherAnnonce } from "../interface/annonce.js";
import { brancherAutourDesFeuilles, dureeFermetureFeuille } from "../interface/feuilles.js";
import { avantChaqueEcran } from "../navigation/routeur.js";
import { auDoigt } from "../outils/appareil.js";
import { DANS_UN_MOT } from "../outils/html.js";
import { langueCourante, t } from "../outils/textes.js";
import { etiquetteDe, ETIQUETTES } from "./donnees.js";
import { fenetreNote, ouvrirNote } from "./fenetre.js";
import {
  articleDeLecture,
  peindreNotes,
  positionDans,
  rendreFocusAuPassage,
  texteDuBloc,
} from "./passages.js";

const DANS_UN_MOT_OU_LIE = new RegExp(`[${DANS_UN_MOT}’'-]`, "u");

function lireSelection() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const plage = selection.getRangeAt(0);
  const article = articleDeLecture();
  if (!article || article.closest("[hidden]")) return null;
  const elementDe = (n) => (n.nodeType === 1 ? n : n.parentElement);
  const bloc = elementDe(plage.startContainer) && elementDe(plage.startContainer).closest("[data-bloc]");
  if (!bloc || !article.contains(bloc)) return null;

  const texte = texteDuBloc(bloc);
  let debut = positionDans(bloc, plage.startContainer, plage.startOffset);
  let fin = bloc.contains(plage.endContainer) ? positionDans(bloc, plage.endContainer, plage.endOffset) : texte.length;
  while (debut < fin && /\s/.test(texte[debut])) debut++;
  while (fin > debut && /\s/.test(texte[fin - 1])) fin--;
  const lettre = (c) => c !== undefined && DANS_UN_MOT_OU_LIE.test(c);
  while (debut > 0 && lettre(texte[debut - 1]) && lettre(texte[debut])) debut--;
  while (fin < texte.length && lettre(texte[fin]) && lettre(texte[fin - 1])) fin++;
  if (fin - debut < 2) return null;

  for (const marque of bloc.querySelectorAll("mark.note-passage")) {
    const md = positionDans(bloc, marque, 0);
    const mf = md + texteDuBloc(marque).length;
    if (md < fin && mf > debut) return { existante: marque.dataset.note };
  }
  return {
    lecon: Number(article.closest("[data-lecon]").dataset.lecon),
    adresse: bloc.dataset.bloc,
    debut,
    fin,
    texte: texte.slice(debut, fin),
    plage,
  };
}

let barreNotes = null;

function creerBarreNotes() {
  barreNotes = document.createElement("div");
  barreNotes.className = "barre-notes";
  barreNotes.setAttribute("role", "toolbar");
  barreNotes.setAttribute("aria-label", t("notes.selection.nom"));
  barreNotes.hidden = true;
  barreNotes.innerHTML = ETIQUETTES.map(
    (e) =>
      `<button type="button" class="barre-notes__choix" data-etiquette="${e.cle}">` +
      `<span class="pastille pastille--${e.cle}" aria-hidden="true"></span>${e.nom}</button>`
  ).join("");
  document.body.appendChild(barreNotes);
}

let choixEnCours = null;

let minuterieBarre = null;

export const barreNotesVisible = () => barreNotes.classList.contains("barre-notes--visible");

function montrerBarreNotes(plage) {
  clearTimeout(minuterieBarre);
  barreNotes.hidden = false;

  const passage = plage.getBoundingClientRect();
  const trajet = new DOMMatrix(getComputedStyle(barreNotes).transform).m42;
  const hautBarre = barreNotes.getBoundingClientRect().top - trajet;
  barreNotes.classList.add("barre-notes--visible");
  if (passage.bottom > hautBarre - 16) window.scrollBy(0, passage.bottom - hautBarre + 32);
}

export function cacherBarreNotes() {
  choixEnCours = null;
  clearTimeout(minuterieBarre);
  if (barreNotes.hidden) return;
  barreNotes.classList.remove("barre-notes--visible");
  minuterieBarre = setTimeout(() => {
    if (!barreNotesVisible()) barreNotes.hidden = true;
  }, dureeFermetureFeuille());
}

function examinerSelection() {

  if (document.body.style.overflow === "hidden") return;
  const choix = lireSelection();
  if (!choix) {
    cacherBarreNotes();
    return;
  }
  if (choix.existante) {
    window.getSelection().removeAllRanges();
    cacherBarreNotes();
    ouvrirNote(choix.existante);
    return;
  }

  const memePassage =
    choixEnCours && choixEnCours.adresse === choix.adresse && choixEnCours.debut === choix.debut && choixEnCours.fin === choix.fin;
  choixEnCours = choix;
  if (!barreNotesVisible() || !memePassage) montrerBarreNotes(choix.plage);
}

let attenteSelection = null;

let sourisEnfoncee = false;

const finDuDoigt = (evenement) => {
  if (evenement.pointerType !== "touch" || barreNotes.contains(evenement.target)) return;
  clearTimeout(attenteSelection);
  attenteSelection = setTimeout(examinerSelection, 10);
};

let doigtSurChoix = null;

let ignorerClicJusqua = 0;

function noter(cle) {
  const choix = choixEnCours;
  if (!choix) return;
  const id = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  if (!estObjet(etat.notes)) etat.notes = {};
  etat.notes[id] = {
    lecon: choix.lecon,
    bloc: choix.adresse,
    debut: choix.debut,
    fin: choix.fin,
    texte: choix.texte,
    etiquette: cle,
    ecrit: "",
    cree: Date.now(),
    langue: langueCourante(),
  };
  const ok = enregistrerEtat();
  const auClavier = barreNotes.contains(document.activeElement);
  const selection = window.getSelection();
  if (selection) selection.removeAllRanges();
  cacherBarreNotes();
  peindreNotes();
  const etiquette = etiquetteDe(cle);
  const REFUS = t("notes.selection.refus");
  if (etiquette.ecrire) {
    ouvrirNote(id, { ecrire: true });

    if (!ok) fenetreNote.querySelector(".note-fenetre__etat").textContent = REFUS;
    return;
  }
  if (!ok) annoncer(REFUS);
  else annoncer(t("notes.selection.note", { sorte: etiquette.nom }), { libelle: t("confirmation.annuler"), faire: () => retirerNote(id) });

  if (auClavier) rendreFocusAuPassage(id);
}

function retirerNote(id) {
  delete etat.notes[id];
  enregistrerEtat();
  peindreNotes();
}

export function installerSelection() {
  creerBarreNotes();

  brancherAutourDesFeuilles({
    ouverture: cacherBarreNotes,

    fermeture: () => setTimeout(examinerSelection, 0),
  });

  document.addEventListener(
    "pointerdown",
    (evenement) => {
      if (evenement.pointerType === "mouse" && evenement.button === 0 && !barreNotes.contains(evenement.target))
        sourisEnfoncee = true;
    },
    true
  );

  window.addEventListener("pointercancel", finDuDoigt, true);

  window.addEventListener(
    "pointerup",
    (evenement) => {
      if (evenement.pointerType === "touch") return finDuDoigt(evenement);
      if (evenement.pointerType !== "mouse" || !sourisEnfoncee) return;
      sourisEnfoncee = false;
      clearTimeout(attenteSelection);
      attenteSelection = setTimeout(examinerSelection, 10);
    },
    true
  );

  document.addEventListener("selectionchange", () => {
    clearTimeout(attenteSelection);
    if (sourisEnfoncee) {
      if (barreNotesVisible()) cacherBarreNotes();
      return;
    }
    attenteSelection = setTimeout(examinerSelection, auDoigt.matches ? 350 : 120);
  });

  barreNotes.addEventListener("pointerdown", (evenement) => {
    const bouton = evenement.target.closest("button");
    if (!bouton) return;
    evenement.preventDefault();
    doigtSurChoix = evenement.pointerType === "touch" ? bouton : null;
  });

  barreNotes.addEventListener("pointerup", (evenement) => {
    const bouton = evenement.target.closest("button");
    if (doigtSurChoix && bouton === doigtSurChoix) {
      evenement.preventDefault();
      ignorerClicJusqua = performance.now() + 700;
      noter(bouton.dataset.etiquette);
    }
    doigtSurChoix = null;
  });

  barreNotes.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("button");
    if (!bouton || performance.now() < ignorerClicJusqua) return;
    noter(bouton.dataset.etiquette);
  });

  document.addEventListener(
    "click",
    (evenement) => {
      if (performance.now() >= ignorerClicJusqua || barreNotes.contains(evenement.target)) return;
      ignorerClicJusqua = 0;
      evenement.stopPropagation();
      evenement.preventDefault();
    },
    true
  );

  avantChaqueEcran(() => {
    cacherBarreNotes();
    if (!annonceGardee) cacherAnnonce();
  });
}
