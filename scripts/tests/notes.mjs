// Famille 4 : « Mes notes », et les enregistrements abîmés.
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import fs from "node:fs";
import path from "node:path";
import { APP, CLE, LECONS, abimerModule, aller, controlerSante, etatEnregistre, inspecter, pause, recharger, repos, retour, test, toucher } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Famille 4 — notes
// ---------------------------------------------------------------------------

// Sélectionne « mot » dans le premier paragraphe de la lecture qui le contient, comme au doigt.
async function selectionner(page, mot, { rang = 0 } = {}) {
  const trouve = await page.evaluate(
    ([mot, rang]) => {
      const blocs = [...document.querySelectorAll("#panneau-lecture [data-bloc]")];
      let vu = 0;
      for (const bloc of blocs) {
        const marcheur = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
        for (let noeud = marcheur.nextNode(); noeud; noeud = marcheur.nextNode()) {
          const i = noeud.data.indexOf(mot);
          if (i < 0 || noeud.parentElement.closest(".hors-texte, .visuellement-cache")) continue;
          if (vu++ < rang) continue;
          bloc.scrollIntoView({ block: "center" });
          const plage = document.createRange();
          plage.setStart(noeud, i);
          plage.setEnd(noeud, i + mot.length);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(plage);
          return bloc.dataset.bloc;
        }
      }
      return null;
    },
    [mot, rang]
  );
  if (!trouve) return null;
  await page.waitForFunction(() => !document.querySelector(".barre-notes").hidden, null, { timeout: 2500 }).catch(() => {});
  return trouve;
}

export async function noter(page, mot, type, options) {
  const bloc = await selectionner(page, mot, options);
  if (!bloc) return { erreur: `passage « ${mot} » introuvable dans la leçon` };
  if (await page.evaluate(() => document.querySelector(".barre-notes").hidden)) return { erreur: `la barre des types de note n'apparaît pas après la sélection de « ${mot} »` };
  await page.locator(`.barre-notes [data-etiquette="${type}"]`).tap();
  await pause(250);
  return { bloc };
}

// Touche un passage coloré au milieu de son texte. Playwright viserait son premier enfant, le
// libellé réservé aux lecteurs d'écran, qui n'est pas à l'écran.
async function toucherPassage(page, rang = 0) {
  const point = await page.evaluate((rang) => {
    const marque = document.querySelectorAll("mark.note-passage")[rang];
    marque.scrollIntoView({ block: "center" });
    const b = marque.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  }, rang);
  await pause(250);
  await page.touchscreen.tap(point.x, point.y);
}

const notesEnregistrees = async (page) => Object.entries(((await etatEnregistre(page)) || {}).notes || {}).map(([id, n]) => ({ id, ...n }));
export const fermerNoteOuverte = async (page) => {
  await page.locator(".feuille--note .feuille__ok").tap();
  await page.waitForFunction(() => document.querySelector(".feuille--note").hidden, null, { timeout: 3000 }).catch(() => {});
  await repos(page);
};

test("4 · Notes", "noter un passage sans écrire, puis annuler", async (t) => {
  const page = await t.page();
  await aller(page, "/lecon/1");
  const r = await noter(page, "geôlier", "comprends");
  if (!t.verifier(!r.erreur, r.erreur)) return;
  let notes = await notesEnregistrees(page);
  t.verifier(notes.length === 1 && notes[0].texte === "geôlier" && notes[0].etiquette === "comprends", `la note n'est pas enregistrée comme prévu : ${JSON.stringify(notes)}`);
  t.verifier((await page.locator("mark.note-passage").count()) === 1, "le passage noté n'est pas coloré");
  t.verifier(await page.evaluate(() => document.querySelector(".annonce").classList.contains("annonce--visible")), "le message « Noté » n'apparaît pas");
  t.verifier(await page.evaluate(() => window.getSelection().isCollapsed), "la sélection reste après avoir noté");
  const inspection = await inspecter(page);
  await page.locator(".annonce__bouton").tap();
  await pause(400);
  notes = await notesEnregistrees(page);
  t.verifier((await page.locator("mark.note-passage").count()) === 0, "« Annuler » ne retire pas la couleur du passage");
  t.note(`après « Annuler », l'enregistrement garde ${notes.length} note(s) : ${JSON.stringify(notes.map((n) => Object.keys(n).filter((c) => !["lecon", "bloc", "debut", "fin", "texte", "etiquette", "ecrit", "cree", "id"].includes(c))))}`);
  for (const m of inspection.debordements) t.defaut(`avec le message « Noté » : ${m}`);
  await controlerSante(t, page, "après noter puis annuler");
});

