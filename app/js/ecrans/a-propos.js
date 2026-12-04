import { chargerJson } from "../donnees/contenu.js";
import { enrichir } from "../interface/liens.js";
import { RETOUR, zoneNavigation } from "../interface/page.js";
import { afficherDans } from "../navigation/ecran.js";
import { echapper, html } from "../outils/html.js";
import { rendreBloc } from "./lecon.js";

export async function afficherAPropos() {
  const apropos = await chargerJson("contenu/a-propos.json");
  const paragraphes = apropos.paragraphes
    .map((element) => (typeof element === "string" ? html`<p>${enrichir(element)}</p>` : rendreBloc(element)))
    .join("");
  afficherDans(
    html`
        <h1 class="page-titre">À propos du cours</h1>
        <div class="a-propos">
          ${paragraphes}
          <p class="texte-doux">${echapper(apropos.edition)}</p>
        </div>
        <h2>Vos données</h2>
        <p>
          Vos réponses, vos notes, les versets cochés et les leçons terminées restent sur cet appareil.
          Ni l’église ni l’enseignant n’y ont accès. Si vous effacez les données de
          votre navigateur ou changez de téléphone, ils seront perdus.
        </p>
        <p>
          Installer le cours sur votre écran d’accueil les met à l’abri : sans installation, le
          navigateur peut faire le ménage de lui-même au bout de quelques jours sans visite.
        </p>
        <p class="pied">
          Version ${echapper(apropos.versionApplication)}<br />
          ${echapper(apropos.droits)}
        </p>
      `,
    "À propos"
  );

  zoneNavigation.innerHTML = RETOUR;
}

