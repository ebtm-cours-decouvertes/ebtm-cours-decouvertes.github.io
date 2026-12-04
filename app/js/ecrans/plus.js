import { equiperBandeau } from "../interface/bandeaux.js";
import { principal } from "../interface/page.js";
import { afficherDans } from "../navigation/ecran.js";
import { html } from "../outils/html.js";
import { htmlReglages, rafraichirReglages, reglageTouche } from "../reglages.js";

export async function afficherPlus() {
  afficherDans(
    html`
        <h1 class="titre-page">Plus</h1>
        <section class="reglages-page">${htmlReglages({ complet: true })}</section>
      `,
    "Plus"
  );
  const page = principal.querySelector(".reglages-page");

  if (!navigator.share) page.querySelector("[data-partage]").textContent = "Copier le lien";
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
        await navigator.share({ title: "Cours découvertes", url: lien });
      } catch {

      }
      return;
    }
    const etatPartage = document.querySelector(".partage__etat");
    try {
      await navigator.clipboard.writeText(lien);
      etatPartage.textContent = "Lien copié.";
    } catch {
      etatPartage.textContent = `Copie impossible. L’adresse : ${lien}`;
    }
  });
}
