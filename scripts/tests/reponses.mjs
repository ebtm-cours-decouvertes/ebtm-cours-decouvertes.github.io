// Famille 3 : réponses, versets, réglages, choix de la langue, deux copies ouvertes.
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import fs from "node:fs";
import path from "node:path";
import { APP, BASE, CLE, ETAT_REMPLI, INDEX, NOMBRE_DE_LANGUES, abimerModule, aller, controlerSante, etatEnregistre, inspecter, pause, recharger, repos, retour, test, toucher } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Famille 3 — réponses, progression, réglages
// ---------------------------------------------------------------------------

test("3 · Réponses et réglages", "une réponse saisie est gardée (pause, changement d'écran, rechargement)", async (t) => {
  const page = await t.page({ mouvement: false });
  await aller(page, "/lecon/1/questions");
  const champ = page.locator("#question-1-2");
  await champ.fill("Dieu crée, l’homme se rebelle.\nDeuxième ligne avec « guillemets » & <chevrons>.");
  await pause(1500);
  t.verifier(((await etatEnregistre(page)).reponses[1] || {})[2] === "Dieu crée, l’homme se rebelle.\nDeuxième ligne avec « guillemets » & <chevrons>.", "la réponse n'est pas enregistrée après une pause dans la frappe");
  await recharger(page);
  await repos(page);
  t.verifier((await page.locator("#question-1-2").inputValue()) === "Dieu crée, l’homme se rebelle.\nDeuxième ligne avec « guillemets » & <chevrons>.", "la réponse n'est plus là, ou a changé, après rechargement");
  t.verifier((await page.locator("#onglet-questions .onglet__compte").textContent()).trim().startsWith("1"), "le compteur de l'onglet Questions n'affiche pas 1 réponse");

  // Tapée puis écran quitté aussitôt : rien ne doit se perdre.
  await page.locator("#question-1-3").fill("Écrit juste avant de partir");
  await page.evaluate(() => (location.hash = "/"));
  await repos(page);
  t.verifier(((await etatEnregistre(page)).reponses[1] || {})[3] === "Écrit juste avant de partir", "une réponse tapée juste avant de changer d'écran est perdue");

  // Tapée puis page rechargée aussitôt.
  await aller(page, "/lecon/1/questions");
  await page.locator("#question-1-4").fill("Écrit juste avant de recharger");
  await recharger(page);
  await repos(page);
  t.verifier(((await etatEnregistre(page)).reponses[1] || {})[4] === "Écrit juste avant de recharger", "une réponse tapée juste avant de recharger ou de fermer la page est perdue");

  // Vidée : elle disparaît de l'enregistrement.
  await page.locator("#question-1-3").fill("");
  await pause(1500);
  t.verifier(!("3" in ((await etatEnregistre(page)).reponses[1] || {})), "une réponse vidée reste enregistrée");
});

test("3 · Réponses et réglages", "la zone d'écriture grandit avec le texte", async (t) => {
  const page = await t.page({ mouvement: false });
  await aller(page, "/lecon/1/questions");
  const champ = page.locator("#question-1-2");
  const avant = await champ.evaluate((e) => e.getBoundingClientRect().height);
  await champ.fill(Array.from({ length: 14 }, (_, i) => `Ligne ${i + 1} de ma réponse, assez longue pour passer à la ligne sur un téléphone.`).join("\n"));
  await pause(300);
  const m = await champ.evaluate((e) => ({ hauteur: e.getBoundingClientRect().height, cache: e.scrollHeight - e.clientHeight, poignee: getComputedStyle(e).resize }));
  t.verifier(m.hauteur > avant + 100, `la zone ne grandit pas (${Math.round(avant)} px puis ${Math.round(m.hauteur)} px)`);
  t.verifier(m.cache <= 2, `une partie de la réponse est cachée dans la zone (${m.cache} px à faire défiler)`);
  t.verifier(m.poignee === "none", "la poignée de redimensionnement est revenue");
  await recharger(page);
  await repos(page);
  const apres = await page.locator("#question-1-2").evaluate((e) => e.scrollHeight - e.clientHeight);
  t.verifier(apres <= 2, `après rechargement, la longue réponse est coupée (${apres} px cachés)`);
});

