let langue = "fr";
let textes = {};
let pluriels = new Intl.PluralRules("fr");

export function definirTextes(code, donnees) {
  langue = code;
  textes = donnees || {};
  pluriels = new Intl.PluralRules(code);
}

export function langueCourante() {
  return langue;
}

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
  return new Intl.ListFormat(langue, { type }).format(elements);
}
