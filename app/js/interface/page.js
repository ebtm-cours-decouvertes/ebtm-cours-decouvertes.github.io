import { icone, TRACES } from "../outils/icones.js";

export const principal = document.getElementById("principal");

export const barre = document.getElementById("barre");

export const zoneOnglets = document.getElementById("zone-onglets");

export const titreBarre = document.getElementById("titre-barre");

export const zoneNavigation = document.getElementById("zone-navigation");

export const boutonAffichage = document.getElementById("ouvrir-reglages");

export const navigationBas = document.getElementById("navigation");

export const ICONES_ONGLETS = { "/": "livre", "/notes": "crayon", "/eglise": "personnes", "/plus": "roue" };

export const lienRetour = (cle, nom, { retour = false } = {}) =>
  `<a class="bouton-retour" href="#${cle}" ${retour ? "data-retour" : ""}>${icone(TRACES.chevronGauche, 20, 2)}<span
      class="visuellement-cache">Retour à </span><span class="bouton-retour__nom">${nom}</span></a>`;

export const RETOUR = lienRetour("/", "Leçons");

export const RETOUR_EGLISE = lienRetour("/eglise", "L’église");

export let hauteurBarre = 0;

export function ajusterHauteurBarre() {
  hauteurBarre = barre.getBoundingClientRect().height;
  document.body.style.paddingTop = `${hauteurBarre}px`;
}

export function installerPage() {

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
