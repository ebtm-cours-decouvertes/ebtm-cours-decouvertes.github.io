// Garde les langues du cours (app/contenu/langues.json et app/contenu/<langue>/) :
// - la liste des langues est valide : le français y est, chaque code est unique, chaque langue
//   listée a son dossier, et chaque dossier de langue est listé ;
// - chaque langue a exactement la structure du français : mêmes leçons, mêmes documents, mêmes
//   blocs dans le même ordre, mêmes questions, mêmes figures. Seuls les textes changent ; les
//   champs de structure (type de bloc, numéros, fichiers, figures et leurs dimensions, adresses,
//   téléphones, pages du livret, origine du texte d'un verset) restent identiques. C'est ce qui garantit qu'une traduction n'a
//   rien oublié ni ajouté, et que la place de lecture se retrouve d'une langue à l'autre ;
// - les fichiers sans lesquels une langue ne s'affiche pas sont là (interface, index, À propos,
//   infos de l'église). Les versets sont facultatifs : sans eux, les références de la langue ne
//   s'ouvrent pas ;
// - une figure qu'une langue déclare traduite (« figures » dans langues.json) existe dans
//   contenu/<langue>/figures/, a son original dans contenu/figures/, et la même taille que lui
//   (les leçons donnent largeur et hauteur une seule fois pour toutes les langues).
// Les textes de l'interface (interface.json) sont gardés à part, par verifier-textes.mjs.
//
// Usage : node scripts/verifier-langues.mjs [dossier de l'application, app/ par défaut]
// Les témoins passent d'abord : des défauts posés exprès, que le contrôle doit tous repérer.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STRUCTURE = new Set(["type", "numero", "fichier", "slug", "largeur", "hauteur", "adresse", "icone", "pages", "recitation", "source"]);
const OBLIGATOIRES = ["interface.json", "index.json", "a-propos.json", "eglise.json"];

// Le squelette d'un contenu : les textes deviennent « texte », la structure reste telle quelle.
function squelette(valeur, cle = "") {
  if (Array.isArray(valeur)) return valeur.map((v) => squelette(v, cle));
  if (valeur && typeof valeur === "object") {
    return Object.fromEntries(Object.keys(valeur).sort().map((k) => [k, squelette(valeur[k], k)]));
  }
  if (typeof valeur === "string" && !STRUCTURE.has(cle)) return "texte";
  return valeur;
}

// Le premier endroit où deux squelettes diffèrent, pour un message utile.
function difference(a, b, chemin = "") {
  if (JSON.stringify(a) === JSON.stringify(b)) return null;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return `${chemin || "racine"} : ${b.length} élément(s) au lieu de ${a.length}`;
    for (let i = 0; i < a.length; i++) {
      const d = difference(a[i], b[i], `${chemin}[${i}]`);
      if (d) return d;
    }
  }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const cles = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of cles) {
      if (!(k in b)) return `${chemin}.${k} : manque`;
      if (!(k in a)) return `${chemin}.${k} : en trop (absent du français)`;
      const d = difference(a[k], b[k], `${chemin}.${k}`);
      if (d) return d;
    }
  }
  return `${chemin || "racine"} : ${JSON.stringify(b)} au lieu de ${JSON.stringify(a)}`;
}

const lire = (fichier) => JSON.parse(fs.readFileSync(fichier, "utf8"));