test("4 · Notes", "noter et écrire, rouvrir, changer de type, retirer puis récupérer", async (t) => {
  const page = await t.page();
  await aller(page, "/lecon/1");
  const r = await noter(page, "geôlier", "question");
  if (!t.verifier(!r.erreur, r.erreur)) return;
  const ouverte = await page.waitForFunction(() => document.querySelector(".feuille--note").classList.contains("feuille--ouverte"), null, { timeout: 3000 }).then(() => true, () => false);
  if (!t.verifier(ouverte, "la fenêtre de la note ne s'ouvre pas pour écrire")) return;
  await repos(page);
  t.verifier(await page.evaluate(() => document.activeElement && document.activeElement.id === "note-ecrit"), "à l'ouverture, le curseur n'est pas dans la zone d'écriture");
  t.verifier((await page.locator(".feuille--note .note-fenetre__passage").textContent()).includes("geôlier"), "la fenêtre ne rappelle pas le passage noté");
  t.verifier(await page.evaluate(() => document.querySelector(".note-fenetre__voir").hidden), "dans la leçon, la fenêtre propose « Voir dans la leçon »");
  const inspection = await inspecter(page);
  for (const m of [...inspection.cibles, ...inspection.soulignes, ...inspection.roses, ...inspection.debordements, ...inspection.poignees, ...inspection.polices]) t.defaut(`fenêtre d'une note : ${m}`);
  const texte = "Pourquoi était-il troublé ?\nDeuxième ligne.";
  await page.locator("#note-ecrit").fill(texte);
  await fermerNoteOuverte(page);
  let notes = await notesEnregistrees(page);
  t.verifier(notes.length === 1 && notes[0].ecrit === texte, `ce qui est écrit n'est pas enregistré à la fermeture : ${JSON.stringify(notes.map((n) => n.ecrit))}`);
  await controlerSante(t, page, "note écrite et fermée");

  await recharger(page);
  await repos(page);
  if (!t.verifier((await page.locator("mark.note-passage").count()) === 1, "après rechargement, le passage n'est plus coloré")) return;
  await toucherPassage(page);
  const rouverte = await page.waitForFunction(() => document.querySelector(".feuille--note").classList.contains("feuille--ouverte"), null, { timeout: 3000 }).then(() => true, () => false);
  if (!t.verifier(rouverte, "toucher un passage coloré ne rouvre pas sa note")) return;
  await repos(page);
  t.verifier((await page.locator("#note-ecrit").inputValue()) === texte, "la note rouverte ne montre pas ce qui avait été écrit");

  // Le type se change par le titre, qui s'ouvre en menu (7 décembre 2026).
  await page.locator(".feuille--note .note-type").tap();
  await pause(700);
  await page.locator('.note-menu__ligne[data-type="prier"]').tap();
  await pause(700);
  notes = await notesEnregistrees(page);
  t.verifier(notes[0].etiquette === "prier", "changer de type dans la fenêtre n'est pas enregistré");
  t.verifier((await page.locator(".note-type__nom").textContent()).trim() === "Pour prier", "le titre de la fenêtre ne suit pas le nouveau type");
  t.verifier((await page.locator(".note-type").getAttribute("aria-expanded")) === "false", "le menu du type reste ouvert après un choix");
  const autres = await page.$$eval(".note-menu__ligne", (l) => l.map((x) => x.dataset.type));
  t.verifier(autres.length === 5 && !autres.includes("prier"), `le menu ne propose pas les cinq autres types : ${autres.join(", ")}`);

  // Retirer : confirmation, annulation, puis retrait.
  await page.locator('.feuille--note [data-retirer="demander"]').tap();
  t.verifier((await page.locator('[data-retirer="confirmer"]').count()) === 1, "« Retirer cette note » ne demande pas de confirmation");
  await page.locator('[data-retirer="annuler"]').tap();
  t.verifier((await page.locator('.feuille--note [data-retirer="demander"]').count()) === 1, "« Annuler » ne revient pas au bouton « Retirer cette note »");
  await page.locator('.feuille--note [data-retirer="demander"]').tap();
  await page.locator('[data-retirer="confirmer"]').tap();
  await page.waitForFunction(() => document.querySelector(".feuille--note").hidden, null, { timeout: 3000 }).catch(() => {});
  await controlerSante(t, page, "note retirée");
  t.verifier((await page.locator("mark.note-passage").count()) === 0, "la note retirée laisse le passage coloré");

  // Récemment supprimées : elle s'y trouve et se récupère.
  await aller(page, "/notes/supprimees");
  if (t.verifier((await page.locator("[data-recuperer-note]").count()) === 1, "la note retirée n'apparaît pas dans les notes récemment supprimées")) {
    const liste = await inspecter(page);
    for (const m of [...liste.cibles, ...liste.debordements]) t.defaut(`notes supprimées : ${m}`);
    await page.locator("[data-recuperer-note]").tap();
    await repos(page);
    await aller(page, "/lecon/1");
    t.verifier((await page.locator("mark.note-passage").count()) === 1, "la note récupérée ne recolore pas son passage");
    notes = await notesEnregistrees(page);
    t.verifier(notes.some((n) => n.ecrit === texte), "la note récupérée a perdu ce qui était écrit");
  }
});

