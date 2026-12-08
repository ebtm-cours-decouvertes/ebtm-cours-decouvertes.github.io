import { cacherFeuille, montrerFeuille, neutraliserArrierePlan } from "../interface/feuilles.js";
import { glisserPourFermer } from "../interface/glisser.js";
import { principal } from "../interface/page.js";
import { entrerFenetre, inscrireFenetre, sortirFenetre } from "../navigation/fenetres.js";
import { echapper, html } from "../outils/html.js";
import { CROIX, icone, TRACES } from "../outils/icones.js";
import { t } from "../outils/textes.js";

export let fenetreItineraire = null;

function applications(lieu) {
  const adresse = encodeURIComponent(lieu.adresse);
  const [latitude, longitude] = lieu.coordonnees;
  return [
    { nom: t("itineraire.googleMaps"), trace: TRACES.plan, lien: `https://www.google.com/maps/search/?api=1&query=${adresse}` },
    { nom: t("itineraire.waze"), trace: TRACES.navigation, lien: `https://waze.com/ul?ll=${latitude},${longitude}&navigate=yes` },
    { nom: t("itineraire.plans"), trace: TRACES.carte, lien: `https://maps.apple.com/?q=${adresse}` },
  ];
}

function creerFenetreItineraire() {
  fenetreItineraire = document.createElement("div");
  fenetreItineraire.className = "feuille";
  fenetreItineraire.hidden = true;
  fenetreItineraire.innerHTML = html`
    <div class="feuille__carte" role="dialog" aria-modal="true" aria-labelledby="itineraire-titre">
      <div class="feuille__entete">
        <p class="feuille__titre" id="itineraire-titre">${t("itineraire.titre")}</p>
        <button type="button" class="feuille__fermer" aria-label="${t("fenetre.fermer")}">${CROIX}</button>
      </div>
      <div class="feuille__corps feuille__corps--itineraire"><ul class="liste-lignes"></ul></div>
    </div>`;
  document.body.appendChild(fenetreItineraire);
}

let declencheur = null;

function ouvrirItineraire(lieu, { depuis = null, aussitot = false, parHistorique = false } = {}) {
  declencheur = depuis;
  fenetreItineraire.querySelector(".liste-lignes").innerHTML = applications(lieu)
    .map(
      (a) => html`<li>
          <a class="ligne-lecon ligne-application" href="${echapper(a.lien)}" target="_blank" rel="noopener">
            <span class="ligne-application__pastille">${icone(a.trace, 24, 1.7)}</span>
            <span class="ligne-lecon__titre">${echapper(a.nom)}<span class="visuellement-cache">${t("lienExterne")}</span></span>
            ${icone(TRACES.externe, 18, 1.6)}
          </a>
        </li>`
    )
    .join("");
  if (!parHistorique) entrerFenetre({ type: "itineraire", lieu });
  montrerFeuille(fenetreItineraire, { aussitot });
  neutraliserArrierePlan(true);
  fenetreItineraire.querySelector(".feuille__fermer").focus();
}

export function fermerItineraire({ aussitot = false, parHistorique = false } = {}) {
  cacherFeuille(fenetreItineraire, { aussitot });
  neutraliserArrierePlan(false);
  if (declencheur && declencheur.isConnected) declencheur.focus();
  if (!parHistorique) sortirFenetre();
}

export function installerItineraire() {
  creerFenetreItineraire();

  fenetreItineraire.addEventListener("click", (evenement) => {
    if (evenement.target === fenetreItineraire || evenement.target.closest(".feuille__fermer")) {
      fermerItineraire();
      return;
    }

    if (evenement.target.closest(".ligne-application")) fermerItineraire();
  });

  principal.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest(".ligne-itineraire");
    if (!bouton) return;
    ouvrirItineraire(lieuDe(bouton), { depuis: bouton });
  });

  inscrireFenetre("itineraire", {
    fermer: (options) => fermerItineraire(options),
    rouvrir: (fenetre, options) => {
      const depuis = principal.querySelector(".ligne-itineraire");
      if (!fenetre.lieu) return false;
      ouvrirItineraire(fenetre.lieu, { ...options, depuis });
      return true;
    },
  });

  glisserPourFermer(fenetreItineraire, () => fermerItineraire());
}

function lieuDe(bouton) {
  return {
    adresse: bouton.dataset.adresse,
    coordonnees: bouton.dataset.coordonnees.split(",").map(Number),
  };
}