export function controler(dossierApp) {
  const erreurs = [];
  const contenu = path.join(dossierApp, "contenu");
  let langues;
  try {
    langues = lire(path.join(contenu, "langues.json"));
  } catch (e) {
    return [`contenu/langues.json illisible : ${e.message}`];
  }
  if (!Array.isArray(langues)) return ["contenu/langues.json : une liste est attendue"];
  const codes = langues.map((l) => l && l.code);
  if (!codes.includes("fr")) erreurs.push("contenu/langues.json : le français (fr) manque");
  if (new Set(codes).size !== codes.length) erreurs.push("contenu/langues.json : un code de langue est en double");
  for (const l of langues) {
    if (!l || !/^[a-z]{2}$/.test(l.code || "") || typeof l.nom !== "string" || !l.nom.trim())
      erreurs.push(`contenu/langues.json : entrée mal formée ${JSON.stringify(l)} (code sur deux lettres et nom attendus)`);
  }
  // « etiquette » (facultative) : la variante de la langue, en étiquette BCP 47 qui commence par
  // son code (« pt-PT ») ; elle règle pluriels, énumérations et attribut lang de la page.
  for (const l of langues.filter((x) => x && x.etiquette !== undefined)) {
    let valide = false;
    try {
      valide = typeof l.etiquette === "string" && Intl.getCanonicalLocales(l.etiquette)[0] === l.etiquette && l.etiquette.startsWith(`${l.code}-`);
    } catch {}
    if (!valide) erreurs.push(`${l.code} : étiquette « ${l.etiquette} » invalide (attendu : ${l.code}-XX, forme BCP 47)`);
  }
  // « sens » (facultatif) : "rtl" pour une langue qui s'écrit de droite à gauche ; rien d'autre.
  for (const l of langues.filter((x) => x && x.sens !== undefined)) {
    if (l.sens !== "rtl") erreurs.push(`${l.code} : sens « ${l.sens} » invalide (seul "rtl" se déclare ; sans lui, de gauche à droite)`);
  }
  const taille = (f) => {
    const b = fs.readFileSync(f);
    return b.toString("ascii", 12, 16) === "IHDR" ? `${b.readUInt32BE(16)}×${b.readUInt32BE(20)}` : "inconnue";
  };
  for (const l of langues.filter((x) => x && Array.isArray(x.figures))) {
    for (const f of l.figures) {
      const traduite = path.join(contenu, l.code, "figures", f);
      const originale = path.join(contenu, "figures", f);
      if (!fs.existsSync(traduite)) erreurs.push(`${l.code} : figure déclarée mais absente : contenu/${l.code}/figures/${f}`);
      else if (!fs.existsSync(originale)) erreurs.push(`${l.code} : figure ${f} sans original dans contenu/figures/`);
      else if (taille(traduite) !== taille(originale))
        erreurs.push(`${l.code} : figure ${f} de taille ${taille(traduite)}, l'original fait ${taille(originale)}`);
    }
  }
  // « versets » : déclarés si et seulement si les deux fichiers de la langue sont là.
  for (const l of langues.filter((x) => x && /^[a-z]{2}$/.test(x.code || ""))) {
    const presents = ["versets.json", "versets-documents.json"].filter((f) => fs.existsSync(path.join(contenu, l.code, f)));
    if (l.versets && presents.length < 2) erreurs.push(`${l.code} : « versets » déclarés mais fichiers absents (versets.json et versets-documents.json attendus)`);
    if (!l.versets && presents.length) erreurs.push(`${l.code} : fichiers de versets présents mais « versets » non déclaré dans langues.json`);
  }
  const dossiers = fs.readdirSync(contenu, { withFileTypes: true }).filter((e) => e.isDirectory() && /^[a-z]{2}$/.test(e.name)).map((e) => e.name);
  for (const code of codes) if (code && !dossiers.includes(code)) erreurs.push(`${code} : listée dans langues.json mais sans dossier contenu/${code}/`);
  for (const code of dossiers) if (!codes.includes(code)) erreurs.push(`${code} : dossier contenu/${code}/ absent de langues.json`);

  const fr = path.join(contenu, "fr");
  if (!fs.existsSync(path.join(fr, "index.json"))) return [...erreurs, "fr : contenu/fr/index.json introuvable"];
  const indexFr = lire(path.join(fr, "index.json"));

  for (const code of dossiers.filter((c) => c !== "fr" && codes.includes(c))) {
    const ici = path.join(contenu, code);
    for (const f of OBLIGATOIRES) if (!fs.existsSync(path.join(ici, f))) erreurs.push(`${code} : contenu/${code}/${f} manque`);
    const comparer = (relatif) => {
      const a = path.join(fr, relatif);
      const b = path.join(ici, relatif);
      if (!fs.existsSync(b)) return erreurs.push(`${code} : contenu/${code}/${relatif} manque`);
      try {
        const d = difference(squelette(lire(a)), squelette(lire(b)));
        if (d) erreurs.push(`${code} : ${relatif} n'a pas la structure du français — ${d}`);
      } catch (e) {
        erreurs.push(`${code} : ${relatif} illisible (${e.message})`);
      }
    };
    for (const f of ["index.json", "a-propos.json", "eglise.json"]) if (fs.existsSync(path.join(ici, f))) comparer(f);
    for (const l of indexFr.lecons || []) comparer(`lecons/${l.fichier}`);
    for (const d of indexFr.documents || []) comparer(`documents/${d.fichier}`);
  }
  return erreurs;
}

// ---------------------------------------------------------------------------
// Témoins : une application minuscule en deux langues, saine, puis abîmée exprès.
// ---------------------------------------------------------------------------

function fabriquer(fichiers) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "verifier-langues-"));
  for (const [nom, contenu] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(dossier, nom)), { recursive: true });
    fs.writeFileSync(path.join(dossier, nom), Buffer.isBuffer(contenu) ? contenu : JSON.stringify(contenu));
  }
  return dossier;
}

// Le début d'un fichier PNG : signature, puis l'en-tête IHDR qui donne largeur et hauteur.
const png = (largeur, hauteur) => {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8);
  b.write("IHDR", 12, "ascii");
  b.writeUInt32BE(largeur, 16);
  b.writeUInt32BE(hauteur, 20);
  return b;
};

