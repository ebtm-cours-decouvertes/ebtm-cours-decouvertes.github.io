import { index } from "../donnees/contenu.js";
import { enregistrerEtat, etat } from "../donnees/enregistrement.js";

export const ETIQUETTES = [
  { cle: "comprends", nom: "Pas compris", ecrire: false, invite: "Ce que je n’ai pas compris…" },
  { cle: "question", nom: "Ma question", ecrire: true, invite: "Ce que je veux demander…" },
  { cle: "vivre", nom: "À vivre", ecrire: true, invite: "Ce que je veux changer…" },
  { cle: "prier", nom: "Pour prier", ecrire: true, invite: "Ma prière…" },
  { cle: "encourage", nom: "Ça m’encourage", ecrire: false, invite: "Pourquoi ce passage m’encourage…" },
  { cle: "retenir", nom: "À retenir", ecrire: false, invite: "Pourquoi je veux le retenir…" },
];

export const etiquetteDe = (cle) => ETIQUETTES.find((e) => e.cle === cle) || ETIQUETTES[1];

function toutesLesNotes() {
  return Object.entries(etat.notes || {})
    .filter(([, n]) => n && typeof n.texte === "string" && n.texte && Number.isInteger(Number(n.lecon)))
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