// « Tout supprimer » dans « Récemment supprimées » (27 novembre 2026) : en deux temps ; « Annuler »
// ne touche à rien ; confirmer efface les notes supprimées, et elles seules.
test("4 · Notes", "« Tout supprimer » vide les notes récemment supprimées, et elles seules", async (t) => {
  const page = await t.page();
  await aller(page, "/lecon/1");
  for (const [mot, type] of [["geôlier", "comprends"], ["responsables", "encourage"], ["importante", "comprends"]]) {
    const r = await noter(page, mot, type);
    if (!t.verifier(!r.erreur, r.erreur)) return;
    await pause(300);
  }
  // Deux notes passent dans la corbeille, la troisième reste active.
  await page.evaluate(() => {
    const etat = JSON.parse(localStorage.getItem("cours-decouvertes"));
    const ids = Object.keys(etat.notes);
    etat.notes[ids[0]].retiree = Date.now() - 1000;
    etat.notes[ids[1]].retiree = Date.now() - 2000;
    localStorage.setItem("cours-decouvertes", JSON.stringify(etat));
  });
  await recharger(page);
  await repos(page);
  await aller(page, "/notes/supprimees");
  const compter = async () => {
    const notes = await notesEnregistrees(page);
    return { retirees: notes.filter((n) => n.retiree).length, actives: notes.filter((n) => !n.retiree).length };
  };
  // L'écran se construit après le rechargement : on attend ses cartes avant de mesurer.
  await page.waitForSelector("[data-recuperer-note]", { timeout: 3000 }).catch(() => {});
  // Témoin : avant tout effacement, le contrôle voit bien les deux notes supprimées.
  const avant = await compter();
  if (!t.verifier(avant.retirees === 2 && avant.actives === 1, `le contrôle ne voit pas l'état posé exprès (${JSON.stringify(avant)})`)) return;
  if (!t.verifier((await page.locator('[data-vider="demander"]').count()) === 1, `« Tout supprimer » n'apparaît pas sous les notes supprimées (écran : ${await page.evaluate(() => location.hash + " · " + document.querySelector("#principal").innerText.slice(0, 200).replace(/\s+/g, " "))})`)) return;
  await page.locator('[data-vider="demander"]').tap();
  t.verifier((await page.locator('[data-vider="confirmer"]').count()) === 1, "« Tout supprimer » ne demande pas de confirmation");
  t.verifier((await page.locator("#confirmation-question").textContent()).includes("ces 2 notes"), "la confirmation ne dit pas combien de notes seront supprimées");
  await page.locator('[data-vider="annuler"]').tap();
  t.verifier((await page.locator('[data-vider="demander"]').count()) === 1, "« Annuler » ne revient pas au bouton « Tout supprimer »");
  t.verifier((await compter()).retirees === 2, "« Annuler » a supprimé des notes");
  await page.locator('[data-vider="demander"]').tap();
  await page.locator('[data-vider="confirmer"]').tap();
  await repos(page);
  const apres = await compter();
  t.verifier(apres.retirees === 0, `${apres.retirees} note(s) supprimée(s) restent après « Oui, supprimer »`);
  t.verifier(apres.actives === 1, `« Tout supprimer » a aussi effacé des notes actives (${apres.actives} restante(s) sur 1)`);
  t.verifier((await page.locator("[data-recuperer-note]").count()) === 0, "la page montre encore des notes à récupérer");
  t.verifier((await page.locator('[data-vider="demander"]').count()) === 0, "« Tout supprimer » reste affiché sur une corbeille vide");
  await controlerSante(t, page, "corbeille vidée");
  await aller(page, "/notes");
  t.verifier((await page.locator('a[href="#/notes/supprimees"]').count()) === 0, "l'onglet Notes propose encore « Récemment supprimées » une fois la corbeille vide");
});

