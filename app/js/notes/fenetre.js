import { index } from "../donnees/contenu.js";
import {
  enregistrerEtat,
  enregistrerReponseEnAttente,
  etat,
  mettreEnAttente,
  retirerDeLAttente,
} from "../donnees/enregistrement.js";
import {
  boutonEnDeuxTemps,
  demanderConfirmation,
  questionEnDeuxTemps,
} from "../fenetres/confirmation.js";
import { cacherAnnonce } from "../interface/annonce.js";
import { ajusterHauteur, zoneVisible } from "../interface/ecriture.js";
import {
  cacherFeuille,
  feuilleOuverte,
  montrerFeuille,
  neutraliserArrierePlan,
} from "../interface/feuilles.js";
import { glisserPourFermer } from "../interface/glisser.js";
import { figerPage, libererPage } from "../interface/lecture.js";
import { principal } from "../interface/page.js";
import { entrerFenetre, inscrireFenetre, sortirFenetre } from "../navigation/fenetres.js";
import { langueCourante, t } from "../outils/textes.js";
import { estRetiree, etiquetteDe, ETIQUETTES } from "./donnees.js";
import { rafraichirNotes } from "./liste.js";
import { espacesSimples, peindreNotes, rendreFocusAuPassage } from "./passages.js";
import { mettreDeCote } from "./retrait.js";

export let fenetreNote = null;

let zoneEcrit = null;

let zoneRetrait = null;

function creerFenetreNote() {
  fenetreNote = document.createElement("div");
  fenetreNote.className = "feuille feuille--note";
  fenetreNote.hidden = true;
  fenetreNote.innerHTML = `
    <div class="feuille__carte" role="dialog" aria-modal="true" aria-labelledby="note-titre">
      <div class="feuille__entete">
        <p class="feuille__titre" id="note-titre"></p>
        <button type="button" class="feuille__fermer feuille__ok">${t("notes.fenetre.ok")}</button>
      </div>
      <div class="feuille__corps feuille__corps--note">
        <p class="note-fenetre__lecon"></p>
        <blockquote class="note-fenetre__passage"></blockquote>
        <a class="note-fenetre__voir" href="#/" data-aller-note="" hidden>${t("notes.fenetre.voir")}</a>
        <label class="visuellement-cache" for="note-ecrit">${t("notes.fenetre.ecrit")}</label>
        <textarea id="note-ecrit" class="note-fenetre__ecrit" rows="3" autocomplete="off" autocapitalize="sentences"></textarea>
        <p class="question__etat note-fenetre__etat" aria-live="polite"></p>
        <p class="visuellement-cache" id="note-choix-titre">${t("notes.fenetre.type")}</p>
        <div class="note-fenetre__choix" role="group" aria-labelledby="note-choix-titre">
          ${ETIQUETTES.map(
            (e) =>
              `<button type="button" class="choix-note" data-choix-etiquette="${e.cle}" aria-pressed="false">` +
              `<span class="pastille pastille--${e.cle}" aria-hidden="true"></span>${e.nom}</button>`
          ).join("")}
        </div>
        <div class="note-fenetre__retrait"></div>
      </div>
    </div>`;
  document.body.appendChild(fenetreNote);
  zoneEcrit = fenetreNote.querySelector(".note-fenetre__ecrit");
  zoneRetrait = fenetreNote.querySelector(".note-fenetre__retrait");
}

const boutonRetrait = () => boutonEnDeuxTemps("retirer", t("notes.fenetre.retirer.bouton"));

const confirmationRetrait = () =>
  questionEnDeuxTemps("retirer", t("notes.fenetre.retirer.question"), t("notes.fenetre.retirer.oui"));

function calerSurZoneVisible() {
  if (!zoneVisible) return;
  fenetreNote.style.top = `${zoneVisible.offsetTop}px`;
  fenetreNote.style.height = `${zoneVisible.height}px`;
  fenetreNote.style.bottom = "auto";

  const hauteurPage = document.documentElement.clientHeight;
  fenetreNote.classList.toggle("feuille--clavier", zoneVisible.height * zoneVisible.scale < hauteurPage - 150);
}

