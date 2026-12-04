import { sourceQrCode } from "./donnees/contenu.js";
import { enregistrerEtat, etat, repartirDeZero } from "./donnees/enregistrement.js";
import {
  boutonEnDeuxTemps,
  demanderConfirmation,
  questionEnDeuxTemps,
} from "./fenetres/confirmation.js";
import { ouvrirLoupe } from "./fenetres/figure.js";
import { equiperBandeau } from "./interface/bandeaux.js";
import { cacherFeuille, montrerFeuille, neutraliserArrierePlan } from "./interface/feuilles.js";
import { glisserPourFermer } from "./interface/glisser.js";
import { blocsDuPanneau, noterPositionSansDefilement } from "./interface/lecture.js";
import { ajusterHauteurBarre, hauteurBarre, principal } from "./interface/page.js";
import { entrerFenetre, inscrireFenetre, sortirFenetre } from "./navigation/fenetres.js";
import { dejaInstallee } from "./outils/appareil.js";
import { echapper, html } from "./outils/html.js";
import { CROIX } from "./outils/icones.js";

const ECHELLES = { "-1": 0.9, 0: 1, 1: 1.15, 2: 1.3 };

function appliquerTaillePolice() {
  document.documentElement.style.setProperty("--echelle", ECHELLES[etat.taillePolice] || 1);
}

const SOMBRE_SYSTEME = window.matchMedia("(prefers-color-scheme: dark)");

function appliquerApparence() {
  const choix = etat.apparence || "clair";
  const sombre = choix === "sombre" || (choix === "systeme" && SOMBRE_SYSTEME.matches);
  if (sombre) document.documentElement.dataset.apparence = "sombre";
  else delete document.documentElement.dataset.apparence;

  const fond = getComputedStyle(document.documentElement).getPropertyValue("--fond").trim();
  const couleurTheme = document.querySelector('meta[name="theme-color"]');
  if (couleurTheme && fond) couleurTheme.setAttribute("content", fond);
}

function recalerSur(repere) {
  if (!repere || !repere.bloc.isConnected) return;
  const ecart = repere.bloc.getBoundingClientRect().top - repere.haut;
  if (Math.abs(ecart) < 1) return;
  window.scrollBy(0, ecart);
  noterPositionSansDefilement();
}

let repereAffichage = null;

function changerTaillePolice(delta, repere) {
  etat.taillePolice = Math.max(-1, Math.min(2, (etat.taillePolice || 0) + delta));
  appliquerTaillePolice();
  enregistrerEtat();
  ajusterHauteurBarre();
  recalerSur(repere);
}

const repereSur = (bloc) => (bloc ? { bloc, haut: bloc.getBoundingClientRect().top } : null);

function blocLu() {
  const blocs = blocsDuPanneau();
  const candidats = blocs.length ? blocs : [...principal.querySelectorAll("p, h2, h3, li, blockquote, figure, table")];
  const limite = hauteurBarre + 8;
  return candidats.find((bloc) => bloc.getBoundingClientRect().bottom > limite) || null;
}

const NOMS_TAILLES = { "-1": "Petit", 0: "Normal", 1: "Grand", 2: "Très grand" };

const adresseDuCours = () => location.origin + location.pathname + "?installer";