// Les trois actions qui effacent en deux temps (« Effacer toutes mes réponses », « Retirer cette
// note », « Tout supprimer ») : la question posée, le focus passe à « Annuler » ; « Annuler »
// le rend au bouton du début. Sans cela, le clavier et le lecteur d'écran repartent du haut de
// la page. Ajouté le 27 novembre 2026 avant de réunir leur code (nettoyage) ; témoin : une copie
// où l'une d'elles ne déplace plus le focus doit être repérée.
test("4 · Notes", "confirmations en deux temps : le focus va à « Annuler », puis revient", async (t) => {
  const page = await t.page();
  const focusSur = (selecteur) => page.evaluate((s) => Boolean(document.activeElement && document.activeElement.matches(s)), selecteur);
  const essayer = async (nom, attribut, avant) => {
    if (avant) await avant();
    const demander = `[data-${attribut}="demander"]`;
    if (!t.verifier((await page.locator(demander).count()) === 1, `${nom} : bouton introuvable`)) return;
    await page.locator(demander).tap();
    t.verifier(await focusSur(`[data-${attribut}="annuler"]`), `${nom} : la question posée, le focus n'est pas sur « Annuler »`);
    await page.locator(`[data-${attribut}="annuler"]`).tap();
    t.verifier(await focusSur(demander), `${nom} : après « Annuler », le focus n'est pas revenu sur le bouton`);
  };
  await aller(page, "/plus");
  await essayer("« Effacer toutes mes réponses »", "effacer");
  await aller(page, "/lecon/1");
  const r = await noter(page, "geôlier", "question");
  if (!t.verifier(!r.erreur, r.erreur)) return;
  await page.waitForFunction(() => document.querySelector(".feuille--note").classList.contains("feuille--ouverte"), null, { timeout: 3000 }).catch(() => {});
  await repos(page);
  await essayer("« Retirer cette note »", "retirer");
  await fermerNoteOuverte(page);
  await page.evaluate(() => {
    const etat = JSON.parse(localStorage.getItem("cours-decouvertes"));
    for (const id of Object.keys(etat.notes)) etat.notes[id].retiree = Date.now() - 1000;
    localStorage.setItem("cours-decouvertes", JSON.stringify(etat));
  });
  await recharger(page);
  await repos(page);
  await aller(page, "/notes/supprimees");
  await page.waitForSelector('[data-vider="demander"]', { timeout: 3000 }).catch(() => {});
  await essayer("« Tout supprimer »", "vider");
  await controlerSante(t, page, "confirmations annulées");
});

// Le menu du titre de la fenêtre d'une note (7 décembre 2026) : il naît du titre, son rond tombe
// sur celui du titre ; au clavier, flèche bas l'ouvre sur le premier type, Échap le referme seul
// et rend le focus au titre ; la question avant de retirer dit les 30 jours. Témoin : le menu
// décalé exprès de 6 px doit être repéré par la mesure.
test("4 · Notes", "le menu du titre : aligné sur le titre, clavier, Échap", async (t) => {
  const page = await t.page();
  await aller(page, "/lecon/1");
  const r = await noter(page, "geôlier", "question");
  if (!t.verifier(!r.erreur, r.erreur)) return;
  await page.waitForFunction(() => document.querySelector(".feuille--note").classList.contains("feuille--ouverte"), null, { timeout: 3000 }).catch(() => {});
  await repos(page);
  const ecart = () =>
    page.evaluate(() => {
      const a = document.querySelector(".note-type .pastille").getBoundingClientRect();
      const b = document.querySelector(".note-menu__tete .pastille").getBoundingClientRect();
      return Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top));
    });
  await page.locator(".feuille--note .note-type").tap();
  await pause(800);
  const menu = page.locator(".note-menu");
  t.verifier(await menu.evaluate((m) => getComputedStyle(m).visibility === "visible" && m.offsetHeight > 200), "le menu du titre ne s'ouvre pas en grand");
  // Témoin : le menu décalé exprès.
  await menu.evaluate((m) => (m.style.marginLeft = "6px"));
  t.verifier((await ecart()) > 3, "la mesure ne repère pas un menu décalé exprès");
  await menu.evaluate((m) => (m.style.marginLeft = ""));
  const mesure = await ecart();
  t.verifier(mesure <= 1, `le rond du menu n'est pas sur celui du titre (écart ${mesure.toFixed(1)} px)`);
  await page.keyboard.press("Escape");
  await pause(700);
  t.verifier((await page.locator(".note-type").getAttribute("aria-expanded")) === "false", "Échap ne referme pas le menu du titre");
  t.verifier(await page.evaluate(() => document.querySelector(".feuille--note").classList.contains("feuille--ouverte")), "Échap dans le menu ferme aussi la fenêtre de la note");
  t.verifier(await page.evaluate(() => document.activeElement && document.activeElement.matches(".note-type")), "après Échap, le focus n'est pas revenu sur le titre");
  await page.keyboard.press("ArrowDown");
  await pause(300);
  t.verifier(await page.evaluate(() => document.activeElement && document.activeElement.matches(".note-menu__ligne:first-child")), "flèche bas sur le titre n'ouvre pas le menu sur le premier type");
  await page.keyboard.press("Escape");
  await pause(700);
  await page.locator('.feuille--note [data-retirer="demander"]').tap();
  await pause(400);
  t.verifier((await page.locator("#confirmation-explication").textContent()).includes("30"), "la question avant de retirer ne dit pas que la note reste 30 jours");
  await page.locator('[data-retirer="annuler"]').tap();
  await fermerNoteOuverte(page);
  await controlerSante(t, page, "menu du titre");
});

