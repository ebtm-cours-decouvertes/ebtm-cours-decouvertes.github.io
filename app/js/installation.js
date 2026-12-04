import { sourceLogoSilhouette } from "./donnees/contenu.js";
import { allerVersOnglet } from "./navigation/historique.js";
import { afficherChemin } from "./navigation/routeur.js";
import { auDoigt, dejaInstallee, surIPhone, versionSafari } from "./outils/appareil.js";
import { echapper, html } from "./outils/html.js";
import { MENU_IOS, PARTAGE_IOS } from "./outils/icones.js";

const CLE_INVITE = "cours-decouvertes-invite-installation";

let installationDifferee = null;

function etapesIPhone(classe) {
  const version = versionSafari();
  const partager = `<span class="invite__icone">${PARTAGE_IOS}<span class="visuellement-cache">Partager</span></span>`;
  const premiere = version >= 27
    ? html`Touchez <span class="invite__icone">${MENU_IOS}<span class="visuellement-cache">le bouton de menu</span></span> dans la barre d’adresse, puis « Partager ».`
    : html`Touchez ${partager} en bas de l’écran. Si vous ne la voyez pas, touchez <strong>•••</strong> puis « Partager ».`;
  const deuxieme = version >= 26
    ? html`Touchez « En voir plus », puis « Sur l’écran d’accueil ».`
    : html`Faites défiler, puis touchez « Sur l’écran d’accueil ».`;
  return html`<ol class="${classe}">
            <li>${premiere}</li>
            <li>${deuxieme}</li>
            <li>Touchez « Ajouter ».</li>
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
        <h1 class="page-titre">Cours découvertes</h1>
        <p class="orientation__texte">
          Ce cours s’utilise sur téléphone ou sur tablette. Scannez ce code avec l’appareil
          photo de l’un ou de l’autre.
        </p>
        <img class="orientation__qr" src="qr-cours-decouvertes.png" alt="Code à scanner menant à ${echapper(adresse)}" width="320" height="320" />
        <p class="orientation__adresse">${echapper(adresse)}</p>
        <button type="button" class="bouton-principal bouton-principal--secondaire" data-ordinateur="continuer">
          Continuer sur cet écran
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
            style="-webkit-mask-image: url('${sourceLogoSilhouette()}'); mask-image: url('${sourceLogoSilhouette()}')"></span>
          <h1 class="titre-accueil"><span class="titre-accueil__contour">Cours</span> <span class="titre-accueil__plein">Découvertes</span></h1>
        </div>`;
}

export function ecranInstallation() {

  if (installationFaite) {
    return html`
      <section class="installation">
        ${teteAccueil()}
        <p class="installation__texte" role="status">
          L’application est installée. Elle se trouve sur l’écran d’accueil de votre téléphone,
          sous le nom « Cours déc. ».
        </p>
        <figure class="installation__icone">
          <img src="icones/icone-maskable-512.png" alt="Icône de l’application : une croix blanche sur un rond violet et rose" width="64" height="64" />
          <figcaption>Cours déc.</figcaption>
        </figure>
      </section>
    `;
  }
  const etapes = installationDifferee
    ? html`<button type="button" class="bouton-principal" data-invite="installer">Installer</button>`
    : surIPhone()
      ? etapesIPhone("etapes-pastilles")
      : html`<ol class="etapes-pastilles">
            <li>Ouvrez le menu de votre navigateur.</li>
            <li>Touchez « Installer » ou « Ajouter à l’écran d’accueil ».</li>
          </ol>`;
  return html`
      <section class="installation">
        ${teteAccueil()}
        <p class="installation__texte">
          Installez l’application sur votre téléphone : vous l’aurez toujours sur vous, même sans
          connexion, et vos réponses y seront conservées.
        </p>
        ${etapes}
      </section>
    `;
}

export function inviteInstallation() {
  if (dejaInstallee() || inviteRefusee()) return "";

  if (installationDifferee) {
    return html`<section class="invite" id="invite-installation">
        <p class="invite__titre">Installer le cours sur votre téléphone</p>
        <p class="invite__texte">
          Vous le retrouverez avec vos autres applications, il fonctionnera sans connexion, et vos
          réponses seront conservées.
        </p>
        <button type="button" class="bouton-principal" data-invite="installer">Installer</button>
        <button type="button" class="bouton-principal bouton-principal--secondaire" data-invite="plus-tard">Plus tard</button>
      </section>`;
  }

  if (surIPhone()) {
    return html`<section class="invite" id="invite-installation">
        <p class="invite__titre">Installer le cours sur votre iPhone</p>
        <p class="invite__texte">
          Vous le retrouverez avec vos autres applications, il fonctionnera sans connexion, et vos
          réponses seront conservées.
        </p>
        ${etapesIPhone("invite__etapes")}
        <button type="button" class="bouton-principal bouton-principal--secondaire" data-invite="plus-tard">Plus tard</button>
      </section>`;
  }

  if (!apiInstallationAttendue && auDoigt.matches) {
    return html`<section class="invite" id="invite-installation">
        <p class="invite__titre">Installer le cours sur votre téléphone</p>
        <p class="invite__texte">
          Vous le retrouverez avec vos autres applications, il fonctionnera sans connexion, et vos
          réponses seront conservées.
        </p>
        <ol class="invite__etapes">
          <li>Ouvrez le menu de votre navigateur.</li>
          <li>Touchez « Installer » ou « Ajouter à l’écran d’accueil ».</li>
        </ol>
        <button type="button" class="bouton-principal bouton-principal--secondaire" data-invite="plus-tard">Plus tard</button>
      </section>`;
  }

  return "";
}

export function installerInstallation() {
  setTimeout(() => {
    apiInstallationAttendue = false;
    if (!installationDifferee && (location.hash === "#/" || location.hash === "")) afficherChemin("/");
  }, 1500);

  window.addEventListener("beforeinstallprompt", (evenement) => {
    evenement.preventDefault();
    installationDifferee = evenement;
    if (location.hash === "#/" || location.hash === "") afficherChemin("/");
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