test("3 · Réponses et réglages", "case « Je sais les réciter » et leçon terminée", async (t) => {
  const page = await t.page({ mouvement: false });
  await aller(page, "/lecon/1/questions");
  const caseRecitation = page.locator('input[data-recitation="1"]');
  if (await caseRecitation.count()) {
    await toucher(page, "label.case");
    t.verifier(await caseRecitation.isChecked(), "toucher le libellé ne coche pas la case");
    t.verifier((await etatEnregistre(page)).recitations[1] === true, "la case cochée n'est pas enregistrée");
    await recharger(page);
    await repos(page);
    t.verifier(await page.locator('input[data-recitation="1"]').isChecked(), "la case n'est plus cochée après rechargement");
    await page.locator('input[data-recitation="1"]').focus();
    await page.keyboard.press("Space");
    t.verifier(!(await page.locator('input[data-recitation="1"]').isChecked()), "la barre d'espace ne décoche pas la case");
  }
  // La fin de leçon est une case « J'ai terminé cette leçon » (7 décembre 2026).
  await toucher(page, "#fin-lecon label.case");
  await repos(page);
  t.verifier((await etatEnregistre(page)).terminees[1] === true, "cocher « J'ai terminé cette leçon » n'enregistre rien");
  t.verifier(await page.locator('#fin-lecon input[data-action="basculer-terminee"]').isChecked(), "la case de fin de leçon ne se coche pas");
  t.verifier(await page.evaluate(() => document.getElementById("fin-lecon").contains(document.activeElement)), "après avoir coché la fin de leçon, le focus est perdu");
  const r = await inspecter(page);
  for (const m of [...r.fleches, ...r.soulignes, ...r.cibles]) t.defaut(`fin de leçon : ${m}`);
  await recharger(page);
  await repos(page);
  t.verifier(await page.locator('#fin-lecon input[data-action="basculer-terminee"]').isChecked(), "la leçon n'est plus cochée terminée après rechargement");
  await aller(page, "/");
  t.verifier((await page.locator('a.ligne-lecon--terminee[href="#/lecon/1"]').count()) === 1, "l'accueil ne montre pas la leçon 1 « Terminée »");
  await aller(page, "/lecon/1/questions");
  await toucher(page, "#fin-lecon label.case");
  await repos(page);
  t.verifier(!(await etatEnregistre(page)).terminees[1], "décocher la fin de leçon ne retire pas la marque");
  // La fin de lecture mène aux versets.
  await aller(page, "/lecon/1");
  if (await page.locator(".lecture__fin a.bouton-principal").count()) {
    await toucher(page, ".lecture__fin a.bouton-principal");
    await repos(page);
    t.verifier(await page.evaluate(() => !document.getElementById("panneau-versets").hidden), "« S'entraîner aux versets » n'ouvre pas l'onglet Versets");
  } else t.defaut("pas de bouton « S'entraîner aux versets » en fin de lecture de la leçon 1");
});

