// Famille 6 : sécurité et vie privée (rien ne s'injecte, rien ne quitte le téléphone).
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import fs from "node:fs";
import path from "node:path";
import { APP, BASE, BASE_HORS_LIGNE, CHARGES, DOCUMENTS, ETAT_REMPLI, RACINE, aller, pause, piege, recharger, repos, requetes, test, toucher } from "./outil.mjs";
import { fermerNoteOuverte, noter } from "./notes.mjs";

// ---------------------------------------------------------------------------
// Famille 6 — sécurité
// ---------------------------------------------------------------------------


test("6 · Sécurité", "du code collé dans une réponse ou une note ne s'exécute pas", async (t) => {
  t.erreursAttendues = /./;
  const page = await t.page({ mouvement: false });
  await aller(page, "/lecon/1/questions");
  const texte = CHARGES.join("\n");
  await page.locator("#question-1-2").fill(texte);
  await pause(1400);
  await recharger(page);
  await repos(page);
  t.verifier((await page.locator("#question-1-2").inputValue()) === texte, "une réponse contenant du code n'est pas rendue telle quelle");
  t.verifier(!(await piege(page)), "le code collé dans une réponse s'exécute ou crée des balises");
  await aller(page, "/lecon/1");
  const r = await noter(page, "geôlier", "question");
  if (t.verifier(!r.erreur, r.erreur)) {
    await repos(page);
    await page.locator("#note-ecrit").fill(texte);
    await fermerNoteOuverte(page);
    for (const ecran of ["/notes", "/notes/1", "/notes/1/question", "/lecon/1", "/"]) {
      await aller(page, ecran);
      t.verifier(!(await piege(page)), `le code écrit dans une note s'exécute ou crée des balises à l'écran ${ecran}`);
    }
    await aller(page, "/notes/1/question");
    t.verifier((await page.locator(".ligne-note").textContent()).includes("<img src=x"), "le texte d'une note contenant du code n'est pas affiché tel quel");
    // Retirée, elle passe par les notes supprimées.
    await toucher(page, ".ligne-note");
    await repos(page);
    await page.locator('.feuille--note [data-retirer="demander"]').tap();
    await page.locator('[data-retirer="confirmer"]').tap();
    await pause(800);
    await aller(page, "/notes/supprimees");
    t.verifier(!(await piege(page)), "le code d'une note retirée s'exécute dans les notes supprimées");
  }
});

test("6 · Sécurité", "un enregistrement trafiqué ne peut rien injecter", async (t) => {
  t.erreursAttendues = /./;
  const c = CHARGES[0];
  const etat = {
    reponses: { 1: { 2: c, [c]: c }, [c]: { 1: c } },
    recitations: { [c]: true },
    terminees: { [c]: true },
    apparence: `sombre" onload="window.__piege=1`,
    taillePolice: `1;background:url(javascript:window.__piege=1)`,
    lectures: { [c]: c, "1/lecture": c },
    notes: {
      [c]: { lecon: 1, bloc: c, debut: 0, fin: 5, texte: c, etiquette: c, ecrit: c, cree: c },
      n2: { lecon: c, bloc: "1", debut: 0, fin: 5, texte: c, etiquette: "question", ecrit: c, cree: 1 },
      n3: { lecon: 1, bloc: `x"] , body`, debut: 0, fin: 5, texte: c, etiquette: `question" onclick="window.__piege=1`, ecrit: c, retiree: c, supprimee: c },
    },
  };
  const page = await t.page({ mouvement: false, etat });
  for (const ecran of ["/", "/lecon/1", "/lecon/1/versets", "/lecon/1/questions", "/notes", "/notes/1", "/notes/1/question", "/notes/supprimees", "/plus", "/eglise"]) {
    await aller(page, ecran).catch(() => {});
    t.verifier(!(await piege(page)), `un enregistrement trafiqué injecte du code à l'écran ${ecran}`);
    const attributs = await page.evaluate(() => [...document.querySelectorAll("*")].filter((e) => [...e.attributes].some((a) => /^on/i.test(a.name))).map((e) => e.outerHTML.slice(0, 80)));
    t.verifier(attributs.length === 0, `un enregistrement trafiqué pose un attribut « on… » à l'écran ${ecran} : ${attributs[0]}`);
  }
});

