import { principal } from "./interface/page.js";
import { allerVersOnglet } from "./navigation/historique.js";
import { afficherChemin } from "./navigation/routeur.js";
import { auDoigt, dejaInstallee, surIPhone, versionSafari } from "./outils/appareil.js";
import { echapper, html } from "./outils/html.js";
import { MENU_IOS, PARTAGE_IOS } from "./outils/icones.js";
import { t } from "./outils/textes.js";

const CLE_INVITE = "cours-decouvertes-invite-installation";

let installationDifferee = null;

function etapesIPhone(classe) {
  const version = versionSafari();
  const partager = `<span class="invite__icone">${PARTAGE_IOS}<span class="visuellement-cache">${t("installation.iphone.partager")}</span></span>`;
  const premiere = version >= 27
    ? t("installation.iphone.etape1", {
        menu: html`<span class="invite__icone">${MENU_IOS}<span class="visuellement-cache">${t("installation.iphone.boutonMenu")}</span></span>`,
      })
    : t("installation.iphone.etape1Ancien", { partager, points: "<strong>•••</strong>" });
  const deuxieme = version >= 26
    ? t("installation.iphone.etape2")
    : t("installation.iphone.etape2Ancien");
  return html`<ol class="${classe}">
            <li>${premiere}</li>
            <li>${deuxieme}</li>
            <li>${t("installation.iphone.etape3")}</li>
          </ol>`;
}

let apiInstallationAttendue = true;

function inviteRefusee() {
  try {
    return localStorage.getItem(CLE_INVITE) === "refusee";
  } catch {
    return false;
  }
}

function refuserInvite() {
  try {
    localStorage.setItem(CLE_INVITE, "refusee");
  } catch {

  }
  const bloc = document.getElementById("invite-installation");
  if (bloc) bloc.remove();
}

let installationFaite = false;

function noterInstallation() {
  installationDifferee = null;
  refuserInvite();
  if (installationFaite) return;
  installationFaite = true;
  if (arriveeParQrCode() && (location.hash === "#/" || location.hash === "")) afficherChemin("/");
}

const CLE_ORDINATEUR = "cours-decouvertes-ecran-ordinateur";

export function derogationOrdinateur() {
  try {
    return localStorage.getItem(CLE_ORDINATEUR) === "accepte";
  } catch {
    return false;
  }
}

export function ecranOrdinateur() {
  const adresse = location.origin + location.pathname;
  return html`
      <section class="orientation">
        <h1 class="page-titre">${t("application.nom")}</h1>
        <p class="orientation__texte">
          ${t("ordinateur.texte")}
        </p>
        <img class="orientation__qr" src="qr-cours-decouvertes.png" alt="${t("ordinateur.qr", { adresse: echapper(adresse) })}" width="320" height="320" />
        <p class="orientation__adresse">${echapper(adresse)}</p>
        <button type="button" class="bouton-principal bouton-principal--secondaire" data-ordinateur="continuer">
          ${t("ordinateur.continuer")}
</button>
      </section>
    `;
}

export function arriveeParQrCode() {
  return location.search.includes("installer");
}

export function teteAccueil() {
  return html`<div class="accueil-tete">
          <span class="accueil-tete__filigrane" aria-hidden="true"
            style="-webkit-mask-image: url('icones/logo-ebtm-silhouette.png'); mask-image: url('icones/logo-ebtm-silhouette.png')"></span>
          <h1 class="titre-accueil"><span class="titre-accueil__contour">${t("accueil.titreContour")}</span> <span class="titre-accueil__plein">${t("accueil.titrePlein")}</span></h1>
        </div>`;
}

export function ecranInstallation() {

  if (installationFaite) {
    return html`
      <section class="installation">
        ${teteAccueil()}
        <p class="installation__texte" role="status">
          ${t("installation.faite", { nom: t("application.nomCourt") })}
        </p>
        <figure class="installation__icone">
          <img src="icones/icone-maskable-512.png" alt="${t("installation.icone")}" width="64" height="64" />
          <figcaption>${t("application.nomCourt")}</figcaption>
        </figure>
      </section>
    `;
  }
  const etapes = installationDifferee
    ? html`<button type="button" class="bouton-principal" data-invite="installer">${t("installation.installer")}</button>`
    : surIPhone()
      ? etapesIPhone("etapes-pastilles")
      : html`<ol class="etapes-pastilles">
            <li>${t("installation.autres.etape1")}</li>
            <li>${t("installation.autres.etape2")}</li>
          </ol>`;
  return html`
      <section class="installation">
        ${teteAccueil()}
        <p class="installation__texte">
          ${t("installation.texte")}
        </p>
        ${etapes}
      </section>
    `;
}