test("3 · Réponses et réglages", "versets : texte complet, premières lettres, caché", async (t) => {
  const page = await t.page();
  await aller(page, "/lecon/1/versets");
  const carte = page.locator(".verset-carte").first();
  const complet = (await carte.locator(".verset-carte__texte").textContent()).trim();
  for (const mode of ["lettres", "cache", "complet"]) {
    await toucher(page, carte.locator(`[data-mode="${mode}"]`));
    await repos(page);
    t.verifier((await carte.locator(`[data-mode="${mode}"]`).getAttribute("aria-pressed")) === "true", `le mode « ${mode} » n'est pas marqué comme choisi`);
    const texte = (await carte.locator(".verset-carte__texte").textContent()).trim();
    if (mode === "complet") t.verifier(texte === complet, "revenir à « Texte complet » ne rend pas le verset entier");
    else if (mode === "lettres") t.verifier(texte !== complet && texte.length > 5, "« Premières lettres » montre encore le verset entier");
    else {
      const cache = await carte.locator(".verset-carte__texte").evaluate((e) => ({ couleur: getComputedStyle(e).color, muet: e.getAttribute("aria-hidden") }));
      t.verifier(/, 0\)$/.test(cache.couleur) || cache.couleur === "transparent", `« Caché » laisse le verset lisible (couleur ${cache.couleur})`);
      t.verifier(cache.muet === "true", "« Caché » laisse le verset lisible par un lecteur d'écran");
    }
  }
  await controlerSante(t, page, "après les trois modes");
});

test("3 · Réponses et réglages", "taille du texte et apparence, gardées après rechargement", async (t) => {
  const page = await t.page({ mouvement: false, sombre: true });
  await aller(page, "/plus");
  const echelle = () => page.evaluate(() => parseFloat(document.documentElement.style.getPropertyValue("--echelle")) || 1);
  for (let i = 0; i < 4; i++) if (await page.locator('#principal [data-reglage="plus"]').isEnabled()) await toucher(page, '#principal [data-reglage="plus"]');
  t.verifier((await echelle()) === 1.3, `au maximum, la taille du texte vaut ${await echelle()} au lieu de 1,3`);
  t.verifier(!(await page.locator('#principal [data-reglage="plus"]').isEnabled()), "au maximum, le bouton A+ reste actif");
  const r = await inspecter(page);
  for (const m of [...r.debordements, ...r.tronques]) t.defaut(`Plus, texte au maximum : ${m}`);
  for (let i = 0; i < 5; i++) if (await page.locator('#principal [data-reglage="moins"]').isEnabled()) await toucher(page, '#principal [data-reglage="moins"]');
  t.verifier((await echelle()) === 0.9, `au minimum, la taille du texte vaut ${await echelle()} au lieu de 0,9`);
  await recharger(page);
  await repos(page);
  t.verifier((await echelle()) === 0.9, "la taille du texte est oubliée après rechargement");

  const apparence = () => page.evaluate(() => document.documentElement.dataset.apparence || "clair");
  await toucher(page, '#principal [data-apparence="sombre"]');
  t.verifier((await apparence()) === "sombre", "« Sombre » ne passe pas l'application en sombre");
  await toucher(page, '#principal [data-apparence="systeme"]');
  t.verifier((await apparence()) === "sombre", "« Système » ne suit pas le téléphone réglé en sombre");
  await page.emulateMedia({ colorScheme: "light" });
  await pause(200);
  t.verifier((await apparence()) === "clair", "« Système » ne suit pas le téléphone quand il repasse en clair");
  await toucher(page, '#principal [data-apparence="clair"]');
  await page.emulateMedia({ colorScheme: "dark" });
  await recharger(page);
  await repos(page);
  t.verifier((await apparence()) === "clair", "le choix « Clair » est oublié après rechargement sur un téléphone en sombre");
  t.verifier((await page.locator('#principal [data-apparence][aria-pressed="true"]').count()) === 1, "il n'y a pas exactement une apparence marquée comme choisie");
});

