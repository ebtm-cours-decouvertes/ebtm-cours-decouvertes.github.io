import { chargerIndex, index } from "../donnees/contenu.js";
import { enregistrerEtat, etat, stockageIndisponible } from "../donnees/enregistrement.js";
import {
  boutonEnDeuxTemps,
  demanderConfirmation,
  questionEnDeuxTemps,
} from "../fenetres/confirmation.js";
import { annoncer } from "../interface/annonce.js";
import { lienRetour, principal, zoneNavigation } from "../interface/page.js";
import { afficherDans, avertissementStockage, oublierEcranAffiche } from "../navigation/ecran.js";
import { corrigerAdresse } from "../navigation/historique.js";
import { afficherChemin } from "../navigation/routeur.js";
import { deuxChiffres, echapper, html, typographie } from "../outils/html.js";
import { CHEVRON } from "../outils/icones.js";
import {
  comparerPlaces,
  estRetiree,
  etiquetteDe,
  ETIQUETTES,
  notesRetirees,
  notesValides,
} from "./donnees.js";
import { espacesSimples, peindreNotes } from "./passages.js";

const nombreDeNotes = (n) => `${n} note${n > 1 ? "s" : ""}`;

export async function afficherNotes(numero, type) {
  const liste = await chargerIndex();
  const notes = notesValides();
  const lecon = numero && liste.lecons.find((l) => l.numero === numero);
  const etiquette = type && ETIQUETTES.find((e) => e.cle === type);

  if (numero && !lecon) return corrigerAdresse("/notes"), afficherNotes(null, null);
  if (type && !etiquette) return corrigerAdresse(`/notes/${numero}`), afficherNotes(numero, null);
  if (etiquette) return afficherDossier(lecon, etiquette, notes);
  if (lecon) return afficherDossiersDeLecon(lecon, notes);

  const numeros = [...new Set(notes.map((n) => n.lecon))].sort((a, b) => a - b);
  const lignes = numeros
    .map((n) => {
      const l = liste.lecons.find((x) => x.numero === n);
      const siennes = notes.filter((x) => x.lecon === n);
      const types = ETIQUETTES.filter((e) => siennes.some((x) => x.etiquette === e.cle));
      return html`<li>
          <a class="ligne-lecon ligne-lecon--detail" href="#/notes/${n}">
            <span class="ligne-lecon__numero"><span class="visuellement-cache">Leçon </span>${deuxChiffres(n)}</span>
            <span class="ligne-lecon__titre">${echapper(l ? l.titre : "")}</span>
            ${CHEVRON}
            <span class="ligne-lecon__detail">
              ${nombreDeNotes(siennes.length)}<span class="notes-points" aria-hidden="true"
                >${types.map((e) => `<span class="pastille pastille--${e.cle}"></span>`).join("")}</span
              ><span class="visuellement-cache"> : ${types.map((e) => e.nom).join(", ")}</span>
            </span>
          </a>
        </li>`;
    })
    .join("");
  const retirees = notesRetirees();

  const aideNotes = () => {
    const barre = ETIQUETTES.map(
      (e) =>
        `<span class="barre-notes__choix${e.cle === "question" ? " notes-aide__appuye" : ""}" data-etiquette="${e.cle}">` +
        `<span class="pastille pastille--${e.cle}"></span>${e.nom}` +
        `${e.cle === "question" ? '<span class="notes-aide__repere notes-aide__repere--barre">2</span>' : ""}</span>`
    ).join("");
    const question = "<em>« Que faut-il que je fasse pour être sauvé ? »</em>";
    const debut = "Troublé, un geôlier au premier siècle a demandé un jour à deux responsables chrétiens : ";
    return typographie(html`
        <h2 class="titre-section notes-aide__titre">Prendre une note dans une leçon</h2>
        <ol class="notes-aide__etapes">
          <li>Appuyez longuement sur un mot, puis faites glisser les poignées bleues pour choisir un mot, plusieurs mots ou toute une phrase.</li>
          <li>Touchez un type de note : ${ETIQUETTES.map((e) => e.nom).join(", ").replace(/, ([^,]*)$/, " ou $1")}.</li>
        </ol>
        <div class="notes-aide__dessin" aria-hidden="true">
          <p class="notes-aide__phrase">${debut}<span class="notes-aide__choix"><span class="notes-aide__poignee notes-aide__poignee--debut"></span>${question}<span class="notes-aide__poignee notes-aide__poignee--fin"></span></span><span class="notes-aide__repere">1</span> (Actes 16.30) C’est en effet la question la plus importante qui soit.</p>
          <div class="barre-notes notes-aide__barre">${barre}</div>
        </div>
        <p class="notes-aide__suite">Le passage se colore et la note se range ici, par leçon. Pour écrire, touchez le passage coloré.</p>
        <div class="notes-aide__dessin" aria-hidden="true">
          <p class="notes-aide__etiquette">Dans la leçon</p>
          <p class="notes-aide__phrase">${debut}<mark class="note-passage note--question">${question}</mark> (Actes 16.30)</p>
          <p class="notes-aide__etiquette">Dans Notes</p>
          <div class="ligne-lecon ligne-lecon--detail">
            <span class="ligne-lecon__numero">01</span>
            <span class="ligne-lecon__titre">Le plan du salut</span>
            ${CHEVRON}
            <span class="ligne-lecon__detail">1 note<span class="notes-points"><span class="pastille pastille--question"></span></span></span>
          </div>
        </div>`);
  };
  const corps = notes.length
    ? html`<ul class="liste-lignes">${lignes}</ul>`
    : retirees.length
      ? html`<p class="notes-vide">Aucune note pour l’instant.</p>`
      : aideNotes();

  const corbeille = retirees.length
    ? html`<ul class="liste-lignes liste-lignes--a-part">
          <li>
            <a class="ligne-lecon ligne-lecon--detail ligne-lecon--fine" href="#/notes/supprimees">
              <span class="ligne-lecon__titre">Récemment supprimées</span>
              ${CHEVRON}
              <span class="ligne-lecon__detail">${nombreDeNotes(retirees.length)}</span>
            </a>
          </li>
        </ul>`
    : "";
  afficherDans(
    html`
        <h1 class="titre-page">Notes</h1>
        ${stockageIndisponible ? avertissementStockage() : ""}
        ${corps}
        ${corbeille}
      `,
    "Notes"
  );
}

