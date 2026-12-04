import { cacherFeuille, montrerFeuille, neutraliserArrierePlan } from "../interface/feuilles.js";
import { principal } from "../interface/page.js";
import { entrerFenetre, inscrireFenetre, sortirFenetre } from "../navigation/fenetres.js";
import { CROIX } from "../outils/icones.js";
import { t } from "../outils/textes.js";

export let loupe = null;

function creerLoupe() {
  loupe = document.createElement("div");
  loupe.className = "loupe";
  loupe.hidden = true;
  loupe.setAttribute("role", "dialog");
  loupe.setAttribute("aria-modal", "true");
  loupe.setAttribute("aria-label", t("loupe.nom"));
  loupe.innerHTML =
    `<button type="button" class="loupe__fermer" aria-label="${t("loupe.fermer")}">` + CROIX + '</button><img alt="" />';
  document.body.appendChild(loupe);
}

let declencheur = null;

export function ouvrirLoupe(image, { depuis = null, parHistorique = false } = {}) {
  declencheur = depuis;
  if (!parHistorique) entrerFenetre({ type: "loupe", src: image.src });
  const grande = loupe.querySelector("img");
  grande.src = image.src;
  grande.alt = image.alt;
  grande.classList.toggle("loupe__qr", image.classList.contains("partage__qr"));

  montrerFeuille(loupe, { aussitot: parHistorique });
  neutraliserArrierePlan(true);
  loupe.querySelector(".loupe__fermer").focus();
}

export function fermerLoupe({ aussitot = false, parHistorique = false } = {}) {
  cacherFeuille(loupe, { aussitot });
  neutraliserArrierePlan(false);
  if (declencheur) declencheur.focus();
  if (!parHistorique) sortirFenetre();
}

export function installerFigure() {
  creerLoupe();

  loupe.addEventListener("click", () => fermerLoupe());

  principal.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest(".figure__bouton");
    if (!bouton) return;
    ouvrirLoupe(bouton.querySelector("img"), { depuis: bouton });
  });

  inscrireFenetre("loupe", {
    fermer: (options) => fermerLoupe(options),

    rouvrir: (fenetre, options) => {
      const bouton = [...principal.querySelectorAll('.figure__bouton, [data-reglage="agrandir-qr"]')].find(
        (b) => b.querySelector("img") && b.querySelector("img").src === fenetre.src
      );
      if (!bouton) return false;
      ouvrirLoupe(bouton.querySelector("img"), { ...options, depuis: bouton });
      return true;
    },
  });
}