test("6 · Sécurité", "une adresse trafiquée ne peut rien injecter", async (t) => {
  t.erreursAttendues = /./;
  const page = await t.page({ mouvement: false });
  await aller(page, "/");
  for (const chemin of ['/lecon/1"><img src=x onerror=window.__piege=1>', "/documents/<script>window.__piege=1</script>", "/notes/1/<img src=x onerror=window.__piege=1>", "/<svg onload=window.__piege=1>", "/lecon/1/../../<img src=x onerror=window.__piege=1>", "javascript:window.__piege=1"]) {
    await page.evaluate((c) => (location.hash = c), chemin);
    await pause(400);
    await repos(page, 2500);
    t.verifier(!(await piege(page)), `l'adresse « #${chemin.slice(0, 40)}… » injecte du code`);
  }
});

test("6 · Sécurité", "liens vers l'extérieur protégés, pas de cookie, stockage limité à l'application", async (t) => {
  const page = await t.page({ mouvement: false, etat: ETAT_REMPLI });
  const fautifs = [];
  for (const ecran of ["/eglise", "/a-propos", "/plus", ...DOCUMENTS.map((d) => `/documents/${d}`), "/lecon/10"]) {
    await aller(page, ecran);
    fautifs.push(
      ...(await page.evaluate(() =>
        [...document.querySelectorAll("a[href]")]
          .filter((a) => /^https?:/.test(a.getAttribute("href")) && a.origin !== location.origin)
          .filter((a) => a.target === "_blank" && !/noopener/.test(a.rel))
          .map((a) => a.href)
      ))
    );
    const http = await page.evaluate(() => [...document.querySelectorAll("a[href^='http:']")].map((a) => a.href));
    for (const lien of http) t.defaut(`lien non chiffré (http) à l'écran ${ecran} : ${lien}`);
  }
  t.verifier(fautifs.length === 0, `liens ouverts dans un nouvel onglet sans « noopener » : ${[...new Set(fautifs)].join(", ")}`);
  const stockage = await page.evaluate(() => ({ cookies: document.cookie, cles: Object.keys(localStorage) }));
  t.verifier(stockage.cookies === "", `l'application pose un cookie : ${stockage.cookies}`);
  const etrangeres = stockage.cles.filter((c) => !c.startsWith("cours-decouvertes"));
  t.verifier(etrangeres.length === 0, `clés de stockage inattendues : ${etrangeres.join(", ")}`);
  t.note(`clés de stockage utilisées : ${stockage.cles.join(", ")}`);
});

