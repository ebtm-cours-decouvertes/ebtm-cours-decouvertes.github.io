// L'outil de test de l'application : son cadre (un navigateur vierge par test, le serveur qui
// sert app/), les gestes et les contrôles que toutes les familles partagent, le lancement et le
// rapport. Les tests eux-mêmes sont rangés par famille dans les fichiers voisins ; le point
// d'entrée est scripts/tester-application.mjs, qui les charge dans l'ordre du rapport.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ARGUMENTS = process.argv.slice(2);
// « --dossier=<chemin> » : tester une autre copie de l'application, par exemple la copie publiée
// sans commentaires (publier.sh). Par défaut, le dossier de travail app/.
const DOSSIER = (ARGUMENTS.find((a) => a.startsWith("--dossier=")) || "").slice("--dossier=".length);
export const APP = DOSSIER ? path.resolve(DOSSIER) : path.join(RACINE, "app");
const SORTIE = path.join(RACINE, "docs", "tests");
const CAPTURES = path.join(SORTIE, "captures");
export const SEULEMENT = ((ARGUMENTS.find((a) => a.startsWith("--seulement=")) || "").split("=")[1] || "").toLowerCase();
const FENETRE = ARGUMENTS.includes("--fenetre");
// « --langue=<code> » : l'état de départ du parcours choisit cette langue (contenu/langues.json).
export const LANGUE = (ARGUMENTS.find((a) => a.startsWith("--langue=")) || "").slice("--langue=".length);
export const NOMBRE_DE_LANGUES = JSON.parse(fs.readFileSync(path.join(APP, "contenu", "langues.json"), "utf8")).length;

export const CLE = "cours-decouvertes";
const UA_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const VIOLET = "rgb(110, 26, 110)";
const ROSE = "rgb(246, 237, 245)";

export const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Playwright et serveur
// ---------------------------------------------------------------------------

