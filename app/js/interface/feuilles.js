import { dureeDuStyle, moinsDeMouvement } from "../outils/appareil.js";

const minuteriesFeuilles = new WeakMap();

let autourDesFeuilles = null;
export function brancherAutourDesFeuilles(actions) {
  autourDesFeuilles = actions;
}

export function dureeFermetureFeuille() {
  return moinsDeMouvement.matches ? 0 : dureeDuStyle("--feuille-fermeture");
}

export function feuilleOuverte(fenetre) {
  return fenetre.classList.contains("feuille--ouverte");
}

export function montrerFeuille(fenetre, { aussitot = false } = {}) {

  if (autourDesFeuilles) autourDesFeuilles.ouverture();
  clearTimeout(minuteriesFeuilles.get(fenetre));
  if (aussitot) fenetre.classList.add("feuille--aussitot");
  if (fenetre.hidden) {
    fenetre.hidden = false;
    void fenetre.offsetHeight;
  }
  fenetre.classList.add("feuille--ouverte");
  if (aussitot) {
    void fenetre.offsetHeight;

    requestAnimationFrame(() => requestAnimationFrame(() => fenetre.classList.remove("feuille--aussitot")));
  }
}

export function cacherFeuille(fenetre, { aussitot = false } = {}) {
  if (autourDesFeuilles) autourDesFeuilles.fermeture();
  fenetre.classList.remove("feuille--ouverte");
  clearTimeout(minuteriesFeuilles.get(fenetre));
  if (aussitot) {
    fenetre.hidden = true;
    return;
  }
  minuteriesFeuilles.set(
    fenetre,
    setTimeout(() => {
      if (!feuilleOuverte(fenetre)) fenetre.hidden = true;
    }, dureeFermetureFeuille())
  );
}

export function neutraliserArrierePlan(actif) {

  const zones = [
    document.getElementById("barre"),
    document.getElementById("principal"),
    document.getElementById("navigation"),
    document.querySelector(".saut"),
  ];
  for (const zone of zones) {
    if (!zone) continue;
    zone.inert = actif;
    if (actif) zone.setAttribute("aria-hidden", "true");
    else zone.removeAttribute("aria-hidden");
  }
  document.body.style.overflow = actif ? "hidden" : "";
}
