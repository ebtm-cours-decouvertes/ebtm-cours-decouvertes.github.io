import { chargerIndex, chargerLecon } from "../donnees/contenu.js";
import {
  definirReponse,
  enregistrerEtat,
  enregistrerReponseEnAttente,
  etat,
  mettreEnAttente,
  nbReponses,
  reponse,
  retirerDeLAttente,
  stockageIndisponible,
} from "../donnees/enregistrement.js";
import { cheminFigure } from "../donnees/langue.js";
import { equiperBandeau } from "../interface/bandeaux.js";
import { ajusterHauteur } from "../interface/ecriture.js";
import { rendreOngletsRangeables, reprendreLecture } from "../interface/lecture.js";
import { enrichir } from "../interface/liens.js";
import {
  ajusterHauteurBarre,
  boutonAffichage,
  principal,
  retourLecons,
  titreBarre,
  zoneNavigation,
  zoneOnglets,
} from "../interface/page.js";
import { afficherDans, avertissementStockage } from "../navigation/ecran.js";
import { pile, rangCourant } from "../navigation/historique.js";
import { marquerOnglet } from "../navigation/routeur.js";
import { prendreNoteAMontrer } from "../notes/fenetre.js";
import { retourNotes } from "../notes/liste.js";
import { montrerNoteDansLecon, peindreNotes } from "../notes/passages.js";
import { deuxChiffres, echapper, html, insecable } from "../outils/html.js";
import { LOUPE } from "../outils/icones.js";
import { enumerer, langueCourante, t } from "../outils/textes.js";

const ONGLETS = ["lecture", "versets", "questions"];

export async function afficherLecon(numero, ongletDemande) {
  const liste = await chargerIndex();
  const lecon = await chargerLecon(numero);

  const disponibles = ONGLETS.filter(
    (nom) =>
      nom === "lecture" ||
      (nom === "versets" && lecon.versets_a_apprendre.length) ||
      (nom === "questions" && lecon.questions.length)
  );
  const onglet = disponibles.includes(ongletDemande) ? ongletDemande : "lecture";

  const dernier = disponibles[disponibles.length - 1];
  const suivante = liste.lecons.find((l) => l.numero === numero + 1);

  const NOMS_ONGLETS = { lecture: t("lecon.onglets.lecture"), versets: t("lecon.onglets.versets"), questions: t("lecon.onglets.questions") };
  const enTete =
    onglet === "lecture"
      ? html`<p class="lecon-numero" aria-hidden="true">${deuxChiffres(lecon.numero)}</p>
            <h1 class="lecon-titre"><span class="visuellement-cache">${t("lecon.titreCache", { numero: lecon.numero })}</span>${echapper(lecon.titre)}</h1>
            <p class="surtitre">${t("lecon.pages", { pages: echapper(lecon.pages) })}</p>`
      : html`<h1 class="visuellement-cache">
            ${t("lecon.titreOngletLecon", { numero: lecon.numero, titre: echapper(lecon.titre), onglet: NOMS_ONGLETS[onglet] })}
          </h1>`;

  const rangeeEnPlace = zoneOnglets.querySelector(`.onglets[data-lecon="${numero}"]`);

  afficherDans(
    html`
        ${enTete}

        <section id="panneau-lecture" class="panneau" role="tabpanel" aria-labelledby="onglet-lecture" data-lecon="${numero}" ${onglet !== "lecture" ? "hidden" : ""}>
          ${rendreLecture(lecon, numero, dernier === "lecture", suivante)}
        </section>
        ${
          disponibles.includes("versets")
            ? html`<section id="panneau-versets" class="panneau" role="tabpanel" aria-labelledby="onglet-versets" ${onglet !== "versets" ? "hidden" : ""}>
                ${rendreVersets(lecon)}
              </section>`
            : ""
        }
        ${
          disponibles.includes("questions")
            ? html`<section id="panneau-questions" class="panneau" role="tabpanel" aria-labelledby="onglet-questions" ${onglet !== "questions" ? "hidden" : ""}>
                ${rendreQuestions(lecon, suivante)}
              </section>`
            : ""
        }
      `,    t("lecon.titreOnglet", { numero: lecon.numero, titre: lecon.titre }),
    { garderOnglets: Boolean(rangeeEnPlace) }
  );

  const precedent = pile[rangCourant - 1] || "";
  zoneNavigation.innerHTML = /^\/notes(\/|$)/.test(precedent) ? retourNotes(precedent) : retourLecons();
  titreBarre.textContent = onglet === "lecture" ? "" : lecon.titre;
  boutonAffichage.hidden = false;
  peindreNotes();

  if (rangeeEnPlace) {

    marquerOnglet(onglet);
    const compte = rangeeEnPlace.querySelector("#onglet-questions .onglet__compte");
    if (compte) compte.textContent = `${nbReponses(lecon)} / ${lecon.questions.length}`;
  } else {

    zoneOnglets.innerHTML =
      disponibles.length > 1
        ? html`<div class="onglets" role="tablist" aria-label="${t("lecon.onglets.nom")}" data-lecon="${numero}"
                style="grid-template-columns: repeat(${disponibles.length}, 1fr)">
              ${boutonOnglet(numero, "lecture", NOMS_ONGLETS.lecture, "", onglet)}
              ${disponibles.includes("versets") ? boutonOnglet(numero, "versets", NOMS_ONGLETS.versets, t("lecon.onglets.aApprendre", { n: lecon.versets_a_apprendre.length }), onglet) : ""}
              ${disponibles.includes("questions") ? boutonOnglet(numero, "questions", NOMS_ONGLETS.questions, `${nbReponses(lecon)} / ${lecon.questions.length}`, onglet) : ""}
            </div>`
        : "";
    const rangeeOnglets = zoneOnglets.querySelector(".onglets");
    if (rangeeOnglets) equiperBandeau(rangeeOnglets);
  }
  ajusterHauteurBarre();

  brancherVersets(principal);
  brancherQuestions(principal, lecon, suivante);

  reprendreLecture(`${numero}/${onglet}`);
  rendreOngletsRangeables(onglet);

  const noteAMontrer = prendreNoteAMontrer();
  if (noteAMontrer) montrerNoteDansLecon(noteAMontrer);
}

