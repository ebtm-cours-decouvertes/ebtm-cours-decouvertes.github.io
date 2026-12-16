// Famille 7 : l'application installée, sans réseau, et pendant une mise à jour.
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import { BASE_HORS_LIGNE, INDEX, LECONS, aller, pause, recharger, repos, test, toucher, tousLesEcrans } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Famille 7 — hors connexion (comme en ligne : avec la copie du service worker)
// ---------------------------------------------------------------------------

test("7 · Hors connexion", "l'application installée s'ouvre et se parcourt sans réseau", async (t) => {
  const page = await t.page({ mouvement: false, base: BASE_HORS_LIGNE });
  await page.goto(`${BASE_HORS_LIGNE}#/`, { waitUntil: "load" }).catch((e) => (t.nonTeste = `adresse locale spéciale inaccessible (${e.message.split("\n")[0]})`));
  if (t.nonTeste) return;
  const actif = await page
    .evaluate(async () => {
      if (!("serviceWorker" in navigator)) return "absent";
      const pret = await Promise.race([navigator.serviceWorker.ready.then(() => "ok"), new Promise((r) => setTimeout(() => r("delai"), 10000))]);
      return pret;
    })
    .catch((e) => `erreur : ${e.message}`);
  if (actif !== "ok") {
    t.nonTeste = `la copie hors connexion ne s'installe pas dans ce navigateur de test (${actif})`;
    return;
  }
  // Laisse la copie se remplir, puis recharge pour que la page soit servie par elle.
  let fichiers = 0;
  for (let i = 0; i < 40; i++) {
    const n = await page.evaluate(async () => {
      let total = 0;
      for (const cle of await caches.keys()) total += (await (await caches.open(cle)).keys()).length;
      return total;
    });
    if (n > 0 && n === fichiers) break;
    fichiers = n;
    await pause(300);
  }
  t.note(`${fichiers} fichiers dans la copie hors connexion`);
  await recharger(page);
  await repos(page);
  const pilote = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));
  t.verifier(pilote, "après rechargement, la page n'est pas servie par la copie hors connexion");
  // Pendant une mise à jour, la page de la version d'avant le rangement par langue reste ouverte
  // et demande ses fichiers aux anciennes adresses (contenu/lecons/…) : la copie hors connexion
  // doit les servir depuis le français (défaut publié le 4 décembre 2026, version 2026-12-04-5).
  // Le serveur de test répond la page d'accueil à une adresse inconnue : on vérifie le contenu.
  const anciennes = await page.evaluate(async (fichier) => {
    const lire = async (a) => {
      const r = await fetch(a);
      const texte = await r.text();
      try {
        return { statut: r.status, json: JSON.parse(texte) };
      } catch {
        return { statut: r.status, debut: texte.slice(0, 30) };
      }
    };
    const lecon = await lire(`contenu/lecons/${fichier}`);
    const index = await lire("contenu/index.json");
    const textes = await lire("contenu/interface.json");
    return {
      lecon: Boolean(lecon.json && lecon.json.sections),
      index: Boolean(index.json && index.json.lecons),
      textes: Boolean(textes.json && textes.json.application),
      detail: [lecon, index, textes].map((x) => `${x.statut} ${x.json ? Object.keys(x.json).slice(0, 2).join(",") : x.debut}`).join(" | "),
    };
  }, INDEX.lecons[0].fichier);
  t.verifier(
    anciennes.lecon && anciennes.index && anciennes.textes,
    `une page de l'ancienne version ouverte pendant la mise à jour ne trouverait pas ses fichiers (anciennes adresses : ${JSON.stringify(anciennes)})`
  );
  await page.context().setOffline(true);
  t.journal.length = 0;
  await recharger(page).catch((e) => t.defaut(`sans réseau, l'application ne se recharge pas (${e.message.split("\n")[0]})`));
  await repos(page);
  t.verifier((await page.locator('a.ligne-lecon[href^="#/lecon/"]').count()) === LECONS.length, "sans réseau, l'accueil ne montre pas les leçons");
  const manquants = [];
  for (const ecran of tousLesEcrans()) {
    await aller(page, ecran).catch(() => {});
    const m = await page.evaluate(() => ({
      erreur: Boolean(document.querySelector("#principal .message--erreur")),
      vide: !document.getElementById("principal").textContent.trim(),
      images: [...document.querySelectorAll("#principal img")].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute("src")),
    }));
    if (m.erreur || m.vide) manquants.push(ecran);
    for (const image of m.images) t.defaut(`sans réseau, image absente à l'écran ${ecran} : ${image}`);
  }
  t.verifier(manquants.length === 0, `sans réseau, écrans qui ne s'affichent pas : ${manquants.join(", ")}`);
  const polices = await page.evaluate(() => ({ bricolage: document.fonts.check('600 20px "Bricolage Grotesque"'), inter: document.fonts.check('400 16px "Inter Tight"') }));
  t.verifier(polices.bricolage && polices.inter, `sans réseau, police manquante (Bricolage : ${polices.bricolage}, Inter Tight : ${polices.inter})`);
  // Une référence biblique se lit sans réseau.
  await aller(page, "/lecon/1");
  await toucher(page, "#panneau-lecture .ref");
  await repos(page);
  t.verifier(await page.evaluate(() => (document.querySelector(".feuille--ouverte .feuille__corps") || { textContent: "" }).textContent.trim().length > 30), "sans réseau, le texte d'une référence biblique ne s'affiche pas");
  const echecs = t.journal.filter((m) => /requête échouée|réponse [45]/.test(m));
  t.journal.length = 0;
  for (const e of [...new Set(echecs)].slice(0, 8)) t.defaut(`sans réseau : ${e}`);
});
