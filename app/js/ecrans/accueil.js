import { chargerIndex } from "../donnees/contenu.js";
import { etat, stockageIndisponible } from "../donnees/enregistrement.js";
import {
  arriveeParQrCode,
  derogationOrdinateur,
  ecranInstallation,
  ecranOrdinateur,
  inviteInstallation,
  teteAccueil,
} from "../installation.js";
import { montrerNavigation } from "../navigation/barre-du-bas.js";
import { afficherDans, avertissementStockage } from "../navigation/ecran.js";
import { dejaInstallee, surOrdinateur } from "../outils/appareil.js";
import { deuxChiffres, echapper, html } from "../outils/html.js";
import { CHEVRON } from "../outils/icones.js";
import { t } from "../outils/textes.js";

export async function afficherAccueil() {
  const liste = await chargerIndex();

  const lignes = liste.lecons
    .map((lecon) => {
      const terminee = Boolean(etat.terminees[lecon.numero]);
      return html`
          <li>
            <a class="ligne-lecon${terminee ? " ligne-lecon--terminee" : ""}" href="#/lecon/${lecon.numero}">
              <span class="ligne-lecon__numero"><span class="visuellement-cache">${t("accueil.lecon")}</span>${deuxChiffres(lecon.numero)}</span>
              <span class="ligne-lecon__titre">${echapper(lecon.titre)}${terminee ? html` <span class="ligne-lecon__etat visuellement-cache">${t("accueil.terminee")}</span>` : ""}</span>
            </a>
          </li>
        `;
    })
    .join("");

  if (surOrdinateur() && !derogationOrdinateur()) {
    afficherDans(ecranOrdinateur(), "");
    montrerNavigation(null);
    return;
  }
  if (arriveeParQrCode() && !dejaInstallee()) {
    afficherDans(ecranInstallation(), t("installation.titreOnglet"));
    montrerNavigation(null);
    return;
  }

  afficherDans(
    html`
        ${teteAccueil()}
        ${stockageIndisponible ? avertissementStockage() : ""}
        ${inviteInstallation()}
        <ul class="liste-lignes">${lignes}</ul>
        <ul class="liste-lignes liste-lignes--a-part">
          <li><a class="ligne-lecon ligne-lecon--fine" href="#/a-propos"><span class="ligne-lecon__titre">${t("aPropos.titre")}</span>${CHEVRON}</a></li>
        </ul>
      `,
    ""
  );
}
