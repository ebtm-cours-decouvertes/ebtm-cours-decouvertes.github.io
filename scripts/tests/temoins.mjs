// Les témoins de l'outil : voit-il un défaut quand il y en a un ?
// Chargé par scripts/tester-application.mjs ; le cadre et les gestes viennent de outil.mjs.

import { aller, etatSain, inspecter, pause, piege, requetes, test } from "./outil.mjs";

// ---------------------------------------------------------------------------
// Témoins — l'outil voit-il un défaut quand il y en a un ?
// ---------------------------------------------------------------------------
// Un contrôle qui ne signale rien ne prouve rien tant qu'on ne l'a pas vu signaler un défaut
// posé exprès (consigne du 23 novembre 2026, après un outil de mesure qui se trompait).

test("T · Témoins de l'outil", "chaque défaut posé exprès est repéré", async (t) => {
  t.erreursAttendues = /./;
  const page = await t.page({ mouvement: false });
  await aller(page, "/plus");
  const propre = await inspecter(page);
  for (const [famille, liste] of Object.entries(propre)) if (Array.isArray(liste) && liste.length) t.note(`avant d'abîmer la page, « ${famille} » signale déjà : ${liste[0]}`);
  await page.evaluate(() => {
    const p = document.getElementById("principal");
    p.insertAdjacentHTML(
      "beforeend",
      `<div id="temoin-large" style="width:130vw;height:10px">trop large</div>
       <button id="temoin-petit" style="width:20px;height:20px;padding:0">x</button>
       <button id="temoin-souligne" style="text-decoration:underline;min-height:44px;min-width:44px">action soulignée</button>
       <a id="temoin-fleche" href="#/" style="display:block;min-height:44px">Suite →</a>
       <img id="temoin-image" src="icones/icone-192.png" width="50" height="50">
       <img id="temoin-cassee" src="introuvable.png" alt="image cassée" width="50" height="50">
       <h1 class="titre-page" id="temoin-police" style="font-family:Georgia">Mauvaise police</h1>
       <div id="temoin-trait" style="border-top:2px solid rgb(110, 26, 110);height:10px">trait</div>
       <div id="temoin-rose" style="background:rgb(246, 237, 245);height:20px">rose</div>
       <textarea id="temoin-poignee" style="resize:vertical;min-height:44px"></textarea>
       <button id="temoin-coupe" style="width:60px;min-height:44px;overflow:hidden;white-space:nowrap">Texte bien trop long pour ce bouton</button>`
    );
  });
  await pause(600);
  const r = await inspecter(page);
  const attendus = { debordements: "temoin-large", cibles: "temoin-petit", soulignes: "temoin-souligne", fleches: "temoin-fleche", images: "introuvable.png", polices: "temoin-police", traits: "temoin-trait", roses: "temoin-rose", poignees: "temoin-poignee", tronques: "temoin-coupe" };
  for (const [famille, repere] of Object.entries(attendus)) t.verifier(r[famille].some((m) => m.includes(repere)), `l'outil ne repère pas le défaut posé exprès : ${famille} (${repere})`);
  t.verifier(r.images.some((m) => m.includes("sans description")), "l'outil ne repère pas une image sans description");
  t.verifier(r.h1 === 2, "l'outil ne compte pas un deuxième titre principal");

  // L'état de la page : figée, neutralisée, fenêtre restée affichée, onglet mal marqué.
  await page.evaluate(() => {
    document.body.style.overflow = "hidden";
    document.getElementById("principal").inert = true;
    document.querySelector(".feuille").hidden = false;
    document.querySelector('#navigation [aria-current="page"]').removeAttribute("aria-current");
    document.getElementById("principal").style.marginTop = "-60px";
  });
  const sante = (await etatSain(page)).join(" | ");
  for (const mot of ["figée", "neutralisé", "encore à l'écran", "barre du bas", "caché sous la barre"]) t.verifier(sante.includes(mot), `l'outil ne repère pas l'état abîmé exprès : ${mot}`);

  // L'injection : une balise posée par du texte saisi.
  await page.evaluate(() => document.getElementById("principal").insertAdjacentHTML("beforeend", '<img src="x" onerror="window.__piege=1">'));
  await pause(300);
  t.verifier(await piege(page), "l'outil ne repère pas une injection posée exprès");

  // Une erreur JavaScript et une requête vers l'extérieur sont relevées.
  const avant = t.journal.length;
  await page.evaluate(() => setTimeout(() => { throw new Error("erreur posée exprès"); }, 0));
  await page.evaluate(() => fetch("http://127.0.0.1:9/temoin-exterieur").catch(() => {}));
  await pause(400);
  t.verifier(t.journal.slice(avant).some((m) => m.includes("erreur posée exprès")), "l'outil ne relève pas une erreur JavaScript posée exprès");
  t.verifier(requetes.some((q) => q.url.includes("temoin-exterieur")), "l'outil ne relève pas une requête vers l'extérieur posée exprès");
  // Cette requête témoin ne doit pas compter dans le bilan de sécurité.
  for (let i = requetes.length - 1; i >= 0; i--) if (requetes[i].url.includes("temoin-exterieur")) requetes.splice(i, 1);
});
