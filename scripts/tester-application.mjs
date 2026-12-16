#!/usr/bin/env node
// Teste l'application de A à Z dans un vrai navigateur, comme le ferait un participant, et
// écrit un rapport dans docs/tests/rapport.md (captures des défauts dans docs/tests/captures/).
//
//   node scripts/tester-application.mjs                    tout
//   node scripts/tester-application.mjs --seulement=notes  les tests dont la famille ou le nom
//                                                          contient ce mot
//   node scripts/tester-application.mjs --fenetre          navigateur visible (pour regarder)
//   node scripts/tester-application.mjs --seulement=parcours --langue=it
//                                                          tous les écrans dans une autre langue
//                                                          (les autres familles attendent le français)
//
// Rien n'est ajouté à l'application : l'outil pilote le Google Chrome du Mac avec Playwright,
// déjà installé avec la compétence « verifier-animations » (ou désigné par PLAYWRIGHT_CORE).
// Il sert lui-même le dossier app/ sur un port libre, dans un navigateur vierge : ni le serveur
// de travail (8080), ni le simulateur, ni les réponses de quiconque ne sont touchés. Il arrête
// tout ce qu'il a démarré, même en cas d'erreur.
//
// Ce qu'il ne voit pas : le vrai Safari d'iPhone (gestes de retour, zone de l'heure, application
// installée). Ces points restent à contrôler sur iPhone virtuel et sur l'appareil.
//
// Ce fichier n'est que le point d'entrée. L'outil est rangé dans scripts/tests/ : outil.mjs (cadre
// de test, gestes, contrôles communs, lancement, rapport) et un fichier par famille de tests,
// chargés ici dans l'ordre du rapport. Un nouveau test va dans le fichier de sa famille ; une
// nouvelle famille est un nouveau fichier, ajouté à cette liste. Découpé le 16 décembre 2026 (il
// faisait 2 451 lignes).

import "./tests/temoins.mjs";
import "./tests/controles.mjs";
import "./tests/parcours.mjs";
import "./tests/navigation.mjs";
import "./tests/reponses.mjs";
import "./tests/notes.mjs";
import "./tests/accessibilite.mjs";
import "./tests/securite.mjs";
import "./tests/hors-connexion.mjs";
import "./tests/jamais-rencontre.mjs";
import { lancer } from "./tests/outil.mjs";

lancer().catch((erreur) => {
  console.error(erreur);
  process.exit(2);
});
