// Garde les textes de l'interface (app/contenu/<langue>/interface.json, voir app/js/outils/textes.js) :
// - chaque nom de texte appelé dans le code (t("…"), data-texte dans index.html) existe ;
// - chaque texte est utilisé quelque part (un nom construit, t(`notes.sortes.${cle}.nom`), couvre
//   tous les textes qui commencent par sa partie fixe) ;
// - un texte est du texte simple : ni < > & ni guillemet droit " (il est posé tel quel dans la
//   page et dans les attributs) ;
// - un texte qui dépend d'un nombre a exactement les formes de pluriel de sa langue
//   (Intl.PluralRules, catégories Unicode CLDR) ; toutes ses formes ont les mêmes « {marques} » ;
// - chaque autre langue a les mêmes textes que le français, avec les mêmes « {marques} ».
//
// Usage : node scripts/verifier-textes.mjs [dossier de l'application, app/ par défaut]
// Les témoins passent d'abord : des défauts posés exprès, que le contrôle doit tous repérer.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { javascriptSansCommentaires } from "./sans-commentaires.mjs";

function parcourir(dossier) {
  if (!fs.existsSync(dossier)) return [];
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const plein = path.join(dossier, e.name);
    return e.isDirectory() ? parcourir(plein) : e.name.endsWith(".js") ? [plein] : [];
  });
}

// Les textes d'un fichier, à plat : { "notes.vider.bouton": "…" | { one: "…", other: "…" } }.
function aplatir(donnees, prefixe = "", sortie = {}) {
  for (const [cle, valeur] of Object.entries(donnees)) {
    const nom = prefixe ? `${prefixe}.${cle}` : cle;
    const estPluriel = valeur && typeof valeur === "object" && Object.keys(valeur).every((k) => CATEGORIES.has(k));
    if (typeof valeur === "string" || estPluriel) sortie[nom] = valeur;
    else if (valeur && typeof valeur === "object") aplatir(valeur, nom, sortie);
    else sortie[nom] = valeur;
  }
  return sortie;
}
const CATEGORIES = new Set(["zero", "one", "two", "few", "many", "other"]);

