// Garde les règles du découpage d'app/js/ en modules (docs/plan-decoupage.md, CLAUDE.md) :
// - un module n'importe que des modules de sa couche ou d'une couche inférieure, et aucun
//   import ne forme de cycle (MDN, « Module graph » : « You should usually avoid cyclic
//   imports ») ;
// - imports statiques seulement, en chemins relatifs « ./ » ou « ../ » avec leur extension
//   (MDN, « Modules on the web ») ;
// - chaque module figure dans la copie hors connexion du service worker (un seul fichier
//   manquant fait échouer toute l'installation : web.dev, « The Offline Cookbook ») et dans le
//   préchargement d'index.html (web.dev, « Preload modules ») ; rien n'y figure qui n'existe pas ;
// - aucun fichier ne dépasse 800 lignes.
//
// Usage : node scripts/verifier-modules.mjs [dossier de l'application, app/ par défaut]
// Les témoins passent d'abord : des défauts posés exprès, que le contrôle doit tous repérer.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { javascriptSansCommentaires } from "./sans-commentaires.mjs";

const LIGNES_MAX = 800;

// La couche d'un module, d'après son dossier. Plus le numéro est haut, plus le module est
// proche de l'écran ; « main.js » assemble tout.
function couche(chemin) {
  if (chemin === "main.js") return 6;
  if (chemin.startsWith("outils/")) return 1;
  if (chemin.startsWith("donnees/")) return 2;
  if (chemin.startsWith("interface/")) return 3;
  if (chemin.startsWith("navigation/")) return 4;
  return 5;
}

function parcourir(dossier, base = dossier) {
  if (!fs.existsSync(dossier)) return [];
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const plein = path.join(dossier, e.name);
    if (e.isDirectory()) return parcourir(plein, base);
    return e.name.endsWith(".js") ? [path.relative(base, plein).split(path.sep).join("/")] : [];
  });
}

// Les imports d'un module, commentaires retirés (un import cité dans un commentaire ne compte pas).
function lireImports(source) {
  const code = javascriptSansCommentaires(source);
  const imports = [];
  const erreurs = [];
  const motif = /(?:^|[;\n])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?["']([^"']+)["']/g;
  for (const m of code.matchAll(motif)) imports.push(m[1]);
  if (/\bimport\s*\(/.test(code)) erreurs.push("import dynamique « import( ) » : seuls les imports statiques sont permis");
  return { imports, erreurs };
}

// Les chemins entre guillemets de la liste FICHIERS du service worker.
function listeServiceWorker(source) {
  const bloc = source.match(/const FICHIERS = \[([\s\S]*?)\];/);
  if (!bloc) return null;
  return [...bloc[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1].replace(/^\.\//, ""));
}

export function controler(dossierApp) {
  const erreurs = [];
  const dossierJs = path.join(dossierApp, "js");
  const modules = parcourir(dossierJs).sort();
  if (!modules.length) return [`aucun module dans ${dossierJs}`];
  if (!modules.includes("main.js")) erreurs.push("js/main.js manque : c'est le seul point d'entrée");

  // Imports, couches, longueur.
  const graphe = new Map();
  for (const m of modules) {
    const source = fs.readFileSync(path.join(dossierJs, m), "utf8");
    const lignes = source.split("\n").length;
    if (lignes > LIGNES_MAX) erreurs.push(`js/${m} : ${lignes} lignes (plus de ${LIGNES_MAX}) — à partager`);
    const { imports, erreurs: e } = lireImports(source);
    e.forEach((x) => erreurs.push(`js/${m} : ${x}`));
    const cibles = [];
    for (const imp of imports) {
      if (!/^\.\.?\//.test(imp)) {
        erreurs.push(`js/${m} : import « ${imp} » — chemin relatif attendu (« ./ » ou « ../ »)`);
        continue;
      }
      if (!imp.endsWith(".js")) erreurs.push(`js/${m} : import « ${imp} » sans l'extension .js`);
      const cible = path.posix.normalize(path.posix.join(path.posix.dirname(m), imp));
      if (!modules.includes(cible)) {
        erreurs.push(`js/${m} : importe « ${imp} », qui n'existe pas`);
        continue;
      }
      if (cible === "main.js") erreurs.push(`js/${m} : importe main.js, qui n'est importé par personne`);
      else if (couche(cible) > couche(m))
        erreurs.push(`js/${m} (couche ${couche(m)}) importe js/${cible} (couche ${couche(cible)}) : un module n'importe pas vers le haut`);
      cibles.push(cible);
    }
    graphe.set(m, cibles);
  }

  // Cycles : parcours en profondeur, chaque cycle trouvé est nommé une fois.
  const etatVisite = new Map();
  const vus = new Set();
  const pile = [];
  const visiter = (m) => {
    etatVisite.set(m, "en cours");
    pile.push(m);
    for (const c of graphe.get(m) || []) {
      if (etatVisite.get(c) === "en cours") {
        const cycle = [...pile.slice(pile.indexOf(c)), c];
        const cle = [...cycle].slice(0, -1).sort().join("|");
        if (!vus.has(cle)) {
          vus.add(cle);
          erreurs.push(`cycle d'imports : ${cycle.map((x) => "js/" + x).join(" → ")}`);
        }
      } else if (!etatVisite.has(c)) visiter(c);
    }
    pile.pop();
    etatVisite.set(m, "fini");
  };
  modules.forEach((m) => etatVisite.has(m) || visiter(m));

  // Copie hors connexion : exactement les modules présents.
  const sw = path.join(dossierApp, "service-worker.js");
  const liste = fs.existsSync(sw) ? listeServiceWorker(fs.readFileSync(sw, "utf8")) : null;
  if (!liste) erreurs.push("service-worker.js : liste FICHIERS introuvable");
  else {
    const dansSw = new Set(liste.filter((f) => f.startsWith("js/")).map((f) => f.slice(3)));
    for (const m of modules) if (!dansSw.has(m)) erreurs.push(`service-worker.js : js/${m} manque à la copie hors connexion`);
    for (const f of dansSw) if (!modules.includes(f)) erreurs.push(`service-worker.js : js/${f} est listé mais n'existe pas`);
    if (liste.includes("app.js")) erreurs.push("service-worker.js : app.js est encore listé");
  }

  // index.html : main.js chargé en module, les autres préchargés.
  const page = fs.readFileSync(path.join(dossierApp, "index.html"), "utf8");
  if (!/<script type="module" src="js\/main\.js"><\/script>/.test(page))
    erreurs.push('index.html : <script type="module" src="js/main.js"></script> attendu');
  if (/<script[^>]*src="app\.js"/.test(page)) erreurs.push("index.html : charge encore app.js");
  const precharges = new Set([...page.matchAll(/<link rel="modulepreload" href="js\/([^"]+)"/g)].map((m) => m[1]));
  for (const m of modules) if (m !== "main.js" && !precharges.has(m)) erreurs.push(`index.html : js/${m} n'est pas préchargé (modulepreload)`);
  for (const f of precharges) if (!modules.includes(f)) erreurs.push(`index.html : js/${f} est préchargé mais n'existe pas`);

  return erreurs;
}

// ---------------------------------------------------------------------------
// Témoins : une application minuscule, saine, puis abîmée exprès de cinq façons.
// ---------------------------------------------------------------------------

function fabriquer(fichiers) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "verifier-modules-"));
  for (const [nom, contenu] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(dossier, nom)), { recursive: true });
    fs.writeFileSync(path.join(dossier, nom), contenu);
  }
  return dossier;
}

