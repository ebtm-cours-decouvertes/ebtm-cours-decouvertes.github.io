#!/usr/bin/env node
// Régénère app/contenu/fr/index.json (leçons, titres, nombre de questions, figures, documents de
// l'église) à partir des fichiers app/contenu/fr/lecons/*.json et app/contenu/fr/documents/*.json.
// À relancer après toute modification d'une leçon ou d'un document.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const dossier = join(racine, "app", "contenu", "fr", "lecons");
const figures = new Set();
const lecons = readdirSync(dossier)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((fichier) => {
    const lecon = JSON.parse(readFileSync(join(dossier, fichier), "utf8"));
    const blocs = [...(lecon.introduction || []).filter((e) => typeof e === "object")];
    for (const section of lecon.sections || []) blocs.push(...(section.blocs || []));
    for (const bloc of blocs) if (bloc.type === "figure") figures.add(bloc.fichier);
    return { numero: lecon.numero, titre: lecon.titre, fichier, nbQuestions: lecon.questions.length };
  })
  .sort((a, b) => a.numero - b.numero);

// Les documents de l'église (confession de foi, statuts…) : app/contenu/fr/documents/*.json.
const dossierDocuments = join(racine, "app", "contenu", "fr", "documents");
const documents = readdirSync(dossierDocuments)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((fichier) => {
    const document = JSON.parse(readFileSync(join(dossierDocuments, fichier), "utf8"));
    return { numero: document.numero, slug: document.slug, titre: document.titre, fichier };
  })
  .sort((a, b) => a.numero - b.numero);

const cible = join(racine, "app", "contenu", "fr", "index.json");
writeFileSync(cible, JSON.stringify({ lecons, figures: [...figures].sort(), documents }, null, 2) + "\n");
console.log(
  `app/contenu/fr/index.json régénéré : ${lecons.length} leçon(s), ${figures.size} figure(s), ${documents.length} document(s).`
);