// Défaut trouvé par l'agent de test le 26 novembre 2026 : le texte agrandi allongeait la page,
// et l'on se retrouvait trois paragraphes plus haut.
test("3 · Réponses et réglages", "changer la taille du texte en lisant : le passage lu reste en place", async (t) => {
  for (const lecon of [4, 7]) {
    const page = await t.page();
    await aller(page, "/");
    await aller(page, `/lecon/${lecon}`);
    await page.evaluate(() => window.scrollTo(0, 2500));
    await pause(600);
    // Le passage qu'on lit : le premier paragraphe sous la barre du haut. On suit ensuite ce
    // paragraphe-là (la barre change de hauteur quand ses onglets reviennent : la mesurer
    // fausserait le relevé).
    const repere = await page.evaluate(() => {
      const barre = document.getElementById("barre").getBoundingClientRect().bottom;
      const bloc = [...document.querySelectorAll("#panneau-lecture [data-bloc]")].find((b) => b.getBoundingClientRect().bottom > barre + 8);
      return { adresse: bloc.dataset.bloc, debut: bloc.textContent.trim().slice(0, 30) };
    });
    const place = () =>
      page.evaluate((adresse) => {
        const bloc = [...document.querySelectorAll("#panneau-lecture [data-bloc]")].find((b) => b.dataset.bloc === adresse);
        const r = bloc.getBoundingClientRect();
        return { haut: Math.round(r.top), bas: Math.round(r.bottom), ecran: window.innerHeight };
      }, repere.adresse);
    const avant = await place();
    await toucher(page, "#ouvrir-reglages");
    await repos(page);
    for (const sens of ["plus", "plus", "moins", "moins", "moins"]) {
      await page.locator(`.feuille--ouverte [data-reglage="${sens}"]`).tap();
      await pause(200);
      const pendant = await place();
      t.verifier(Math.abs(pendant.haut - avant.haut) <= 3, `leçon ${lecon}, après « ${sens === "plus" ? "A+" : "A−"} » : le passage lu (« ${repere.debut}… ») a bougé de ${pendant.haut - avant.haut} px`);
    }
    await page.keyboard.press("Escape");
    await controlerSante(t, page, `leçon ${lecon}, fenêtre Affichage refermée`);
    const apres = await place();
    t.verifier(Math.abs(apres.haut - avant.haut) <= 3, `leçon ${lecon} : à la fermeture de la fenêtre, le passage lu a bougé de ${apres.haut - avant.haut} px`);
    // La place gardée pour la reprise suit : on quitte, on revient, le passage est à l'écran.
    await retour(page);
    await repos(page);
    await toucher(page, `a.ligne-lecon[href="#/lecon/${lecon}"]`);
    await controlerSante(t, page, `leçon ${lecon} rouverte`);
    const reprise = await place();
    t.verifier(reprise.bas > 0 && reprise.haut < reprise.ecran, `leçon ${lecon} : à la reprise, le passage lu n'est pas à l'écran (haut à ${reprise.haut} px pour un écran de ${reprise.ecran} px)`);
  }
});

test("3 · Réponses et réglages", "changer la taille du texte dans Plus : le bouton reste sous le doigt", async (t) => {
  const page = await t.page({ hauteur: 600 });
  await aller(page, "/plus");
  const position = () => page.locator('#principal [data-reglage="plus"]').evaluate((b) => Math.round(b.getBoundingClientRect().top));
  // Le bouton d'abord à l'écran, comme le lecteur l'y amène : s'il était sous le bas d'un écran
  // de 600 px (ce fut le cas avec la liste des six langues), le toucher ferait défiler la page.
  await page.locator('#principal [data-reglage="plus"]').scrollIntoViewIfNeeded();
  await pause(200);
  const avant = await position();
  for (let i = 0; i < 2; i++) {
    await toucher(page, '#principal [data-reglage="plus"]');
    await pause(200);
    t.verifier(Math.abs((await position()) - avant) <= 3, `après A+, le bouton a bougé de ${(await position()) - avant} px sous le doigt`);
  }
  await controlerSante(t, page, "taille changée dans Plus");
});

