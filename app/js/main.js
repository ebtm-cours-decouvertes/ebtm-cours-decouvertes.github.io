import { chargerTextes } from "./donnees/contenu.js";
import { installerEnregistrementAuDepart } from "./donnees/enregistrement.js";
import { aDesVersets, chargerLangues, etiquetteDe, langueDeDepart, sensDe } from "./donnees/langue.js";
import { afficherAPropos } from "./ecrans/a-propos.js";
import { afficherAccueil } from "./ecrans/accueil.js";
import { afficherDocument, afficherEglise } from "./ecrans/eglise.js";
import { afficherLecon } from "./ecrans/lecon.js";
import { afficherPlus, installerPlus } from "./ecrans/plus.js";
import {
  confirmationEnCours,
  fermerConfirmation,
  installerConfirmation,
} from "./fenetres/confirmation.js";
import { fermerLoupe, installerFigure, loupe } from "./fenetres/figure.js";
import { fenetreItineraire, fermerItineraire, installerItineraire } from "./fenetres/itineraire.js";
import { fermerVerset, feuille, installerVerset } from "./fenetres/verset.js";
import { installerHorsConnexion } from "./hors-connexion.js";
import { installerInstallation } from "./installation.js";
import { installerAnnonce } from "./interface/annonce.js";
import { installerAppui } from "./interface/appui.js";
import { installerClavier } from "./interface/ecriture.js";
import { feuilleOuverte } from "./interface/feuilles.js";
import { installerLecture } from "./interface/lecture.js";
import { installerPage } from "./interface/page.js";
import { poserIconesOnglets } from "./navigation/barre-du-bas.js";
import { corrigerAdresse } from "./navigation/historique.js";
import { demarrerRouteur, installerRouteur } from "./navigation/routeur.js";
import { viderCorbeilleAncienne } from "./notes/donnees.js";
import { fenetreNote, fermerNote, installerFenetreNote } from "./notes/fenetre.js";
import { afficherNotes, afficherSupprimees, installerListe } from "./notes/liste.js";
import { installerRetrait } from "./notes/retrait.js";
import { barreNotesVisible, cacherBarreNotes, installerSelection } from "./notes/selection.js";
import { fermerReglages, installerReglages, reglages } from "./reglages.js";

try {
  await chargerLangues();
  const langue = langueDeDepart();
  await chargerTextes(langue, { versets: aDesVersets(langue), etiquette: etiquetteDe(langue), sens: sensDe(langue) });
} catch (erreur) {
  console.error(erreur);
  document.getElementById("principal").textContent =
    "Cours découvertes : la première ouverture demande une connexion internet.";
  throw erreur;
}

installerConfirmation();
installerPage();
installerInstallation();
poserIconesOnglets();
installerLecture();
installerReglages();
installerPlus();
installerFigure();
installerVerset();
viderCorbeilleAncienne();
installerSelection();
installerAnnonce();
installerFenetreNote();

installerItineraire();

document.addEventListener("keydown", (evenement) => {
  if (evenement.key !== "Escape") return;

  if (confirmationEnCours) return fermerConfirmation(false);
  if (feuilleOuverte(reglages)) fermerReglages();
  if (feuilleOuverte(loupe)) fermerLoupe();
  if (feuilleOuverte(feuille)) fermerVerset();
  if (feuilleOuverte(fenetreItineraire)) fermerItineraire();
  if (barreNotesVisible()) cacherBarreNotes();
  if (feuilleOuverte(fenetreNote)) fermerNote();
});

installerClavier();
installerListe();
installerRetrait();
installerRouteur();
installerAppui();

async function afficherSelonLAdresse(chemin) {
  const lecon = chemin.match(/^\/lecon\/(\d+)(?:\/(lecture|versets|questions))?\/?$/);
  if (lecon) return await afficherLecon(Number(lecon[1]), lecon[2]);
  if (chemin === "/a-propos") return await afficherAPropos();
  if (/^\/notes\/supprimees\/?$/.test(chemin)) return await afficherSupprimees();
  const notes = chemin.match(/^\/notes(?:\/(\d+)(?:\/([a-z]+))?)?\/?$/);
  if (notes) return await afficherNotes(notes[1] ? Number(notes[1]) : null, notes[2] || null);
  if (chemin === "/plus") return await afficherPlus();
  if (/^\/(eglise|documents)\/?$/.test(chemin)) {

    if (chemin !== "/eglise") corrigerAdresse("/eglise");
    return await afficherEglise();
  }
  const texte = chemin.match(/^\/documents\/([a-z0-9-]+)\/?$/);
  if (texte) return await afficherDocument(texte[1]);

  if (chemin !== "/") corrigerAdresse("/");
  return await afficherAccueil();
}

demarrerRouteur(afficherSelonLAdresse);
installerEnregistrementAuDepart();
installerHorsConnexion();