test("4 · Notes", "les six types, puis l'onglet Notes et « Voir dans la leçon »", async (t) => {
  const page = await t.page();
  await aller(page, "/lecon/1");
  const passages = [["geôlier", "comprends"], ["responsables", "question"], ["importante", "vivre"], ["jugement", "prier"], ["délivré", "encourage"], ["sauvetage", "retenir"]];
  for (const [mot, type] of passages) {
    const r = await noter(page, mot, type);
    if (!t.verifier(!r.erreur, r.erreur)) continue;
    if (await page.evaluate(() => document.querySelector(".feuille--note").classList.contains("feuille--ouverte"))) {
      await repos(page);
      await page.locator("#note-ecrit").fill(`Écrit pour ${mot}`);
      await fermerNoteOuverte(page);
    } else await pause(300);
  }
  const notes = await notesEnregistrees(page);
  t.verifier(notes.length === passages.length, `${notes.length} note(s) enregistrée(s) pour ${passages.length} passages notés`);
  t.verifier((await page.locator("mark.note-passage").count()) === passages.length, `${await page.locator("mark.note-passage").count()} passage(s) coloré(s) pour ${passages.length} notes`);
  await controlerSante(t, page, "six notes posées");

  // Un passage déjà noté : la sélection rouvre la note, elle n'en crée pas une deuxième.
  await selectionner(page, "geôlier");
  await pause(600);
  t.verifier((await notesEnregistrees(page)).length === passages.length, "resélectionner un passage déjà noté crée une deuxième note");
  if (await page.evaluate(() => document.querySelector(".feuille--note").classList.contains("feuille--ouverte"))) await fermerNoteOuverte(page);

  await aller(page, "/notes");
  t.verifier((await page.locator('a.ligne-lecon[href="#/notes/1"]').count()) === 1, "l'onglet Notes ne liste pas la leçon 1");
  let r = await inspecter(page);
  for (const m of [...r.cibles, ...r.debordements, ...r.soulignes, ...r.roses]) t.defaut(`onglet Notes : ${m}`);
  await toucher(page, 'a.ligne-lecon[href="#/notes/1"]');
  await controlerSante(t, page, "notes de la leçon 1");
  t.verifier((await page.locator("a.ligne-lecon--dossier").count()) === 6, `${await page.locator("a.ligne-lecon--dossier").count()} dossier(s) affiché(s) pour six types de note`);
  t.verifier((await page.locator('a.ligne-lecon--dossier[href="#/notes/1/retenir"]').count()) === 1, "pas de dossier « À retenir » dans l'onglet Notes");
  await toucher(page, 'a.ligne-lecon--dossier[href="#/notes/1/question"]');
  await controlerSante(t, page, "dossier « Ma question »");
  if (!t.verifier((await page.locator(".ligne-note").count()) === 1, "le dossier « Ma question » ne montre pas sa note")) return;
  t.verifier((await page.locator(".ligne-note").textContent()).includes("Écrit pour responsables"), "la ligne de la note ne montre pas ce qui a été écrit");
  r = await inspecter(page);
  for (const m of [...r.cibles, ...r.debordements, ...r.soulignes, ...r.roses]) t.defaut(`dossier de notes : ${m}`);
  await toucher(page, ".ligne-note");
  const ouverte = await page.waitForFunction(() => document.querySelector(".feuille--note").classList.contains("feuille--ouverte"), null, { timeout: 3000 }).then(() => true, () => false);
  if (!t.verifier(ouverte, "toucher une note de la liste n'ouvre pas sa fenêtre")) return;
  await repos(page);
  t.verifier(await page.evaluate(() => !document.querySelector(".note-fenetre__voir").hidden), "depuis la liste, la fenêtre ne propose pas « Voir dans la leçon »");
  await page.locator(".note-fenetre__voir").tap();
  await controlerSante(t, page, "« Voir dans la leçon »");
  t.verifier((await page.evaluate(() => location.hash)).startsWith("#/lecon/1"), `« Voir dans la leçon » mène à ${await page.evaluate(() => location.hash)}`);
  const vue = await page.evaluate(() => {
    const marque = [...document.querySelectorAll("mark.note-passage")].find((m) => m.textContent.includes("responsables"));
    if (!marque) return null;
    const b = marque.getBoundingClientRect();
    return { haut: b.top, bas: b.bottom, ecran: window.innerHeight };
  });
  t.verifier(vue && vue.haut >= 0 && vue.bas <= vue.ecran, `le passage de la note n'est pas visible à l'écran après « Voir dans la leçon » (${JSON.stringify(vue)})`);
  // Le retour ramène à la liste des notes, pas ailleurs.
  await retour(page);
  await controlerSante(t, page, "retour après « Voir dans la leçon »");
  t.verifier((await page.evaluate(() => location.hash)).startsWith("#/notes"), `après « Voir dans la leçon », le retour mène à ${await page.evaluate(() => location.hash)} au lieu des notes`);
});

