// Garde l'application juste dans les deux sens d'écriture (de gauche à droite, et de droite à
// gauche pour l'arabe ou le persan : docs/plan-arabe.md). La page reçoit dir="rtl" et le
// navigateur retourne seul ce qui est écrit en « début / fin » (W3C, « Structural markup and
// right-to-left text in HTML » : « use logical ('end' and 'start') on properties or values
// related to margins, padding, alignment » ; MDN, « Logical properties and values »).
// Une règle écrite en « gauche / droite » ne se retourne pas : en arabe, elle serait à l'envers
// sans que personne le voie en français. Ce contrôle les refuse :
// - dans app/style.css : left, right, margin-/padding-/border-left|right, text-align ou float à
//   gauche ou à droite, dégradé « to left / to right », raccourci margin / padding / inset à
//   quatre valeurs dont la droite et la gauche diffèrent, déplacement horizontal (translateX,
//   translate, translate3d) qui ne passe pas par --sens ;
// - dans app/js/ : style.left / right, marges et retraits gauche / droite posés par le code.
// Sauf les exceptions listées plus bas, chacune avec sa raison.
//
// Usage : node scripts/verifier-sens.mjs [dossier de l'application, app/ par défaut]
// Les témoins passent d'abord : des défauts posés exprès, que le contrôle doit tous repérer.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Les règles qui restent en « gauche / droite », voulues : sélecteur exact, propriété, raison.
const EXCEPTIONS_CSS = [
  [".relecture-heure", "left", "point invisible pour iOS, d'un pixel, toujours au même coin de l'écran"],
  [".bandeau-bulle", "left", "la bulle se place par --bulle-x, mesuré depuis la gauche (interface/bandeaux.js)"],
  [".bandeau-bulle", "translate", "--bulle-x est mesuré à l'écran, déjà dans le bon sens (voir left)"],
  [".barre-notes", "left", "centrage : left 50 % et décalage de -50 %, pareil dans les deux sens"],
  [".barre-notes", "transform", "centrage (voir left)"],
  [".barre-notes.barre-notes--visible", "transform", "centrage (voir left)"],
  [".annonce", "left", "centrage : left 50 % et décalage de -50 %, pareil dans les deux sens"],
  [".annonce", "transform", "centrage (voir left)"],
  [".annonce--visible", "transform", "centrage (voir left)"],
];

// Le code qui touche aux côtés, voulu : fichier, motif, raison.
const EXCEPTIONS_JS = [["js/navigation/routeur.js", "marges.paddingRight", "recopie telles quelles les marges calculées de l'écran sur son calque"]];

// Les déclarations d'une feuille de style : { selecteur, propriete, valeur, ligne }.
function declarations(css) {
  const sans = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const sortie = [];
  const pile = [];
  let morceau = "";
  let ligne = 1;
  let debutMorceau = 1;
  for (const c of sans) {
    if (c === "{") {
      pile.push(morceau.trim().replace(/\s+/g, " "));
      morceau = "";
      debutMorceau = ligne;
    } else if (c === "}" || c === ";") {
      const m = morceau.match(/^\s*([-a-z]+)\s*:\s*([\s\S]+?)\s*$/);
      if (m && pile.length) sortie.push({ selecteur: pile[pile.length - 1], propriete: m[1], valeur: m[2].replace(/\s+/g, " "), ligne: debutMorceau });
      if (c === "}") pile.pop();
      morceau = "";
      debutMorceau = ligne;
    } else {
      if (!morceau.trim() && c !== "\n" && c !== " ") debutMorceau = ligne;
      morceau += c;
    }
    if (c === "\n") ligne++;
  }
  return sortie;
}

// Les valeurs d'un raccourci, sans couper dans les parenthèses (calc, var…).
function valeurs(valeur) {
  const parts = [];
  let profondeur = 0;
  let courant = "";
  for (const c of valeur) {
    if (c === "(") profondeur++;
    if (c === ")") profondeur--;
    if (c === " " && profondeur === 0) {
      if (courant) parts.push(courant);
      courant = "";
    } else courant += c;
  }
  if (courant) parts.push(courant);
  return parts;
}

const PHYSIQUES = /^(left|right|(margin|padding)-(left|right)|border-(left|right)(-[a-z]+)?|scroll-(margin|padding)-(left|right))$/;

function controlerCss(css) {
  const erreurs = [];
  for (const d of declarations(css)) {
    const admise = EXCEPTIONS_CSS.some(([s, p]) => s === d.selecteur && p === d.propriete);
    const dire = (pourquoi) => erreurs.push(`style.css, ligne ${d.ligne} (${d.selecteur}) : « ${d.propriete}: ${d.valeur} » ${pourquoi}`);
    if (admise) continue;
    if (PHYSIQUES.test(d.propriete)) dire("ne se retourne pas : l'écrire en « début / fin » (inset-inline, margin-inline…)");
    else if (/^(text-align|float|clear)$/.test(d.propriete) && /\b(left|right)\b/.test(d.valeur)) dire("ne se retourne pas : « start » ou « end »");
    else if (/\bto (left|right)\b/.test(d.valeur)) dire("ne se retourne pas : un angle multiplié par --sens");
    else if (/^(margin|padding|inset|scroll-margin|scroll-padding)$/.test(d.propriete)) {
      const v = valeurs(d.valeur);
      if (v.length === 4 && v[1] !== v[3]) dire("a une droite et une gauche différentes : « -block » et « -inline »");
    } else if (/^(transform|translate)$/.test(d.propriete) && !d.valeur.includes("--sens")) {
      const x = d.propriete === "translate" ? valeurs(d.valeur)[0] : (d.valeur.match(/translate(?:X|3d)?\(\s*([^,)]+(?:\([^)]*\))?[^,)]*)/) || [])[1];
      if (x !== undefined && !/^(0|0px|0%|none)$/.test(x.trim())) dire("déplace à l'horizontale sans --sens : il ne se retournerait pas");
    }
  }
  return erreurs;
}

