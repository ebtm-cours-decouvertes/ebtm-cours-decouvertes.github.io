import { motifReferences } from "../donnees/contenu.js";
import { echapper, horsBalises, typographie } from "../outils/html.js";
import { t } from "../outils/textes.js";

export function enrichir(texte, { references = true } = {}) {
  const base = typographie(
    echapper(texte)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/\n/g, "<br>")
  );
  return references ? lierReferences(lierAdresses(base)) : lierAdresses(base);
}

const ADRESSES = /\b(?:https?:\/\/|www\.)[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s,;)»<]*)?/g;

function lierAdresses(html) {
  return horsBalises(html, (texte) =>
    texte.replace(ADRESSES, (adresse) => {
      const url = adresse.startsWith("http") ? adresse : `https://${adresse}`;
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${adresse}</a>`;
    })
  );
}

function lierReferences(html) {
  if (!motifReferences) return html;

  const avecPonctuation = new RegExp(`([(\\[]?)(${motifReferences.source})([.,;:!?»)\\]]*)`, "g");
  return horsBalises(html, (texte) =>
    texte.replace(
      avecPonctuation,
      (tout, ouvrante, ref, ponctuation) =>
        `<span class="ref-groupe">${ouvrante}<button type="button" class="ref" data-ref="${ref}" ` +
        `aria-label="${t("references.lire", { ref })}">${ref}</button>${ponctuation}</span>`
    )
  );
}
