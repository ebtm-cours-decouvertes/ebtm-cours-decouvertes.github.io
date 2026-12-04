import { equiperBandeau } from "../interface/bandeaux.js";
import { principal } from "../interface/page.js";
import { afficherDans } from "../navigation/ecran.js";
import { html } from "../outils/html.js";
import { t } from "../outils/textes.js";
import { htmlReglages, rafraichirReglages, reglageTouche } from "../reglages.js";

export async function afficherPlus() {
  afficherDans(
    html`
        <h1 class="titre-page">${t("plus.titre")}</h1>
        <section class="reglages-page">${htmlReglages({ complet: true })}</section>
      `,    t("plus.titre")
  );
  const page = principal.querySelector(".reglages-page");

  if (!navigator.share) page.querySelector("[data-partage]").textContent = t("partage.copier");
  rafraichirReglages(page);
  equiperBandeau(page.querySelector(".groupe-boutons"));
  page.addEventListener("click", (evenement) => reglageTouche(page, evenement));
}

export function installerPlus() {

  document.addEventListener("click", async (evenement) => {
    const bouton = evenement.target.closest("[data-partage]");
    if (!bouton) return;
    const lien = bouton.dataset.partage;
    if (navigator.share) {
      try {
        await navigator.share({ title: t("application.nom"), url: lien });
      } catch {

      }
      return;
    }
    const etatPartage = document.querySelector(".partage__etat");
    try {
      await navigator.clipboard.writeText(lien);
      etatPartage.textContent = t("partage.copie");
    } catch {
      etatPartage.textContent = t("partage.copieImpossible", { lien });
    }
  });
}