export function inviteInstallation() {
  if (dejaInstallee() || inviteRefusee()) return "";

  if (installationDifferee) {
    return html`<section class="invite" id="invite-installation">
        <p class="invite__titre">${t("invite.titre")}</p>
        <p class="invite__texte">
          ${t("invite.texte")}
        </p>
        <button type="button" class="bouton-principal" data-invite="installer">${t("installation.installer")}</button>
        <button type="button" class="bouton-principal bouton-principal--secondaire" data-invite="plus-tard">${t("invite.plusTard")}</button>
      </section>`;
  }

  if (surIPhone()) {
    return html`<section class="invite" id="invite-installation">
        <p class="invite__titre">${t("invite.titreIPhone")}</p>
        <p class="invite__texte">
          ${t("invite.texte")}
        </p>
        ${etapesIPhone("invite__etapes")}
        <button type="button" class="bouton-principal bouton-principal--secondaire" data-invite="plus-tard">${t("invite.plusTard")}</button>
      </section>`;
  }

  if (!apiInstallationAttendue && auDoigt.matches) {
    return html`<section class="invite" id="invite-installation">
        <p class="invite__titre">${t("invite.titre")}</p>
        <p class="invite__texte">
          ${t("invite.texte")}
        </p>
        <ol class="invite__etapes">
          <li>${t("installation.autres.etape1")}</li>
          <li>${t("installation.autres.etape2")}</li>
        </ol>
        <button type="button" class="bouton-principal bouton-principal--secondaire" data-invite="plus-tard">${t("invite.plusTard")}</button>
      </section>`;
  }

  return "";
}

function mettreInviteAJour() {
  if (location.hash !== "#/" && location.hash !== "") return;

  if (principal.querySelector(".installation")) {
    if (installationDifferee) afficherChemin("/");
    return;
  }
  const liste = principal.querySelector(":scope > .liste-lignes");
  if (!liste) return;
  const modele = document.createElement("template");
  modele.innerHTML = inviteInstallation();
  const nouvelle = modele.content.firstElementChild;
  const actuelle = document.getElementById("invite-installation");
  if (!actuelle && !nouvelle) return;
  if (actuelle && nouvelle && actuelle.isEqualNode(nouvelle)) return;

  if ((actuelle || liste).getBoundingClientRect().top < 0) return;
  if (!actuelle) liste.before(nouvelle);
  else if (nouvelle) actuelle.replaceWith(nouvelle);
  else actuelle.remove();
}

export function installerInstallation() {
  setTimeout(() => {
    apiInstallationAttendue = false;
    if (!installationDifferee) mettreInviteAJour();
  }, 1500);

  window.addEventListener("beforeinstallprompt", (evenement) => {
    evenement.preventDefault();
    installationDifferee = evenement;
    mettreInviteAJour();
  });

  window.addEventListener("appinstalled", noterInstallation);

  document.addEventListener("click", (evenement) => {
    if (!evenement.target.closest("[data-ordinateur]")) return;
    try {
      localStorage.setItem(CLE_ORDINATEUR, "accepte");
    } catch {

    }
    afficherChemin("/");
  });

  document.addEventListener("click", async (evenement) => {
    const bouton = evenement.target.closest("[data-invite]");
    if (!bouton) return;
    if (bouton.dataset.invite === "revoir") {
      try {
        localStorage.removeItem(CLE_INVITE);
      } catch {

      }

      history.replaceState(history.state, "", location.pathname + "?installer" + location.hash);
      allerVersOnglet("/");
      return;
    }
    if (bouton.dataset.invite === "plus-tard") {
      refuserInvite();
      if (arriveeParQrCode()) afficherChemin("/");
      return;
    }
    if (!installationDifferee) return;
    installationDifferee.prompt();
    const { outcome } = await installationDifferee.userChoice;

    installationDifferee = null;
    if (outcome === "accepted") noterInstallation();
  });
}
