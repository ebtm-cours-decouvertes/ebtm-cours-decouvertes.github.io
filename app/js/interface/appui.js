import { principal } from "./page.js";

const DELAI_APPUI = 70;

let attenteAppui = null;

let extinctionAppui = null;

let ligneAppuyee = null;

export function eteindreAppui() {
  clearTimeout(attenteAppui);
  clearTimeout(extinctionAppui);
  if (ligneAppuyee) ligneAppuyee.classList.remove("ligne--touchee");
  ligneAppuyee = null;
}

export function garderAllumee(ligne) {
  if (ligne !== ligneAppuyee) return;
  clearTimeout(extinctionAppui);
  ligneAppuyee = null;
}

let boutonAppuye = null;

function relacherBouton() {
  if (boutonAppuye) boutonAppuye.classList.remove("bouton--appuye");
  boutonAppuye = null;
}

export function installerAppui() {
  principal.addEventListener("pointerdown", (evenement) => {
    eteindreAppui();
    const ligne = evenement.target.closest("a.ligne-lecon, a.ligne-note");
    if (!ligne || evenement.button) return;
    attenteAppui = setTimeout(() => {
      ligneAppuyee = ligne;
      ligne.classList.add("ligne--touchee");
    }, DELAI_APPUI);
  });

  window.addEventListener("pointerup", () => {
    clearTimeout(attenteAppui);

    clearTimeout(extinctionAppui);
    extinctionAppui = setTimeout(eteindreAppui, 300);
  });

  window.addEventListener("pointercancel", eteindreAppui);

  window.addEventListener("scroll", eteindreAppui, { passive: true });

  document.addEventListener("pointerdown", (evenement) => {
    relacherBouton();
    const bouton = evenement.target.closest(".bouton-principal, .bouton-taille, .bouton-recuperer");
    if (!bouton || evenement.button || bouton.disabled) return;
    boutonAppuye = bouton;
    bouton.classList.add("bouton--appuye");
  });

  for (const fin of ["pointerup", "pointercancel"]) window.addEventListener(fin, relacherBouton);

  window.addEventListener("scroll", relacherBouton, { passive: true });
}
