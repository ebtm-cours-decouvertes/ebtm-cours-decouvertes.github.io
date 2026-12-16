// Famille 1 : le parcours de tous les écrans, et les arrivées particulières (ordinateur, Safari).
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import { ETAT_REMPLI, LANGUE, LECONS, abimerModule, aller, etatSain, inspecter, pause, recharger, repos, test, toucher, tousLesEcrans } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Famille 1 — parcours de tous les écrans
// ---------------------------------------------------------------------------

const CONFIGURATIONS = [
  { nom: "grand téléphone, clair, texte normal", largeur: 390, sombre: false, taille: 0 },
  { nom: "petit téléphone, clair, plus grand texte", largeur: 320, sombre: false, taille: 2 },
  { nom: "grand téléphone, sombre, texte normal", largeur: 390, sombre: true, taille: 0 },
  { nom: "petit téléphone, sombre, plus grand texte", largeur: 320, sombre: true, taille: 2 },
];

for (const config of CONFIGURATIONS)
  test("1 · Parcours de A à Z", `tous les écrans — ${config.nom}`, async (t) => {
    const page = await t.page({
      largeur: config.largeur,
      hauteur: config.largeur === 320 ? 568 : 844,
      mouvement: false,
      etat: { ...ETAT_REMPLI, taillePolice: config.taille, apparence: config.sombre ? "sombre" : "clair" },
    });
    const releves = new Map(); // message → écrans
    const relever = (message, ecran) => releves.set(message, [...(releves.get(message) || []), ecran]);
    for (const ecran of tousLesEcrans()) {
      const avant = t.journal.length;
      // Avec --langue, un parcours resté en français ne prouverait rien.
      if (LANGUE && ecran === "/") {
        await aller(page, ecran);
        const lang = await page.evaluate(() => document.documentElement.lang);
        if (!t.verifier(lang.startsWith(LANGUE), `la page est en « ${lang} » au lieu de « ${LANGUE} »`)) return;
      }
      if (!(await aller(page, ecran))) relever("l'écran ne se stabilise pas (4 s)", ecran);
      for (const probleme of await etatSain(page)) relever(probleme, ecran);
      const r = await inspecter(page);
      for (const famille of ["debordements", "tronques", "images"]) for (const m of r[famille]) relever(m, ecran);
      // Ces règles se vérifient une fois : inutile de les répéter quatre fois dans le rapport.
      if (config === CONFIGURATIONS[0]) {
        for (const famille of ["cibles", "soulignes", "fleches", "polices", "traits", "roses", "poignees"]) for (const m of r[famille]) relever(m, ecran);
        if (r.h1 !== 1) relever(`${r.h1} titre(s) principal(aux) (h1) au lieu d'un seul`, ecran);
      }
      for (const m of t.journal.splice(avant)) relever(m, ecran);
    }
    for (const [message, ecrans] of releves) {
      const ou = ecrans.length > 4 ? `${ecrans.slice(0, 4).join(", ")}… (${ecrans.length} écrans)` : ecrans.join(", ");
      t.defaut(`${message} — ${ou}`);
    }
    t.note(`${tousLesEcrans().length} écrans parcourus`);
  });

test("1 · Parcours de A à Z", "adresse inconnue ou abîmée", async (t) => {
  const page = await t.page({ mouvement: false });
  for (const chemin of ["/lecon/99", "/lecon/abc", "/documents/inconnu", "/nimporte/quoi", "/notes/99", "/notes/1/inconnu", "/lecon/1/inconnu"]) {
    await aller(page, chemin);
    const vide = await page.evaluate(() => !document.getElementById("principal").textContent.trim());
    t.verifier(!vide, `écran vide à l'adresse ${chemin}`);
    const fige = await page.evaluate(() => document.body.style.overflow === "hidden" || document.getElementById("principal").inert);
    t.verifier(!fige, `page figée à l'adresse ${chemin}`);
  }
  t.journal.length = 0; // un fichier introuvable est attendu ici ; seule compte la tenue de l'écran
  await aller(page, "/");
  t.verifier((await page.locator('a.ligne-lecon[href^="#/lecon/"]').count()) === LECONS.length, "après une adresse inconnue, l'accueil ne montre plus toutes les leçons");
});

test("1 · Parcours de A à Z", "sur un ordinateur : écran d'orientation puis poursuite", async (t) => {
  const page = await t.page({ tactile: false, installee: false, largeur: 1280, hauteur: 800, mouvement: false });
  await aller(page, "/");
  t.verifier((await page.locator(".orientation").count()) === 1, "l'écran « ce cours s'utilise sur téléphone » n'apparaît pas sur ordinateur");
  await toucher(page, '[data-ordinateur="continuer"]');
  await repos(page);
  t.verifier((await page.locator('a.ligne-lecon[href^="#/lecon/"]').count()) === LECONS.length, "« Continuer sur cet écran » ne mène pas à la liste des leçons");
  await recharger(page);
  await repos(page);
  t.verifier((await page.locator(".orientation").count()) === 0, "le choix de continuer sur ordinateur est oublié après rechargement");
});