const BOUTON_VIDER = boutonEnDeuxTemps("vider", "Tout supprimer");

const confirmationVider = (nombre) =>
  questionEnDeuxTemps(
    "vider",
    nombre === 1
      ? "Supprimer définitivement cette note\u00a0? Elle ne pourra plus être récupérée."
      : `Supprimer définitivement ces ${nombre} notes\u00a0? Elles ne pourront plus être récupérées.`,
    "Oui, supprimer"
  );

function viderCorbeille() {
  const retirees = notesRetirees();
  const gardees = retirees.map((n) => [n.id, etat.notes[n.id]]);
  for (const n of retirees) delete etat.notes[n.id];
  if (!enregistrerEtat()) {
    for (const [id, note] of gardees) etat.notes[id] = note;
    annoncer("Attention : cet appareil refuse d’enregistrer. Les notes restent ici.");
    return;
  }
  annoncer(retirees.length === 1 ? "Note supprimée." : "Notes supprimées.");
  rafraichirNotes();
}

export async function afficherSupprimees() {
  const liste = await chargerIndex();
  const retirees = notesRetirees().filter((n) => liste.lecons.some((l) => l.numero === Number(n.lecon)));
  const lignes = retirees
    .map((note) => {
      const etiquette = etiquetteDe(note.etiquette);
      const ecrit = (note.ecrit || "").trim();
      const passage = echapper(espacesSimples(note.texte));
      return html`<li class="ligne-supprimee">
          <span class="ligne-note__texte">
            <span class="ligne-supprimee__origine"
              ><span class="pastille pastille--${etiquette.cle}" aria-hidden="true"></span>Leçon ${Number(note.lecon)} ·
              ${etiquette.nom}</span
            >
            <span class="ligne-note__passage">«\u00a0${passage}\u00a0»</span>
            ${ecrit ? html`<span class="ligne-note__ecrit">${echapper(ecrit).replace(/\n/g, "<br>")}</span>` : ""}
          </span>
          <button type="button" class="bouton-recuperer" data-recuperer-note="${note.id}">
            Récupérer<span class="visuellement-cache"> la note «\u00a0${passage}\u00a0»</span>
          </button>
        </li>`;
    })
    .join("");
  afficherDans(

    html`
        <h1 class="titre-sous-page">Récemment supprimées</h1>
        ${lignes ? html`<ul class="liste-notes">${lignes}</ul><div class="corbeille-vider" data-corbeille>${BOUTON_VIDER}</div>` : html`<p class="notes-vide">Plus aucune note ici.</p>`}
      `,
    "Récemment supprimées"
  );
  zoneNavigation.innerHTML = retourNotes("/notes");
}

function afficherDossiersDeLecon(lecon, notes) {
  const siennes = notes.filter((n) => n.lecon === lecon.numero);
  const dossiers = ETIQUETTES.map((e) => ({ e, nombre: siennes.filter((n) => n.etiquette === e.cle).length }))
    .filter((d) => d.nombre)
    .map(
      ({ e, nombre }) => html`<li>
          <a class="ligne-lecon ligne-lecon--detail ligne-lecon--dossier" href="#/notes/${lecon.numero}/${e.cle}">
            <span class="ligne-lecon__numero"><span class="pastille pastille--${e.cle}" aria-hidden="true"></span></span>
            <span class="ligne-lecon__titre">${e.nom}</span>
            ${CHEVRON}
            <span class="ligne-lecon__detail">${nombreDeNotes(nombre)}</span>
          </a>
        </li>`
    )
    .join("");

  afficherDans(
    html`
        <h1 class="titre-sous-page">${echapper(lecon.titre)}</h1>
        ${dossiers ? html`<ul class="liste-lignes">${dossiers}</ul>` : html`<p class="notes-vide">Plus aucune note dans cette leçon.</p>`}
      `,
    `Notes, leçon ${lecon.numero}`
  );
  zoneNavigation.innerHTML = retourNotes("/notes");
}

