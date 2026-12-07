import { cacherFeuille, montrerFeuille, neutraliserArrierePlan } from "../interface/feuilles.js";
import { aLaFermetureDesFenetres, entrerFenetre, sortirFenetre } from "../navigation/fenetres.js";
import { typographie } from "../outils/html.js";
import { icone, TRACES } from "../outils/icones.js";
import { t } from "../outils/textes.js";

export const boutonEnDeuxTemps = (nom, libelle) =>
  `<button type="button" class="bouton-principal bouton-danger" data-${nom}="demander">${libelle}</button>`;

export const questionEnDeuxTemps = (nom, titre, explication, oui) => ({ nom, titre, explication, oui });

let fenetreConfirmation = null;

function creerFenetreConfirmation() {
  fenetreConfirmation = document.createElement("div");
  fenetreConfirmation.className = "feuille feuille--confirmation";
  fenetreConfirmation.hidden = true;
  fenetreConfirmation.setAttribute("role", "alertdialog");
  fenetreConfirmation.setAttribute("aria-modal", "true");
  fenetreConfirmation.setAttribute("aria-labelledby", "confirmation-question");
  fenetreConfirmation.setAttribute("aria-describedby", "confirmation-explication");
  fenetreConfirmation.innerHTML =
    '<div class="feuille__carte">' +
    `<p class="confirmation__titre">${icone(TRACES.poubelle, 22, 2)}<span id="confirmation-question"></span></p>` +
    '<p class="confirmation__explication" id="confirmation-explication"></p>' +
    '<div class="reglage__confirmation"></div></div>';
  document.body.appendChild(fenetreConfirmation);
}

export let confirmationEnCours = null;

export function demanderConfirmation({ nom, titre, explication, oui }, bouton) {
  if (confirmationEnCours) fermerConfirmation(false, { aussitot: true });
  const dessous = document.querySelector(".feuille.feuille--ouverte:not(.feuille--confirmation)");

  fenetreConfirmation.querySelector("#confirmation-question").textContent = typographie(titre);
  fenetreConfirmation.querySelector("#confirmation-explication").textContent = typographie(explication);
  fenetreConfirmation.querySelector(".reglage__confirmation").innerHTML =
    `<button type="button" class="bouton-principal bouton-principal--secondaire" data-${nom}="annuler">${t("confirmation.annuler")}</button>` +
    `<button type="button" class="bouton-principal bouton-danger" data-${nom}="confirmer">${oui}</button>`;
  return new Promise((suite) => {
    confirmationEnCours = { suite, bouton, dessous, parHistorique: !dessous };
    if (dessous) dessous.inert = true;
    else entrerFenetre({ type: "confirmation" });
    montrerFeuille(fenetreConfirmation);
    if (!dessous) neutraliserArrierePlan(true);
    fenetreConfirmation.querySelector(`[data-${nom}="annuler"]`).focus();
  });
}

export function fermerConfirmation(reponse, { aussitot = false, parHistorique = false } = {}) {
  const enCours = confirmationEnCours;
  if (!enCours) return;
  confirmationEnCours = null;
  cacherFeuille(fenetreConfirmation, { aussitot });
  if (enCours.dessous) enCours.dessous.inert = false;
  else {
    neutraliserArrierePlan(false);
    if (!parHistorique) sortirFenetre();
  }

  if (!reponse && enCours.bouton && enCours.bouton.isConnected) enCours.bouton.focus({ preventScroll: true });
  enCours.suite(reponse);
}

export function installerConfirmation() {
  creerFenetreConfirmation();

  fenetreConfirmation.addEventListener("click", (evenement) => {
    if (evenement.target === fenetreConfirmation) return fermerConfirmation(false);
    const bouton = evenement.target.closest(".reglage__confirmation button");
    if (!bouton) return;
    fermerConfirmation(Object.values(bouton.dataset)[0] === "confirmer");
  });

  aLaFermetureDesFenetres(() => fermerConfirmation(false, { aussitot: true, parHistorique: true }));
}