function saine() {
  return {
    "js/main.js": 'import { echapper } from "./outils/html.js";\nimport { lire } from "./donnees/enregistrement.js";\nlire(echapper("x"));\n',
    "js/outils/html.js": "// import { rien } from \"../main.js\" (dans un commentaire : ne compte pas)\nexport function echapper(t) {\n  return t;\n}\n",
    "js/donnees/enregistrement.js": 'import { echapper } from "../outils/html.js";\nexport function lire(x) {\n  return echapper(x);\n}\n',
    "service-worker.js": 'const FICHIERS = [\n  "./",\n  "./js/main.js",\n  "./js/outils/html.js",\n  "./js/donnees/enregistrement.js",\n];\n',
    "index.html":
      '<link rel="modulepreload" href="js/outils/html.js" />\n<link rel="modulepreload" href="js/donnees/enregistrement.js" />\n<script type="module" src="js/main.js"></script>\n',
  };
}

function temoins() {
  const cas = [
    ["application saine : aucun défaut", (f) => f, (e) => e.length === 0],
    [
      "témoin : cycle d'imports repéré",
      (f) => ({ ...f, "js/outils/html.js": 'import { lire } from "../outils/autre.js";\nexport function echapper(t) { return t; }\n', "js/outils/autre.js": 'import { echapper } from "./html.js";\nexport function lire() {}\n' }),
      (e) => e.some((x) => x.startsWith("cycle d'imports")),
    ],
    [
      "témoin : import vers une couche supérieure repéré",
      (f) => ({ ...f, "js/outils/html.js": 'import { lire } from "../donnees/enregistrement.js";\nexport function echapper(t) { return t; }\n' }),
      (e) => e.some((x) => x.includes("n'importe pas vers le haut")),
    ],
    [
      "témoin : module oublié dans le service worker repéré",
      (f) => ({ ...f, "service-worker.js": f["service-worker.js"].replace('  "./js/donnees/enregistrement.js",\n', "") }),
      (e) => e.some((x) => x.includes("manque à la copie hors connexion")),
    ],
    [
      "témoin : module non préchargé repéré",
      (f) => ({ ...f, "index.html": f["index.html"].replace('<link rel="modulepreload" href="js/donnees/enregistrement.js" />\n', "") }),
      (e) => e.some((x) => x.includes("n'est pas préchargé")),
    ],
    [
      "témoin : fichier trop long repéré",
      (f) => ({ ...f, "js/outils/html.js": f["js/outils/html.js"] + "\n".repeat(LIGNES_MAX + 1) }),
      (e) => e.some((x) => x.includes("à partager")),
    ],
    [
      "témoin : import sans « ./ » ni extension repéré",
      (f) => ({ ...f, "js/main.js": 'import { echapper } from "outils/html";\n' }),
      (e) => e.some((x) => x.includes("chemin relatif attendu")),
    ],
  ];
  let echecs = 0;
  for (const [nom, abimer, attendu] of cas) {
    const dossier = fabriquer(abimer(saine()));
    try {
      const e = controler(dossier);
      const ok = attendu(e);
      console.log(ok ? "✓" : "✗", nom);
      if (!ok) {
        echecs++;
        e.forEach((x) => console.log("    " + x));
      }
    } finally {
      fs.rmSync(dossier, { recursive: true, force: true });
    }
  }
  return echecs;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (temoins()) {
    console.error("ARRÊT : le contrôle des modules ne repère pas un défaut posé exprès.");
    process.exit(1);
  }
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const dossier = path.resolve(process.argv[2] || path.join(racine, "app"));
  const erreurs = controler(dossier);
  if (erreurs.length) {
    console.error(`\n${erreurs.length} défaut(s) dans les modules :`);
    erreurs.forEach((e) => console.error("  ✗ " + e));
    process.exit(1);
  }
  console.log(`\nModules : OK — ${parcourir(path.join(dossier, "js")).length} fichier(s), aucune règle enfreinte.`);
}
