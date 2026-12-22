// Famille 2 : navigation et transitions, fenêtres du bas, gestes rapides, de droite à gauche.
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import fs from "node:fs";
import path from "node:path";
import { APP, CLE, LECONS, LECON_AVEC_FIGURE, aller, controlerSante, inspecter, pause, recharger, repos, retour, test, toucher } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Famille 2 — navigation et transitions (animations actives)
// ---------------------------------------------------------------------------

// Au toucher d'une ligne, l'écran quitté est recopié dans un calque qui recule sous le nouveau.
// La copie doit se poser exactement sur l'écran : ses marges écrites à part l'en décalaient de
// 8 px vers le bas et la gauche (vu par Sébastien, mesuré le 27 novembre 2026).
function ecartDeLaCopie(page, selecteur) {
  return page.evaluate(
    (selecteur) =>
      new Promise((fin) => {
        const lien = document.querySelector(selecteur);
        if (!lien) return fin(null);
        lien.scrollIntoView({ block: "center" });
        const avant = document.querySelector("#principal h1").getBoundingClientRect();
        const veille = new MutationObserver(() => {
          const copie = document.querySelector(".calque-quitte h1");
          if (!copie) return;
          veille.disconnect();
          const r = copie.getBoundingClientRect();
          fin({ x: r.left - avant.left, y: r.top - avant.top });
        });
        veille.observe(document.body, { childList: true });
        setTimeout(() => (veille.disconnect(), fin(null)), 3000);
        lien.click();
      }),
    selecteur
  );
}

test("2 · Navigation et transitions", "l'écran quitté ne se décale pas au toucher", async (t) => {
  const page = await t.page();
  const passages = [
    ["/", 'a.ligne-lecon[href="#/lecon/1"]', "Cours → leçon 1"],
    ["/", 'a[href="#/a-propos"]', "Cours → À propos"],
    ["/eglise", 'a[href="#/documents/confession-de-foi"]', "L'église → Confession de foi"],
  ];
  for (const [depart, lien, nom] of passages) {
    await aller(page, depart);
    const e = await ecartDeLaCopie(page, lien);
    if (!e) { t.defaut(`${nom} : pas de copie de l'écran quitté`); continue; }
    t.verifier(Math.abs(e.x) < 0.5 && Math.abs(e.y) < 0.5, `${nom} : l'écran quitté saute de ${e.x.toFixed(1)} px à l'horizontale et ${e.y.toFixed(1)} px à la verticale`);
    await repos(page);
  }
  // Témoin : des marges forcées sur la copie doivent être repérées.
  await aller(page, "/");
  await page.addStyleTag({ content: ".calque-quitte { padding: 20px !important; }" });
  const temoin = await ecartDeLaCopie(page, 'a.ligne-lecon[href="#/lecon/2"]');
  t.verifier(temoin && (Math.abs(temoin.x) > 2 || Math.abs(temoin.y) > 2), "le contrôle ne repère pas une copie décalée exprès");
});