const marques = (texte) => [...String(texte).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

// Les fichiers de textes, un par langue : contenu/<langue>/interface.json (le français d'abord).
function fichiersDeTextes(dossierApp) {
  const contenu = path.join(dossierApp, "contenu");
  const langues = {};
  if (fs.existsSync(contenu)) {
    for (const e of fs.readdirSync(contenu, { withFileTypes: true })) {
      const f = path.join(contenu, e.name, "interface.json");
      if (e.isDirectory() && /^[a-z]{2}$/.test(e.name) && fs.existsSync(f)) langues[e.name] = f;
    }
  }
  return langues;
}

// Un texte resté identique au français est presque toujours un oubli de traduction (relevé le
// 4 décembre 2026 : quatre textes allemands recopiés du français). Ne passent que :
// - les textes communs à toutes les langues (le nom de l'application, A− et A+, les noms de
//   Google Maps et de Waze, qui s'écrivent pareil partout) ;
// - ceux qu'une langue écrit réellement comme le français, vérifiés un à un et listés ici.
const COMMUNS = new Set(["application.nom", "application.titreOnglet", "application.nomCourt", "accueil.titreContour", "accueil.titrePlein", "reglages.taille.moins", "reglages.taille.plus", "itineraire.googleMaps", "itineraire.waze"]);
const IDENTIQUES_ADMIS = {
  en: ["notes.titre", "notes.nombre", "notes.fenetre.ok", "reglages.taille.normal", "installation.titre", "aPropos.version", "lecon.onglets.questions", "questions.numero", "page.onglets.notes"],
  es: ["notes.fenetre.ok", "reglages.taille.normal"],
  pt: ["notes.fenetre.ok", "reglages.taille.normal"],
  de: ["notes.fenetre.ok", "reglages.taille.normal", "installation.titre", "aPropos.version"],
  it: ["notes.fenetre.ok"],
};

export function controler(dossierApp) {
  const erreurs = [];
  const fichiers = fichiersDeTextes(dossierApp);
  if (!fichiers.fr) return ["contenu/fr/interface.json (français) introuvable"];
  const textes = {};
  for (const [langue, fichier] of Object.entries(fichiers)) {
    try {
      textes[langue] = aplatir(JSON.parse(fs.readFileSync(fichier, "utf8")));
    } catch (e) {
      erreurs.push(`${langue} : ${path.relative(dossierApp, fichier)} n'est pas du JSON valide (${e.message})`);
      textes[langue] = {};
    }
  }

  // Noms appelés dans le code et dans index.html.
  const fixes = new Set();
  const prefixes = new Set();
  for (const f of parcourir(path.join(dossierApp, "js"))) {
    const code = javascriptSansCommentaires(fs.readFileSync(f, "utf8"));
    for (const m of code.matchAll(/\bt\(\s*"([^"]+)"/g)) fixes.add(m[1]);
    for (const m of code.matchAll(/\bt\(\s*`([^`$]*)\$\{/g)) prefixes.add(m[1]);
  }
  const page = path.join(dossierApp, "index.html");
  if (fs.existsSync(page)) {
    for (const m of fs.readFileSync(page, "utf8").matchAll(/data-texte(?:-[a-z-]+)?="([^"]+)"/g)) fixes.add(m[1]);
  }
  const fr = textes.fr;
  for (const nom of fixes) if (!(nom in fr)) erreurs.push(`fr : le texte « ${nom} » est appelé mais n'existe pas`);
  for (const prefixe of prefixes) {
    if (!Object.keys(fr).some((n) => n.startsWith(prefixe))) erreurs.push(`fr : aucun texte ne commence par « ${prefixe} »`);
  }
  for (const nom of Object.keys(fr)) {
    if (!fixes.has(nom) && ![...prefixes].some((p) => nom.startsWith(p))) erreurs.push(`fr : le texte « ${nom} » n'est utilisé nulle part`);
  }

  // Chaque langue : forme des textes, pluriels, et mêmes textes que le français. Les pluriels
  // suivent la variante déclarée dans langues.json (« etiquette » : pt-PT), comme l'application.
  const etiquettes = {};
  try {
    for (const l of JSON.parse(fs.readFileSync(path.join(dossierApp, "contenu", "langues.json"), "utf8"))) if (l && l.etiquette) etiquettes[l.code] = l.etiquette;
  } catch {}
  for (const [langue, liste] of Object.entries(textes)) {
    const etiquette = etiquettes[langue] || langue;
    let categories;
    try {
      categories = new Intl.PluralRules(etiquette).resolvedOptions().pluralCategories;
    } catch {
      erreurs.push(`${langue} : langue inconnue de Intl.PluralRules`);
      continue;
    }
    for (const [nom, valeur] of Object.entries(liste)) {
      const formes = typeof valeur === "string" ? { texte: valeur } : valeur;
      if (!formes || typeof formes !== "object") {
        erreurs.push(`${langue} : « ${nom} » n'est ni un texte ni des formes de pluriel`);
        continue;
      }
      for (const [forme, texte] of Object.entries(formes)) {
        if (typeof texte !== "string") erreurs.push(`${langue} : « ${nom} » (${forme}) n'est pas un texte`);
        else if (/[<>&"]/.test(texte)) erreurs.push(`${langue} : « ${nom} » contient un caractère interdit (< > & ") : ${texte}`);
      }
      if (typeof valeur === "object") {
        // Les formes que prennent réellement les nombres de l'application (0 à 1 000), plus
        // « other » ; une forme inconnue de la langue est une faute. (Le français a aussi
        // « many », réservé aux millions : inutile ici.)
        const regles = new Intl.PluralRules(etiquette);
        const utiles = new Set(["other"]);
        for (let n = 0; n <= 1000; n++) utiles.add(regles.select(n));
        const presentes = Object.keys(valeur);
        const manquantes = [...utiles].filter((c) => !presentes.includes(c));
        const inconnues = presentes.filter((c) => !categories.includes(c));
        if (manquantes.length) erreurs.push(`${langue} : « ${nom} » n'a pas la forme ${manquantes.join(", ")} (la langue demande ${[...utiles].join(", ")})`);
        if (inconnues.length) erreurs.push(`${langue} : « ${nom} » a une forme inconnue de la langue : ${inconnues.join(", ")}`);
        const toutes = new Set(Object.values(valeur).map(marques));
        if (toutes.size > 1) erreurs.push(`${langue} : « ${nom} » n'a pas les mêmes {marques} dans toutes ses formes`);
      }
    }
    if (langue === "fr") continue;
    for (const nom of Object.keys(fr)) {
      if (!(nom in liste)) erreurs.push(`${langue} : le texte « ${nom} » manque`);
      else {
        const a = marques(typeof fr[nom] === "string" ? fr[nom] : fr[nom].other);
        const b = marques(typeof liste[nom] === "string" ? liste[nom] : (liste[nom] || {}).other);
        if (a !== b) erreurs.push(`${langue} : « ${nom} » n'a pas les mêmes {marques} que le français (${a} / ${b})`);
        const admis = COMMUNS.has(nom) || (IDENTIQUES_ADMIS[langue] || []).includes(nom);
        if (!admis && JSON.stringify(fr[nom]) === JSON.stringify(liste[nom]))
          erreurs.push(`${langue} : « ${nom} » est resté en français (${JSON.stringify(fr[nom])}) ; s'il s'écrit vraiment ainsi dans la langue, l'ajouter à IDENTIQUES_ADMIS`);
      }
    }
    for (const nom of Object.keys(liste)) if (!(nom in fr)) erreurs.push(`${langue} : le texte « ${nom} » n'existe pas en français`);
  }
  return erreurs;
}

// ---------------------------------------------------------------------------
// Témoins : une application minuscule, saine, puis abîmée exprès.
// ---------------------------------------------------------------------------

function fabriquer(fichiers) {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "verifier-textes-"));
  for (const [nom, contenu] of Object.entries(fichiers)) {
    fs.mkdirSync(path.dirname(path.join(dossier, nom)), { recursive: true });
    fs.writeFileSync(path.join(dossier, nom), typeof contenu === "string" ? contenu : JSON.stringify(contenu));
  }
  return dossier;
}

const FR = { a: { titre: "Titre" }, n: { one: "{n} note", other: "{n} notes" }, sortes: { x: "X" } };
function saine() {
  return {
    "index.html": '<a data-texte="a.titre">Titre</a>',
    "js/main.js": '// t("absent.dans.un.commentaire")\nt("n", { n: 2 }); t(`sortes.${cle}`);\n',
    "contenu/fr/interface.json": FR,
    "contenu/uk/interface.json": { a: { titre: "Назва" }, n: { one: "{n} нотатка", few: "{n} нотатки", many: "{n} нотаток", other: "{n} нотатки" }, sortes: { x: "Х" } },
  };
}

function temoins() {
  const avec = (f, cle, valeur) => ({ ...f, [cle]: valeur });
  const cas = [
    ["application saine : aucun défaut", (f) => f, (e) => e.length === 0],
    ["témoin : texte appelé mais absent repéré", (f) => avec(f, "js/main.js", f["js/main.js"] + 't("a.manque");\n'), (e) => e.some((x) => x.includes("« a.manque » est appelé"))],
    ["témoin : texte jamais utilisé repéré", (f) => avec(f, "contenu/fr/interface.json", { ...FR, inutile: "?" }), (e) => e.some((x) => x.includes("« inutile » n'est utilisé nulle part"))],
    ["témoin : caractère interdit repéré", (f) => avec(f, "contenu/fr/interface.json", { ...FR, a: { titre: "<b>Titre</b>" } }), (e) => e.some((x) => x.includes("caractère interdit"))],
    ["témoin : forme de pluriel manquante repérée (ukrainien sans « few »)", (f) => avec(f, "contenu/uk/interface.json", { ...JSON.parse(JSON.stringify(saine()["contenu/uk/interface.json"])), n: { one: "{n} нотатка", many: "{n} нотаток", other: "{n} нотатки" } }), (e) => e.some((x) => x.startsWith("uk :") && x.includes("n'a pas la forme few"))],
    ["témoin : texte manquant dans une langue repéré", (f) => avec(f, "contenu/uk/interface.json", { n: saine()["contenu/uk/interface.json"].n, sortes: { x: "Х" } }), (e) => e.some((x) => x.includes("uk : le texte « a.titre » manque"))],
    ["témoin : texte resté en français repéré", (f) => avec(f, "contenu/uk/interface.json", { ...saine()["contenu/uk/interface.json"], a: { titre: "Titre" } }), (e) => e.some((x) => x.includes("uk : « a.titre » est resté en français"))],
    ["témoin : {marque} perdue en traduction repérée", (f) => avec(f, "contenu/uk/interface.json", { ...saine()["contenu/uk/interface.json"], a: { titre: "Назва {x}" } }), (e) => e.some((x) => x.includes("mêmes {marques} que le français"))],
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
    console.error("ARRÊT : le contrôle des textes ne repère pas un défaut posé exprès.");
    process.exit(1);
  }
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const dossier = path.resolve(process.argv[2] || path.join(racine, "app"));
  const erreurs = controler(dossier);
  if (erreurs.length) {
    console.error(`\n${erreurs.length} défaut(s) dans les textes de l'interface :`);
    erreurs.forEach((e) => console.error("  ✗ " + e));
    process.exit(1);
  }
  const langues = Object.keys(fichiersDeTextes(dossier));
  console.log(`\nTextes de l'interface : OK — ${Object.keys(aplatir(JSON.parse(fs.readFileSync(fichiersDeTextes(dossier).fr, "utf8")))).length} textes, langue(s) : ${langues.join(", ")}.`);
}