function boutonOnglet(numero, id, libelle, compte, actif) {

  return html`<button
      class="onglet"
      role="tab"
      id="onglet-${id}"
      aria-selected="${actif === id}"
      aria-controls="panneau-${id}"
      tabindex="${actif === id ? 0 : -1}"
      data-adresse="#/lecon/${numero}/${id}"
    >
      <span>${libelle}</span>
      ${compte ? html`<span class="onglet__compte">${compte}</span>` : ""}
    </button>`;
}

function rendreLecture(lecon, numero, avecFinDeLecon, suivante) {

  const intro = (lecon.introduction || [])
    .map((element, i) =>
      typeof element === "string" ? html`<p data-bloc="i${i}">${enrichir(element)}</p>` : rendreBloc(element, `i${i}`)
    )
    .join("");
  const sections = (lecon.sections || [])
    .map(
      (section, k) =>
        html`<h2>${enrichir(section.titre)}</h2>${section.blocs.map((bloc, j) => rendreBloc(bloc, `s${k}-${j}`)).join("")}`
    )
    .join("");
  return html`
      <article class="lecture">
        ${intro}
        ${sections}
        ${
          lecon.versets_a_apprendre.length
            ? html`<div class="lecture__fin">
                <p><strong>${t("lecon.versetsAApprendre")}</strong> ${enumerer(lecon.versets_a_apprendre.map((v) => insecable(echapper(v.reference))))}</p>
                <a class="bouton-principal bouton-principal--secondaire" href="#/lecon/${numero}/versets">${t("lecon.entrainer")}</a>
              </div>`
            : ""
        }
      </article>
      ${avecFinDeLecon ? blocFinDeLecon(lecon, suivante) : ""}
    `;
}

