import { ICONES_ONGLETS, navigationBas } from "../interface/page.js";
import { icone, TRACES } from "../outils/icones.js";

export function montrerNavigation(ecran) {
  const lecture = !ecran || /^\/documents\//.test(ecran.cle);
  navigationBas.hidden = lecture;
  document.body.classList.toggle("avec-navigation", !lecture);
  for (const lien of navigationBas.querySelectorAll("[data-onglet]")) {
    if (ecran && lien.dataset.onglet === ecran.onglet) lien.setAttribute("aria-current", "page");
    else lien.removeAttribute("aria-current");
  }

  if (!ecran) return;
  const rang = String(Object.keys(ICONES_ONGLETS).indexOf(ecran.onglet));
  const avant = navigationBas.style.getPropertyValue("--onglet");
  if (avant === rang) return;
  navigationBas.style.setProperty("--onglet", rang);
  const bulle = navigationBas.querySelector(".navigation__bulle");
  if (!bulle || avant === "") return;
  bulle.classList.remove("navigation__bulle--bouge");
  void bulle.offsetWidth;
  bulle.classList.add("navigation__bulle--bouge");
}

export function poserIconesOnglets() {
  for (const lien of navigationBas.querySelectorAll("[data-onglet]")) {
    lien.insertAdjacentHTML("afterbegin", icone(TRACES[ICONES_ONGLETS[lien.dataset.onglet]]));
  }
  new ResizeObserver(ajusterLibellesOnglets).observe(navigationBas);
}

export function ajusterLibellesOnglets() {
  for (const lien of navigationBas.querySelectorAll("[data-onglet]")) {
    lien.style.fontSize = "";
    let taille = parseFloat(getComputedStyle(lien).fontSize);
    while (lien.scrollWidth > lien.clientWidth && taille > 9) lien.style.fontSize = `${(taille -= 0.5)}px`;
  }
}
