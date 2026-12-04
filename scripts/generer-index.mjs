#!/usr/bin/env node
// Régénère l'index de chaque langue, app/contenu/<langue>/index.json (leçons, titres, nombre de
// questions, figures, documents de l'église), à partir de ses fichiers lecons/*.json et
// documents/*.json. À relancer après toute modification d'une leçon ou d'un document, dans
// n'importe quelle langue. Les langues sont les dossiers listés dans app/contenu/langues.json.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const contenu = join(racine, "app", "contenu");
const langues = JSON.parse(readFileSync(join(contenu, "langues.json"), "utf8")).map((l) => l.code);

function genererIndex(langue) {
  const dossier = join(contenu, langue, "lecons");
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

  // Les documents de l'église (confession de foi, statuts…) : documents/*.json.
  const dossierDocuments = join(contenu, langue, "documents");
  const documents = existsSync(dossierDocuments)
    ? readdirSync(dossierDocuments)
        .filter((f) => f.endsWith(".json"))
        .sort()
        .map((fichier) => {
          const document = JSON.parse(readFileSync(join(dossierDocuments, fichier), "utf8"));
          return { numero: document.numero, slug: document.slug, titre: document.titre, fichier };
        })
        .sort((a, b) => a.numero - b.numero)
    : [];

  writeFileSync(join(contenu, langue, "index.json"), JSON.stringify({ lecons, figures: [...figures].sort(), documents }, null, 2) + "\n");
  console.log(
    `app/contenu/${langue}/index.json régénéré : ${lecons.length} leçon(s), ${figures.size} figure(s), ${documents.length} document(s).`
  );
}

for (const langue of langues) {
  if (existsSync(join(contenu, langue, "lecons"))) genererIndex(langue);
  else console.log(`app/contenu/${langue}/ : pas encore de leçons, index non régénéré.`);
}