function suivreZoneVisible(actif) {
  if (!zoneVisible) return;
  const geste = actif ? "addEventListener" : "removeEventListener";
  zoneVisible[geste]("resize", calerSurZoneVisible);
  zoneVisible[geste]("scroll", calerSurZoneVisible);
  if (actif) calerSurZoneVisible();
  else {
    fenetreNote.style.top = fenetreNote.style.height = fenetreNote.style.bottom = "";
    fenetreNote.classList.remove("feuille--clavier");
  }
}

let noteOuverte = null;

let noteAMontrer = null;

function habillerFenetreNote(note) {
  const etiquette = etiquetteDe(note.etiquette);
  fenetreNote.querySelector(".feuille__titre").textContent = etiquette.nom;
  const passage = fenetreNote.querySelector(".note-fenetre__passage");
  passage.className = `note-fenetre__passage note-fenetre__passage--${etiquette.cle}`;
  for (const bouton of fenetreNote.querySelectorAll("[data-choix-etiquette]"))
    bouton.setAttribute("aria-pressed", String(bouton.dataset.choixEtiquette === etiquette.cle));
  zoneEcrit.placeholder = etiquette.invite;
}

let noteDepuisListe = null;

export function ouvrirNote(id, { ecrire = false, depuisListe = false, aussitot = false, parHistorique = false } = {}) {
  const note = etat.notes[id];
  if (!note || !note.texte) return;
  cacherAnnonce();
  noteOuverte = id;
  noteDepuisListe = depuisListe ? { id, avant: JSON.stringify(note) } : null;
  const voir = fenetreNote.querySelector(".note-fenetre__voir");
  voir.hidden = !depuisListe;
  voir.href = `#/lecon/${Number(note.lecon)}/lecture`;
  voir.dataset.allerNote = id;
  const lecon = index && index.lecons.find((l) => l.numero === Number(note.lecon));
  fenetreNote.querySelector(".note-fenetre__lecon").textContent = lecon
    ? t("lecon.titreOnglet", { numero: lecon.numero, titre: lecon.titre })
    : t("notes.lecon", { numero: note.lecon });
  fenetreNote.querySelector(".note-fenetre__passage").textContent = espacesSimples(note.texte);
  zoneEcrit.value = note.ecrit || "";
  fenetreNote.querySelector(".note-fenetre__etat").textContent = "";
  zoneRetrait.innerHTML = boutonRetrait();
  habillerFenetreNote(note);

  if (!parHistorique) entrerFenetre({ type: "note", id, depuisListe });
  figerPage();
  suivreZoneVisible(true);
  montrerFeuille(fenetreNote, { aussitot });
  neutraliserArrierePlan(true);
  ajusterHauteur(zoneEcrit);
  (ecrire ? zoneEcrit : fenetreNote.querySelector(".feuille__fermer")).focus({ preventScroll: true });
}

export function fermerNote({ rendreFocus = true, aussitot = false, parHistorique = false } = {}) {
  enregistrerReponseEnAttente();
  if (!parHistorique) sortirFenetre();
  const id = noteOuverte;

  if (document.activeElement === zoneEcrit) zoneEcrit.blur();
  suivreZoneVisible(false);
  cacherFeuille(fenetreNote, { aussitot });
  neutraliserArrierePlan(false);
  libererPage();
  noteOuverte = null;
  const depuisListe = noteDepuisListe;
  noteDepuisListe = null;
  if (!rendreFocus) return;
  if (!depuisListe) {
    rendreFocusAuPassage(id);
    return;
  }

  const y = window.scrollY;
  const changee = JSON.stringify(etat.notes[id]) !== depuisListe.avant;
  const lignes = () => [...principal.querySelectorAll("a.ligne-note[data-ouvrir-note]")];
  const rang = lignes().findIndex((a) => a.dataset.ouvrirNote === id);

  const remettreFocus = () => {
    const toutes = lignes();
    const ligne = toutes.find((a) => a.dataset.ouvrirNote === id) || toutes[Math.min(Math.max(rang, 0), toutes.length - 1)];
    if (ligne) ligne.focus({ preventScroll: true });
  };
  if (!changee) {
    remettreFocus();
    return;
  }
  rafraichirNotes().then(() => {
    window.scrollTo(0, Math.min(y, document.documentElement.scrollHeight - window.innerHeight));
    remettreFocus();
  });
}

