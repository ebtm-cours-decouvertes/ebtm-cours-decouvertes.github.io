import { echapper } from "../outils/html.js";
import { definirTextes, t } from "../outils/textes.js";

export let index = null;

const leconsChargees = new Map();

export async function chargerJson(chemin) {
  const reponseHttp = await fetch(chemin);
  if (!reponseHttp.ok) throw new Error(t("erreur.chargement", { chemin, statut: reponseHttp.status }));
  return reponseHttp.json();
}

export async function chargerTextes(langue = "fr") {
  definirTextes(langue, await chargerJson("contenu/interface.json"));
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
  if (!entree) throw new Error(t("contenu.leconAbsente", { numero }));
  const lecon = await chargerJson(`contenu/lecons/${entree.fichier}`);
  leconsChargees.set(numero, lecon);
  return lecon;
}

const documentsCharges = new Map();

export async function chargerDocument(slug) {
  if (documentsCharges.has(slug)) return documentsCharges.get(slug);
  const liste = await chargerIndex();
  const entree = (liste.documents || []).find((d) => d.slug === slug);
  if (!entree) throw new Error(t("contenu.documentAbsent"));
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
