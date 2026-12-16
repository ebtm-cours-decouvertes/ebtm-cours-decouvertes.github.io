// Famille 5 : accessibilité (langue de la page, clavier, noms lisibles).
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import { aller, repos, test, toucher } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Famille 5 — accessibilité (au-delà de ce que le parcours relève déjà)
// ---------------------------------------------------------------------------

test("5 · Accessibilité", "page : langue, zoom permis, lien d'évitement, titres d'onglet", async (t) => {
  const page = await t.page({ mouvement: false });
  await aller(page, "/");
  const m = await page.evaluate(() => ({
    langue: document.documentElement.lang,
    zoom: (document.querySelector('meta[name="viewport"]') || { content: "" }).content,
    saut: Boolean(document.querySelector(".saut")),
    nav: document.getElementById("navigation").getAttribute("aria-label"),
  }));
  t.verifier(m.langue === "fr", `la langue de la page est « ${m.langue} » au lieu de « fr »`);
  t.verifier(!/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(m.zoom), `le zoom au doigt est bloqué (${m.zoom})`);
  t.verifier(m.saut, "pas de lien « Aller au contenu »");
  t.verifier(m.nav, "la barre du bas n'a pas de nom pour les lecteurs d'écran");
  const titres = new Set();
  for (const ecran of ["/", "/lecon/1", "/notes", "/eglise", "/plus", "/a-propos"]) {
    await aller(page, ecran);
    titres.add(await page.title());
  }
  t.verifier(titres.size >= 5, `le titre de l'onglet du navigateur ne change presque pas d'un écran à l'autre (${[...titres].join(" | ")})`);
});

test("5 · Accessibilité", "au clavier : onglets d'une leçon aux flèches, barre du bas, focus visible", async (t) => {
  const page = await t.page({ mouvement: false, tactile: false, installee: true, largeur: 500, hauteur: 800 });
  await page.addInitScript(() => localStorage.setItem("cours-decouvertes-ecran-ordinateur", "accepte"));
  await aller(page, "/lecon/1");
  await page.locator("#onglet-lecture").focus();
  await page.keyboard.press("ArrowRight");
  await repos(page);
  t.verifier(await page.evaluate(() => document.activeElement.id === "onglet-versets" && !document.getElementById("panneau-versets").hidden), "flèche droite : l'onglet Versets n'est pas choisi et affiché");
  await page.keyboard.press("End");
  await repos(page);
  t.verifier(await page.evaluate(() => document.activeElement.id === "onglet-questions"), "touche Fin : le dernier onglet n'est pas choisi");
  await page.keyboard.press("ArrowRight");
  await repos(page);
  t.verifier(await page.evaluate(() => document.activeElement.id === "onglet-lecture"), "flèche droite sur le dernier onglet : on ne revient pas au premier");
  t.verifier(await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].filter((o) => o.tabIndex === 0).length === 1), "plusieurs onglets de la leçon sont dans l'ordre de tabulation");
  // Un contour de focus visible sur les éléments atteints au clavier.
  await aller(page, "/plus");
  const sansContour = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    const e = await page.evaluate(() => {
      const a = document.activeElement;
      if (!a || a === document.body) return null;
      const s = getComputedStyle(a);
      const contour = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
      return contour ? null : `${a.tagName.toLowerCase()}.${a.className} « ${a.textContent.trim().slice(0, 24)} »`;
    });
    if (e && !sansContour.includes(e)) sansContour.push(e);
  }
  t.verifier(sansContour.length === 0, `au clavier, pas de contour de focus visible sur : ${sansContour.join(" ; ")}`);
});

test("5 · Accessibilité", "références bibliques : nom lisible, fenêtre nommée, images décrites", async (t) => {
  const page = await t.page({ mouvement: false });
  await aller(page, "/lecon/1");
  const refs = await page.evaluate(() => [...document.querySelectorAll("#panneau-lecture .ref")].filter((r) => !r.getAttribute("aria-label") && !r.textContent.trim()).length);
  t.verifier(refs === 0, `${refs} référence(s) biblique(s) sans nom accessible`);
  await toucher(page, "#panneau-lecture .ref");
  await repos(page);
  const fenetre = await page.evaluate(() => {
    const d = document.querySelector('.feuille--ouverte [role="dialog"]');
    if (!d) return null;
    const titre = document.getElementById(d.getAttribute("aria-labelledby"));
    return { titre: titre ? titre.textContent.trim() : "", texte: d.textContent.trim().length };
  });
  t.verifier(fenetre && fenetre.titre, "la fenêtre d'un verset n'a pas de titre lu par les lecteurs d'écran");
  t.verifier(fenetre && fenetre.texte > 30, "la fenêtre d'un verset est vide");
  await page.keyboard.press("Escape");
  await repos(page);
  const boutons = await page.evaluate(() => [...document.querySelectorAll("button, a[href]")].filter((b) => !b.closest("[hidden]") && !(b.textContent.trim() || b.getAttribute("aria-label") || b.querySelector("img[alt]:not([alt=''])"))).map((b) => b.outerHTML.slice(0, 90)));
  t.verifier(boutons.length === 0, `boutons ou liens sans nom : ${boutons.join(" | ")}`);
});
