import { enregistrerEtat, estObjet, etat } from "../donnees/enregistrement.js";
import { annoncer } from "../interface/annonce.js";
import { eteindreAppui } from "../interface/appui.js";
import { principal } from "../interface/page.js";
import { aChaqueAffichage, oublierEcranAffiche } from "../navigation/ecran.js";
import { moinsDeMouvement } from "../outils/appareil.js";
import { deDroiteAGauche, t } from "../outils/textes.js";
import { boutonModifier, enModification, rafraichirNotes } from "./liste.js";

const LARGEUR_RETIRER = 88;

let ligneOuverte = null;

let clicIgnoreJusqua = 0;

function rendreRetirerAtteignable(cadre, oui) {
  const bouton = cadre.querySelector(".ligne-note__retirer");
  if (!bouton) return;
  bouton.tabIndex = oui ? 0 : -1;
  if (oui) bouton.removeAttribute("aria-hidden");
  else bouton.setAttribute("aria-hidden", "true");
}

const minuteriesRetirer = new WeakMap();

function revelerRetirer(cadre) {
  clearTimeout(minuteriesRetirer.get(cadre));
  cadre.classList.add("ligne-note-cadre--revele");
}

function cacherRetirerApresRetour(cadre) {
  clearTimeout(minuteriesRetirer.get(cadre));
  minuteriesRetirer.set(
    cadre,
    setTimeout(() => {
      if (!cadre.classList.contains("ligne-note-cadre--ouverte") && !cadre.classList.contains("ligne-note-cadre--glisse"))
        cadre.classList.remove("ligne-note-cadre--revele");
    }, 300)
  );
}

function fermerLigne() {
  if (!ligneOuverte) return;
  ligneOuverte.classList.remove("ligne-note-cadre--ouverte");
  rendreRetirerAtteignable(ligneOuverte, false);
  cacherRetirerApresRetour(ligneOuverte);
  ligneOuverte = null;
}

function ouvrirLigne(cadre) {
  if (ligneOuverte && ligneOuverte !== cadre) fermerLigne();
  revelerRetirer(cadre);
  cadre.classList.add("ligne-note-cadre--ouverte");
  rendreRetirerAtteignable(cadre, true);
  ligneOuverte = cadre;
}

function basculerModification(oui) {
  boutonModifier.setAttribute("aria-pressed", String(oui));
  boutonModifier.textContent = oui ? t("notes.fenetre.ok") : t("notes.modifier");
  fermerLigne();
  const liste = principal.querySelector(".liste-notes");
  if (!liste) return;
  liste.classList.toggle("liste-notes--modification", oui);
  liste.querySelectorAll(".ligne-note-cadre").forEach((cadre) => rendreRetirerAtteignable(cadre, oui));
}

const retraitsEnAttente = [];

const oublierRetraits = () => {
  retraitsEnAttente.length = 0;
};

function retirerDepuisListe(cadre) {
  const id = cadre.querySelector("[data-retirer-note]").dataset.retirerNote;
  if (!etat.notes[id]) return;
  mettreDeCote(id);
  if (cadre === ligneOuverte) ligneOuverte = null;

  oublierEcranAffiche();

  const voisin = cadre.nextElementSibling || cadre.previousElementSibling;
  const finir = () => {
    cadre.remove();
    const liste = principal.querySelector(".liste-notes");
    if (liste && !liste.children.length) {
      basculerModification(false);
      rafraichirNotes();
    } else if (voisin && voisin.isConnected) {
      const cible = enModification() ? voisin.querySelector(".ligne-note__retirer") : voisin.querySelector(".ligne-note");
      if (cible) cible.focus({ preventScroll: true });
    }
  };
  if (moinsDeMouvement.matches) finir();
  else {

    cadre.style.height = `${cadre.getBoundingClientRect().height}px`;
    void cadre.offsetHeight;
    cadre.classList.add("ligne-note-cadre--retiree");
    cadre.style.height = "0px";
    setTimeout(finir, 260);
  }
}

export function mettreDeCote(id) {
  const avant = etat.notes[id];
  if (!avant) return;
  etat.notes[id] = { ...avant, retiree: Date.now() };
  if (!enregistrerEtat()) {
    annoncer(t("notes.retraitRefus"));
    return;
  }
  retraitsEnAttente.push({ id, note: avant });
  const nombre = retraitsEnAttente.length;
  annoncer(nombre === 1 ? t("notes.retireeUne") : t("notes.retirees", { n: nombre }), {
    libelle: t("confirmation.annuler"),
    fin: oublierRetraits,
    garder: true,
    faire: async () => {
      const etaitEnModification = enModification();
      if (!estObjet(etat.notes)) etat.notes = {};
      for (const retrait of retraitsEnAttente) etat.notes[retrait.id] = retrait.note;
      oublierRetraits();
      enregistrerEtat();
      await rafraichirNotes();

      if (etaitEnModification && !boutonModifier.hidden) basculerModification(true);
    },
  });
}