test("1 · Parcours de A à Z", "dans Safari, pas encore installée : invitation à installer", async (t) => {
  const page = await t.page({ installee: false, mouvement: false });
  await aller(page, "/");
  if (!t.verifier((await page.locator("#invite-installation").count()) === 1, "l'invitation à installer n'apparaît pas dans Safari d'iPhone")) return;
  const r = await inspecter(page);
  for (const m of [...r.cibles, ...r.soulignes, ...r.roses, ...r.debordements]) t.defaut(`invitation : ${m}`);
  await toucher(page, '#invite-installation [data-invite="plus-tard"]');
  await repos(page);
  t.verifier((await page.locator("#invite-installation").count()) === 0, "« Plus tard » ne retire pas l'invitation");
  await recharger(page);
  await repos(page);
  t.verifier((await page.locator("#invite-installation").count()) === 0, "l'invitation refusée revient après rechargement");
});

// L'accueil ne bouge pas sous le doigt (audit du 16 décembre 2026). Ce qu'on peut dire de
// l'installation n'est parfois connu que 1,5 seconde après l'ouverture : l'accueil était alors
// redessiné en entier, et la page ramenée en haut sous le doigt de qui descendait déjà vers sa
// leçon. L'invitation se pose maintenant seule, et jamais au-dessus de ce qu'on lit.
const UA_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const LECON_DU_MILIEU = LECONS[Math.floor(LECONS.length / 2)];

// Ouvre l'accueil, descend aussitôt dans la liste, et relève la place d'une ligne avant et après
// le délai laissé à l'invitation.
async function accueilEnDescendant(t, options, { abimer = false } = {}) {
  const page = await t.page({ mouvement: false, ...options });
  // Le défaut posé exprès du témoin : le code d'avant, qui redessinait l'accueil.
  const pose = abimer ? await abimerModule(page, "installation.js", "if (!installationDifferee) mettreInviteAJour();", 'if (!installationDifferee) afficherChemin("/");') : () => true;
  await page.goto(`${page.__base}#/`, { waitUntil: "load" });
  await page.waitForFunction((n) => document.querySelectorAll('a.ligne-lecon[href^="#/lecon/"]').length === n, LECONS.length, { timeout: 8000 });
  const lire = () =>
    page.evaluate(
      (n) => ({
        defilement: Math.round(window.scrollY),
        ligne: Math.round(document.querySelector(`a.ligne-lecon[href="#/lecon/${n}"]`).getBoundingClientRect().top),
        invite: Boolean(document.getElementById("invite-installation")),
      }),
      LECON_DU_MILIEU
    );
  await page.evaluate(() => window.scrollTo(0, 400));
  const avant = await lire();
  await pause(2300);
  return { page, avant, apres: await lire(), pose: pose() };
}

test("1 · Parcours de A à Z", "accueil : rien ne bouge sous le doigt après l'ouverture, l'invitation attend", async (t) => {
  // 12 px de marge : l'arrivée des polices déplace la liste de quelques pixels.
  const bouge = (r) => r.apres.defilement < r.avant.defilement - 12 || Math.abs(r.apres.ligne - r.avant.ligne) > 12;
  const decrire = (r) => `défilement ${r.avant.defilement} → ${r.apres.defilement} px, ligne de la leçon ${LECON_DU_MILIEU} ${r.avant.ligne} → ${r.apres.ligne} px`;

  // Témoin d'abord : la même mesure sur l'ancien code.
  const temoin = await accueilEnDescendant(t, {}, { abimer: true });
  if (!t.verifier(temoin.pose, "témoin impossible à poser : la ligne visée dans installation.js a changé")) return;
  if (!t.verifier(bouge(temoin), `témoin : un accueil redessiné après l'ouverture n'est pas repéré (${decrire(temoin)})`)) return;
  t.note(`Témoin repéré : ${decrire(temoin)}`);

  // L'application installée sur iPhone : le cas de presque tous les participants.
  const installee = await accueilEnDescendant(t, {});
  t.verifier(!bouge(installee), `application installée : la page bouge après l'ouverture (${decrire(installee)})`);

  // Un navigateur d'Android, pas encore installée : l'invitation générale n'est connue qu'après coup.
  const android = await accueilEnDescendant(t, { installee: false, agent: UA_ANDROID });
  t.verifier(!bouge(android), `navigateur d'Android : la page bouge après l'ouverture (${decrire(android)})`);
  t.verifier(!android.apres.invite, "navigateur d'Android : l'invitation s'insère au-dessus de la liste pendant qu'on la lit");
  await aller(android.page, "/lecon/1");
  await aller(android.page, "/");
  t.verifier((await android.page.locator("#invite-installation").count()) === 1, "navigateur d'Android : au retour d'une leçon, l'invitation n'est pas en tête de l'accueil");

  // Sans défiler : l'invitation prend sa place d'elle-même, juste avant la liste des leçons.
  const page = await t.page({ mouvement: false, installee: false, agent: UA_ANDROID });
  await aller(page, "/");
  await pause(1800);
  const place = await page.evaluate(() => {
    const invite = document.getElementById("invite-installation");
    return { presente: Boolean(invite), avantLaListe: Boolean(invite && invite.nextElementSibling && invite.nextElementSibling.matches(".liste-lignes")), titres: document.querySelectorAll("#principal h1").length };
  });
  t.verifier(place.presente, "navigateur d'Android, sans défiler : l'invitation à installer n'apparaît pas");
  t.verifier(!place.presente || place.avantLaListe, "l'invitation n'est pas posée juste avant la liste des leçons");
  t.verifier(place.titres === 1, `l'accueil a ${place.titres} titres principaux après l'arrivée de l'invitation`);
  for (const probleme of await etatSain(page)) t.defaut(`après l'arrivée de l'invitation : ${probleme}`);
});
