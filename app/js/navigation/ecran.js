import { reposerBarre } from "../interface/lecture.js";
import {
  boutonAffichage,
  principal,
  titreBarre,
  zoneNavigation,
  zoneOnglets,
} from "../interface/page.js";
import { echapper, html } from "../outils/html.js";
import { montrerNavigation } from "./barre-du-bas.js";
import { ecranCourant, estListe } from "./historique.js";

let retourVersListe = false;

const ecransGardes = new Map();

let ecranAffiche = null;

export function oublierEcranAffiche() {
  if (ecranAffiche) ecranAffiche.html = null;
}

const pourChaqueAffichage = [];

export function aChaqueAffichage(faire) {
  pourChaqueAffichage.push(faire);
}

export function poserRetourVersListe(oui) {
  retourVersListe = oui;
}

function garderEcranQuitte() {
  if (!ecranAffiche || !estListe(ecranAffiche.cle)) return;
  const noeuds = document.createDocumentFragment();
  noeuds.append(...principal.childNodes);
  noeuds.querySelectorAll(".ligne--touchee, .ligne--revient").forEach((ligne) => {
    ligne.classList.remove("ligne--touchee", "ligne--revient");
  });

  noeuds.querySelectorAll(".ligne-note-cadre").forEach((cadre) => {
    cadre.classList.remove(
      "ligne-note-cadre--ouverte",
      "ligne-note-cadre--glisse",
      "ligne-note-cadre--loin",
      "ligne-note-cadre--revele"
    );
    const ligne = cadre.querySelector(".ligne-note");
    if (ligne) ligne.style.transform = ligne.style.transition = "";
    const retirer = cadre.querySelector(".ligne-note__retirer");
    if (retirer) {
      retirer.tabIndex = -1;
      retirer.setAttribute("aria-hidden", "true");
    }
  });
  noeuds.querySelectorAll(".liste-notes--modification").forEach((liste) => {
    liste.classList.remove("liste-notes--modification");
  });
  ecransGardes.set(ecranAffiche.cle, { html: ecranAffiche.html, noeuds });
}

export function afficherDans(contenuHtml, titreDocument, { garderOnglets = false } = {}) {
  if (!garderOnglets) zoneOnglets.innerHTML = "";

  zoneNavigation.replaceChildren();
  titreBarre.textContent = "";

  boutonAffichage.hidden = true;
  pourChaqueAffichage.forEach((faire) => faire());
  reposerBarre();

  const actif = document.activeElement;
  const ongletGarde = garderOnglets && actif && actif.matches('[role="tab"]') ? actif : null;
  const cle = ecranCourant ? ecranCourant.cle : null;
  montrerNavigation(ecranCourant);
  garderEcranQuitte();
  const garde = ecransGardes.get(cle);
  ecransGardes.delete(cle);
  if (garde && garde.html === contenuHtml) principal.replaceChildren(garde.noeuds);
  else principal.innerHTML = contenuHtml;
  ecranAffiche = { cle, html: contenuHtml };
  document.title = titreDocument ? `${titreDocument} — Cours découvertes` : "Cours découvertes";
  if (!retourVersListe) window.scrollTo(0, 0);
  const titre = principal.querySelector("h1");
  if (titre) titre.setAttribute("tabindex", "-1");
  if (ongletGarde && ongletGarde.isConnected) ongletGarde.focus({ preventScroll: true });
  else if (titre) titre.focus({ preventScroll: true });

}

export function afficherErreur(message) {
  afficherDans(
    html`
        <div class="message message--erreur" role="alert">
          <strong>Un problème est survenu.</strong><br />
          ${echapper(message)}<br />
          La première ouverture demande une connexion internet ; ensuite l’application fonctionne hors ligne.
        </div>
      `,
    "Erreur"
  );
}

export function avertissementStockage() {
  return html`<div class="message message--erreur" role="alert">
      L’enregistrement sur cet appareil est bloqué (navigation privée ou stockage plein).
      Vos réponses ne seront pas conservées après fermeture.
    </div>`;
}