// Le choix de la langue, dans Plus, est une ligne qui se déplie (modèle « Disclosure » du W3C) :
// repliée, ses langues sont hors d'atteinte ; un toucher ou Entrée l'ouvre et la referme ; une
// langue choisie recharge l'application dans cette langue.
test("3 · Réponses et réglages", "choix de la langue dans Plus : la ligne se déplie, se replie, et change la langue", async (t) => {
  const page = await t.page();
  await aller(page, "/plus");
  const tete = '#principal [data-reglage="langues"]';
  const lire = () =>
    page.evaluate(() => {
      const bouton = document.querySelector('#principal [data-reglage="langues"]');
      const corps = document.getElementById(bouton.getAttribute("aria-controls"));
      return {
        ouverte: bouton.getAttribute("aria-expanded"),
        inerte: corps.inert,
        hauteur: Math.round(corps.getBoundingClientRect().height),
        langues: corps.querySelectorAll("[data-langue]").length,
      };
    });
  const decrire = (e) => `aria-expanded ${e.ouverte}, inert ${e.inerte}, ${e.hauteur} px`;
  let e = await lire();
  t.verifier(e.ouverte === "false" && e.inerte && e.hauteur === 0, `au départ, la liste des langues n'est pas repliée (${decrire(e)})`);
  t.verifier(e.langues === NOMBRE_DE_LANGUES - 1, `la liste propose ${e.langues} langue(s) au lieu des ${NOMBRE_DE_LANGUES - 1} autres`);
  await toucher(page, tete);
  await pause(700);
  e = await lire();
  if (!t.verifier(e.ouverte === "true" && !e.inerte && e.hauteur > 200, `après un toucher, la liste ne se déplie pas (${decrire(e)})`)) return;
  // Chaque langue porte aussi son nom dans la langue de l'écran, entre parenthèses (« Українська
  // (ukrainien) », recommandation du W3C, choisie par Sébastien le 11 décembre 2026), marqué dans
  // cette langue pour que le lecteur d'écran la lise avec la bonne voix.
  const traductions = await page.evaluate(() =>
    [...document.querySelectorAll("#principal [data-langue]")].map((b) => {
      const p = b.querySelector(".choix-langue__traduction");
      return { code: b.dataset.langue, texte: p ? p.textContent : "", lang: p ? p.getAttribute("lang") : null };
    })
  );
  const pageLang = await page.evaluate(() => document.documentElement.lang);
  for (const x of traductions)
    t.verifier(/^\(.+\)$/.test(x.texte) && x.lang === pageLang, `« ${x.code} » n'a pas son nom traduit entre parenthèses, dans la langue de la page (« ${x.texte} », lang ${x.lang})`);
  // Les autres langues, classées par leur nom dans leur langue, dans le même ordre quelle que soit
  // la langue de l'écran : alphabet latin, puis cyrillique (Sébastien, 11 décembre 2026).
  const noms = await page.evaluate(() => [...document.querySelectorAll("#principal [data-langue] > .ligne-lecon__titre")].map((s) => s.firstChild.textContent.trim()));
  const classes = [...noms].sort(new Intl.Collator("en").compare);
  t.verifier(noms.join() === classes.join(), `les langues ne sont pas classées par leur nom : ${noms.join(", ")}`);
  t.verifier(traductions.some((x) => x.code === "uk" && x.texte === "(ukrainien)"), `l'ukrainien ne se lit pas « (ukrainien) » en français (${JSON.stringify(traductions.find((x) => x.code === "uk"))})`);
  await page.locator(tete).focus();
  await page.keyboard.press("Enter");
  await pause(700);
  e = await lire();
  t.verifier(e.ouverte === "false" && e.inerte && e.hauteur === 0, `Entrée ne replie pas la liste (${decrire(e)})`);
  await toucher(page, tete);
  await pause(700);
  await Promise.all([page.waitForEvent("load"), toucher(page, '#principal [data-langue="en"]')]);
  await page.waitForFunction(() => document.getElementById("principal") && document.getElementById("principal").children.length > 0);
  await repos(page);
  const apres = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    nom: (document.querySelector("#langue-courante") || {}).textContent,
  }));
  t.verifier(apres.lang.startsWith("en") && apres.nom === "English", `après avoir choisi English, la page est en « ${apres.lang} » et la ligne dit « ${apres.nom} »`);
  t.verifier((await etatEnregistre(page)).langue === "en", "la langue choisie n'est pas enregistrée");
  await controlerSante(t, page, "langue changée dans Plus");
});