function controlerJs(fichiers) {
  const erreurs = [];
  for (const [nom, code] of Object.entries(fichiers)) {
    code.split("\n").forEach((l, i) => {
      if (EXCEPTIONS_JS.some(([f, motif]) => f === nom && l.includes(motif))) return;
      const m = l.match(/\.style\.(left|right|marginLeft|marginRight|paddingLeft|paddingRight)\b|setProperty\(\s*["'](left|right|margin-left|margin-right|padding-left|padding-right)["']/);
      if (m) erreurs.push(`${nom}, ligne ${i + 1} : « ${m[0]} » ne se retourne pas de droite à gauche (insetInlineStart, marginInlineEnd…)`);
    });
  }
  return erreurs;
}

function parcourirJs(dossier, base = dossier) {
  if (!fs.existsSync(dossier)) return [];
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const plein = path.join(dossier, e.name);
    if (e.isDirectory()) return parcourirJs(plein, base);
    return e.name.endsWith(".js") ? [plein] : [];
  });
}

export function controler(dossier) {
  const css = fs.readFileSync(path.join(dossier, "style.css"), "utf8");
  const fichiers = Object.fromEntries(parcourirJs(path.join(dossier, "js")).map((f) => [path.relative(dossier, f).split(path.sep).join("/"), fs.readFileSync(f, "utf8")]));
  return [...controlerCss(css), ...controlerJs(fichiers)];
}

function temoins() {
  const saine = {
    css: ".a {\n  margin-inline-start: 1rem;\n  padding: 0 1rem;\n  inset: 0 1rem 0 1rem;\n  transform: translate3d(0, 24px, 0);\n  translate: calc(2px * var(--sens)) 0;\n}\n/* left: 0; dans un commentaire ne compte pas */\n.annonce {\n  left: 50%;\n  transform: translate(-50%, 0);\n}\n",
    js: { "js/a.js": "menu.style.insetInlineStart = `${x}px`;\nmenu.style.top = '0';\n" },
  };
  const cas = [
    ["application saine : aucun défaut", (f) => f, (e) => e.length === 0],
    ["témoin : margin-left repéré", (f) => ({ ...f, css: f.css + ".b {\n  margin-left: 1px;\n}\n" }), (e) => e.some((x) => x.includes("ligne 14 (.b)") && x.includes("margin-left"))],
    ["témoin : left hors des exceptions repéré", (f) => ({ ...f, css: f.css + ".b {\n  left: 0;\n}\n" }), (e) => e.some((x) => x.includes("(.b)") && x.includes("« left: 0 »"))],
    ["témoin : text-align: right repéré", (f) => ({ ...f, css: f.css + ".b {\n  text-align: right;\n}\n" }), (e) => e.some((x) => x.includes("text-align"))],
    ["témoin : raccourci à gauche et droite différentes repéré", (f) => ({ ...f, css: f.css + ".b {\n  padding: 0 0.5rem 0 0.25rem;\n}\n" }), (e) => e.some((x) => x.includes("droite et une gauche différentes"))],
    ["témoin : translateX sans --sens repéré", (f) => ({ ...f, css: f.css + ".b {\n  transform: translateX(-88px);\n}\n" }), (e) => e.some((x) => x.includes("sans --sens"))],
    ["témoin : translate3d horizontal sans --sens repéré", (f) => ({ ...f, css: f.css + "@keyframes k {\n  from {\n    transform: translate3d(100%, 0, 0);\n  }\n}\n" }), (e) => e.some((x) => x.includes("sans --sens"))],
    ["témoin : dégradé « to left » repéré", (f) => ({ ...f, css: f.css + ".b {\n  background: linear-gradient(to left, red, blue);\n}\n" }), (e) => e.some((x) => x.includes("angle multiplié"))],
    ["témoin : style.left dans le code repéré", (f) => ({ ...f, js: { ...f.js, "js/b.js": "menu.style.left = `${x}px`;\n" } }), (e) => e.some((x) => x.startsWith("js/b.js, ligne 1"))],
  ];
  let echecs = 0;
  for (const [nom, abimer, attendu] of cas) {
    const f = abimer(saine);
    const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "sens-"));
    try {
      fs.writeFileSync(path.join(dossier, "style.css"), f.css);
      for (const [nomJs, code] of Object.entries(f.js)) {
        fs.mkdirSync(path.dirname(path.join(dossier, nomJs)), { recursive: true });
        fs.writeFileSync(path.join(dossier, nomJs), code);
      }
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
    console.error("ARRÊT : le contrôle du sens d'écriture ne repère pas un défaut posé exprès.");
    process.exit(1);
  }
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const dossier = path.resolve(process.argv[2] || path.join(racine, "app"));
  const erreurs = controler(dossier);
  if (erreurs.length) {
    console.error(`\n${erreurs.length} règle(s) qui ne suivraient pas le sens d'écriture :`);
    erreurs.forEach((e) => console.error("  ✗ " + e));
    process.exit(1);
  }
  console.log(`\nSens d'écriture : OK — aucune règle « gauche / droite » hors des ${EXCEPTIONS_CSS.length + EXCEPTIONS_JS.length} exceptions listées.`);
}
