import { index } from "../donnees/contenu.js";
import { enregistrerEtat, etat } from "../donnees/enregistrement.js";
import { langueCourante, t } from "../outils/textes.js";

const sorte = (cle, ecrire) => ({
  cle,
  ecrire,
  get nom() {
    return t(`notes.sortes.${cle}.nom`);
  },
  get invite() {
    return t(`notes.sortes.${cle}.invite`);
  },
});

export const ETIQUETTES = [
  sorte("comprends", false),
  sorte("question", true),
  sorte("vivre", true),
  sorte("prier", true),
  sorte("encourage", false),
  sorte("retenir", false),
];

export const etiquetteDe = (cle) => ETIQUETTES.find((e) => e.cle === cle) || ETIQUETTES[1];

const dansLaLangue = (n) => (n.langue || "fr") === langueCourante();

function toutesLesNotes() {
  return Object.entries(etat.notes || {})
    .filter(([, n]) => n && typeof n.texte === "string" && n.texte && Number.isInteger(Number(n.lecon)))
    .filter(([, n]) => dansLaLangue(n))
    .map(([id, n]) => ({ ...n, id, lecon: Number(n.lecon), etiquette: etiquetteDe(n.etiquette).cle }))
    .filter((n) => !index || index.lecons.some((l) => l.numero === n.lecon));
}

const DUREE_CORBEILLE = 30 * 24 * 60 * 60 * 1000;

export const estRetiree = (n) => typeof n.retiree === "number" && Number.isFinite(n.retiree) && n.retiree > 0;

export function notesValides() {
  return toutesLesNotes().filter((n) => !estRetiree(n));
}

export function notesRetirees() {
  return toutesLesNotes()
    .filter(estRetiree)
    .sort((a, b) => b.retiree - a.retiree);
}

export function viderCorbeilleAncienne() {
  const limite = Date.now() - DUREE_CORBEILLE;
  let change = false;
  for (const [id, n] of Object.entries(etat.notes || {})) {
    if (n && estRetiree(n) && n.retiree < limite) {
      delete etat.notes[id];
      change = true;
    }
  }
  if (change) enregistrerEtat();
}

function rangDuBloc(adresse) {
  const intro = /^i(\d+)$/.exec(adresse || "");
  if (intro) return [0, Number(intro[1]), 0];
  const partie = /^s(\d+)-(\d+)$/.exec(adresse || "");
  return partie ? [1, Number(partie[1]), Number(partie[2])] : [2, 0, 0];
}

export function comparerPlaces(a, b) {
  const x = rangDuBloc(a.bloc);
  const y = rangDuBloc(b.bloc);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return a.debut - b.debut;
}