test("3 · Réponses et réglages", "effacer toutes mes réponses : annuler, puis confirmer", async (t) => {
  const page = await t.page({ mouvement: false, etat: { ...ETAT_REMPLI, apparence: "sombre", taillePolice: 1 } });
  await aller(page, "/plus");
  await toucher(page, '[data-effacer="demander"]');
  t.verifier((await page.locator('[data-effacer="confirmer"]').count()) === 1, "« Effacer » ne demande pas de confirmation");
  t.verifier(Object.keys((await etatEnregistre(page)).reponses).length > 0, "les réponses sont effacées avant la confirmation");
  await toucher(page, '[data-effacer="annuler"]');
  t.verifier((await page.locator('[data-effacer="demander"]').count()) === 1 && Object.keys((await etatEnregistre(page)).reponses).length > 0, "« Annuler » n'annule pas l'effacement");
  await toucher(page, '[data-effacer="demander"]');
  await toucher(page, '[data-effacer="confirmer"]');
  await repos(page);
  const etat = await etatEnregistre(page);
  const reste = etat && etat !== "illisible" ? ["reponses", "recitations", "terminees", "notes"].filter((c) => etat[c] && Object.keys(etat[c]).length) : [];
  t.verifier(reste.length === 0, `après confirmation, il reste des données : ${reste.join(", ")}`);
  t.note(`après effacement, réglages gardés : apparence « ${etat && etat.apparence} », taille ${etat && etat.taillePolice}`);
  await aller(page, "/");
  t.verifier((await page.locator(".ligne-lecon__etat").count()) === 0, "après effacement, l'accueil montre encore des leçons commencées ou terminées");
});

test("3 · Réponses et réglages", "deux copies ouvertes : aucune n'efface le travail de l'autre", async (t) => {
  const a = await t.page({ mouvement: false });
  await aller(a, "/lecon/1/questions");
  const b = await a.context().newPage();
  b.__base = BASE;
  t.suivre(b);
  await aller(b, "/lecon/1/questions");
  await a.locator("#question-1-2").fill("Écrit dans la copie A");
  await pause(1400);
  await b.locator("#question-1-3").fill("Écrit dans la copie B");
  await pause(1400);
  await a.locator("#question-1-4").fill("Encore dans la copie A");
  await pause(1400);
  const reponses = (await etatEnregistre(a)).reponses[1] || {};
  t.verifier(reponses[2] === "Écrit dans la copie A" && reponses[3] === "Écrit dans la copie B" && reponses[4] === "Encore dans la copie A", `une copie a effacé le travail de l'autre : ${JSON.stringify(reponses)}`);
});

// Une leçon sans versets à apprendre ni questions n'a pas d'onglets (la leçon 10) : la case
// « J'ai terminé » y est posée après le texte. Elle était prise pour un bloc à côté de l'article,
// et la place lue n'était plus retenue (audit du 16 décembre 2026).
const lireLecon = (langue, fichier) => JSON.parse(fs.readFileSync(path.join(APP, "contenu", langue, "lecons", fichier), "utf8"));
const LECON_SANS_ONGLETS = INDEX.lecons.find((l) => {
  const lecon = lireLecon("fr", l.fichier);
  return !lecon.versets_a_apprendre.length && !lecon.questions.length;
});

const blocLu = (page) =>
  page.evaluate(() => {
    const barre = document.getElementById("barre").getBoundingClientRect().bottom;
    const bloc = [...document.querySelectorAll("#panneau-lecture [data-bloc]")].find((b) => b.getBoundingClientRect().bottom > barre + 8);
    return bloc ? bloc.dataset.bloc : null;
  });