const LECON = (titre, t2) => ({ numero: 1, titre, blocs: [{ type: "paragraphe", texte: t2 }, { type: "figure", fichier: "a.png", texte: "Schéma" }], questions: [{ numero: 1, texte: "?" }] });
function saine() {
  const commun = (lang) => ({
    [`contenu/${lang}/interface.json`]: {},
    [`contenu/${lang}/a-propos.json`]: { paragraphes: ["x"] },
    [`contenu/${lang}/eglise.json`]: { blocs: [{ titre: "x", lignes: [{ type: "lien", adresse: "https://ebtm.fr", titre: "x" }] }] },
    [`contenu/${lang}/index.json`]: { lecons: [{ numero: 1, fichier: "01.json", titre: "x" }], documents: [] },
  });
  return {
    "contenu/langues.json": [{ code: "fr", nom: "Français", versets: true }, { code: "en", nom: "English" }],
    "contenu/fr/versets.json": {},
    "contenu/fr/versets-documents.json": {},
    ...commun("fr"),
    ...commun("en"),
    "contenu/fr/lecons/01.json": LECON("Le plan", "Texte"),
    "contenu/en/lecons/01.json": LECON("The plan", "Text"),
  };
}

function temoins() {
  const cas = [
    ["application saine : aucun défaut", (f) => f, (e) => e.length === 0],
    ["témoin : leçon traduite manquante repérée", (f) => { const g = { ...f }; delete g["contenu/en/lecons/01.json"]; return g; }, (e) => e.some((x) => x.includes("lecons/01.json manque"))],
    ["témoin : bloc en trop dans une traduction repéré", (f) => ({ ...f, "contenu/en/lecons/01.json": { ...LECON("The plan", "Text"), blocs: [...LECON("", "").blocs, { type: "paragraphe", texte: "added" }] } }), (e) => e.some((x) => x.includes("3 élément(s) au lieu de 2"))],
    ["témoin : figure changée dans une traduction repérée", (f) => ({ ...f, "contenu/en/lecons/01.json": { ...LECON("The plan", "Text"), blocs: [{ type: "paragraphe", texte: "t" }, { type: "figure", fichier: "b.png", texte: "x" }] } }), (e) => e.some((x) => x.includes('"b.png" au lieu de "a.png"'))],
    ["témoin : adresse changée dans les infos de l'église repérée", (f) => ({ ...f, "contenu/en/eglise.json": { blocs: [{ titre: "x", lignes: [{ type: "lien", adresse: "https://autre.example", titre: "x" }] }] } }), (e) => e.some((x) => x.includes("eglise.json"))],
    ["témoin : langue listée sans dossier repérée", (f) => ({ ...f, "contenu/langues.json": [...f["contenu/langues.json"], { code: "de", nom: "Deutsch" }] }), (e) => e.some((x) => x.includes("de : listée dans langues.json mais sans dossier"))],
    ["témoin : figure traduite déclarée mais absente repérée", (f) => ({ ...f, "contenu/langues.json": [{ code: "fr", nom: "Français" }, { code: "en", nom: "English", figures: ["a.png"] }] }), (e) => e.some((x) => x.includes("figure déclarée mais absente"))],
    ["témoin : figure traduite d'une autre taille repérée", (f) => ({ ...f, "contenu/langues.json": [{ code: "fr", nom: "Français" }, { code: "en", nom: "English", figures: ["a.png"] }], "contenu/figures/a.png": png(600, 400), "contenu/en/figures/a.png": png(601, 400) }), (e) => e.some((x) => x.includes("de taille 601×400"))],
    ["témoin : versets déclarés sans fichiers repérés", (f) => ({ ...f, "contenu/langues.json": [{ code: "fr", nom: "Français", versets: true }, { code: "en", nom: "English", versets: true }] }), (e) => e.some((x) => x.startsWith("en : « versets » déclarés"))],
    ["témoin : étiquette de langue invalide repérée", (f) => ({ ...f, "contenu/langues.json": [{ code: "fr", nom: "Français" }, { code: "en", nom: "English", etiquette: "pt_PT" }] }), (e) => e.some((x) => x.includes("étiquette « pt_PT » invalide"))],
    ["témoin : sens d'écriture invalide repéré", (f) => ({ ...f, "contenu/langues.json": [{ code: "fr", nom: "Français" }, { code: "en", nom: "English", sens: "droite" }] }), (e) => e.some((x) => x.includes("sens « droite » invalide"))],
    ["témoin : dossier de langue non listé repéré", (f) => ({ ...f, "contenu/langues.json": [{ code: "fr", nom: "Français" }] }), (e) => e.some((x) => x.includes("en : dossier contenu/en/ absent de langues.json"))],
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
    console.error("ARRÊT : le contrôle des langues ne repère pas un défaut posé exprès.");
    process.exit(1);
  }
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const dossier = path.resolve(process.argv[2] || path.join(racine, "app"));
  const erreurs = controler(dossier);
  if (erreurs.length) {
    console.error(`\n${erreurs.length} défaut(s) dans les langues du cours :`);
    erreurs.forEach((e) => console.error("  ✗ " + e));
    process.exit(1);
  }
  const langues = lire(path.join(dossier, "contenu", "langues.json")).map((l) => l.code);
  console.log(`\nLangues du cours : OK — ${langues.join(", ")} ; chaque traduction a la structure du français.`);
}
