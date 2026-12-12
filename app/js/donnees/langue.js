import { langueCourante } from "../outils/textes.js";
import { chargerJson } from "./contenu.js";
import { enregistrerEtat, etat } from "./enregistrement.js";

export let langues = [{ code: "fr", nom: "Français" }];

export async function chargerLangues() {
  try {
    const liste = await chargerJson("contenu/langues.json");
    if (Array.isArray(liste) && liste.some((l) => l && l.code === "fr")) langues = liste;
  } catch (erreur) {
    console.warn("Liste des langues indisponible : français seulement.", erreur);
  }
}

const aDejaTravaille = () =>
  ["reponses", "recitations", "terminees", "notes", "lectures"].some((r) => Object.keys(etat[r] || {}).length);

export function langueDeDepart() {
  const codes = langues.map((l) => l.code);
  if (codes.includes(etat.langue)) return etat.langue;
  if (aDejaTravaille()) return "fr";
  for (const voulue of navigator.languages || [navigator.language || ""]) {
    const code = String(voulue).slice(0, 2).toLowerCase();
    if (codes.includes(code)) return code;
  }
  return "fr";
}

export function choisirLangue(code) {
  if (!langues.some((l) => l.code === code)) return;
  etat.langue = code;
  if (enregistrerEtat()) location.reload();
}

export function cheminFigure(fichier) {
  const langue = langues.find((l) => l.code === langueCourante());
  const traduite = langue && Array.isArray(langue.figures) && langue.figures.includes(fichier);
  return traduite ? `contenu/${langue.code}/figures/${fichier}` : `contenu/figures/${fichier}`;
}

export function etiquetteDe(code) {
  const langue = langues.find((l) => l.code === code);
  return (langue && langue.etiquette) || code;
}

export function sensDe(code) {
  const langue = langues.find((l) => l.code === code);
  return langue && langue.sens === "rtl" ? "rtl" : "ltr";
}

export function aDesVersets(code) {
  const langue = langues.find((l) => l.code === code);
  return Boolean(langue && langue.versets);
}