async function defautsDeLaPlaceLue(t, numero, { abimer = false } = {}) {
  const page = await t.page({ mouvement: false });
  // Le défaut posé exprès du témoin : le code d'avant, qui ne regardait pas dans l'article.
  const pose = abimer ? await abimerModule(page, "interface/lecture.js", /^ *if \(article\) return .*$/m, "") : () => true;
  await aller(page, `/lecon/${numero}`);
  if (!pose()) return { page, pose: false, defauts: [] };
  const defauts = [];
  await page.evaluate(() => window.scrollTo(0, Math.round(document.body.scrollHeight / 2)));
  // La place s'enregistre un peu après l'arrêt du défilement (mesuré en ligne : entre 1 et 2 s
  // quand le téléphone est occupé). On l'attend, quatre secondes au plus, plutôt qu'un délai fixe.
  await page
    .waitForFunction(([cle, lecture]) => typeof ((JSON.parse(localStorage.getItem(cle) || "{}").lectures || {})[lecture]) === "number", [CLE, `${numero}/lecture`], { timeout: 4000 })
    .catch(() => {});
  const lu = await blocLu(page);
  const retenue = (((await etatEnregistre(page)) || {}).lectures || {})[`${numero}/lecture`];
  if (typeof retenue !== "number") defauts.push(`au milieu de la leçon ${numero}, aucune place de lecture n'est retenue`);
  await recharger(page);
  await repos(page);
  await pause(300);
  const retrouve = await blocLu(page);
  if (!lu || retrouve !== lu) defauts.push(`leçon ${numero} rouverte : on lit le bloc « ${retrouve} » au lieu de « ${lu} »`);
  return { page, pose: true, defauts, lu };
}

