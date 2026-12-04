import { chargerJson } from "../donnees/contenu.js";
import { enrichir } from "../interface/liens.js";
import { retourLecons, zoneNavigation } from "../interface/page.js";
import { afficherDans } from "../navigation/ecran.js";
import { echapper, html } from "../outils/html.js";
import { t } from "../outils/textes.js";
import { rendreBloc } from "./lecon.js";

export async function afficherAPropos() {
  const apropos = await chargerJson("contenu/a-propos.json");
  const paragraphes = apropos.paragraphes
    .map((element) => (typeof element === "string" ? html`<p>${enrichir(element)}</p>` : rendreBloc(element)))
    .join("");
  afficherDans(
    html`
        <h1 class="page-titre">${t("aPropos.titre")}</h1>
        <div class="a-propos">
          ${paragraphes}
          <p class="texte-doux">${echapper(apropos.edition)}</p>
        </div>
        <h2>${t("aPropos.donnees.titre")}</h2>
        <p>
          ${t("aPropos.donnees.ou")}
        </p>
        <p>
          ${t("aPropos.donnees.installer")}
        </p>
        <p class="pied">
          ${t("aPropos.version", { version: echapper(apropos.versionApplication) })}<br />
          ${echapper(apropos.droits)}
        </p>
      `,    t("aPropos.titreOnglet")
  );

  zoneNavigation.innerHTML = retourLecons();
}