test("2 · Navigation et transitions", "barre du bas : les quatre onglets et le retour", async (t) => {
  const page = await t.page();
  await aller(page, "/");
  for (const [onglet, titre] of [["/notes", "Notes"], ["/eglise", "L’église"], ["/plus", "Plus"]]) {
    await toucher(page, `#navigation [data-onglet="${onglet}"]`);
    await controlerSante(t, page, `onglet ${titre}`);
    t.verifier((await page.evaluate(() => location.hash)) === `#${onglet}`, `toucher « ${titre} » ne mène pas à ${onglet}`);
    const h1 = await page.locator("#principal h1").first().textContent().catch(() => "");
    t.verifier(h1.trim() === titre, `l'écran ${onglet} a pour titre « ${h1.trim()} » au lieu de « ${titre} »`);
  }
  const rang = await page.evaluate(() => getComputedStyle(document.getElementById("navigation")).getPropertyValue("--onglet").trim());
  t.verifier(rang === "3", `la bulle de la barre du bas n'est pas sous « Plus » (rang ${rang || "absent"})`);
  await retour(page);
  await controlerSante(t, page, "retour depuis Plus");
  t.verifier((await page.evaluate(() => location.hash.replace(/^#\/?$/, ""))) === "", `depuis Plus, le retour mène à ${await page.evaluate(() => location.hash)} au lieu de l'accueil`);
});

// Une bulle qui glisse et s'étire à la fois attendait parfois 0,4 s sur l'ancien onglet, sur
// l'iPhone de Sébastien (vidéo du 22 décembre 2026) : Safari traite ensemble les déplacements
// d'un même élément. Chrome n'a pas ce défaut ; on contrôle donc la construction : la bulle
// glisse, son dessin s'étire, et aucun élément ne porte deux de ces mouvements.
test("2 · Navigation et transitions", "bulles : un seul mouvement par élément", async (t) => {
  const page = await t.page();
  // Les mouvements en cours juste après le toucher, rangés par élément (et pseudo-élément).
  const mouvements = (declencheur) =>
    page.evaluate(async (selecteur) => {
      document.querySelector(selecteur).click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const parElement = new Map();
      for (const animation of document.getAnimations()) {
        const { target, pseudoElement } = animation.effect;
        const classe = target.classList[0] || target.tagName;
        if (!/bulle/.test(classe)) continue;
        const nom = classe + (pseudoElement || "");
        const proprietes = animation.effect.getKeyframes().flatMap((k) => Object.keys(k));
        const deplacements = ["translate", "scale", "rotate", "transform"].filter((p) => proprietes.includes(p));
        parElement.set(nom, [...new Set([...(parElement.get(nom) || []), ...deplacements])]);
      }
      return Object.fromEntries(parElement);
    }, declencheur);
  const enDouble = (releve) => Object.entries(releve).filter(([, liste]) => liste.length > 1);
  const cas = [
    ["/eglise", '#navigation [data-onglet="/"]', "barre du bas", "navigation__bulle"],
    ["/lecon/1", "#onglet-questions", "onglets d'une leçon", "bandeau-bulle"],
  ];
  for (const [ecran, bouton, nom, bulle] of cas) {
    await aller(page, ecran);
    const releve = await mouvements(bouton);
    t.verifier((releve[bulle] || []).includes("translate"), `${nom} : la bulle ne glisse pas (${JSON.stringify(releve)})`);
    t.verifier((releve[`${bulle}::before`] || []).includes("scale"), `${nom} : la bulle ne s'étire pas (${JSON.stringify(releve)})`);
    for (const [element, liste] of enDouble(releve)) t.defaut(`${nom} : ${element} porte plusieurs mouvements (${liste.join(", ")})`);
    await repos(page);
  }
  // Témoin : l'étirement remis sur la bulle elle-même, comme avant, doit être repéré.
  await page.addStyleTag({ content: ".navigation__bulle--bouge { animation: etirer 0.4s ease-out; }" });
  await aller(page, "/eglise");
  t.verifier(enDouble(await mouvements('#navigation [data-onglet="/"]')).length === 1, "le contrôle ne repère pas deux mouvements remis exprès sur la bulle");
});

test("2 · Navigation et transitions", "Versets et Questions : la rangée reste, la barre du bas part en descendant", async (t) => {
  // Choix de Sébastien le 2 décembre 2026 (vidéo « barres-quatre-options ») : en descendant, la
  // barre du bas part dans les trois onglets ; la rangée Lecture / Versets / Questions seulement
  // en lisant.
  // Écran bas et leçon 4 (les versets les plus longs) : l'onglet Versets doit pouvoir défiler.
  // Témoin vérifié à l'écriture : il échoue sur « tout affiché » comme sur « tout caché ».
  const page = await t.page({ hauteur: 480 });
  await aller(page, "/");
  await toucher(page, 'a.ligne-lecon[href="#/lecon/4"]');
  await repos(page);
  for (const onglet of ["versets", "questions", "lecture"]) {
    // En haut de page, la rangée revient toujours : l'onglet suivant est touchable.
    await page.evaluate(() => window.scrollTo(0, 0));
    await pause(500);
    await toucher(page, `#onglet-${onglet}`);
    await repos(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await pause(300);
    await page.mouse.move(180, 400);
    for (let i = 0; i < 20; i++) {
      await page.mouse.wheel(0, 40);
      await pause(20);
    }
    await pause(900);
    const etat = await page.evaluate(() => ({
      y: window.scrollY,
      // La rangée est visible si son bas dépasse celui de l'en-tête (rangée, elle passe dessous).
      rangeeVisible: document.getElementById("zone-onglets").getBoundingClientRect().bottom > document.querySelector(".entete").getBoundingClientRect().bottom + 20,
      basVisible: document.getElementById("navigation").getBoundingClientRect().top < window.innerHeight,
    }));
    t.verifier(etat.y > 60, `onglet ${onglet} : la page n'a pas défilé (${Math.round(etat.y)} px), test sans valeur`);
    t.verifier(!etat.basVisible, `onglet ${onglet} : en descendant, la barre du bas reste affichée`);
    if (onglet === "lecture") t.verifier(!etat.rangeeVisible, "en lisant vers le bas, la rangée ne se range pas");
    else t.verifier(etat.rangeeVisible, `onglet ${onglet} : en descendant, la rangée se range`);
  }
});

test("2 · Navigation et transitions", "« Cours » depuis un autre onglet ramène à la leçon lue, puis à la liste", async (t) => {
  // Demandé par Sébastien le 30 novembre 2026 : depuis Notes, « Cours » ramenait à la liste.
  // Témoin vérifié à l'écriture : sur le code d'avant, ce test échoue au premier contrôle.
  const page = await t.page();
  await aller(page, "/");
  await toucher(page, 'a.ligne-lecon[href="#/lecon/3"]');
  await repos(page);
  // Une vraie lecture (molette) : les barres se rangent, puis reviennent à la remontée.
  await page.mouse.move(180, 400);
  for (let i = 0; i < 30; i++) {
    await page.mouse.wheel(0, 40);
    await pause(20);
  }
  await pause(900);
  t.verifier(await page.evaluate(() => document.getElementById("barre").classList.contains("barre--onglets-rangees")), "en lisant vers le bas, les barres ne se rangent pas");
  await page.mouse.wheel(0, -40);
  await pause(900);
  const lue = await page.evaluate(() => window.scrollY);
  await toucher(page, '#navigation [data-onglet="/notes"]');
  await controlerSante(t, page, "Notes depuis une leçon");
  await toucher(page, '#navigation [data-onglet="/"]');
  await controlerSante(t, page, "Cours depuis Notes");
  const apres = await page.evaluate(() => ({ adresse: location.hash, y: window.scrollY }));
  t.verifier(apres.adresse.startsWith("#/lecon/3"), `depuis Notes, « Cours » mène à ${apres.adresse} au lieu de la leçon 3`);
  t.verifier(Math.abs(apres.y - lue) < 80, `la leçon ne reprend pas à sa place (${Math.round(lue)} px avant, ${Math.round(apres.y)} px après)`);
  // La page replacée par le navigateur n'est pas une lecture : les barres restent affichées
  // (demande de Sébastien, 30 novembre 2026). Safari la replace après l'affichage de la leçon,
  // Chrome avant : on fait ici ce que fait Safari, un déplacement sans geste du lecteur.
  await page.evaluate(() => window.scrollBy(0, 300));
  await pause(600);
  t.verifier(
    await page.evaluate(() => !document.getElementById("barre").classList.contains("barre--onglets-rangees") && document.getElementById("navigation").getBoundingClientRect().bottom <= window.innerHeight),
    "de retour dans la leçon, les barres arrivent rangées"
  );
  await toucher(page, '#navigation [data-onglet="/"]');
  await controlerSante(t, page, "Cours dans la leçon");
  t.verifier((await page.evaluate(() => location.hash.replace(/^#\/?$/, ""))) === "", "dans la leçon, « Cours » ne ramène pas à la liste");
  await toucher(page, '#navigation [data-onglet="/notes"]');
  await controlerSante(t, page, "Notes depuis la liste");
  await toucher(page, '#navigation [data-onglet="/"]');
  await controlerSante(t, page, "Cours depuis Notes, sans leçon ouverte");
  t.verifier((await page.evaluate(() => location.hash.replace(/^#\/?$/, ""))) === "", "sans leçon ouverte, « Cours » ne mène pas à la liste");
});

test("2 · Navigation et transitions", "ouvrir une leçon, changer d'onglet, revenir à sa place", async (t) => {
  const page = await t.page({ hauteur: 600 });
  await aller(page, "/");
  await page.evaluate(() => window.scrollTo(0, 260));
  // La position de départ se lit au moment où l'on quitte la liste : pour toucher la leçon 9,
  // « toucher » fait défiler la page s'il le faut (depuis le grand titre du 2 décembre 2026, elle
  // est hors de l'écran à 260 px) ; lue avant, elle donnait un faux écart.
  await page.evaluate(() => addEventListener("click", () => (window.__departListe = window.scrollY), { capture: true, once: true }));
  await toucher(page, 'a.ligne-lecon[href="#/lecon/9"]');
  const avant = await page.evaluate(() => window.__departListe);
  await controlerSante(t, page, "ouverture de la leçon 9");
  t.verifier((await page.evaluate(() => location.hash)) === "#/lecon/9", "toucher la leçon 9 ne l'ouvre pas");
  t.verifier((await page.evaluate(() => window.scrollY)) < 5, "la leçon ne s'ouvre pas en haut de page");
  for (const onglet of ["versets", "questions", "lecture"]) {
    if (!(await page.locator(`#onglet-${onglet}`).count())) continue;
    await toucher(page, `#onglet-${onglet}`);
    await controlerSante(t, page, `onglet ${onglet} de la leçon`);
    t.verifier(await page.evaluate((o) => !document.getElementById(`panneau-${o}`).hidden, onglet), `le panneau « ${onglet} » ne s'affiche pas`);
    t.verifier((await page.locator('[role="tab"][aria-selected="true"]').count()) === 1, `après « ${onglet} », il n'y a pas exactement un onglet choisi`);
  }
  await toucher(page, ".bouton-retour");
  await controlerSante(t, page, "retour à l'accueil");
  t.verifier((await page.evaluate(() => location.hash.replace(/^#\/?$/, ""))) === "", "la flèche de retour ne ramène pas à l'accueil");
  const apres = await page.evaluate(() => window.scrollY);
  t.verifier(Math.abs(apres - avant) < 40, `au retour, la liste n'est pas à la même hauteur (${Math.round(avant)} px avant, ${Math.round(apres)} px après)`);
  const longueur = await page.evaluate(() => history.length);
  t.note(`historique : ${longueur} étape(s) après aller-retour avec trois changements d'onglet`);
});

test("2 · Navigation et transitions", "onglets d'une leçon : un seul retour ramène à la liste", async (t) => {
  const page = await t.page({ mouvement: false });
  await aller(page, "/");
  await toucher(page, 'a.ligne-lecon[href="#/lecon/1"]');
  await repos(page);
  await toucher(page, "#onglet-versets");
  await repos(page);
  await toucher(page, "#onglet-questions");
  await repos(page);
  await retour(page);
  await repos(page);
  t.verifier((await page.evaluate(() => location.hash.replace(/^#\/?$/, ""))) === "", `après deux changements d'onglet, un retour mène à ${await page.evaluate(() => location.hash)} au lieu de la liste`);
});

// Les fenêtres du bas : chacune s'ouvre, neutralise l'arrière-plan, et se ferme de quatre façons.
const FENETRES = [
  {
    nom: "Affichage (Aa)",
    depart: "/lecon/1",
    feuille: ".feuille:has(#reglages-titre)",
    ouvrir: (page) => toucher(page, "#ouvrir-reglages"),
    declencheur: "#ouvrir-reglages",
  },
  {
    nom: "Verset",
    depart: "/lecon/1",
    feuille: ".feuille:has(#feuille-titre)",
    ouvrir: (page) => toucher(page, "#panneau-lecture .ref"),
    declencheur: "#panneau-lecture .ref",
  },
  {
    nom: "Ouvrir avec (adresse de l'église)",
    depart: "/eglise",
    feuille: ".feuille:has(#itineraire-titre)",
    ouvrir: (page) => toucher(page, ".ligne-itineraire"),
    declencheur: ".ligne-itineraire",
  },
];
const FERMETURES = [
  ["le bouton de fermeture", (page, f) => toucher(page, `${f.feuille} .feuille__fermer`)],
  ["la touche Échap", (page) => page.keyboard.press("Escape")],
  ["un toucher sur le fond", (page) => page.touchscreen.tap(195, 30)],
  ["le retour en arrière", (page) => retour(page)],
];

for (const fenetre of FENETRES)
  for (const mouvement of [true, false])
    test("2 · Navigation et transitions", `fenêtre « ${fenetre.nom} »${mouvement ? "" : ", animations réduites"}`, async (t) => {
      const page = await t.page({ mouvement });
      await aller(page, "/");
      await aller(page, fenetre.depart);
      for (const [commentFermer, fermer] of FERMETURES) {
        const adresse = await page.evaluate(() => location.hash);
        await fenetre.ouvrir(page);
        const ouverte = await page
          .waitForFunction((s) => document.querySelector(s) && document.querySelector(s).classList.contains("feuille--ouverte"), fenetre.feuille, { timeout: 3000 })
          .then(() => true, () => false);
        if (!t.verifier(ouverte, `la fenêtre ne s'ouvre pas (avant fermeture par ${commentFermer})`)) return;
        await repos(page);
        const pendant = await page.evaluate((s) => {
          const feuille = document.querySelector(s);
          return {
            principal: document.getElementById("principal").inert,
            barre: document.getElementById("barre").inert,
            navigation: document.getElementById("navigation").inert || getComputedStyle(document.getElementById("navigation")).display === "none" || !document.body.classList.contains("avec-navigation"),
            fige: document.body.style.overflow === "hidden",
            focus: feuille.contains(document.activeElement),
            dialogue: Boolean(feuille.querySelector('[role="dialog"][aria-modal="true"]')),
          };
        }, fenetre.feuille);
        t.verifier(pendant.principal && pendant.barre, "fenêtre ouverte : le contenu derrière n'est pas neutralisé (inert)");
        t.verifier(pendant.navigation, "fenêtre ouverte : la barre du bas reste atteignable au clavier et au lecteur d'écran");
        t.verifier(pendant.fige, "fenêtre ouverte : la page derrière défile encore");
        t.verifier(pendant.focus, "fenêtre ouverte : le focus n'est pas dans la fenêtre");
        t.verifier(pendant.dialogue, "la fenêtre n'est pas annoncée comme une boîte de dialogue");
        if (commentFermer === "le bouton de fermeture") {
          const r = await inspecter(page);
          for (const m of [...r.cibles, ...r.soulignes, ...r.polices, ...r.roses, ...r.debordements, ...r.tronques]) t.defaut(`dans la fenêtre : ${m}`);
          // En tabulant, le focus reste dans la fenêtre. Entre le dernier et le premier élément,
          // il passe par la barre du navigateur (la page voit alors « body ») : c'est normal.
          const ailleurs = new Set();
          for (let i = 0; i < 12; i++) {
            await page.keyboard.press("Tab");
            const ou = await page.evaluate((s) => {
              const a = document.activeElement;
              if (!a || a === document.body || document.querySelector(s).contains(a)) return null;
              return `${a.tagName.toLowerCase()}${a.id ? "#" + a.id : ""} « ${(a.textContent || "").trim().slice(0, 24)} »`;
            }, fenetre.feuille);
            if (ou) ailleurs.add(ou);
          }
          t.verifier(ailleurs.size === 0, `en tabulant, le focus sort de la fenêtre ouverte vers : ${[...ailleurs].join(" ; ")}`);
        }
        await fermer(page, fenetre);
        const fermee = await page
          .waitForFunction((s) => document.querySelector(s).hidden, fenetre.feuille, { timeout: 3000 })
          .then(() => true, () => false);
        if (!t.verifier(fermee, `la fenêtre ne se ferme pas par ${commentFermer}`)) return;
        await controlerSante(t, page, `après fermeture par ${commentFermer}`);
        t.verifier((await page.evaluate(() => location.hash)) === adresse, `fermer par ${commentFermer} change d'écran (${adresse} → ${await page.evaluate(() => location.hash)})`);
        const focusRendu = await page.evaluate((s) => document.activeElement && document.activeElement.matches(s), fenetre.declencheur);
        t.verifier(focusRendu, `après fermeture par ${commentFermer}, le focus ne revient pas sur ce qui a ouvert la fenêtre`);
      }
      // Une fenêtre fermée ne doit pas laisser d'étape en trop : un retour quitte l'écran.
      await retour(page);
      await controlerSante(t, page, "retour après les quatre fermetures");
      const adresse = await page.evaluate(() => location.hash);
      t.verifier(!(await page.evaluate((s) => document.querySelector(s).classList.contains("feuille--ouverte"), fenetre.feuille)), "après les fermetures, un retour rouvre la fenêtre");
      t.verifier(adresse.replace(/^#\/?$/, "") === "", `après quatre ouvertures et fermetures, un seul retour devrait ramener à l'accueil ; il mène à ${adresse}`);
    });

test("2 · Navigation et transitions", "fenêtre restée ouverte au rechargement de la page", async (t) => {
  const page = await t.page();
  await aller(page, "/lecon/1");
  await toucher(page, "#ouvrir-reglages");
  await repos(page);
  await recharger(page);
  await controlerSante(t, page, "après rechargement, fenêtre Affichage ouverte");
  t.verifier((await page.locator("#panneau-lecture p").count()) > 3, "après rechargement avec une fenêtre ouverte, la leçon ne s'affiche plus");
  const ouverte = await page.evaluate(() => Boolean(document.querySelector(".feuille.feuille--ouverte")));
  t.note(`après rechargement, la fenêtre est ${ouverte ? "rouverte" : "fermée"}`);
  if (ouverte) {
    await page.keyboard.press("Escape");
    await controlerSante(t, page, "fermeture de la fenêtre rouverte au rechargement");
  }
});

if (LECON_AVEC_FIGURE)
  test("2 · Navigation et transitions", "agrandir une figure (loupe)", async (t) => {
    const page = await t.page();
    await aller(page, `/lecon/${LECON_AVEC_FIGURE.numero}`);
    if (!t.verifier((await page.locator(".figure__bouton").count()) > 0, "aucune figure à agrandir dans la leçon qui en contient")) return;
    for (const [commentFermer, fermer] of [["Échap", (p) => p.keyboard.press("Escape")], ["le retour en arrière", (p) => retour(p)], ["un toucher sur l'image", (p) => p.touchscreen.tap(195, 420)]]) {
      await toucher(page, ".figure__bouton");
      await pause(500);
      if (!t.verifier(await page.evaluate(() => !document.querySelector(".loupe").hidden), `la loupe ne s'ouvre pas (avant ${commentFermer})`)) return;
      const image = await page.evaluate(() => {
        const i = document.querySelector(".loupe img");
        return i ? { ok: i.complete && i.naturalWidth > 0, alt: i.alt } : null;
      });
      t.verifier(image && image.ok, "l'image agrandie ne se charge pas");
      t.verifier(image && image.alt.trim(), "l'image agrandie n'a pas de description");
      await fermer(page);
      await pause(700);
      t.verifier(await page.evaluate(() => document.querySelector(".loupe").hidden), `la loupe ne se ferme pas par ${commentFermer}`);
      await controlerSante(t, page, `loupe fermée par ${commentFermer}`);
    }
  });

// L'adresse de l'église propose Google Maps, Waze et Plans, dans cet ordre (choix de Sébastien,
// 8 décembre 2026), chacun par le lien que l'éditeur documente (fenetres/itineraire.js).
// « defautsCartes » juge une liste de liens ; le témoin lui soumet d'abord une liste abîmée.
function defautsCartes(liens, eglise) {
  const defauts = [];
  const attendus = [
    ["Google Maps", (u) => u.origin === "https://www.google.com" && u.pathname === "/maps/search/" && u.searchParams.get("api") === "1" && u.searchParams.get("query") === eglise.adresse],
    ["Waze", (u) => u.origin === "https://waze.com" && u.pathname === "/ul" && u.searchParams.get("ll") === eglise.coordonnees.join(",") && u.searchParams.get("navigate") === "yes"],
    ["Plans", (u) => u.origin === "https://maps.apple.com" && u.searchParams.get("q") === eglise.adresse],
  ];
  if (liens.length !== attendus.length) defauts.push(`${liens.length} application(s) proposée(s) au lieu de ${attendus.length}`);
  attendus.forEach(([nom, juste], i) => {
    const lien = liens[i];
    if (!lien) return;
    if (!lien.nom.startsWith(nom)) defauts.push(`en position ${i + 1} : « ${lien.nom} » au lieu de ${nom}`);
    else if (!juste(new URL(lien.href))) defauts.push(`lien de ${nom} inattendu : ${lien.href}`);
    if (lien.target !== "_blank" || !/noopener/.test(lien.rel)) defauts.push(`${nom} ne s'ouvre pas à part avec « noopener »`);
  });
  return defauts;
}

test("2 · Navigation et transitions", "adresse de l'église : Google Maps, Waze, Plans, dans cet ordre", async (t) => {
  const eglise = JSON.parse(fs.readFileSync(path.join(APP, "contenu", "fr", "eglise.json"), "utf8"))
    .blocs.flatMap((b) => b.lignes)
    .find((l) => l.type === "itineraire");
  if (!t.verifier(eglise, "contenu/fr/eglise.json n'a plus de ligne « itineraire »")) return;
  // Témoin : ordre inversé, Waze sans coordonnées, Plans sans « noopener ».
  const abime = [
    { nom: "Waze", href: "https://waze.com/ul?q=Toulouse", target: "_blank", rel: "noopener" },
    { nom: "Google Maps", href: "https://www.google.com/maps/search/?api=1&query=x", target: "_blank", rel: "noopener" },
    { nom: "Plans", href: "https://maps.apple.com/?q=x", target: "_blank", rel: "" },
  ];
  const vus = defautsCartes(abime, eglise).join(" | ");
  for (const mot of ["position 1", "noopener"]) t.verifier(vus.includes(mot), `le contrôle des liens ne repère pas le défaut posé exprès : ${mot}`);

  const page = await t.page({ mouvement: false });
  await aller(page, "/eglise");
  const bouton = await page.evaluate(() => {
    const b = document.querySelector(".ligne-itineraire");
    return b ? { balise: b.tagName, popup: b.getAttribute("aria-haspopup") } : null;
  });
  if (!t.verifier(bouton, "l'adresse de l'église n'est pas affichée")) return;
  t.verifier(bouton.balise === "BUTTON" && bouton.popup === "dialog", "l'adresse n'est pas un bouton annoncé comme ouvrant une fenêtre");
  await toucher(page, ".ligne-itineraire");
  await pause(500);
  const liens = await page.evaluate(() =>
    [...document.querySelectorAll(".feuille:has(#itineraire-titre) a")].map((a) => ({ nom: a.textContent.trim(), href: a.href, target: a.target, rel: a.rel }))
  );
  for (const d of defautsCartes(liens, eglise)) t.defaut(d);
  // Choisir une application referme la fenêtre : au retour dans le cours, elle n'est plus là.
  // Le lien n'est pas suivi pendant le test (aucune requête ne doit sortir).
  await page.evaluate(() => document.addEventListener("click", (e) => e.target.closest(".ligne-application") && e.preventDefault(), true));
  await toucher(page, ".ligne-application", { index: 1 });
  await pause(700);
  t.verifier(await page.evaluate(() => document.querySelector(".feuille:has(#itineraire-titre)").hidden), "choisir une application laisse la fenêtre ouverte");
  await controlerSante(t, page, "application choisie");
});

// Onglet Plus, « Partager le cours » : le QR code est dans la page, un toucher l'agrandit
// (loupe, fond blanc), et le bouton partage l'adresse qui ouvre l'invitation à installer.
test("2 · Navigation et transitions", "Plus : le QR code s'agrandit, le lien se partage", async (t) => {
  const page = await t.page();
  await aller(page, "/plus");
  const qr = await page.evaluate(() => {
    const i = document.querySelector('[data-reglage="agrandir-qr"] img');
    return i ? { ok: i.complete && i.naturalWidth > 0, fond: getComputedStyle(i).backgroundColor } : null;
  });
  if (!t.verifier(qr && qr.ok, "le QR code n'est pas affiché dans l'onglet Plus")) return;
  t.verifier(qr.fond === "rgb(255, 255, 255)", `le QR code n'a pas de fond blanc (${qr.fond})`);
  const lien = await page.evaluate(() => (document.querySelector("[data-partage]") || {}).dataset?.partage || "");
  t.verifier(/\?installer$/.test(lien), `le bouton ne partage pas l'adresse du cours (${lien || "absent"})`);
  for (const [commentFermer, fermer] of [["Échap", (p) => p.keyboard.press("Escape")], ["le retour en arrière", (p) => retour(p)], ["un toucher", (p) => p.touchscreen.tap(195, 420)]]) {
    await toucher(page, '[data-reglage="agrandir-qr"]');
    await pause(500);
    if (!t.verifier(await page.evaluate(() => !document.querySelector(".loupe").hidden), `le QR code ne s'agrandit pas (avant ${commentFermer})`)) return;
    t.verifier(await page.evaluate(() => document.querySelector(".loupe img").classList.contains("loupe__qr")), "le QR agrandi n'a pas son réglage net");
    await fermer(page);
    await pause(700);
    t.verifier(await page.evaluate(() => document.querySelector(".loupe").hidden), `le QR agrandi ne se ferme pas par ${commentFermer}`);
    await controlerSante(t, page, `QR agrandi fermé par ${commentFermer}`);
  }
  t.verifier((await page.evaluate(() => location.hash)) === "#/plus", "après l'agrandissement du QR, on n'est plus dans l'onglet Plus");
});

test("2 · Navigation et transitions", "gestes rapides : onglets du bas enchaînés", async (t) => {
  const page = await t.page();
  await aller(page, "/");
  for (let tour = 0; tour < 3; tour++)
    for (const onglet of ["/notes", "/eglise", "/plus", "/", "/plus", "/notes"]) {
      await page.locator(`#navigation [data-onglet="${onglet}"]`).tap();
      await pause(40);
    }
  await controlerSante(t, page, "après 18 changements d'onglet rapides");
  t.verifier((await page.evaluate(() => location.hash)) === "#/notes", `après la rafale, l'écran est ${await page.evaluate(() => location.hash)} au lieu de #/notes`);
  t.verifier((await page.locator("#principal h1").first().textContent()).trim() === "Notes", "après la rafale, l'écran affiché n'est pas celui de l'adresse");
});

test("2 · Navigation et transitions", "gestes rapides : leçon ouverte et quittée aussitôt", async (t) => {
  const page = await t.page();
  await aller(page, "/");
  for (const n of [1, 4, 7]) {
    await page.locator(`a.ligne-lecon[href="#/lecon/${n}"]`).tap();
    await pause(80);
    await retour(page);
    await pause(60);
  }
  await controlerSante(t, page, "après trois ouvertures de leçon annulées aussitôt");
  t.verifier((await page.locator('a.ligne-lecon[href^="#/lecon/"]').count()) === LECONS.length, `après les allers-retours rapides, l'accueil n'est pas affiché (${await page.evaluate(() => location.hash)})`);
  t.verifier((await page.locator(".ligne--touchee").count()) === 0, "une ligne reste « touchée » après le retour");
  // Puis une leçon ouverte normalement fonctionne encore.
  await toucher(page, 'a.ligne-lecon[href="#/lecon/2"]');
  await controlerSante(t, page, "leçon ouverte après la rafale");
  t.verifier((await page.locator("#panneau-lecture p").count()) > 3, "après la rafale, une leçon ne s'ouvre plus correctement");
});

test("2 · Navigation et transitions", "gestes rapides : fenêtre ouverte et fermée aussitôt, onglets de leçon", async (t) => {
  const page = await t.page();
  await aller(page, "/");
  await aller(page, "/lecon/1");
  for (let i = 0; i < 4; i++) {
    await page.locator("#ouvrir-reglages").tap();
    await pause(60);
    await page.keyboard.press("Escape");
    await pause(60);
  }
  await controlerSante(t, page, "après quatre ouvertures de fenêtre annulées aussitôt");
  for (let i = 0; i < 4; i++)
    for (const onglet of ["versets", "questions", "lecture"]) {
      await page.locator(`#onglet-${onglet}`).tap();
      await pause(40);
    }
  await controlerSante(t, page, "après douze changements d'onglet de leçon rapides");
  t.verifier(await page.evaluate(() => !document.getElementById("panneau-lecture").hidden), "après la rafale, le panneau affiché n'est pas « Lecture »");
  // Une fenêtre ouverte pendant un changement d'écran.
  await page.locator("#ouvrir-reglages").tap();
  await pause(50);
  await retour(page);
  await pause(50);
  await retour(page);
  await controlerSante(t, page, "fenêtre ouverte puis deux retours rapides");
  t.verifier((await page.locator('a.ligne-lecon[href^="#/lecon/"]').count()) === LECONS.length, `fenêtre ouverte puis deux retours rapides : l'accueil n'est pas affiché (${await page.evaluate(() => location.hash)})`);
});

test("2 · Navigation et transitions", "durées : les fenêtres et les écrans finissent à l'heure", async (t) => {
  const page = await t.page();
  await aller(page, "/lecon/1");
  const durees = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return { ouverture: parseFloat(s.getPropertyValue("--feuille-ouverture")), fermeture: parseFloat(s.getPropertyValue("--feuille-fermeture")), ecran: parseFloat(s.getPropertyValue("--ecran-entree")) };
  });
  const chrono = async (action, fin) => {
    const debut = Date.now();
    await action();
    await page.waitForFunction(fin, null, { timeout: 5000, polling: 20 }).catch(() => {});
    await repos(page);
    return Date.now() - debut;
  };
  const ouverture = await chrono(() => page.locator("#ouvrir-reglages").tap(), () => document.querySelector(".feuille--ouverte"));
  const fermeture = await chrono(() => page.keyboard.press("Escape"), () => !document.querySelector(".feuille:not([hidden])"));
  t.note(`Affichage : ouverture ${ouverture} ms (réglée à ${durees.ouverture} ms), fermeture ${fermeture} ms (réglée à ${durees.fermeture} ms), entrée d'écran réglée à ${durees.ecran} ms`);
  t.verifier(ouverture < durees.ouverture + 700, `l'ouverture d'une fenêtre dure ${ouverture} ms pour ${durees.ouverture} ms prévues`);
  t.verifier(fermeture < durees.fermeture + 700, `la fermeture d'une fenêtre dure ${fermeture} ms pour ${durees.fermeture} ms prévues`);
});

// De droite à gauche (arabe, persan : docs/plan-arabe.md). Aucune langue du cours ne s'écrit
// encore ainsi : le test déclare le français « rtl » dans la liste des langues qu'il sert à la
// page, sans toucher à l'application. Il vérifie ce que le navigateur ne retourne pas seul : le
// sens de la page, la bulle de la barre du bas, les flèches du clavier, le glisser pour retirer
// une note, le chevron de retour, l'écran qui arrive. Le contrôle verifier-sens.mjs garde la
// feuille de style ; ce test garde le comportement.
async function pageDeDroiteAGauche(t, { abimer = false } = {}) {
  const page = await t.page();
  await page.context().route("**/contenu/langues.json", async (route) => {
    const reponse = await route.fetch();
    const langues = await reponse.json();
    langues.find((l) => l.code === "fr").sens = "rtl";
    await route.fulfill({ response: reponse, json: langues });
  });
  // Le défaut posé exprès du témoin : la feuille de style ne suit plus le sens (--sens resté à 1).
  if (abimer) await page.context().addInitScript(() => document.addEventListener("DOMContentLoaded", () => document.head.insertAdjacentHTML("beforeend", "<style>:root[dir=rtl]{--sens:1 !important}</style>")));
  await aller(page, "/lecon/1");
  const note = await page.evaluate(() => {
    const bloc = document.querySelector("#panneau-lecture [data-bloc]");
    return { lecon: 1, bloc: bloc.dataset.bloc, debut: 0, fin: 12, texte: bloc.textContent.slice(0, 12), etiquette: "question", ecrit: "Note", cree: 1 };
  });
  await page.evaluate(([cle, n]) => localStorage.setItem(cle, JSON.stringify({ notes: { n1: n } })), [CLE, note]);
  await recharger(page);
  await repos(page);
  return page;
}

async function defautsDeDroiteAGauche(page) {
  const defauts = [];
  const dir = await page.evaluate(() => document.documentElement.dir);
  if (dir !== "rtl") return [`la page est en dir « ${dir} » au lieu de « rtl »`];
  // L'écran qui arrive vient de la gauche : à 40 % de son entrée, il est encore décalé à gauche.
  await aller(page, "/");
  await page.evaluate(() => (location.hash = "/lecon/1"));
  const decalage = await page.evaluate(
    () =>
      new Promise((ok) => {
        const essai = (n) => {
          const a = document.getAnimations().find((x) => x.animationName === "ecran-entre");
          if (!a && n < 60) return requestAnimationFrame(() => essai(n + 1));
          if (!a) return ok(null);
          a.pause();
          a.currentTime = a.effect.getComputedTiming().activeDuration * 0.4;
          requestAnimationFrame(() => ok(new DOMMatrix(getComputedStyle(a.effect.target).transform).m41));
        };
        essai(0);
      })
  );
  if (decalage === null) defauts.push("l'entrée de l'écran n'a pas été vue");
  else if (!(decalage < 0)) defauts.push(`l'écran qui arrive vient de la droite (décalage ${Math.round(decalage)} px à 40 %)`);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  await repos(page);
  // Le chevron de retour pointe vers la droite.
  const echelle = await page.evaluate(() => getComputedStyle(document.querySelector(".bouton-retour .icone")).scale);
  if (echelle !== "-1 1") defauts.push(`le chevron de retour n'est pas retourné (scale « ${echelle} »)`);
  // Flèche gauche : l'onglet suivant.
  await page.locator("#onglet-lecture").focus();
  await page.keyboard.press("ArrowLeft");
  await repos(page);
  const adresse = await page.evaluate(() => location.hash);
  if (!adresse.endsWith("/versets")) defauts.push(`la flèche gauche mène à ${adresse} au lieu de l'onglet suivant (Versets)`);
  // La bulle de la barre du bas est sous l'onglet ouvert.
  await aller(page, "/notes");
  const bulle = await page.evaluate(() => {
    const b = document.querySelector(".navigation__bulle").getBoundingClientRect();
    const o = document.querySelector('.navigation [aria-current="page"]').getBoundingClientRect();
    return Math.abs(b.left + b.width / 2 - (o.left + o.width / 2));
  });
  if (bulle > 2) defauts.push(`la bulle de la barre du bas est à ${Math.round(bulle)} px de l'onglet ouvert`);
  // Glisser vers la droite ouvre la ligne ; « Retirer » est à gauche, la ligne décalée à droite.
  await aller(page, "/notes/1/question");
  const ligne = await page.locator(".ligne-note-cadre a.ligne-note").first().boundingBox();
  if (!ligne) return [...defauts, "aucune ligne de note à glisser"];
  const cdp = await page.context().newCDPSession(page);
  const y = ligne.y + ligne.height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: ligne.x + 40, y }] });
  for (let k = 1; k <= 10; k++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: ligne.x + 40 + 12 * k, y }] });
    await pause(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await repos(page);
  const ouverte = await page.evaluate(() => {
    const cadre = document.querySelector(".ligne-note-cadre");
    const retirer = cadre.querySelector(".ligne-note__retirer").getBoundingClientRect();
    const l = cadre.querySelector(".ligne-note");
    return { ouverte: cadre.classList.contains("ligne-note-cadre--ouverte"), x: new DOMMatrix(getComputedStyle(l).transform).m41, retirer: retirer.left + retirer.width / 2, cadre: cadre.getBoundingClientRect().left + cadre.getBoundingClientRect().width / 2 };
  });
  if (!ouverte.ouverte) defauts.push("glisser une note vers la droite ne l'ouvre pas");
  else {
    if (!(ouverte.x > 0)) defauts.push(`la ligne ouverte est décalée de ${Math.round(ouverte.x)} px au lieu de glisser vers la droite`);
    if (!(ouverte.retirer < ouverte.cadre)) defauts.push("« Retirer » n'est pas à gauche de la ligne");
  }
  return defauts;
}

test("2 · Navigation et transitions", "de droite à gauche : sens de la page, flèches, bulle, glisser, transition", async (t) => {
  // Témoin d'abord : la même vérification sur une page dont la feuille de style ignore le sens.
  const temoin = await defautsDeDroiteAGauche(await pageDeDroiteAGauche(t, { abimer: true }));
  if (!t.verifier(temoin.length > 0, "témoin : une feuille de style qui ignore le sens n'est pas repérée")) return;
  t.note(`Témoin repéré : ${temoin[0]}`);
  for (const d of await defautsDeDroiteAGauche(await pageDeDroiteAGauche(t))) t.defaut(d);
});