test("3 · Réponses et réglages", "leçon sans versets ni questions : la place lue est retenue, la taille du texte la garde", async (t) => {
  if (!LECON_SANS_ONGLETS) {
    t.nonTeste = "toutes les leçons ont des versets à apprendre ou des questions";
    return;
  }
  const numero = LECON_SANS_ONGLETS.numero;
  // Témoin d'abord : la même vérification sur l'ancien code.
  const temoin = await defautsDeLaPlaceLue(t, numero, { abimer: true });
  if (!t.verifier(temoin.pose, "témoin impossible à poser : la ligne visée dans interface/lecture.js a changé")) return;
  if (!t.verifier(temoin.defauts.length > 0, "témoin : une place de lecture qui n'est pas retenue n'est pas repérée")) return;
  t.note(`Témoin repéré : ${temoin.defauts[0]}`);

  const { page, defauts, lu } = await defautsDeLaPlaceLue(t, numero);
  for (const d of defauts) t.defaut(d);
  // Changer la taille du texte : le passage lu reste en place.
  const haut = () => page.evaluate((adresse) => Math.round([...document.querySelectorAll("#panneau-lecture [data-bloc]")].find((b) => b.dataset.bloc === adresse).getBoundingClientRect().top), lu);
  const avant = await haut();
  await toucher(page, "#ouvrir-reglages");
  await repos(page);
  for (const sens of ["plus", "moins"]) {
    await page.locator(`.feuille--ouverte [data-reglage="${sens}"]`).tap();
    await pause(200);
    const pendant = await haut();
    t.verifier(Math.abs(pendant - avant) <= 3, `leçon ${numero}, après « ${sens === "plus" ? "A+" : "A−"} » : le passage lu a bougé de ${pendant - avant} px`);
  }
  await page.keyboard.press("Escape");
  await controlerSante(t, page, `leçon ${numero}, fenêtre Affichage refermée`);
  // Sans onglets, la lecture ne porte pas le nom d'un onglet qui n'existe pas.
  const orphelins = await page.evaluate(() =>
    [...document.querySelectorAll("#principal [aria-labelledby]")].flatMap((e) =>
      e
        .getAttribute("aria-labelledby")
        .split(/\s+/)
        .filter((id) => id && !document.getElementById(id))
        .map((id) => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""} → ${id}`)
    )
  );
  t.verifier(orphelins.length === 0, `nom donné par un élément qui n'existe pas : ${orphelins.join(", ")}`);
});

// « Premières lettres » dans les écritures où des signes s'attachent aux lettres (voyelles brèves
// de l'arabe) ou les lient sans se voir (U+200C en persan) : ces signes coupaient les mots, et
// « منزلًا » laissait trois signes au lieu d'un (audit du 16 décembre 2026). Les langues et les
// leçons concernées sont lues dans le contenu : une langue ajoutée y entre d'elle-même.
const SIGNES_ATTACHES = /[\p{M}‌‍]/u;
const LANGUES_A_SIGNES = JSON.parse(fs.readFileSync(path.join(APP, "contenu", "langues.json"), "utf8"))
  .map(({ code }) => {
    const index = JSON.parse(fs.readFileSync(path.join(APP, "contenu", code, "index.json"), "utf8"));
    const lecons = index.lecons.filter((l) => lireLecon(code, l.fichier).versets_a_apprendre.some((v) => SIGNES_ATTACHES.test(v.texte))).map((l) => l.numero);
    return { code, lecons };
  })
  .filter((l) => l.lecons.length);

async function defautsDesPremieresLettres(t, { abimer = false } = {}) {
  const defauts = [];
  let pose = true;
  let versets = 0;
  for (const { code, lecons } of LANGUES_A_SIGNES) {
    const page = await t.page({ mouvement: false, etat: { langue: code } });
    // Le défaut posé exprès du témoin : un mot qui ne compte plus ses signes attachés.
    const estPose = abimer ? await abimerModule(page, "outils/html.js", "\\\\p{M}\\\\u200c\\\\u200d", "") : () => true;
    for (const numero of abimer ? lecons.slice(0, 1) : lecons) {
      await aller(page, `/lecon/${numero}/versets`);
      const lang = await page.evaluate(() => document.documentElement.lang);
      if (!lang.startsWith(code)) defauts.push(`la page est en « ${lang} » au lieu de « ${code} »`);
      const cartes = await page.evaluate(() =>
        [...document.querySelectorAll(".verset-carte")].map((carte) => {
          carte.querySelector('[data-mode="lettres"]').click();
          return { reference: carte.querySelector(".verset-carte__reference").textContent.trim(), lettres: carte.querySelector(".verset-carte__texte").textContent.trim() };
        })
      );
      versets += cartes.length;
      for (const c of cartes)
        if (SIGNES_ATTACHES.test(c.lettres) || /[\p{L}\p{N}]{2}/u.test(c.lettres)) defauts.push(`${code}, leçon ${numero}, ${c.reference} : plus d'une lettre par mot (« ${c.lettres.slice(0, 40)} »)`);
    }
    if (!estPose()) pose = false;
  }
  return { defauts, pose, versets };
}

test("3 · Réponses et réglages", "premières lettres : une seule lettre par mot dans les écritures à signes attachés", async (t) => {
  if (!LANGUES_A_SIGNES.length) {
    t.nonTeste = "aucune langue du cours n'a de verset à apprendre portant des signes attachés";
    return;
  }
  // Témoin d'abord : la même vérification avec des mots qui ne comptent plus leurs signes.
  const temoin = await defautsDesPremieresLettres(t, { abimer: true });
  if (!t.verifier(temoin.pose, "témoin impossible à poser : la définition du mot a changé dans outils/html.js")) return;
  if (!t.verifier(temoin.defauts.length > 0, "témoin : des mots coupés à leurs signes attachés ne sont pas repérés")) return;
  t.note(`Témoin repéré : ${temoin.defauts[0]}`);
  const { defauts, versets } = await defautsDesPremieresLettres(t);
  for (const d of defauts) t.defaut(d);
  t.note(`${versets} versets vérifiés (${LANGUES_A_SIGNES.map((l) => l.code).join(", ")})`);
});
