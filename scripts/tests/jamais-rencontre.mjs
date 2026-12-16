// Famille 8 : les styles et les fonctions que les tests n'ont jamais rencontrés.
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import { SEULEMENT, fonctionsVues, selecteursTous, selecteursVus, test } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Famille 8 — ce que les tests n'ont jamais rencontré (pistes de code mort)
// ---------------------------------------------------------------------------
// Pas des défauts : des pistes. Un style ou une fonction jamais rencontrés sont soit du code
// mort, soit du code que ces tests n'exercent pas (geste au doigt, installation, panne de
// stockage…). Chaque piste se vérifie à la main avant suppression.

test("8 · Code jamais rencontré", "styles et fonctions que les tests n'ont pas utilisés", async (t) => {
  if (SEULEMENT) {
    t.nonTeste = "ce relevé n'a de sens que sur un passage complet";
    return;
  }
  const jamais = [...selecteursTous].filter((s) => !selecteursVus.has(s)).sort();
  t.note(`${selecteursTous.size} sélecteurs dans la feuille de style, ${jamais.length} jamais rencontrés`);
  for (const s of jamais) t.note(`style jamais rencontré : \`${s}\``);
  const parNom = new Map();
  for (const [cle, n] of fonctionsVues) {
    const nom = cle.split("@")[0].replace(/^[^:]*:/, "");
    if (!nom) continue;
    parNom.set(nom, (parNom.get(nom) || 0) + n);
  }
  const muettes = [...parNom].filter(([, n]) => n === 0).map(([nom]) => nom).sort();
  t.note(`${parNom.size} fonctions nommées dans les modules, ${muettes.length} jamais exécutées pendant les tests : ${muettes.join(", ")}`);
});
