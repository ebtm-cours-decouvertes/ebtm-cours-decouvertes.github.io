import { icone, TRACES } from "../outils/icones.js";
import { etiquetteCourante, sensCourant, t } from "../outils/textes.js";

export const principal = document.getElementById("principal");

export const barre = document.getElementById("barre");

export const zoneOnglets = document.getElementById("zone-onglets");

export const titreBarre = document.getElementById("titre-barre");

export const zoneNavigation = document.getElementById("zone-navigation");

export const boutonAffichage = document.getElementById("ouvrir-reglages");

export const navigationBas = document.getElementById("navigation");

export const ICONES_ONGLETS = { "/": "livre", "/notes": "crayon", "/eglise": "personnes", "/plus": "roue" };

export const lienRetour = (cle, nom, { retour = false } = {}) =>
  `<a class="bouton-retour" href="#${cle}" ${retour ? "data-retour" : ""}>${icone(TRACES.chevronGauche, 20, 2, "icone--sens")}<span
      class="visuellement-cache">${t("retour.vers")}</span><span class="bouton-retour__nom">${nom}</span></a>`;

export const retourLecons = () => lienRetour("/", t("retour.lecons"));

export const retourEglise = () => lienRetour("/eglise", t("retour.eglise"));

export let hauteurBarre = 0;

export function ajusterHauteurBarre() {
  hauteurBarre = barre.getBoundingClientRect().height;
  document.body.style.paddingTop = `${hauteurBarre}px`;

  document.body.style.setProperty("--haut-ecran", `${hauteurBarre}px`);
}

function traduirePage() {
  document.documentElement.lang = etiquetteCourante();
  document.documentElement.dir = sensCourant();
  for (const element of document.querySelectorAll("[data-texte]")) element.textContent = t(element.dataset.texte);
  for (const element of document.querySelectorAll("[data-texte-aria-label]")) {
    element.setAttribute("aria-label", t(element.dataset.texteAriaLabel));
  }
}

export function installerPage() {
  traduirePage();

  document.querySelector(".saut").addEventListener("click", (evenement) => {
    evenement.preventDefault();
    principal.focus();
  });

  window.addEventListener("resize", ajusterHauteurBarre);

  if ("ResizeObserver" in window) {
    new ResizeObserver(ajusterHauteurBarre).observe(barre);

    const entete = barre.querySelector(".entete");
    new ResizeObserver(() => {
      barre.style.setProperty("--bas-entete", `${entete.getBoundingClientRect().height}px`);
    }).observe(entete, { box: "border-box" });
  }
}