let minuterieEcrit = null;

function enregistrerEcrit() {
  clearTimeout(minuterieEcrit);
  retirerDeLAttente(enregistrerEcrit);
  const note = noteOuverte && etat.notes[noteOuverte];
  if (!note) return;
  note.ecrit = zoneEcrit.value;
  const ok = enregistrerEtat();
  fenetreNote.querySelector(".note-fenetre__etat").textContent = ok
    ? ""
    : t("notes.fenetre.refus");
}

export function installerFenetreNote() {
  creerFenetreNote();

  inscrireFenetre("note", {
    fermer: (options, { memeEcran }) => fermerNote({ ...options, rendreFocus: memeEcran }),
    rouvrir: (fenetre, options) => {
      const note = etat.notes[fenetre.id];
      if (!note || !note.texte || estRetiree(note) || (note.langue || "fr") !== langueCourante()) return false;
      ouvrirNote(fenetre.id, { ...options, depuisListe: Boolean(fenetre.depuisListe) });
      return true;
    },
  });

  zoneEcrit.addEventListener("input", () => {
    ajusterHauteur(zoneEcrit);
    clearTimeout(minuterieEcrit);
    mettreEnAttente(enregistrerEcrit);
    minuterieEcrit = setTimeout(enregistrerEcrit, 400);
  });

  zoneEcrit.addEventListener("blur", enregistrerReponseEnAttente);

  fenetreNote.addEventListener("click", (evenement) => {
    if (evenement.target === fenetreNote || evenement.target.closest(".feuille__fermer")) {
      fermerNote();
      return;
    }
    const voir = evenement.target.closest(".note-fenetre__voir");
    if (voir) {

      noteAMontrer = voir.dataset.allerNote;
      return;
    }
    const choix = evenement.target.closest("[data-choix-etiquette]");
    if (choix) {
      const note = noteOuverte && etat.notes[noteOuverte];
      if (!note) return;
      note.etiquette = choix.dataset.choixEtiquette;
      enregistrerEtat();
      habillerFenetreNote(note);
      peindreNotes();
      return;
    }
    const retrait = evenement.target.closest('[data-retirer="demander"]');
    if (!retrait) return;
    demanderConfirmation(confirmationRetrait(), retrait).then((oui) => {
      if (!oui || !feuilleOuverte(fenetreNote)) return;
      const id = noteOuverte;
      enregistrerReponseEnAttente();

      mettreDeCote(id);
      peindreNotes();
      fermerNote();
    });
  });

  principal.addEventListener("click", (evenement) => {
    const marque = evenement.target.closest("mark.note-passage");
    if (!marque || evenement.target.closest(".ref, a, button")) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;
    ouvrirNote(marque.dataset.note);
  });

  principal.addEventListener("keydown", (evenement) => {
    const marque = evenement.target.closest && evenement.target.closest("mark.note-passage[tabindex]");
    if (!marque || (evenement.key !== "Enter" && evenement.key !== " ")) return;
    evenement.preventDefault();
    ouvrirNote(marque.dataset.note);
  });

  principal.addEventListener("click", (evenement) => {
    const ligne = evenement.target.closest("a.ligne-note[data-ouvrir-note]");
    if (!ligne || evenement.defaultPrevented) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    ouvrirNote(ligne.dataset.ouvrirNote, { depuisListe: true });
  });

  glisserPourFermer(fenetreNote, () => fermerNote());
}

export function prendreNoteAMontrer() {
  const id = noteAMontrer;
  noteAMontrer = null;
  return id;
}