test("4 · Notes", "ponctuation : passages avec « ? » et guillemets, notes d'avant les espaces insécables", async (t) => {
  const page = await t.page({ mouvement: false });
  await aller(page, "/lecon/1");
  // Où se trouve, dans la leçon affichée, un passage qui enjambe une espace insécable ?
  const cible = await page.evaluate(() => {
    for (const bloc of document.querySelectorAll("#panneau-lecture [data-bloc]")) {
      const texte = [...(function* (b) { const m = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); for (let n = m.nextNode(); n; n = m.nextNode()) yield n.data; })(bloc)].join("");
      const i = texte.search(/\p{L}{3,} [?!:;]/u);
      if (i >= 0) {
        const fin = texte.indexOf(" ", i) + 2;
        return { bloc: bloc.dataset.bloc, debut: i, fin, texte: texte.slice(i, fin) };
      }
    }
    return null;
  });
  if (!t.verifier(cible, "aucune espace insécable avant « ? ! : ; » dans la lecture de la leçon 1 : la typographie n'est pas appliquée")) return;
  // Une note enregistrée avant le changement : même passage, mais avec une espace ordinaire.
  const ancienne = { lecon: 1, bloc: cible.bloc, debut: cible.debut, fin: cible.fin, texte: cible.texte.replace(/ /g, " "), etiquette: "question", ecrit: "note d'avant", cree: Date.now() };
  await page.evaluate(([cle, note]) => localStorage.setItem(cle, JSON.stringify({ notes: { nancienne: note } })), [CLE, ancienne]);
  await recharger(page);
  await repos(page);
  const marque = await page.locator("mark.note-passage").count();
  t.verifier(marque === 1, `une note posée avant les espaces insécables (« ${ancienne.texte} ») ne retrouve plus son passage`);
  // Une note posée aujourd'hui sur un passage avec espace insécable, puis rechargement.
  await page.evaluate((cle) => localStorage.setItem(cle, "{}"), CLE);
  await recharger(page);
  await repos(page);
  const r = await noter(page, cible.texte, "comprends");
  if (!t.verifier(!r.erreur, r.erreur)) return;
  await recharger(page);
  await repos(page);
  t.verifier((await page.locator("mark.note-passage").count()) === 1, `une note posée sur « ${cible.texte.replace(/ /g, "␣")} » ne retrouve pas son passage après rechargement`);
  await aller(page, "/notes/1/comprends");
  t.verifier((await page.locator(".ligne-note").count()) === 1, "la note avec espace insécable n'apparaît pas dans l'onglet Notes");
});