export function rendreBloc(bloc, adresse) {
  const a = adresse ? ` data-bloc="${adresse}"` : "";
  switch (bloc.type) {
    case "sous-titre":
      return html`<h3>${enrichir(bloc.texte)}</h3>`;
    case "paragraphe":
      return html`<p${a}>${enrichir(bloc.texte)}</p>`;
    case "citation":
      return html`<aside class="encart encart--citation"${a}>
          <p>${enrichir(bloc.texte)}</p>
          ${bloc.auteur ? html`<span class="encart__source">${echapper(bloc.auteur)}</span>` : ""}
        </aside>`;
    case "verset":
      return html`<aside class="encart encart--verset"${a}>
          <p>${enrichir(bloc.texte)}</p>
          <span class="encart__source">${echapper(bloc.reference)}</span>
        </aside>`;
    case "encadre":
      return html`<aside class="encart encart--encadre"${a}>
          ${bloc.titre ? html`<p class="encart__titre">${enrichir(bloc.titre)}</p>` : ""}
          <p>${enrichir(bloc.texte)}</p>
        </aside>`;
    case "liste":
      return html`<ul${a}>${bloc.elements.map((e) => html`<li>${enrichir(e)}</li>`).join("")}</ul>`;
    case "note":
      return html`<p class="note"${a}>${enrichir(bloc.texte)}</p>`;
    case "tableau":
      return html`<div class="tableau"${a}>
          ${bloc.titre ? html`<p class="tableau__titre">${enrichir(bloc.titre)}</p>` : ""}
          ${bloc.lignes
            .map(
              (ligne) => html`<div class="tableau__ligne">
                ${ligne
                  .map(
                    (cellule, i) => html`<div class="tableau__cellule">
                      <p class="tableau__entete">${enrichir(bloc.colonnes[i] || "")}</p>
                      <p>${enrichir(cellule)}</p>
                    </div>`
                  )
                  .join("")}
              </div>`
            )
            .join("")}
        </div>`;
    case "figure":
      return html`<figure class="figure">
          <button type="button" class="figure__bouton" aria-label="${t("lecon.agrandirImage")}">
            <img src="${echapper(cheminFigure(bloc.fichier))}" alt="${echapper(bloc.texte)}" loading="lazy"
              ${bloc.largeur ? `width="${bloc.largeur}" height="${bloc.hauteur}"` : ""} />
            <span class="figure__loupe">${LOUPE}</span>
          </button>
          ${bloc.legende ? html`<figcaption>${enrichir(bloc.legende)}</figcaption>` : ""}
        </figure>`;
    default:
      return "";
  }
}

function premieresLettres(texte) {
  return texte.replace(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu, (mot) => mot[0]);
}

function rendreVersets(lecon) {
  const cartes = lecon.versets_a_apprendre
    .map(
      (verset, i) => html`
          <article class="verset-carte" data-texte="${echapper(verset.texte)}">
            <p class="verset-carte__reference">${echapper(verset.reference)}</p>
            <p class="verset-carte__texte" id="verset-texte-${i}">${echapper(verset.texte)}</p>
            ${verset.source === "Segond 1910" && langueCourante() === "fr" ? html`<p class="verset-carte__source">${t("versets.sourceSegond")}</p>` : ""}
            <div class="groupe-boutons" role="group" aria-label="${t("versets.modes.nom")}">
              <button class="bouton-choix" data-mode="complet" aria-pressed="true">${t("versets.modes.complet")}</button>
              <button class="bouton-choix" data-mode="lettres" aria-pressed="false">${t("versets.modes.lettres")}</button>
              <button class="bouton-choix" data-mode="cache" aria-pressed="false">${t("versets.modes.cache")}</button>
            </div>
          </article>
        `
    )
    .join("");
  return cartes;
}

function brancherVersets(racine) {
  racine.querySelectorAll(".verset-carte .groupe-boutons").forEach((groupe) => equiperBandeau(groupe));
  racine.querySelectorAll(".verset-carte").forEach((carte) => {
    const texteComplet = carte.dataset.texte;
    const zone = carte.querySelector(".verset-carte__texte");

    const remplacement = document.createElement("p");
    remplacement.className = "visuellement-cache";
    remplacement.textContent = t("versets.masque");
    remplacement.hidden = true;
    zone.insertAdjacentElement("afterend", remplacement);
    carte.querySelectorAll(".bouton-choix").forEach((bouton) => {
      bouton.addEventListener("click", () => {
        carte.querySelectorAll(".bouton-choix").forEach((b) => b.setAttribute("aria-pressed", String(b === bouton)));
        zone.classList.remove("verset-carte__texte--cache", "verset-carte__texte--lettres");
        const mode = bouton.dataset.mode;
        if (mode === "complet") {
          zone.textContent = texteComplet;
          zone.removeAttribute("aria-hidden");
          remplacement.hidden = true;
        } else if (mode === "lettres") {
          zone.textContent = premieresLettres(texteComplet);
          zone.classList.add("verset-carte__texte--lettres");
          zone.removeAttribute("aria-hidden");
          remplacement.hidden = true;
        } else {

          zone.textContent = texteComplet;
          zone.classList.add("verset-carte__texte--cache");
          zone.setAttribute("aria-hidden", "true");
          remplacement.hidden = false;
        }
      });
    });
  });
}

