import { versets, versetsDocuments } from "../donnees/contenu.js";
import { cacherFeuille, montrerFeuille, neutraliserArrierePlan } from "../interface/feuilles.js";
import { glisserPourFermer } from "../interface/glisser.js";
import { principal } from "../interface/page.js";
import { entrerFenetre, inscrireFenetre, sortirFenetre } from "../navigation/fenetres.js";
import { echapper, html } from "../outils/html.js";
import { CROIX } from "../outils/icones.js";
import { t } from "../outils/textes.js";

export let feuille = null;

function creerFeuilleVerset() {
  feuille = document.createElement("div");
  feuille.className = "feuille";
  feuille.hidden = true;
  feuille.innerHTML =
    '<div class="feuille__carte" role="dialog" aria-modal="true" aria-labelledby="feuille-titre">' +
    '<div class="feuille__entete"><p class="feuille__titre" id="feuille-titre"></p>' +
    `<button type="button" class="feuille__fermer" aria-label="${t("fenetre.fermer")}">` + CROIX + '</button></div>' +
    '<div class="feuille__corps"></div>' +
    '<p class="feuille__source"></p></div>';
  document.body.appendChild(feuille);
}

let refDeclencheur = null;

function ouvrirVerset(reference, { depuis = null, aussitot = false, parHistorique = false } = {}) {
  refDeclencheur = depuis;

  const cle = reference.replace(/&amp;/g, "&");

  const passages =
    (versets && versets.versets[cle]) || (versetsDocuments && versetsDocuments.passages[cle]) || [];
  feuille.querySelector(".feuille__titre").textContent = cle;

  const numeroter = passages.length > 1;
  feuille.querySelector(".feuille__corps").innerHTML = passages.length
    ? passages
        .map(
          (p) => html`<p class="passage">${
              numeroter ? html`<span class="passage__numero">${p.c ? `${p.c}.${p.v}` : p.v}</span>` : ""
            }${echapper(p.t)}</p>`
        )
        .join("")
    : html`<p class="texte-doux">${t("verset.indisponible")}</p>`;
  feuille.querySelector(".feuille__source").textContent =
    (versets && versets.traduction) || (versetsDocuments && versetsDocuments.traduction) || "";
  if (!parHistorique) entrerFenetre({ type: "verset", ref: reference });
  montrerFeuille(feuille, { aussitot });
  neutraliserArrierePlan(true);
  feuille.querySelector(".feuille__fermer").focus();
}

export function fermerVerset({ aussitot = false, parHistorique = false } = {}) {
  cacherFeuille(feuille, { aussitot });
  neutraliserArrierePlan(false);
  if (refDeclencheur) refDeclencheur.focus();
  if (!parHistorique) sortirFenetre();
}

export function installerVerset() {
  creerFeuilleVerset();

  feuille.addEventListener("click", (evenement) => {
    if (evenement.target === feuille || evenement.target.closest(".feuille__fermer")) fermerVerset();
  });

  principal.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest(".ref");
    if (!bouton) return;

    evenement.preventDefault();
    ouvrirVerset(bouton.dataset.ref, { depuis: bouton });
  });

  inscrireFenetre("verset", {
    fermer: (options) => fermerVerset(options),
    rouvrir: (fenetre, options) => {
      const depuis = [...principal.querySelectorAll(".ref")].find((b) => b.dataset.ref === fenetre.ref) || null;
      ouvrirVerset(fenetre.ref, { ...options, depuis });
      return true;
    },
  });

  glisserPourFermer(feuille, () => fermerVerset());
}