test("6 · Sécurité", "fichiers : pas d'envoi réseau, pas de code dangereux, copie hors connexion complète", async (t) => {
  const lire = (f) => fs.readFileSync(path.join(APP, f), "utf8");
  const modules = [];
  (function parcourirJs(dossier) {
    for (const e of fs.readdirSync(path.join(APP, dossier), { withFileTypes: true })) {
      if (e.isDirectory()) parcourirJs(path.join(dossier, e.name));
      else if (e.name.endsWith(".js")) modules.push(path.join(dossier, e.name));
    }
  })("js");
  const sources = { ...Object.fromEntries(modules.map((m) => [m, lire(m)])), "index.html": lire("index.html"), "service-worker.js": lire("service-worker.js") };
  for (const [fichier, code] of Object.entries(sources)) {
    const sansCommentaires = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    for (const [motif, nom] of [[/\bXMLHttpRequest\b/, "XMLHttpRequest"], [/\bsendBeacon\b/, "sendBeacon"], [/\bWebSocket\b/, "WebSocket"], [/\bEventSource\b/, "EventSource"], [/\beval\s*\(/, "eval("], [/\bnew Function\b/, "new Function"], [/document\.write\b/, "document.write"], [/method\s*:\s*["'](POST|PUT|PATCH|DELETE)/i, "requête d'envoi (POST…)"]])
      t.verifier(!motif.test(sansCommentaires), `${fichier} contient « ${nom} »`);
    if (fichier !== "service-worker.js") {
      const externes = [...sansCommentaires.matchAll(/(?:src|href)\s*=\s*["'](https?:\/\/[^"']+)/g)].map((m) => m[1]).filter((u) => !/ebtm\.fr|maps\.apple\.com|youtube\.com|podcasts\.apple\.com/.test(u));
      t.verifier(externes.length === 0, `${fichier} charge une ressource extérieure : ${externes.join(", ")}`);
    }
  }
  t.verifier(!/\son[a-z]+\s*=\s*["']/i.test(sources["index.html"]), "index.html contient un gestionnaire d'événement en ligne (onclick…)");
  const csp = /http-equiv=["']Content-Security-Policy["']/i.test(sources["index.html"]);
  t.note(csp ? "une politique de sécurité du contenu (CSP) est déclarée" : "pas de politique de sécurité du contenu (CSP) déclarée dans index.html : une protection de plus possible contre l'injection");
  const appels = modules.flatMap((m) => [...sources[m].replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\bfetch\(([^)]*)\)/g)].map((x) => x[1].trim().slice(0, 60)));
  t.note(`appels réseau du code : ${appels.length} « fetch » (${[...new Set(appels)].join(" ; ")})`);

  // La copie hors connexion : tout fichier listé existe, tout fichier servi est listé.
  const liste = [...sources["service-worker.js"].matchAll(/["']\.\/([^"']*)["']/g)].map((m) => m[1]).filter((f) => f && !f.endsWith("/"));
  for (const fichier of liste) t.verifier(fs.existsSync(path.join(APP, fichier)), `la copie hors connexion liste un fichier qui n'existe pas : ${fichier} (l'installation de la copie échouerait)`);
  const presents = [];
  (function parcourir(dossier) {
    for (const entree of fs.readdirSync(dossier, { withFileTypes: true })) {
      if (entree.name.startsWith(".")) continue;
      const chemin = path.join(dossier, entree.name);
      if (entree.isDirectory()) parcourir(chemin);
      else presents.push(path.relative(APP, chemin));
    }
  })(APP);
  const dynamique = /contenu\/([a-z]{2}\/)?(lecons|documents|figures)\//;
  const horsListe = presents.filter((f) => !liste.includes(f) && !["service-worker.js", "contenu/SCHEMA.md"].includes(f) && !/^(polices|icones)\/LICENCE/.test(f) && !f.startsWith("essai/"));
  const aSignaler = horsListe.filter((f) => !dynamique.test(f) || !/index\.json|lecons|documents|figures/.test(sources["service-worker.js"]));
  t.note(`copie hors connexion : ${liste.length} fichiers listés, ${presents.length} fichiers dans app/`);
  if (aSignaler.length) t.note(`fichiers de app/ absents de la liste fixe de la copie hors connexion (à vérifier : ils peuvent être mis en cache autrement) : ${aSignaler.slice(0, 12).join(", ")}${aSignaler.length > 12 ? "…" : ""}`);
  const publier = fs.readFileSync(path.join(RACINE, "scripts/publier.sh"), "utf8");
  for (const interdit of ["source", "docs", "CLAUDE.md"]) t.verifier(publier.includes(interdit), `scripts/publier.sh ne mentionne plus « ${interdit} » parmi ce qu'il refuse de publier`);
});

// Doit rester le dernier test qui ouvre des pages : il juge toutes les requêtes relevées.
test("6 · Sécurité", "aucune donnée ne quitte le téléphone (toutes les requêtes de tous les tests)", async (t) => {
  const origines = [new URL(BASE).origin, new URL(BASE_HORS_LIGNE).origin];
  const dehors = requetes.filter((r) => !r.url.startsWith("data:") && !r.url.startsWith("blob:") && !origines.includes(new URL(r.url).origin));
  const piegees = dehors.filter((r) => /\/x$/.test(r.url));
  const vraies = dehors.filter((r) => !piegees.includes(r));
  t.verifier(vraies.length === 0, `requêtes vers l'extérieur : ${[...new Set(vraies.map((r) => `${r.methode} ${r.url} (${r.test})`))].slice(0, 6).join(" ; ")}`);
  const envois = requetes.filter((r) => !["GET", "HEAD"].includes(r.methode) || r.corps > 0);
  t.verifier(envois.length === 0, `requêtes qui envoient quelque chose : ${[...new Set(envois.map((r) => `${r.methode} ${r.url} (${r.test})`))].slice(0, 6).join(" ; ")}`);
  const fuites = requetes.filter((r) => /Dieu%20cr|copie%20A|troubl%C3%A9|Pourquoi/i.test(r.url));
  t.verifier(fuites.length === 0, `du texte saisi apparaît dans une adresse demandée : ${fuites.slice(0, 3).map((r) => r.url).join(" ; ")}`);
  t.note(`${requetes.length} requêtes relevées pendant tous les tests, toutes vers l'application elle-même sauf ${dehors.length}`);
});