function afficherDossier(lecon, etiquette, notes) {
  const siennes = notes
    .filter((n) => n.lecon === lecon.numero && n.etiquette === etiquette.cle)
    .sort(comparerPlaces);
  const lignes = siennes
    .map((note) => {
      const ecrit = (note.ecrit || "").trim();
      const passage = echapper(espacesSimples(note.texte));
      return html`<li class="ligne-note-cadre">
          <a class="ligne-note" href="#/lecon/${lecon.numero}/lecture" data-ouvrir-note="${note.id}" aria-haspopup="dialog">
            <span class="ligne-note__texte">
              <span class="ligne-note__passage">«\u00a0${passage}\u00a0»</span>
              ${ecrit ? html`<span class="ligne-note__ecrit">${echapper(ecrit).replace(/\n/g, "<br>")}</span>` : ""}
            </span>
            ${CHEVRON}
          </a>
          <button type="button" class="ligne-note__retirer" data-retirer-note="${note.id}" tabindex="-1" aria-hidden="true">
            <span class="ligne-note__retirer-mot">Retirer<span class="visuellement-cache"> la note «\u00a0${passage}\u00a0»</span></span>
          </button>
        </li>`;
    })
    .join("");

  afficherDans(
    html`
        <h1 class="titre-sous-page">${etiquette.nom}</h1>
        ${lignes ? html`<ul class="liste-notes">${lignes}</ul>` : html`<p class="notes-vide">Plus aucune note ici.</p>`}
      `,
    `${etiquette.nom}, leçon ${lecon.numero}`
  );
  zoneNavigation.innerHTML = retourNotes(`/notes/${lecon.numero}`);
  boutonModifier.hidden = !lignes;
}

export const boutonModifier = document.getElementById("modifier-notes");

export const enModification = () => boutonModifier.getAttribute("aria-pressed") === "true";

export async function rafraichirNotes() {
  const chemin = location.hash.replace(/^#/, "") || "/";
  if (chemin === "/notes/supprimees") {
    oublierEcranAffiche();
    await afficherSupprimees();
    return;
  }
  const m = chemin.match(/^\/notes(?:\/(\d+)(?:\/([a-z]+))?)?\/?$/);
  if (m) {
    oublierEcranAffiche();
    await afficherNotes(m[1] ? Number(m[1]) : null, m[2] || null);
  } else if (chemin === "/") {

    oublierEcranAffiche();
    await afficherChemin("/");
  } else peindreNotes();
}

export function installerListe() {
  principal.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest('[data-vider="demander"]');
    if (!bouton) return;
    demanderConfirmation(confirmationVider(notesRetirees().length), bouton).then((oui) => {
      if (oui) viderCorbeille();
    });
  });

  principal.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-recuperer-note]");
    if (!bouton) return;
    const id = bouton.dataset.recupererNote;
    const note = etat.notes[id];
    if (!note || !note.texte || !estRetiree(note)) {
      annoncer("Cette note n’existe plus.");
      rafraichirNotes();
      return;
    }

    const occupe = notesValides().some(
      (n) => n.lecon === Number(note.lecon) && n.bloc === note.bloc && n.debut < note.fin && n.fin > note.debut
    );
    if (occupe) {
      annoncer("Ce passage porte déjà une autre note : retirez-la d’abord.");
      return;
    }
    const date = note.retiree;
    delete note.retiree;
    if (!enregistrerEtat()) {
      note.retiree = date;
      annoncer("Attention : cet appareil refuse d’enregistrer. La note reste ici.");
      return;
    }

    const apres = etat.notes[id];
    if (!apres || !apres.texte) {
      delete etat.notes[id];
      enregistrerEtat();
      annoncer("Cette note n’existe plus.");
    } else annoncer("Note récupérée.");
    rafraichirNotes();
  });
}

const nomEcranNotes = (cle) => {
  const [, numero, type] = cle.match(/^\/notes\/(\d+)(?:\/([^/]+))?/) || [];
  const etiquette = type && ETIQUETTES.find((e) => e.cle === type);
  if (etiquette) return etiquette.nom;
  const lecon = numero && index && index.lecons.find((l) => l.numero === Number(numero));
  if (lecon) return echapper(lecon.titre);
  return numero ? `Leçon ${numero}` : "Notes";
};

export const retourNotes = (cle) => lienRetour(cle, nomEcranNotes(cle), { retour: true });