async function chargerPlaywright() {
  const candidats = [
    process.env.PLAYWRIGHT_CORE,
    path.join(os.homedir(), ".claude/skills/verifier-animations/node_modules/playwright-core/index.mjs"),
  ].filter(Boolean);
  for (const candidat of candidats) if (fs.existsSync(candidat)) return import(pathToFileURL(candidat).href);
  console.error(
    "Playwright introuvable. Il est fourni par la compétence « verifier-animations »\n" +
      "(~/.claude/skills/verifier-animations, « npm install » dans ce dossier), ou désigné par\n" +
      "la variable PLAYWRIGHT_CORE (chemin de playwright-core/index.mjs)."
  );
  process.exit(2);
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function demarrerServeur() {
  return new Promise((resoudre) => {
    const serveur = http.createServer((requete, reponse) => {
      let chemin = decodeURIComponent(new URL(requete.url, "http://x").pathname);
      if (chemin.endsWith("/")) chemin += "index.html";
      const fichier = path.join(APP, chemin);
      if (!fichier.startsWith(APP + path.sep) || !fs.existsSync(fichier) || fs.statSync(fichier).isDirectory()) {
        reponse.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        reponse.end("introuvable");
        return;
      }
      reponse.writeHead(200, {
        "content-type": TYPES[path.extname(fichier)] || "application/octet-stream",
        "last-modified": fs.statSync(fichier).mtime.toUTCString(),
        "cache-control": "no-cache",
      });
      if (requete.method === "HEAD") reponse.end();
      else fs.createReadStream(fichier).pipe(reponse);
    });
    serveur.listen(0, "127.0.0.1", () => resoudre(serveur));
  });
}

// ---------------------------------------------------------------------------
// Petit cadre de test
// ---------------------------------------------------------------------------

const tests = [];
export const requetes = []; // toutes les requêtes de tous les tests (famille Sécurité)
export const selecteursTous = new Set(); // tous les sélecteurs de la feuille de style
export const selecteursVus = new Set(); // ceux qui ont désigné au moins un élément pendant les tests
export const fonctionsVues = new Map(); // « fichier:nom@place » → nombre d'exécutions, pour les modules de js/
let navigateur = null;
export let BASE = ""; // http://127.0.0.1:port/ — l'application s'y comporte comme sur le Mac (pas de copie hors connexion)
export let BASE_HORS_LIGNE = ""; // http://essai.localhost:port/ — comme en ligne, avec la copie hors connexion

export function test(famille, nom, fonction) {
  tests.push({ famille, nom, fonction });
}

class Essai {
  constructor(famille, nom) {
    this.famille = famille;
    this.nom = nom;
    this.defauts = [];
    this.notes = []; // remarques qui ne sont pas des défauts
    this.journal = [];
    this.contextes = [];
    this.pages = [];
    this.erreursAttendues = null; // RegExp : erreurs de console que ce test provoque exprès
    this.nonTeste = null;
  }
  defaut(message) {
    if (!this.defauts.includes(message)) this.defauts.push(message);
  }
  verifier(condition, message) {
    if (!condition) this.defaut(message);
    return Boolean(condition);
  }
  note(message) {
    this.notes.push(message);
  }

  // Un navigateur vierge, réglé comme un iPhone avec l'application installée (le cas courant).
  async page({
    largeur = 390,
    hauteur = 844,
    sombre = false,
    mouvement = true,
    installee = true,
    tactile = true,
    etat = null,
    base = BASE,
    agent = null, // l'identité d'un autre navigateur que Safari d'iPhone (Chrome d'Android…)
  } = {}) {
    const contexte = await navigateur.newContext({
      viewport: { width: largeur, height: hauteur },
      deviceScaleFactor: 2,
      hasTouch: tactile,
      isMobile: tactile,
      userAgent: agent || (tactile ? UA_IPHONE : undefined),
      locale: "fr-FR",
      colorScheme: sombre ? "dark" : "light",
      reducedMotion: mouvement ? "no-preference" : "reduce",
    });
    this.contextes.push(contexte);
    if (installee)
      await contexte.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, "standalone", { get: () => true, configurable: true });
      });
    if (etat !== null)
      await contexte.addInitScript(
        ([cle, brut]) => {
          try {
            if (!sessionStorage.getItem("__essai")) {
              localStorage.setItem(cle, brut);
              sessionStorage.setItem("__essai", "1");
            }
          } catch {}
        },
        [CLE, typeof etat === "string" ? etat : JSON.stringify(etat)]
      );
    const page = await contexte.newPage();
    page.__base = base;
    this.suivre(page);
    this.pages.push(page);
    await page.coverage.startJSCoverage({ resetOnNavigation: false }).catch(() => {});
    return page;
  }

  suivre(page) {
    page.on("pageerror", (e) => this.journal.push(`erreur JavaScript : ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") this.journal.push(`erreur en console : ${m.text()}`);
    });
    page.on("requestfailed", (r) => {
      const cause = (r.failure() && r.failure().errorText) || "";
      if (!cause.includes("ERR_ABORTED")) this.journal.push(`requête échouée : ${r.url()} (${cause})`);
    });
    page.on("response", (r) => {
      if (r.status() >= 400) this.journal.push(`réponse ${r.status()} : ${r.url()}`);
    });
    page.on("request", (r) => {
      const corps = r.postData();
      requetes.push({ url: r.url(), methode: r.method(), corps: corps ? corps.length : 0, test: this.nom });
    });
    page.on("websocket", (w) => requetes.push({ url: w.url(), methode: "WEBSOCKET", corps: 0, test: this.nom }));
  }

  async fermer() {
    for (const page of this.pages) {
      await releverSelecteurs(page);
      await recolterFonctions(page);
    }
    for (const contexte of this.contextes) await contexte.close().catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Gestes et attentes
// ---------------------------------------------------------------------------

// Attend que l'écran soit rendu et que plus rien ne bouge (transitions et animations finies).
// Renvoie false si quelque chose bouge encore après « max » millisecondes.
export async function repos(page, max = 4000) {
  const debut = Date.now();
  let calme = 0;
  let avant = null;
  while (Date.now() - debut < max) {
    const etat = await page.evaluate(() => {
      const principal = document.getElementById("principal");
      const animations = document.getAnimations().filter((a) => {
        if (a.playState !== "running") return false;
        const fin = a.effect && a.effect.getComputedTiming().endTime;
        return Number.isFinite(Number(fin));
      }).length;
      // Une fenêtre fermée n'est retirée de l'écran qu'à la fin de sa descente (minuterie).
      const transitoire = document.querySelector("#principal.ecran--attente, #principal.ecran--entre, .calque-quitte, .feuille:not([hidden]):not(.feuille--ouverte)") ? 1 : 0;
      return { bouge: animations + transitoire, taille: principal ? principal.innerHTML.length : 0, adresse: location.hash };
    });
    const pareil = avant && avant.taille === etat.taille && avant.adresse === etat.adresse;
    if (etat.bouge === 0 && etat.taille > 0 && pareil) {
      if (++calme >= 2) return true;
    } else calme = 0;
    avant = etat;
    await pause(70);
  }
  return false;
}

export async function aller(page, chemin) {
  if (page.url() === "about:blank") await page.goto(`${page.__base}#${chemin}`, { waitUntil: "load" });
  else await page.evaluate((c) => (location.hash = c), chemin);
  await page.waitForFunction(() => document.getElementById("principal") && document.getElementById("principal").children.length > 0, null, {
    timeout: 8000,
  });
  const calme = await repos(page);
  await releverSelecteurs(page);
  return calme;
}

export async function toucher(page, selecteur, { index = 0 } = {}) {
  const cible = typeof selecteur === "string" ? page.locator(selecteur).nth(index) : selecteur;
  await cible.scrollIntoViewIfNeeded({ timeout: 4000 });
  const tactile = await page.evaluate(() => window.matchMedia("(pointer: coarse)").matches);
  if (tactile) await cible.tap({ timeout: 4000 });
  else await cible.click({ timeout: 4000 });
}

export const retour = (page) => page.evaluate(() => history.back());
export const etatEnregistre = (page) =>
  page.evaluate((cle) => {
    try {
      return JSON.parse(localStorage.getItem(cle) || "null");
    } catch {
      return "illisible";
    }
  }, CLE);

// Témoin d'une correction : sert un module de l'application (« interface/lecture.js ») avec un
// défaut posé exprès, le plus souvent le code d'avant la correction. Renvoie une fonction qui dit
// si le défaut a bien été posé : un remplacement qui ne trouve plus rien ne prouverait rien, et le
// test doit alors le dire (« témoin impossible à poser »). À appeler avant d'ouvrir la page.
export async function abimerModule(page, fichier, motif, remplacement) {
  let pose = false;
  await page.context().route(`**/js/${fichier}`, async (route) => {
    // Sur le Mac, l'application relit chaque seconde la date de ses fichiers (HEAD) : sans objet ici.
    if (route.request().method() !== "GET") return route.continue();
    const reponse = await route.fetch();
    const source = await reponse.text();
    const abime = source.replace(motif, remplacement);
    if (abime !== source) pose = true;
    await route.fulfill({ response: reponse, body: abime });
  });
  return () => pose;
}

// Note quelles fonctions des modules (js/) ont été exécutées dans cette page depuis son chargement.
async function recolterFonctions(page) {
  const couverture = await page.coverage.stopJSCoverage().catch(() => []);
  for (const fichier of couverture) {
    const chemin = new URL(fichier.url).pathname.match(/\/js\/(.+\.js)$/);
    if (!chemin) continue;
    for (const f of fichier.functions || []) {
      const cle = `${chemin[1]}:${f.functionName}@${f.ranges[0].startOffset}`;
      fonctionsVues.set(cle, (fonctionsVues.get(cle) || 0) + (f.ranges[0].count > 0 ? 1 : 0));
    }
  }
}

// Recharge la page. Le navigateur oublie ce qu'un script a exécuté dès que sa page est
// remplacée : le relevé des fonctions est donc récolté juste avant, puis relancé.
export async function recharger(page) {
  await releverSelecteurs(page);
  await recolterFonctions(page);
  await page.coverage.startJSCoverage({ resetOnNavigation: false }).catch(() => {});
  return page.reload();
}

// Note quels sélecteurs de la feuille de style désignent quelque chose dans l'état présent de la
// page (les états passagers — survol, focus, coché — sont ignorés : on cherche l'élément visé).
async function releverSelecteurs(page) {
  const r = await page
    .evaluate(() => {
      const tous = [];
      const vus = [];
      const visiter = (regles) => {
        for (const regle of regles) {
          if (regle.selectorText) {
            for (const brut of regle.selectorText.split(/,(?![^(]*\))/)) {
              const selecteur = brut.trim();
              const nu =
                selecteur
                  .replace(/::[\w-]+(\([^)]*\))?/g, "")
                  .replace(/:(hover|active|focus-visible|focus-within|focus|disabled|checked|empty|placeholder-shown)\b/g, "")
                  .replace(/:not\(\s*\)/g, "")
                  .trim() || "*";
              tous.push(selecteur);
              try {
                if (document.querySelector(nu)) vus.push(selecteur);
              } catch {}
            }
          }
          if (regle.cssRules) visiter(regle.cssRules);
        }
      };
      for (const feuille of document.styleSheets) {
        try {
          visiter(feuille.cssRules);
        } catch {}
      }
      return { tous, vus };
    })
    .catch(() => ({ tous: [], vus: [] }));
  for (const s of r.tous) selecteursTous.add(s);
  for (const s of r.vus) selecteursVus.add(s);
}

// Ce qui ne doit jamais rester de travers une fois l'écran au repos.
export function etatSain(page) {
  return page.evaluate(() => {
    const p = [];
    const ouvertes = [...document.querySelectorAll(".feuille.feuille--ouverte, .loupe:not([hidden])")];
    const affichees = [...document.querySelectorAll(".feuille:not([hidden])")];
    const principal = document.getElementById("principal");
    if (!ouvertes.length) {
      if (document.body.style.overflow === "hidden") p.push("la page reste figée (défilement bloqué) alors qu'aucune fenêtre n'est ouverte");
      for (const id of ["principal", "barre"])
        if (document.getElementById(id) && document.getElementById(id).inert) p.push(`« ${id} » reste neutralisé alors qu'aucune fenêtre n'est ouverte`);
      if (affichees.length) p.push(`${affichees.length} fenêtre(s) fermée(s) encore à l'écran`);
    }
    if (ouvertes.length > 1) p.push(`${ouvertes.length} fenêtres ouvertes en même temps`);
    if (!principal || !principal.children.length) p.push("écran vide");
    // La barre du haut est posée par-dessus la page : le haut de l'écran doit commencer sous
    // elle, sinon son titre y est caché (dossier de notes, 27 novembre 2026).
    const barre = document.getElementById("barre");
    if (principal && barre) {
      const hautPage = principal.getBoundingClientRect().top + window.scrollY;
      const hautBarre = barre.getBoundingClientRect().height;
      if (hautPage < hautBarre - 1) p.push(`le haut de la page est caché sous la barre du haut (${Math.round(hautBarre - hautPage)} px)`);
    }
    if (document.querySelector(".calque-quitte")) p.push("le calque de l'écran quitté est resté");
    if (principal && principal.classList.contains("ecran--attente")) p.push("l'écran est resté en attente");
    if (document.querySelector("#principal .message--erreur")) p.push(`message d'erreur affiché : ${document.querySelector("#principal .message--erreur").textContent.trim().slice(0, 80)}`);
    if (document.body.classList.contains("avec-navigation")) {
      const segment = (location.hash.replace(/^#/, "") || "/").split("/")[1] || "";
      const attendu = { "": "/", lecon: "/", notes: "/notes", eglise: "/eglise", documents: "/eglise", "a-propos": "/", plus: "/plus" }[segment];
      const courant = document.querySelector('#navigation [aria-current="page"]');
      if (attendu && (!courant || courant.dataset.onglet !== attendu))
        p.push(`barre du bas : onglet marqué « ${courant ? courant.dataset.onglet : "aucun"} » sur l'écran ${location.hash}`);
    }
    return p;
  });
}

export async function controlerSante(t, page, moment) {
  const calme = await repos(page);
  await releverSelecteurs(page);
  if (!calme) t.defaut(`${moment} : quelque chose bouge encore après 4 secondes (animation ou écran non terminé)`);
  for (const probleme of await etatSain(page)) t.defaut(`${moment} : ${probleme}`);
}

// ---------------------------------------------------------------------------
// Inspection d'un écran (débordements, cibles tactiles, règles du graphisme…)
// ---------------------------------------------------------------------------

export function inspecter(page) {
  return page.evaluate(
    ([VIOLET, ROSE]) => {
      const vw = document.documentElement.clientWidth;
      const visible = (e) => {
        const b = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        return b.width > 0 && b.height > 0 && s.visibility !== "hidden" && !e.closest("[hidden], [inert], .visuellement-cache");
      };
      const nom = (e) => {
        const classes = typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
        const texte = (e.textContent || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 36);
        return `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${classes}${texte ? ` « ${texte} »` : ""}`;
      };
      const dansLeTexte = (e) =>
        e.matches(".ref") ||
        (e.matches("a") && !e.matches(".bouton-principal, .ligne-lecon, .bouton-retour") && getComputedStyle(e).display.startsWith("inline") && Boolean(e.closest("p, li, blockquote, td")));
      const zones = [...document.querySelectorAll("#barre, #principal, #navigation, .feuille.feuille--ouverte")];
      const tous = zones.flatMap((z) => [...z.querySelectorAll("*")]).filter(visible);
      const r = { debordements: [], tronques: [], cibles: [], images: [], soulignes: [], fleches: [], polices: [], traits: [], roses: [], poignees: [], h1: document.querySelectorAll("#principal h1").length };

      if (document.documentElement.scrollWidth > vw + 1) r.debordements.push(`la page défile de côté (${document.documentElement.scrollWidth - vw} px de trop)`);
      const signales = new Set();
      for (const e of tous) {
        const b = e.getBoundingClientRect();
        if (b.right <= vw + 1.5 && b.left >= -1.5) continue;
        if (e.closest(".navigation__bulle, .bandeau-cadre, .bandeau-bulle")) continue;
        let coupe = false;
        for (let a = e.parentElement; a && a !== document.body; a = a.parentElement)
          if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX)) coupe = true;
        if (coupe) continue;
        if (!signales.has(e.parentElement)) r.debordements.push(`${nom(e)} dépasse de ${Math.round(Math.max(b.right - vw, -b.left))} px`);
        signales.add(e);
      }
      for (const e of tous) {
        if (!e.matches("button, a, h1, h2, .ligne-lecon__titre, .feuille__titre")) continue;
        if (getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1) r.tronques.push(`${nom(e)} : texte coupé (${e.scrollWidth - e.clientWidth} px cachés)`);
      }
      for (const e of tous) {
        if (!e.matches("a[href], button, input, textarea, select, [role=button], [role=tab]") || e.disabled || dansLeTexte(e)) continue;
        let b = e.getBoundingClientRect();
        if (e.matches("input[type=checkbox], input[type=radio]") && e.closest("label")) b = e.closest("label").getBoundingClientRect();
        if (b.width < 43.5 || b.height < 43.5) r.cibles.push(`${nom(e)} : ${Math.round(b.width)} × ${Math.round(b.height)} px`);
      }
      for (const image of zones.flatMap((z) => [...z.querySelectorAll("img")])) {
        if (!visible(image)) continue;
        if (!image.hasAttribute("alt") || !image.alt.trim()) r.images.push(`image sans description : ${image.getAttribute("src")}`);
        if (image.complete && image.naturalWidth === 0) r.images.push(`image cassée : ${image.getAttribute("src")}`);
      }
      for (const e of tous) {
        if (!e.matches("a, button")) continue;
        if (!dansLeTexte(e) && getComputedStyle(e).textDecorationLine.includes("underline")) r.soulignes.push(`${nom(e)} est souligné`);
        if (/[←→➔➜⟶]/.test(e.textContent)) r.fleches.push(`${nom(e)} : flèche tapée dans le texte`);
      }
      for (const e of tous) {
        if (!e.matches(".titre-accueil, .titre-page, .titre-sous-page, .page-titre, .lecon-titre, .feuille__titre")) continue;
        if (!/^"?Bricolage Grotesque/.test(getComputedStyle(e).fontFamily)) r.polices.push(`${nom(e)} n'est pas en Bricolage Grotesque (${getComputedStyle(e).fontFamily.split(",")[0]})`);
      }
      const clair = document.documentElement.dataset.apparence !== "sombre" && getComputedStyle(document.body).color !== "rgb(242, 238, 243)";
      for (const e of tous) {
        const s = getComputedStyle(e);
        if (clair)
          for (const cote of ["Top", "Right", "Bottom", "Left"])
            if (parseFloat(s[`border${cote}Width`]) > 0 && s[`border${cote}Style`] !== "none" && s[`border${cote}Color`] === VIOLET) {
              r.traits.push(`${nom(e)} : trait violet`);
              break;
            }
        if (s.backgroundColor === ROSE && !e.matches(".encart--encadre, .message")) r.roses.push(`${nom(e)} : fond rose`);
        if (e.matches("textarea") && s.resize !== "none") r.poignees.push(`${nom(e)} : poignée de redimensionnement`);
      }
      return r;
    },
    [VIOLET, ROSE]
  );
}

// ---------------------------------------------------------------------------
// Contenu connu (lu dans les fichiers, pas deviné)
// ---------------------------------------------------------------------------

export const INDEX = JSON.parse(fs.readFileSync(path.join(APP, "contenu/fr/index.json"), "utf8"));
export const LECONS = INDEX.lecons.map((l) => l.numero);
export const DOCUMENTS = (INDEX.documents || []).map((d) => d.slug);
export const LECON_AVEC_FIGURE = INDEX.lecons.find((l) => fs.readFileSync(path.join(APP, "contenu/fr/lecons", l.fichier), "utf8").includes('"type": "figure"'));

export function tousLesEcrans() {
  const ecrans = ["/"];
  for (const n of LECONS) ecrans.push(`/lecon/${n}`, `/lecon/${n}/versets`, `/lecon/${n}/questions`);
  ecrans.push("/notes", "/notes/supprimees", "/eglise", ...DOCUMENTS.map((d) => `/documents/${d}`), "/a-propos", "/plus");
  return ecrans;
}

export const ETAT_REMPLI = {
  reponses: { 1: { 2: "Il a créé le monde." }, 3: { 1: "Une réponse en cours." } },
  recitations: { 1: true },
  terminees: { 2: true },
  ...(LANGUE ? { langue: LANGUE } : {}),
};

export const CHARGES = ['<img src=x onerror="window.__piege=1">', '"><script>window.__piege=1</script>', "<svg onload=window.__piege=1>", "javascript:window.__piege=1", "</textarea><img src=x onerror=window.__piege=1>", "${window.__piege=1}", "**<b onmouseover=window.__piege=1>gras</b>**"];
export const piege = (page) => page.evaluate(() => Boolean(window.__piege) || Boolean(document.querySelector('img[src="x"], svg[onload], b[onmouseover], script:not([src]):not([type])')));


// ---------------------------------------------------------------------------
// Lancement et rapport
// ---------------------------------------------------------------------------

export async function lancer() {
  const { chromium } = await chargerPlaywright();
  const serveur = await demarrerServeur();
  const port = serveur.address().port;
  BASE = `http://127.0.0.1:${port}/`;
  BASE_HORS_LIGNE = `http://essai.localhost:${port}/`;
  fs.rmSync(CAPTURES, { recursive: true, force: true });
  fs.mkdirSync(CAPTURES, { recursive: true });
  const resultats = [];
  const debut = Date.now();
  try {
    navigateur = await chromium.launch({ channel: "chrome", headless: !FENETRE });
    const choisis = tests.filter((x) => !SEULEMENT || `${x.famille} ${x.nom}`.toLowerCase().includes(SEULEMENT));
    for (const [i, { famille, nom, fonction }] of choisis.entries()) {
      const t = new Essai(famille, nom);
      const depart = Date.now();
      let panne = null;
      let minuterie = null;
      try {
        await Promise.race([fonction(t), new Promise((_, rejeter) => (minuterie = setTimeout(() => rejeter(new Error("le test dépasse 3 minutes")), 180000)))]);
      } catch (erreur) {
        panne = (erreur && erreur.message ? erreur.message : String(erreur)).split("\n").slice(0, 3).join(" ");
      } finally {
        clearTimeout(minuterie); // sinon la minuterie retient l'outil trois minutes après la fin
      }
      const journal = t.erreursAttendues ? t.journal.filter((m) => !t.erreursAttendues.test(m)) : t.journal;
      for (const m of [...new Set(journal)].slice(0, 10)) t.defaut(m);
      let capture = null;
      if ((t.defauts.length || panne) && t.pages.length) {
        capture = `${String(i + 1).padStart(2, "0")}-${nom.replace(/[^a-zA-Z0-9À-ÿ]+/g, "-").slice(0, 60)}.png`;
        await t.pages[t.pages.length - 1].screenshot({ path: path.join(CAPTURES, capture) }).catch(() => (capture = null));
      }
      await t.fermer();
      const etat = t.nonTeste ? "non testé" : panne ? "test en panne" : t.defauts.length ? "défaut" : "réussi";
      resultats.push({ famille, nom, etat, defauts: t.defauts, notes: t.notes, panne, capture, nonTeste: t.nonTeste, duree: Date.now() - depart });
      const marque = { réussi: "✓", défaut: "✗", "test en panne": "!", "non testé": "–" }[etat];
      console.log(`${marque} ${famille} — ${nom} (${((Date.now() - depart) / 1000).toFixed(1)} s)`);
      for (const d of t.defauts) console.log(`    · ${d}`);
      if (panne) console.log(`    ! ${panne}`);
      if (t.nonTeste) console.log(`    – ${t.nonTeste}`);
    }
  } finally {
    if (navigateur) await navigateur.close().catch(() => {});
    await new Promise((r) => serveur.close(r));
  }
  ecrireRapport(resultats, Date.now() - debut);
  const compte = (etat) => resultats.filter((r) => r.etat === etat).length;
  console.log(`\n${compte("réussi")} réussi(s), ${compte("défaut")} avec défaut(s), ${compte("test en panne")} en panne, ${compte("non testé")} non testé(s) — rapport : docs/tests/rapport.md`);
  process.exitCode = compte("défaut") || compte("test en panne") ? 1 : 0;
}

function ecrireRapport(resultats, duree) {
  const compte = (etat) => resultats.filter((r) => r.etat === etat).length;
  const date = new Date().toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
  const lignes = [
    "# Rapport de test de l'application",
    "",
    `Produit par \`node scripts/tester-application.mjs${SEULEMENT ? ` --seulement=${SEULEMENT}` : ""}\` le ${date} (${Math.round(duree / 1000)} s).`,
    "",
    `**${compte("réussi")} test(s) réussi(s), ${compte("défaut")} avec défaut(s), ${compte("test en panne")} en panne, ${compte("non testé")} non testé(s).**`,
    "",
    "Un « défaut » est ce que l'outil a constaté : chacun se vérifie à la main avant correction (un test peut se tromper).",
    "Non couvert par cet outil : le vrai Safari d'iPhone (gestes, zone de l'heure, application installée).",
    "",
  ];
  let famille = null;
  for (const r of resultats) {
    if (r.famille !== famille) {
      famille = r.famille;
      lignes.push(`## ${famille}`, "");
    }
    lignes.push(`### ${{ réussi: "Réussi", défaut: "DÉFAUT", "test en panne": "TEST EN PANNE", "non testé": "Non testé" }[r.etat]} — ${r.nom}`, "");
    for (const d of r.defauts) lignes.push(`- ${d}`);
    if (r.panne) lignes.push(`- Le test s'est arrêté : ${r.panne}`);
    if (r.nonTeste) lignes.push(`- ${r.nonTeste}`);
    for (const n of r.notes) lignes.push(`- _Note :_ ${n}`);
    if (r.capture) lignes.push("", `![capture](captures/${encodeURI(r.capture)})`);
    if (r.defauts.length || r.panne || r.nonTeste || r.notes.length || r.capture) lignes.push("");
  }
  fs.mkdirSync(SORTIE, { recursive: true });
  fs.writeFileSync(path.join(SORTIE, "rapport.md"), lignes.join("\n"));
}
