let langue = "fr";
let etiquette = "fr";
let sens = "ltr";
let textes = {};
let pluriels = new Intl.PluralRules("fr");

export function definirTextes(code, donnees, variante = code, sensEcriture = "ltr") {
  langue = code;
  etiquette = variante;
  sens = sensEcriture === "rtl" ? "rtl" : "ltr";
  textes = donnees || {};
  pluriels = new Intl.PluralRules(variante);
}

export function langueCourante() {
  return langue;
}

export function etiquetteCourante() {
  return etiquette;
}

export function sensCourant() {
  return sens;
}

export const deDroiteAGauche = () => sens === "rtl";

export function t(nom, valeurs = {}) {
  let texte = nom.split(".").reduce((dossier, cle) => (dossier ? dossier[cle] : undefined), textes);
  if (texte && typeof texte === "object") texte = texte[pluriels.select(valeurs.n)] ?? texte.other;
  if (typeof texte !== "string") {
    console.error(`Texte d'interface introuvable : ${nom}`);
    return nom;
  }
  return texte.replace(/\{(\w+)\}/g, (marque, cle) => (cle in valeurs ? String(valeurs[cle]) : marque));
}

export function enumerer(elements, type = "conjunction") {
  return new Intl.ListFormat(etiquette, { type }).format(elements);
}