// Vidéo de Sébastien, 3 décembre 2026 : un passage qui contient un mot en italique était coloré
// en trois morceaux, d'où une encoche dans le fond et un cadre coupé au milieu des lignes.
test("4 · Notes", "un passage qui contient un italique entier se colore d'un seul morceau", async (t) => {
  const page = await t.page({ mouvement: false });
  await aller(page, "/lecon/3");
  const cible = await page.evaluate(() => {
    for (const bloc of document.querySelectorAll("#panneau-lecture [data-bloc]")) {
      const em = bloc.querySelector(":scope > em");
      if (!em) continue;
      const texte = [...(function* (b) { const m = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); for (let n = m.nextNode(); n; n = m.nextNode()) yield n.data; })(bloc)].join("");
      const i = texte.indexOf(em.textContent);
      const debut = texte.lastIndexOf(" ", i - 2) + 1;
      const fin = texte.indexOf(" ", i + em.textContent.length + 1);
      if (debut <= 0 || fin < 0) continue;
      return { bloc: bloc.dataset.bloc, debut, fin, texte: texte.slice(debut, fin) };
    }
    return null;
  });
  if (!t.verifier(cible, "aucun mot en italique dans la lecture de la leçon 3")) return;
  const note = { lecon: 3, ...cible, texte: cible.texte.replace(/ /g, " "), etiquette: "retenir", ecrit: "", cree: Date.now() };
  await page.evaluate(([cle, n]) => localStorage.setItem(cle, JSON.stringify({ notes: { nitalique: n } })), [CLE, note]);
  await recharger(page);
  await repos(page);
  const morceaux = await page.locator('mark.note-passage[data-note="nitalique"]').count();
  t.verifier(morceaux === 1, `« ${note.texte} » est coloré en ${morceaux} morceaux au lieu d'un seul`);
  t.verifier((await page.locator('mark.note-passage[data-note="nitalique"] em').count()) === 1, "l'italique n'est pas dans le passage coloré");
});

const ENREGISTREMENTS_ABIMES = [
  ["texte qui n'est pas du JSON", "{"],
  ["null", "null"],
  ["un tableau", "[]"],
  ["un simple texte", '"bonjour"'],
  ["un nombre", "42"],
  ["rubriques à null", '{"reponses":null,"recitations":null,"terminees":null,"notes":null,"lectures":null}'],
  ["rubriques en tableaux", '{"reponses":[],"recitations":[],"terminees":[],"notes":[],"lectures":[]}'],
  ["rubriques en textes", '{"reponses":"x","recitations":"x","terminees":"x","notes":"x","lectures":"x","taillePolice":"grand","apparence":"fluo"}'],
  ["réponses mal formées", '{"reponses":{"1":"texte","2":null,"3":{"1":5,"2":null,"3":{"a":1}}}}'],
  ["notes mal formées", '{"notes":{"a":null,"b":"texte","c":{},"d":{"lecon":"un","bloc":5,"debut":"x","fin":-3,"texte":null,"etiquette":"inconnue"},"e":{"lecon":1,"bloc":"\\"]<b>","debut":99999,"fin":2,"texte":"zzz","etiquette":"question","ecrit":{"x":1}}}}'],
  ["taille et lecture hors bornes", '{"taillePolice":99,"lectures":{"1/lecture":"abc","x":null},"apparence":null}'],
];

for (const [nom, brut] of ENREGISTREMENTS_ABIMES)
  test("4 · Notes", `enregistrement abîmé : ${nom}`, async (t) => {
    const page = await t.page({ mouvement: false, etat: brut });
    for (const ecran of ["/", "/lecon/1", "/lecon/1/versets", "/lecon/1/questions", "/notes", "/notes/1", "/notes/supprimees", "/plus"]) {
      await aller(page, ecran).catch((e) => t.defaut(`${ecran} : l'écran ne s'affiche pas (${e.message.split("\n")[0]})`));
      const vide = await page.evaluate(() => !document.getElementById("principal") || !document.getElementById("principal").textContent.trim());
      t.verifier(!vide, `${ecran} : écran vide`);
    }
    // L'application reste utilisable : répondre, cocher, noter.
    await aller(page, "/lecon/1/questions");
    if (await page.locator("#question-1-2").count()) {
      await page.locator("#question-1-2").fill("Réponse après un enregistrement abîmé");
      await pause(1400);
      const etat = await etatEnregistre(page);
      t.verifier(etat && etat !== "illisible" && etat.reponses && etat.reponses[1] && etat.reponses[1][2] === "Réponse après un enregistrement abîmé", "impossible d'enregistrer une réponse après un enregistrement abîmé");
    } else t.defaut("les questions de la leçon 1 ne s'affichent pas");
    await aller(page, "/lecon/1");
    const r = await noter(page, "geôlier", "comprends");
    if (t.verifier(!r.erreur, `impossible de noter : ${r.erreur}`)) t.verifier((await page.locator("mark.note-passage").count()) >= 1, "la note posée après un enregistrement abîmé ne colore pas son passage");
  });

// Un passage noté ne coupe pas un mot, y compris dans les écritures où des signes s'attachent aux
// lettres (arabe) ou les lient sans se voir (persan) : la sélection, étendue aux mots entiers,
// s'arrêtait à ces signes (audit du 16 décembre 2026).
const LANGUES_DE_DROITE_A_GAUCHE = JSON.parse(fs.readFileSync(path.join(APP, "contenu", "langues.json"), "utf8")).filter((l) => l.sens === "rtl").map((l) => l.code);

