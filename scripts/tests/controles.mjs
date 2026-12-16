// Famille 0 : les contrôles du projet (contrastes, contenu, modules, textes, langues, versets).
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import path from "node:path";
import { spawnSync } from "node:child_process";
import { RACINE, test } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Famille 0 — les contrôles existants du projet
// ---------------------------------------------------------------------------

for (const [script, attendu] of [
  ["verifier-contrastes.mjs", /Tous les contrastes atteignent le seuil/],
  ["verifier-contenu.mjs", /^OK/m],
  ["verifier-modules.mjs", /^Modules : OK/m],
  ["verifier-sens.mjs", /^Sens d'écriture : OK/m],
  ["verifier-textes.mjs", /^Textes de l'interface : OK/m],
  ["verifier-langues.mjs", /^Langues du cours : OK/m],
  ["verifier-versets.mjs", /^OK/m],
  ["comparer-documents-au-pdf.mjs", /^OK/m],
])
  test("0 · Contrôles du projet", script, async (t) => {
    const r = spawnSync(process.execPath, [path.join(RACINE, "scripts", script)], { cwd: RACINE, encoding: "utf8" });
    const sortie = `${r.stdout || ""}${r.stderr || ""}`;
    t.verifier(r.status === 0 && attendu.test(sortie), `le contrôle échoue : ${sortie.trim().split("\n").slice(-3).join(" / ")}`);
  });