export function htmlReglages({ complet }) {
  return html`
      ${complet ? html`<h2 class="titre-section">Affichage</h2>` : ""}
      <div class="reglage">
        <p class="reglage__libelle">Taille du texte</p>
        <div class="reglage__commandes">
          <button type="button" class="bouton-taille" data-reglage="moins" aria-label="Réduire la taille du texte">A−</button>
          <span class="reglage__valeur" data-reglage="taille" aria-live="polite"></span>
          <button type="button" class="bouton-taille bouton-taille--plus" data-reglage="plus" aria-label="Agrandir la taille du texte">A+</button>
        </div>
      </div>
      <div class="reglage">
        <p class="reglage__libelle">Apparence</p>
        <div class="groupe-boutons" role="group" aria-label="Apparence">
          <button type="button" class="bouton-choix" data-apparence="systeme">Système</button>
          <button type="button" class="bouton-choix" data-apparence="clair">Clair</button>
          <button type="button" class="bouton-choix" data-apparence="sombre">Sombre</button>
        </div>
      </div>
      ${
        complet
          ? html`<h2 class="titre-section">Partager le cours</h2>
              <div class="reglage partage">
                <button type="button" class="partage__agrandir" data-reglage="agrandir-qr" aria-label="Agrandir le code QR">
                  <img class="partage__qr" src="${sourceQrCode()}" alt="Code QR du cours découvertes" width="120" height="120" />
                  <span class="partage__indice" aria-hidden="true">Toucher pour agrandir</span>
                </button>
                <div class="partage__texte">
                  <p class="reglage__note">À scanner avec l’appareil photo</p>
                  <button type="button" class="bouton-principal bouton-principal--secondaire" data-partage="${echapper(adresseDuCours())}">
                    Partager le lien
                  </button>
                  <p class="partage__etat" aria-live="polite"></p>
                </div>
              </div>
              <div data-reglage="installation" hidden>
                <h2 class="titre-section">Installation</h2>
                <div class="reglage">
                  <button type="button" class="bouton-principal bouton-principal--secondaire" data-invite="revoir">
                    Installer l’application
                  </button>
                  <p class="reglage__note">
                    Le cours reste sur votre appareil, fonctionne sans connexion, et vos réponses sont à
                    l’abri du ménage que fait le navigateur.
                  </p>
                </div>
              </div>
              <h2 class="titre-section">Mes réponses et mes notes</h2>
              <div class="reglage">
                <p class="reglage__note">Elles restent sur cet appareil : ni l’église ni l’enseignant n’y ont accès.</p>
                <div data-reglage="effacement"></div>
              </div>`
          : ""
      }`;
}

const BOUTON_EFFACER = boutonEnDeuxTemps("effacer", "Effacer toutes mes réponses");

const CONFIRMATION_EFFACER = questionEnDeuxTemps(
  "effacer",
  "Êtes-vous sûr ? Toutes vos réponses, vos notes, les versets cochés " +
    "et les leçons terminées seront effacés de cet appareil. C’est définitif, et ils ne sont " +
    "enregistrés nulle part ailleurs.",
  "Oui, tout effacer"
);

export function rafraichirReglages(racine) {
  racine.querySelector('[data-reglage="taille"]').textContent = NOMS_TAILLES[etat.taillePolice] || "Normal";
  racine.querySelector('[data-reglage="moins"]').disabled = etat.taillePolice <= -1;
  racine.querySelector('[data-reglage="plus"]').disabled = etat.taillePolice >= 2;
  for (const bouton of racine.querySelectorAll("button[data-apparence]"))
    bouton.setAttribute("aria-pressed", String(bouton.dataset.apparence === (etat.apparence || "clair")));
  const installation = racine.querySelector('[data-reglage="installation"]');
  if (installation) installation.hidden = dejaInstallee();
  const effacement = racine.querySelector('[data-reglage="effacement"]');
  if (effacement) effacement.innerHTML = BOUTON_EFFACER;
}

