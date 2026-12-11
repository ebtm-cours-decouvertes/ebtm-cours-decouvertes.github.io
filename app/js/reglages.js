import { enregistrerEtat, etat, repartirDeZero } from "./donnees/enregistrement.js";
import { choisirLangue, langues } from "./donnees/langue.js";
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
import { ajusterLibellesOnglets } from "./navigation/barre-du-bas.js";
import { entrerFenetre, inscrireFenetre, sortirFenetre } from "./navigation/fenetres.js";
import { dejaInstallee } from "./outils/appareil.js";
import { echapper, html } from "./outils/html.js";
import { CROIX, icone, TRACES } from "./outils/icones.js";
import { langueCourante, t } from "./outils/textes.js";

const ECHELLES = { "-1": 0.9, 0: 1, 1: 1.15, 2: 1.3 };

function appliquerTaillePolice() {
  document.documentElement.style.setProperty("--echelle", ECHELLES[etat.taillePolice] || 1);
  ajusterLibellesOnglets();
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

const NOMS_TAILLES = { "-1": "petit", 0: "normal", 1: "grand", 2: "tresGrand" };

const adresseDuCours = () => location.origin + location.pathname + "?installer";

function nomTraduit(code) {
  try {
    const ecran = document.documentElement.lang || langueCourante();
    const nom = new Intl.DisplayNames([ecran], { type: "language" }).of(code);
    return nom && nom !== code ? { ecran, nom } : null;
  } catch {
    return null;
  }
}

function htmlLangues() {
  if (langues.length < 2) return "";
  const courante = langues.find((l) => l.code === langueCourante()) || langues[0];
  const traduction = (code) => {
    const n = nomTraduit(code);
    return n ? html` <span class="choix-langue__traduction" lang="${echapper(n.ecran)}">(${echapper(n.nom)})</span>` : "";
  };
  return html`<h2 class="titre-section" id="langue-titre">${t("reglages.langue")}</h2>
      <div class="choix-langue">
        <button type="button" class="ligne-lecon ligne-lecon--fine choix-langue__tete" data-reglage="langues"
          aria-expanded="false" aria-controls="langue-autres" aria-labelledby="langue-titre langue-courante">
          <span class="ligne-lecon__titre" id="langue-courante" lang="${echapper(courante.code)}">${echapper(courante.nom)}</span>
          <span class="choix-langue__chevron">${icone(TRACES.chevronBas, 20)}</span>
        </button>
        <div class="choix-langue__corps" id="langue-autres" inert>
          <ul class="choix-langue__liste">
            ${langues
              .filter((l) => l !== courante)

              .sort((a, b) => a.nom.localeCompare(b.nom, "en"))
              .map(
                (l) => html`<li>
                  <button type="button" class="ligne-lecon ligne-lecon--fine" data-langue="${echapper(l.code)}" lang="${echapper(l.code)}"
                    ><span class="ligne-lecon__titre">${echapper(l.nom)}${traduction(l.code)}</span></button>
                </li>`
              )
              .join("")}
          </ul>
        </div>
      </div>`;
}

function basculerLangues(tete) {
  const ouverte = tete.getAttribute("aria-expanded") !== "true";
  tete.setAttribute("aria-expanded", String(ouverte));
  tete.parentElement.classList.toggle("choix-langue--ouvert", ouverte);
  document.getElementById(tete.getAttribute("aria-controls")).inert = !ouverte;
}

export function htmlReglages({ complet }) {
  return html`
      ${complet ? htmlLangues() : ""}
      ${complet ? html`<h2 class="titre-section">${t("reglages.affichage")}</h2>` : ""}
      <div class="reglage">
        <p class="reglage__libelle">${t("reglages.taille.titre")}</p>
        <div class="reglage__commandes">
          <button type="button" class="bouton-taille" data-reglage="moins" aria-label="${t("reglages.taille.reduire")}">${t("reglages.taille.moins")}</button>
          <span class="reglage__valeur" data-reglage="taille" aria-live="polite"></span>
          <button type="button" class="bouton-taille bouton-taille--plus" data-reglage="plus" aria-label="${t("reglages.taille.agrandir")}">${t("reglages.taille.plus")}</button>
        </div>
      </div>
      <div class="reglage">
        <p class="reglage__libelle">${t("reglages.apparence.titre")}</p>
        <div class="groupe-boutons" role="group" aria-label="${t("reglages.apparence.titre")}">
          <button type="button" class="bouton-choix" data-apparence="systeme">${t("reglages.apparence.systeme")}</button>
          <button type="button" class="bouton-choix" data-apparence="clair">${t("reglages.apparence.clair")}</button>
          <button type="button" class="bouton-choix" data-apparence="sombre">${t("reglages.apparence.sombre")}</button>
        </div>
      </div>
      ${
        complet
          ? html`<h2 class="titre-section">${t("partage.titre")}</h2>
              <div class="reglage partage">
                <button type="button" class="partage__agrandir" data-reglage="agrandir-qr" aria-label="${t("partage.agrandir")}">
                  <img class="partage__qr" src="qr-cours-decouvertes.png" alt="${t("partage.qr")}" width="120" height="120" />
                  <span class="partage__indice" aria-hidden="true">${t("partage.indice")}</span>
                </button>
                <div class="partage__texte">
                  <p class="reglage__note">${t("partage.scanner")}</p>
                  <button type="button" class="bouton-principal bouton-principal--secondaire" data-partage="${echapper(adresseDuCours())}">
                    ${t("partage.bouton")}
                  </button>
                  <p class="partage__etat" aria-live="polite"></p>
                </div>
              </div>
              <div data-reglage="installation" hidden>
                <h2 class="titre-section">${t("installation.titre")}</h2>
                <div class="reglage">
                  <button type="button" class="bouton-principal bouton-principal--secondaire" data-invite="revoir">
                    ${t("installation.bouton")}
                  </button>
                  <p class="reglage__note">
                    ${t("installation.pourquoi")}
                  </p>
                </div>
              </div>
              <h2 class="titre-section">${t("donnees.titre")}</h2>
              <div class="reglage">
                <p class="reglage__note">${t("donnees.confidentialite")}</p>
                <div data-reglage="effacement"></div>
              </div>`
          : ""
      }`;
}

const boutonEffacer = () => boutonEnDeuxTemps("effacer", t("donnees.effacer.bouton"));

const confirmationEffacer = () =>
  questionEnDeuxTemps("effacer", t("donnees.effacer.titre"), t("donnees.effacer.explication"), t("donnees.effacer.oui"));

export function rafraichirReglages(racine) {
  racine.querySelector('[data-reglage="taille"]').textContent = t(`reglages.taille.${NOMS_TAILLES[etat.taillePolice] || "normal"}`);
  racine.querySelector('[data-reglage="moins"]').disabled = etat.taillePolice <= -1;
  racine.querySelector('[data-reglage="plus"]').disabled = etat.taillePolice >= 2;
  for (const bouton of racine.querySelectorAll("button[data-apparence]"))
    bouton.setAttribute("aria-pressed", String(bouton.dataset.apparence === (etat.apparence || "clair")));
  const installation = racine.querySelector('[data-reglage="installation"]');
  if (installation) installation.hidden = dejaInstallee();
  const effacement = racine.querySelector('[data-reglage="effacement"]');
  if (effacement) effacement.innerHTML = boutonEffacer();
}

export async function reglageTouche(racine, evenement) {
  const teteLangues = evenement.target.closest('[data-reglage="langues"]');
  if (teteLangues) {
    basculerLangues(teteLangues);
    return true;
  }
  const langue = evenement.target.closest("[data-langue]");
  if (langue) {
    if (langue.dataset.langue !== langueCourante()) choisirLangue(langue.dataset.langue);
    return true;
  }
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
  demanderConfirmation(confirmationEffacer(), effacer).then((oui) => {
    if (!oui) return;

    const conserves = { taillePolice: etat.taillePolice, apparence: etat.apparence };
    repartirDeZero(conserves);

    enregistrerEtat(true);
    zone.innerHTML = `<p class="reglage__note" role="status" tabindex="-1">${t("donnees.effacer.fait")}</p>`;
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
        <p class="feuille__titre" id="reglages-titre">${t("reglages.affichage")}</p>
        <button type="button" class="feuille__fermer" aria-label="${t("fenetre.fermer")}">${CROIX}</button>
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