// Cherche dans la lecture un mot portant un signe attaché, en sélectionne la fin (à partir du
// signe), le note, et rend le mot entier et le passage enregistré.
async function noterLaFinDUnMot(t, code, { abimer = false } = {}) {
  const page = await t.page({ etat: { langue: code } });
  // Le défaut posé exprès du témoin : un mot qui ne compte plus ses signes attachés.
  const pose = abimer ? await abimerModule(page, "outils/html.js", "\\\\p{M}\\\\u200c\\\\u200d", "") : () => true;
  let mot = null;
  for (const numero of LECONS) {
    await aller(page, `/lecon/${numero}`);
    mot = await page.evaluate(() => {
      const DANS = "\\p{L}\\p{N}\\p{M}\\u200c\\u200d";
      const motif = new RegExp(`(?<![${DANS}’'-])\\p{L}{2,}[\\p{M}\\u200c\\u200d]+[\\p{L}\\p{M}\\u200c\\u200d]{3,}(?![${DANS}’'-])`, "u");
      for (const bloc of document.querySelectorAll("#panneau-lecture p[data-bloc]")) {
        const marcheur = document.createTreeWalker(bloc, NodeFilter.SHOW_TEXT);
        for (let noeud = marcheur.nextNode(); noeud; noeud = marcheur.nextNode()) {
          if (noeud.parentElement !== bloc) continue; // du texte simple, hors lien, italique ou note
          const m = motif.exec(noeud.data);
          if (!m || m.index === 0 || m.index + m[0].length === noeud.data.length) continue;
          const signe = m.index + m[0].search(/[\p{M}‌‍]/u);
          bloc.scrollIntoView({ block: "center" });
          const plage = document.createRange();
          plage.setStart(noeud, signe);
          plage.setEnd(noeud, m.index + m[0].length);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(plage);
          return { entier: m[0], choisi: noeud.data.slice(signe, m.index + m[0].length) };
        }
      }
      return null;
    });
    if (mot) break;
  }
  if (!mot) return { pose: pose(), introuvable: true };
  await page.waitForFunction(() => !document.querySelector(".barre-notes").hidden, null, { timeout: 2500 }).catch(() => {});
  if (await page.evaluate(() => document.querySelector(".barre-notes").hidden)) return { pose: pose(), mot, erreur: "la barre des types de note n'apparaît pas après la sélection" };
  await page.locator('.barre-notes [data-etiquette="comprends"]').tap();
  await pause(250);
  const notes = await notesEnregistrees(page);
  return { page, pose: pose(), mot, note: notes[0] || null };
}

test("4 · Notes", "écritures à signes attachés : un passage noté ne coupe pas un mot", async (t) => {
  if (!LANGUES_DE_DROITE_A_GAUCHE.length) {
    t.nonTeste = "aucune langue du cours ne s'écrit avec des signes attachés aux lettres";
    return;
  }
  const entier = (r) => Boolean(r.note && r.note.texte.includes(r.mot.entier));
  // Témoin d'abord : la même vérification avec des mots qui ne comptent plus leurs signes.
  const temoin = await noterLaFinDUnMot(t, LANGUES_DE_DROITE_A_GAUCHE[0], { abimer: true });
  if (!t.verifier(temoin.pose, "témoin impossible à poser : la définition du mot a changé dans outils/html.js")) return;
  if (!t.verifier(!temoin.introuvable && !temoin.erreur, `témoin : ${temoin.erreur || "aucun mot portant un signe attaché dans les leçons"}`)) return;
  if (!t.verifier(!entier(temoin), "témoin : un passage qui coupe un mot à son signe attaché n'est pas repéré")) return;
  t.note(`Témoin repéré : « ${temoin.note ? temoin.note.texte : "rien"} » noté au lieu de « ${temoin.mot.entier} »`);
  for (const code of LANGUES_DE_DROITE_A_GAUCHE) {
    const r = await noterLaFinDUnMot(t, code);
    if (r.introuvable) {
      t.note(`${code} : aucun mot portant un signe attaché dans le texte simple des leçons`);
      continue;
    }
    if (!t.verifier(!r.erreur, `${code} : ${r.erreur}`)) continue;
    t.verifier(entier(r), `${code} : en sélectionnant « ${r.mot.choisi} », le passage noté est « ${r.note ? r.note.texte : "rien"} » au lieu du mot entier « ${r.mot.entier} »`);
    await controlerSante(t, r.page, `${code}, après avoir noté la fin d'un mot`);
  }
});