export async function reglageTouche(racine, evenement) {
  const qr = evenement.target.closest('[data-reglage="agrandir-qr"]');
  if (qr) {
    ouvrirLoupe(qr.querySelector("img"), { depuis: qr });
    return true;
  }
  const taille = evenement.target.closest('[data-reglage="moins"], [data-reglage="plus"]');
  if (taille) {

    let repere = repereSur(taille);
    if (racine.closest(".feuille")) repere = repereAffichage = repereAffichage || repereSur(blocLu());
    changerTaillePolice(taille.dataset.reglage === "plus" ? 1 : -1, repere);
    rafraichirReglages(racine);
    return true;
  }

  const apparence = evenement.target.closest("button[data-apparence]");
  if (apparence) {
    etat.apparence = apparence.dataset.apparence;
    appliquerApparence();
    enregistrerEtat();
    rafraichirReglages(racine);
    return true;
  }
  const effacer = evenement.target.closest('[data-effacer="demander"]');
  if (!effacer) return false;
  const zone = racine.querySelector('[data-reglage="effacement"]');
  demanderConfirmation(CONFIRMATION_EFFACER, effacer).then((oui) => {
    if (!oui) return;

    const conserves = { taillePolice: etat.taillePolice, apparence: etat.apparence };
    repartirDeZero(conserves);

    enregistrerEtat(true);
    zone.innerHTML = '<p class="reglage__note" role="status" tabindex="-1">Vos réponses ont été effacées.</p>';
    zone.firstChild.focus({ preventScroll: true });
  });
  return true;
}

export let reglages = null;

function creerReglages() {
  reglages = document.createElement("div");
  reglages.className = "feuille";
  reglages.hidden = true;
  reglages.innerHTML = `
    <div class="feuille__carte" role="dialog" aria-modal="true" aria-labelledby="reglages-titre">
      <div class="feuille__entete">
        <p class="feuille__titre" id="reglages-titre">Affichage</p>
        <button type="button" class="feuille__fermer" aria-label="Fermer">${CROIX}</button>
      </div>
      <div class="feuille__corps feuille__corps--reglages">${htmlReglages({ complet: false })}</div>
    </div>`;
  document.body.appendChild(reglages);
}

function ouvrirReglages({ aussitot = false, parHistorique = false } = {}) {
  rafraichirReglages(reglages);
  if (!parHistorique) entrerFenetre({ type: "reglages" });
  montrerFeuille(reglages, { aussitot });
  neutraliserArrierePlan(true);
  reglages.querySelector(".feuille__fermer").focus();
}

export function fermerReglages({ aussitot = false, parHistorique = false } = {}) {
  cacherFeuille(reglages, { aussitot });
  neutraliserArrierePlan(false);
  document.getElementById("ouvrir-reglages").focus({ preventScroll: true });
  const repere = repereAffichage;
  repereAffichage = null;
  const suite = parHistorique ? Promise.resolve() : sortirFenetre();

  if (repere)
    suite.then(() => {
      const fin = performance.now() + 700;
      let abandon = false;
      const lacher = () => (abandon = true);
      window.addEventListener("touchstart", lacher, { once: true, passive: true });
      window.addEventListener("wheel", lacher, { once: true, passive: true });
      const veiller = () => {
        if (abandon) return;
        recalerSur(repere);
        if (performance.now() < fin) requestAnimationFrame(veiller);
        else {
          window.removeEventListener("touchstart", lacher);
          window.removeEventListener("wheel", lacher);
        }
      };
      veiller();
    });
  return suite;
}

export function installerReglages() {
  SOMBRE_SYSTEME.addEventListener("change", () => {
    if ((etat.apparence || "clair") === "systeme") appliquerApparence();
  });

  creerReglages();

  equiperBandeau(reglages.querySelector(".groupe-boutons"));

  document.getElementById("ouvrir-reglages").addEventListener("click", () => ouvrirReglages());

  reglages.addEventListener("click", (evenement) => {
    if (evenement.target === reglages || evenement.target.closest(".feuille__fermer")) {
      fermerReglages();
      return;
    }
    reglageTouche(reglages, evenement);
  });

  inscrireFenetre("reglages", {
    fermer: (options) => fermerReglages(options),
    rouvrir: (_fenetre, options) => {
      ouvrirReglages(options);
      return true;
    },
  });

  appliquerApparence();

  appliquerTaillePolice();

  glisserPourFermer(reglages, () => fermerReglages());
}
