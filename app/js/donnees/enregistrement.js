const CLE_STOCKAGE = "cours-decouvertes";

const ETAT_PAR_DEFAUT = () => ({
  version: 1,
  reponses: {},
  recitations: {},
  terminees: {},
  taillePolice: 0,
  apparence: "clair",
  langue: null,
  lectures: {},

  notes: {},
});

let enregistrementConnu = lireEnregistrement();

export let etat = etatDepuis(enregistrementConnu);

export let stockageIndisponible = false;

function lireEnregistrement() {
  try {
    return localStorage.getItem(CLE_STOCKAGE);
  } catch {
    return null;
  }
}

function etatDepuis(brut) {
  try {
    if (!brut) return ETAT_PAR_DEFAUT();
    return assainir(JSON.parse(brut));
  } catch {
    return ETAT_PAR_DEFAUT();
  }
}

function assainir(lu) {
  if (!estObjet(lu)) return ETAT_PAR_DEFAUT();
  const sain = { ...ETAT_PAR_DEFAUT(), ...lu };
  for (const rubrique of ["reponses", "recitations", "terminees", "lectures", "notes"])
    if (!estObjet(sain[rubrique])) sain[rubrique] = {};
  for (const [lecon, reponses] of Object.entries(sain.reponses)) {
    if (!estObjet(reponses)) {
      delete sain.reponses[lecon];
      continue;
    }
    for (const [question, texte] of Object.entries(reponses)) if (typeof texte !== "string") delete reponses[question];
  }
  for (const [id, note] of Object.entries(sain.notes)) if (!estObjet(note)) delete sain.notes[id];
  for (const [cle, rang] of Object.entries(sain.lectures)) if (typeof rang !== "number") delete sain.lectures[cle];
  if (![-1, 0, 1, 2].includes(sain.taillePolice)) sain.taillePolice = 0;
  if (!["clair", "sombre", "systeme"].includes(sain.apparence)) sain.apparence = "clair";
  if (typeof sain.langue !== "string" || !/^[a-z]{2}$/.test(sain.langue)) sain.langue = null;
  return sain;
}

export function enregistrerEtat(toutRemplacer) {
  try {
    const actuel = localStorage.getItem(CLE_STOCKAGE);
    const aEcrire =
      toutRemplacer === true || actuel === enregistrementConnu
        ? etat
        : reporterChangements(etatDepuis(actuel), etatDepuis(enregistrementConnu), etat);
    const brut = JSON.stringify(aEcrire);
    localStorage.setItem(CLE_STOCKAGE, brut);
    etat = aEcrire;
    enregistrementConnu = brut;
    stockageIndisponible = false;
    return true;
  } catch {
    stockageIndisponible = true;
    return false;
  }
}

function reporterChangements(base, avant, apres) {
  const cles = new Set([...Object.keys(avant), ...Object.keys(apres)]);
  for (const cle of cles) {
    const a = avant[cle];
    const b = apres[cle];
    if (estObjet(a) || estObjet(b)) {
      base[cle] = reporterChangements(
        estObjet(base[cle]) ? base[cle] : {},
        estObjet(a) ? a : {},
        estObjet(b) ? b : {}
      );
    } else if (a !== b) {
      if (b === undefined) delete base[cle];
      else base[cle] = b;
    }
  }
  return base;
}

export function estObjet(valeur) {
  return valeur !== null && typeof valeur === "object" && !Array.isArray(valeur);
}

export function reponse(numLecon, numQuestion) {
  return (etat.reponses[numLecon] || {})[numQuestion] || "";
}

export function definirReponse(numLecon, numQuestion, texte) {
  if (!etat.reponses[numLecon]) etat.reponses[numLecon] = {};
  if (texte.trim()) etat.reponses[numLecon][numQuestion] = texte;
  else delete etat.reponses[numLecon][numQuestion];
  return enregistrerEtat();
}

let reponseEnAttente = null;

export function mettreEnAttente(enregistrer) {
  reponseEnAttente = enregistrer;
}

export function retirerDeLAttente(enregistrer) {
  if (reponseEnAttente === enregistrer) reponseEnAttente = null;
}

export function repartirDeZero(conserves) {
  etat = { ...ETAT_PAR_DEFAUT(), ...conserves };
}

export function enregistrerReponseEnAttente() {
  const enregistrer = reponseEnAttente;
  reponseEnAttente = null;
  if (enregistrer) enregistrer();
}

export function nbReponses(lecon) {
  const saisies = etat.reponses[lecon.numero] || {};
  let n = Object.values(saisies).filter((t) => t && t.trim()).length;
  if (etat.recitations[lecon.numero]) n += 1;
  return n;
}

export function installerEnregistrementAuDepart() {

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") enregistrerReponseEnAttente();
  });

  window.addEventListener("pagehide", enregistrerReponseEnAttente);
}