function rendreQuestions(lecon, suivante) {
  const numero = lecon.numero;
  const blocs = lecon.questions
    .map((question) => {
      const id = `question-${numero}-${question.numero}`;
      if (question.recitation) {
        const coche = etat.recitations[numero] ? "checked" : "";
        return html`
            <div class="question">
              <p class="question__intitule">
                <span class="etiquette">${t("questions.numero", { numero: question.numero })}</span>${enrichir(question.texte)}
              </p>
              <label class="case">
                <input type="checkbox" id="${id}" data-recitation="${numero}" ${coche} />
                <span>${t("questions.reciter")}</span>
              </label>
            </div>
          `;
      }
      return html`
          <div class="question">
            <label class="question__intitule" for="${id}">
              <span class="etiquette">${t("questions.numero", { numero: question.numero })}</span>${enrichir(question.texte)}
            </label>
            <textarea id="${id}" data-lecon="${numero}" data-question="${question.numero}" rows="3"
              placeholder="${t("questions.invite")}" autocomplete="off" autocapitalize="sentences">${echapper(reponse(numero, question.numero))}</textarea>
            <p class="question__etat" aria-live="polite"></p>
          </div>
        `;
    })
    .join("");

  return html`
      ${stockageIndisponible ? avertissementStockage() : ""}
      ${blocs}
      ${blocFinDeLecon(lecon, suivante)}
      <p class="pied">${t("questions.surCetAppareil")}</p>
    `;
}

function blocFinDeLecon(lecon, suivante) {
  const terminee = Boolean(etat.terminees[lecon.numero]);
  return html`<div class="fin-lecon" id="fin-lecon">
      ${rendreFinLecon(terminee, suivante, lecon.questions.length > 0)}
    </div>`;
}

function rendreFinLecon(terminee, suivante, avecQuestions) {
  if (terminee) {

    return html`
        <p><strong>${t("lecon.fin.terminee")}</strong></p>
        <a class="bouton-principal" href="#/">${t("lecon.fin.toutes")}</a>
        <button class="bouton-principal bouton-principal--secondaire" data-action="basculer-terminee">${t("lecon.fin.nonTerminee")}</button>
      `;
  }
  return html`
      <p>${avecQuestions ? t("lecon.fin.inviteAvecQuestions") : t("lecon.fin.invite")}</p>
      <button class="bouton-principal" data-action="basculer-terminee">${t("lecon.fin.marquer")}</button>
    `;
}

function brancherQuestions(racine, lecon, suivante) {
  const numero = lecon.numero;

  racine.querySelectorAll("textarea[data-question]").forEach((zone) => {

    const etatZone = zone.parentElement.querySelector(".question__etat");
    let minuterie = null;
    const enregistrer = () => {
      clearTimeout(minuterie);
      retirerDeLAttente(enregistrer);
      const ok = definirReponse(numero, Number(zone.dataset.question), zone.value);
      etatZone.textContent = ok ? "" : t("questions.refus");
      mettreAJourCompteur(lecon);
    };
    ajusterHauteur(zone);
    zone.addEventListener("input", () => {
      ajusterHauteur(zone);
      clearTimeout(minuterie);
      mettreEnAttente(enregistrer);
      minuterie = setTimeout(enregistrer, 400);
    });
    zone.addEventListener("blur", enregistrerReponseEnAttente);
  });

  const caseRecitation = racine.querySelector("input[data-recitation]");
  if (caseRecitation) {
    caseRecitation.addEventListener("change", () => {
      if (caseRecitation.checked) etat.recitations[numero] = true;
      else delete etat.recitations[numero];
      enregistrerEtat();
      mettreAJourCompteur(lecon);
    });
  }

  const zoneFin = racine.querySelector("#fin-lecon");
  zoneFin.addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-action='basculer-terminee']");
    if (!bouton) return;
    if (etat.terminees[numero]) delete etat.terminees[numero];
    else etat.terminees[numero] = true;
    enregistrerEtat();
    const terminee = Boolean(etat.terminees[numero]);
    zoneFin.innerHTML = rendreFinLecon(terminee, suivante, lecon.questions.length > 0);
    zoneFin.querySelector("button").focus();
  });
}

function mettreAJourCompteur(lecon) {
  const compteur = document.querySelector("#onglet-questions .onglet__compte");
  if (compteur) compteur.textContent = `${nbReponses(lecon)} / ${lecon.questions.length}`;
}

