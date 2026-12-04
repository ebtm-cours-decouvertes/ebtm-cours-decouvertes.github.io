import { echapper } from "../outils/html.js";

export let index = null;

const leconsChargees = new Map();

export const contenuEmbarque = window.CONTENU_EMBARQUE || null;

export async function chargerJson(chemin) {
  if (contenuEmbarque) {
    if (!contenuEmbarque[chemin]) throw new Error(`Contenu absent de l’aperçu : ${chemin}`);
    return contenuEmbarque[chemin];
  }
  const reponseHttp = await fetch(chemin);
  if (!reponseHttp.ok) throw new Error(`Chargement impossible : ${chemin} (${reponseHttp.status})`);
  return reponseHttp.json();
}

export async function chargerIndex() {
  if (!index) index = await chargerJson("contenu/index.json");
  return index;
}

export let versets = null;

export let motifReferences = null;

export async function chargerVersets() {
  if (versets) return versets;
  try {
    versets = await chargerJson("contenu/versets.json");
  } catch (erreur) {
    console.warn("Versets indisponibles :", erreur);
    versets = { traduction: "", versets: {} };
  }

  const cles = Object.keys(versets.versets).sort((a, b) => b.length - a.length);
  motifReferences = cles.length
    ? new RegExp(
        `(?:${cles
            .map((c) => echapper(c).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
            .join("|")})`,
        "g"
      )
    : null;
  return versets;
}

export async function chargerLecon(numero) {
  if (leconsChargees.has(numero)) return leconsChargees.get(numero);
  const liste = await chargerIndex();
  const entree = liste.lecons.find((l) => l.numero === numero);
  if (!entree) throw new Error(`La leçon ${numero} n’existe pas.`);
  const lecon = await chargerJson(`contenu/lecons/${entree.fichier}`);
  leconsChargees.set(numero, lecon);
  return lecon;
}

const documentsCharges = new Map();

export async function chargerDocument(slug) {
  if (documentsCharges.has(slug)) return documentsCharges.get(slug);
  const liste = await chargerIndex();
  const entree = (liste.documents || []).find((d) => d.slug === slug);
  if (!entree) throw new Error("Ce document n’existe pas.");
  const texte = await chargerJson(`contenu/documents/${entree.fichier}`);
  documentsCharges.set(slug, texte);
  return texte;
}

export let versetsDocuments = null;

export async function chargerVersetsDocuments() {
  if (versetsDocuments) return versetsDocuments;
  try {
    versetsDocuments = await chargerJson("contenu/versets-documents.json");
  } catch (erreur) {
    console.warn("Passages des documents indisponibles :", erreur);
    versetsDocuments = { traduction: "", reperes: {}, passages: {} };
  }
  return versetsDocuments;
}

export function sourceQrCode() {
  return (window.FIGURES_EMBARQUEES || {})["qr-cours-decouvertes.png"] || "qr-cours-decouvertes.png";
}

export function sourceLogoSilhouette() {
  return (window.FIGURES_EMBARQUEES || {})["icones/logo-ebtm-silhouette.png"] || "icones/logo-ebtm-silhouette.png";
}

export function sourceFigure(fichier) {
  const chemin = `contenu/figures/${fichier}`;
  return (window.FIGURES_EMBARQUEES || {})[chemin] || chemin;
}