let glisse = null;
const sensX = () => (deDroiteAGauche() ? -1 : 1);

function finirGlisse(annule) {
  if (!glisse) return;
  const { cadre, ligne, x, actif } = glisse;
  glisse = null;
  if (!actif) return;
  clicIgnoreJusqua = performance.now() + 400;
  ligne.style.transition = "";
  const retirer = cadre.querySelector(".ligne-note__retirer");

  if (retirer) retirer.style.width = retirer.style.transition = "";
  const largeur = cadre.getBoundingClientRect().width;
  if (!annule && x < -largeur * 0.6) {

    ligne.style.transform = `translateX(${-largeur * sensX()}px)`;
    retirerDepuisListe(cadre);
    return;
  }
  cadre.classList.remove("ligne-note-cadre--glisse", "ligne-note-cadre--loin");
  ligne.style.transform = "";
  if (!annule && x < -LARGEUR_RETIRER / 2) ouvrirLigne(cadre);
  else if (cadre === ligneOuverte) fermerLigne();
  else cacherRetirerApresRetour(cadre);
}

export function installerRetrait() {

  aChaqueAffichage(() => {
    ligneOuverte = null;
    boutonModifier.hidden = true;
    boutonModifier.setAttribute("aria-pressed", "false");
    boutonModifier.textContent = t("notes.modifier");
  });

  boutonModifier.addEventListener("click", () => basculerModification(!enModification()));

  principal.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-retirer-note]");
    if (bouton) retirerDepuisListe(bouton.closest(".ligne-note-cadre"));
  });

  principal.addEventListener(
    "click",
    (evenement) => {
      if (evenement.target.closest("[data-retirer-note]")) return;
      const ligne = evenement.target.closest(".ligne-note-cadre a.ligne-note");
      if (performance.now() < clicIgnoreJusqua || (ligneOuverte && ligne) || (ligne && enModification())) {
        evenement.preventDefault();
        evenement.stopPropagation();
        if (!enModification()) fermerLigne();
      }
    },
    true
  );

  principal.addEventListener("pointerdown", (evenement) => {
    if (evenement.pointerType === "mouse" || enModification()) return;
    if (glisse) finirGlisse(true);
    const ligne = evenement.target.closest(".ligne-note-cadre a.ligne-note");
    if (!ligne) return;
    const cadre = ligne.parentElement;
    glisse = {
      cadre,
      ligne,
      x0: evenement.clientX,
      y0: evenement.clientY,
      depart: cadre === ligneOuverte ? -LARGEUR_RETIRER : 0,
      actif: false,
      x: 0,
      id: evenement.pointerId,
    };
  });

  principal.addEventListener("pointermove", (evenement) => {
    if (!glisse || evenement.pointerId !== glisse.id) return;
    const dx = (evenement.clientX - glisse.x0) * sensX();
    const dy = evenement.clientY - glisse.y0;
    if (!glisse.actif) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        glisse = null;
        return;
      }

      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy) * 2) return;
      glisse.actif = true;
      revelerRetirer(glisse.cadre);
      glisse.cadre.classList.add("ligne-note-cadre--glisse");
      eteindreAppui();
      if (ligneOuverte && ligneOuverte !== glisse.cadre) fermerLigne();
      try {
        glisse.ligne.setPointerCapture(evenement.pointerId);
      } catch {

      }
    }

    const largeur = glisse.cadre.getBoundingClientRect().width;
    glisse.x = Math.max(-largeur, Math.min(0, glisse.depart + dx));
    glisse.ligne.style.transition = "none";
    glisse.ligne.style.transform = `translateX(${glisse.x * sensX()}px)`;

    const retirer = glisse.cadre.querySelector(".ligne-note__retirer");
    if (retirer) {
      retirer.style.transition = "none";
      retirer.style.width = `${Math.max(LARGEUR_RETIRER, -glisse.x)}px`;
    }
    glisse.cadre.classList.toggle("ligne-note-cadre--loin", glisse.x < -largeur * 0.6);
  });

  principal.addEventListener("pointerup", () => finirGlisse(false));

  principal.addEventListener("pointercancel", () => finirGlisse(true));

  window.addEventListener("scroll", () => fermerLigne(), { passive: true });
}
