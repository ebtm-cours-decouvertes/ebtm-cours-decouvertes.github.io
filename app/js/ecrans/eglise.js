import {
  chargerContenu,
  chargerDocument,
  chargerIndex,
  chargerVersetsDocuments,
} from "../donnees/contenu.js";
import { rendreOngletsRangeables, reprendreLecture } from "../interface/lecture.js";
import { enrichir } from "../interface/liens.js";
import { boutonAffichage, retourEglise, zoneNavigation } from "../interface/page.js";
import { afficherDans } from "../navigation/ecran.js";
import { echapper, html } from "../outils/html.js";
import { CHEVRON, icone, TRACES } from "../outils/icones.js";
import { t } from "../outils/textes.js";

export async function afficherEglise() {
  const liste = await chargerIndex();
  const eglise = await chargerContenu("eglise.json");
  const ligne = (adresse, trace, titre) => html`
      <li>
        <a class="ligne-lecon ligne-lecon--icone" href="#${adresse}">
          ${icone(trace, 20, 1.6)}
          <span class="ligne-lecon__titre">${titre}</span>
          ${CHEVRON}
        </a>
      </li>`;

  const ligneInfo = (l) => {
    if (l.type === "telephone") {
      return html`<li>
          <a class="ligne-lecon ligne-lecon--icone ligne-lecon--detail" href="tel:+33${echapper(l.numero.replace(/\s/g, "").slice(1))}">
            ${icone(TRACES.telephone, 20, 1.6)}
            <span class="ligne-lecon__titre">${echapper(l.nom)}</span>
            <span class="ligne-lecon__detail">${echapper(l.role)} · ${echapper(l.numero)}</span>
          </a>
        </li>`;
    }

    if (l.type === "itineraire") {
      return html`<li>
          <button type="button" class="ligne-lecon ligne-lecon--icone ligne-lecon--detail ligne-itineraire" aria-haspopup="dialog"
              data-adresse="${echapper(l.adresse)}" data-coordonnees="${l.coordonnees.join(",")}">
            ${icone(TRACES.plan, 20, 1.6)}
            <span class="ligne-lecon__titre">${echapper(l.titre)}</span>
            ${l.detail ? html`<span class="ligne-lecon__detail">${echapper(l.detail)}</span>` : ""}
          </button>
        </li>`;
    }
    if (l.type === "lien") {
      return html`<li>
          <a class="ligne-lecon ligne-lecon--icone ligne-lecon--detail" href="${echapper(l.adresse)}" target="_blank" rel="noopener">
            ${icone(TRACES.externe, 20, 1.6)}
            <span class="ligne-lecon__titre">${echapper(l.titre)}<span class="visuellement-cache">${t("lienExterne")}</span></span>
            ${l.detail ? html`<span class="ligne-lecon__detail">${echapper(l.detail)}</span>` : ""}
          </a>
        </li>`;
    }
    return html`<li class="ligne-info"><span class="ligne-info__debut">${echapper(l.debut)}</span
        ><span class="ligne-info__texte">${echapper(l.texte)}</span></li>`;
  };
  const documents = (liste.documents || [])
    .map((d) => ligne(`/documents/${d.slug}`, TRACES.fichier, echapper(d.titre)))
    .join("");
  const blocs = (eglise.blocs || [])
    .map(
      (b) => html`
          <h2 class="titre-section">${echapper(b.titre)}</h2>
          <ul class="liste-lignes">${b.lignes.map(ligneInfo).join("")}</ul>`
    )
    .join("");

  afficherDans(
    html`
        <h1 class="titre-page">${t("eglise.titre")}</h1>
        ${documents ? html`<h2 class="titre-section">${t("eglise.documents")}</h2><ul class="liste-lignes">${documents}</ul>` : ""}
        ${blocs}
      `,    t("eglise.titre")
  );
}

function enrichirDocument(texte, reperes) {
  const simple = (t) => enrichir(t, { references: false });
  if (!reperes || !reperes.length) return simple(texte);
  let sortie = "";
  let curseur = 0;
  for (const [debut, fin, cle] of reperes) {

    if (debut < curseur || fin > texte.length) return simple(texte);

    let avant = texte.slice(curseur, debut);
    const ouvrante = /[(\[]$/.test(avant) ? avant.slice(-1) : "";
    if (ouvrante) avant = avant.slice(0, -1);
    const fermante = /^[.,;:!?»)\]]*/.exec(texte.slice(fin))[0];
    sortie +=
      simple(avant) +
      `<span class="ref-groupe">${echapper(ouvrante)}<button type="button" class="ref" data-ref="${echapper(cle)}" ` +
      `aria-label="${t("references.lire", { ref: echapper(cle) })}">${echapper(texte.slice(debut, fin))}</button>${echapper(fermante)}</span>`;
    curseur = fin + fermante.length;
  }
  return sortie + simple(texte.slice(curseur));
}

function rendreBlocDocument(bloc, reperes, adresse) {
  switch (bloc.type) {
    case "sous-titre":
      return html`<h3>${enrichir(bloc.texte, { references: false })}</h3>`;
    case "paragraphe":
      return html`<p>${enrichirDocument(bloc.texte, reperes[adresse])}</p>`;
    case "liste":
      return html`<ul>${bloc.elements
          .map((e, k) => html`<li>${enrichirDocument(e, reperes[`${adresse}/${k}`])}</li>`)
          .join("")}</ul>`;
    default:
      return "";
  }
}

export async function afficherDocument(slug) {
  const texte = await chargerDocument(slug);
  const reperes = (await chargerVersetsDocuments()).reperes[slug] || {};
  const sections = texte.sections
    .map(
      (section, s) =>
        html`<h2>${echapper(section.titre)}</h2>${section.blocs
            .map((b, i) => rendreBlocDocument(b, reperes, `${s}/${i}`))
            .join("")}`
    )
    .join("");
  afficherDans(
    html`
        <h1 class="page-titre">${echapper(texte.titre)}</h1>
        ${texte.soustitre ? html`<p class="texte-doux document__soustitre"><em>${echapper(texte.soustitre)}</em></p>` : ""}
        <section class="panneau">
          <article class="lecture lecture--document">${sections}</article>
        </section>
      `,
    texte.titre
  );

  zoneNavigation.innerHTML = retourEglise();
  boutonAffichage.hidden = false;
  reprendreLecture(`document/${slug}`);
  rendreOngletsRangeables("document");
}

