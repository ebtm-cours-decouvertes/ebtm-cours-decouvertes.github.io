import { langueCourante } from "./textes.js";

export function echapper(texte) {
  return String(texte)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function typographie(html) {
  if (langueCourante() !== "fr") return html;
  return horsBalises(html, (texte) => texte.replace(/ (?=[?!:;»])/g, "\u00a0").replace(/« /g, "«\u00a0"));
}

export const DANS_UN_MOT = "\\p{L}\\p{N}\\p{M}\\u200c\\u200d";

export function insecable(texte) {
  return String(texte).replace(/ /g, "\u00a0");
}

export function horsBalises(html, transformation) {
  return html
    .split(/(<[^>]*>)/)
    .map((morceau) => (morceau.startsWith("<") ? morceau : transformation(morceau)))
    .join("");
}

export function html(chaines, ...valeurs) {
  return chaines.reduce((acc, morceau, i) => acc + morceau + (i < valeurs.length ? valeurs[i] : ""), "");
}

export const deuxChiffres = (n) => String(n).padStart(2, "0");
