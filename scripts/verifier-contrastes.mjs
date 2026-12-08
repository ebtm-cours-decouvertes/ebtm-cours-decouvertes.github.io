#!/usr/bin/env node
// Contrôle les contrastes de l'application selon le critère WCAG AA : 4,5 pour du texte
// ordinaire, 3 pour du grand texte et pour les bordures d'éléments interactifs.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(racine, "app", "style.css"), "utf8");

function jetons(bloc) {
  const table = {};
  for (const [, nom, valeur] of bloc.matchAll(/--([a-z-]+):\s*([^;]+);/g)) table[nom] = valeur.trim();
  return table;
}

const clair = jetons(css.match(/^:root \{([\s\S]*?)\n\}/m)[1]);
const sombre = { ...clair, ...jetons(css.match(/:root\[data-apparence="sombre"\] \{([\s\S]*?)\n\}/)[1]) };

function canal(v) {
  v /= 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

// Un passage noté qui s'allume (« Voir dans la leçon ») : son fond mêlé de violet, comme le fait
// color-mix(in srgb, …) dans style.css, à la dose de --note-allume-dose.
const NOTES = ["comprends", "question", "vivre", "prier", "encourage", "retenir"];
function melange(fond, teinte, part) {
  const rvb = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace("#", "").slice(i, i + 2), 16));
  const [a, b] = [rvb(fond), rvb(teinte)];
  return "#" + a.map((v, i) => Math.round(v * (1 - part) + b[i] * part).toString(16).padStart(2, "0")).join("");
}
for (const table of [clair, sombre]) {
  const part = parseFloat(table["note-allume-dose"]) / 100;
  for (const n of NOTES) table[`note-${n}-allume`] = melange(table[`note-${n}`], table.violet, part);
}

// La barre du bas est du verre teinté (« Liquid Glass teinté du logo », 3 décembre 2026) : elle
// ne garde que --nav-verre-dose de sa teinte, le reste vient de ce qui passe dessous, flouté.
// Mesurée sur ses deux dessous possibles : la page seule, et une ligne de texte floutée (prise,
// au pire, pour moitié encre et moitié fond). Reflet du haut et éclaircissement du flou ignorés,
// ce qui place la mesure du côté prudent. Puis la bulle, blanc translucide en dégradé : chaque
// dose de blanc de --nav-bulle, posée sur la barre vue au-dessus du texte.
for (const table of [clair, sombre]) {
  const dose = parseFloat(table["nav-verre-dose"]) / 100;
  const texteFloute = melange(table.fond, table.encre, 0.5);
  table["nav-verre-sur-page"] = melange(table.fond, table["nav-fond"], dose);
  table["nav-verre-sur-texte"] = melange(texteFloute, table["nav-fond"], dose);
  const blancs = [...table["nav-bulle"].matchAll(/rgba\(\s*255,\s*255,\s*255,\s*([\d.]+)\)/g)].map((m) => parseFloat(m[1]));
  table["nav-bulle-vue-pale"] = melange(table["nav-verre-sur-texte"], "#ffffff", Math.min(...blancs));
  table["nav-bulle-vue-claire"] = melange(table["nav-verre-sur-texte"], "#ffffff", Math.max(...blancs));
}

// La rangée Lecture / Versets / Questions est du verre blanc (3 décembre 2026) : elle garde
// --onglets-verre-dose de --carte, le reste vient du texte flouté dessous (même hypothèse prudente
// que la barre du bas). La bulle de l'onglet choisi, elle, est pleine (--choix).
for (const table of [clair, sombre]) {
  const dose = parseFloat(table["onglets-verre-dose"]) / 100;
  const texteFloute = melange(table.fond, table.encre, 0.5);
  table["onglets-verre-sur-page"] = melange(table.fond, table.carte, dose);
  table["onglets-verre-sur-texte"] = melange(texteFloute, table.carte, dose);
}

const contraste = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const PAIRES = [
  ["texte courant", "encre", "fond", 4.5],
  ["texte courant sur carte", "encre", "carte", 4.5],
  ["texte adouci", "texte-doux", "fond", 4.5],
  // Le contour des lettres de « Cours », en tête de l'accueil : grand texte, 3 pour 1.
  ["contour de « Cours » sur l’accueil", "contour-titre", "fond", 3],
  ["« Découvertes » sur l’accueil", "titre-accueil", "fond", 3],
  ["texte adouci sur carte", "texte-doux", "carte", 4.5],
  ["leçon terminée sur l’accueil", "texte-termine", "carte", 4.5],
  ["titres et liens", "violet", "fond", 4.5],
  ["titres et liens sur carte", "violet", "carte", 4.5],
  ["sous-titres magenta", "magenta", "fond", 4.5],
  ["sous-titres magenta sur carte", "magenta", "carte", 4.5],
  ["texte sur teinte", "encre", "teinte", 4.5],
  ["violet sur teinte", "violet", "teinte", 4.5],
  // Le bandeau des choix (modes d'un verset, apparence) est en teinte : le compte d'un onglet
  // non choisi s'y lit en texte adouci, et le choix (violet plein) doit s'en détacher à 3 pour 1.
  // La rangée des onglets d'une leçon est sur le fond de la barre du bas (presque blanc), mesuré
  // comme le fond de la page.
  ["compte d’un onglet sur la rangée", "texte-doux", "fond", 4.5],
  ["libellé d’un onglet, rangée de verre sur la page", "encre", "onglets-verre-sur-page", 4.5],
  ["libellé d’un onglet, rangée de verre sur du texte", "encre", "onglets-verre-sur-texte", 4.5],
  ["compte d’un onglet, rangée de verre sur la page", "texte-doux", "onglets-verre-sur-page", 4.5],
  ["compte d’un onglet, rangée de verre sur du texte", "texte-doux", "onglets-verre-sur-texte", 4.5],
  // Le contour de la bulle du choix actif (mauve pâle, comme la barre du bas) n'est pas mesuré :
  // écart assumé par Sébastien le 26 novembre 2026, voir « --choix » dans style.css.
  ["compte d’un onglet sur bandeau", "texte-doux", "teinte", 4.5],
  // La bulle du choix est du verre (blanc translucide) : mesurée sur le fond de page.
  ["texte de l’onglet choisi", "sur-choix", "fond", 4.5],
  // La barre du bas est pleine depuis le 27 novembre 2026 : ses libellés et l'icône de l'onglet
  // ouvert se mesurent sur son fond.
  ["libellé de la barre du bas", "nav-texte", "nav-fond", 4.5],
  ["libellé de la barre du bas, côté magenta", "nav-texte", "nav-fond-fin", 4.5],
  ["icône de l’onglet ouvert", "nav-icone-active", "nav-fond", 3],
  // Sans flou ou avec la transparence réduite, la barre est pleine : les deux paires ci-dessus.
  ["libellé de la barre de verre, sur la page", "nav-texte", "nav-verre-sur-page", 4.5],
  ["libellé de la barre de verre, sur du texte", "nav-texte", "nav-verre-sur-texte", 4.5],
  ["icône ouverte, barre de verre sur du texte", "nav-icone-active", "nav-verre-sur-texte", 3],
  ["libellé de l’onglet ouvert, haut de la bulle", "nav-texte", "nav-bulle-vue-claire", 4.5],
  ["libellé de l’onglet ouvert, bas de la bulle", "nav-texte", "nav-bulle-vue-pale", 4.5],
  ["icône de l’onglet ouvert, haut de la bulle", "nav-icone-active", "nav-bulle-vue-claire", 3],
  ["icône de l’onglet ouvert, bas de la bulle", "nav-icone-active", "nav-bulle-vue-pale", 3],
  ["texte rouge sur carte", "danger-texte", "carte", 4.5],
  ["texte rouge sur fond", "danger-texte", "fond", 4.5],
  ["message d’erreur", "erreur-texte", "erreur-fond", 4.5],
  ["légende d’une figure", "papier-texte", "papier", 4.5],
  ["bordure d’un champ", "bord-actif", "carte", 3],
  ["bordure d’un champ sur fond", "bord-actif", "fond", 3],
  // Mes notes : le texte d'un passage noté, sur le fond de son choix.
  ["passage noté « Pas compris »", "encre", "note-comprends", 4.5],
  ["passage noté « Ma question »", "encre", "note-question", 4.5],
  ["passage noté « À vivre »", "encre", "note-vivre", 4.5],
  ["passage noté « Pour prier »", "encre", "note-prier", 4.5],
  ["passage noté « Ça m’encourage »", "encre", "note-encourage", 4.5],
  ["passage noté « À retenir »", "encre", "note-retenir", 4.5],
  // Le même passage, allumé un instant à l'arrivée par « Voir dans la leçon » (3 décembre 2026).
  ["passage allumé « Pas compris »", "encre", "note-comprends-allume", 4.5],
  ["passage allumé « Ma question »", "encre", "note-question-allume", 4.5],
  ["passage allumé « À vivre »", "encre", "note-vivre-allume", 4.5],
  ["passage allumé « Pour prier »", "encre", "note-prier-allume", 4.5],
  ["passage allumé « Ça m’encourage »", "encre", "note-encourage-allume", 4.5],
  ["passage allumé « À retenir »", "encre", "note-retenir-allume", 4.5],
  // « Retirer » sous une ligne de « Mes notes » (texte à la couleur du fond, sur le rouge), et
  // « OK » de la fenêtre d'une note (violet sur la carte).
  ["bouton « Retirer »", "fond", "danger", 4.5],
  ["« OK » de la fenêtre d’une note", "violet", "carte", 4.5],
  // Les pastilles de couleur des notes (barre des choix, titre et menu de la fenêtre, « Mes
  // notes ») : éléments graphiques, 3 pour 1 sur la page et sur le fond de leur passage. Le
  // second sert aussi au bord du post-it pendant qu'on écrit (sa couleur de type sur son fond).
  ["pastille « Pas compris » sur page", "point-comprends", "fond", 3],
  ["pastille « Pas compris » sur passage", "point-comprends", "note-comprends", 3],
  ["pastille « Ma question » sur page", "point-question", "fond", 3],
  ["pastille « Ma question » sur passage", "point-question", "note-question", 3],
  ["pastille « À vivre » sur page", "point-vivre", "fond", 3],
  ["pastille « À vivre » sur passage", "point-vivre", "note-vivre", 3],
  ["pastille « Pour prier » sur page", "point-prier", "fond", 3],
  ["pastille « Pour prier » sur passage", "point-prier", "note-prier", 3],
  ["pastille « Ça m’encourage » sur page", "point-encourage", "fond", 3],
  ["pastille « Ça m’encourage » sur passage", "point-encourage", "note-encourage", 3],
  ["pastille « À retenir » sur page", "point-retenir", "fond", 3],
  ["pastille « À retenir » sur passage", "point-retenir", "note-retenir", 3],
  // La fenêtre d'une note (7 décembre 2026) : l'invitation grise dans le post-it, sur la couleur
  // du type ; « Voir dans la leçon » au pied ; la poubelle rouge sur la carte (« texte rouge sur
  // carte », plus haut).
  ["invitation sur post-it « Pas compris »", "invite-postit", "note-comprends", 4.5],
  ["invitation sur post-it « Ma question »", "invite-postit", "note-question", 4.5],
  ["invitation sur post-it « À vivre »", "invite-postit", "note-vivre", 4.5],
  ["invitation sur post-it « Pour prier »", "invite-postit", "note-prier", 4.5],
  ["invitation sur post-it « Ça m’encourage »", "invite-postit", "note-encourage", 4.5],
  ["invitation sur post-it « À retenir »", "invite-postit", "note-retenir", 4.5],
  ["« Voir dans la leçon » de la fenêtre d’une note", "note-voir", "carte", 4.5],
  // Les questions avant d'effacer, sur leur fond (plus clair que la carte en sombre).
  ["titre d’une question avant d’effacer", "encre", "confirmation-fond", 4.5],
  ["explication d’une question avant d’effacer", "texte-doux", "confirmation-fond", 4.5],
  ["poubelle et « Oui » d’une question avant d’effacer", "danger-texte", "confirmation-fond", 4.5],
  // Le petit message du bas : couleurs du texte et du fond inversées.
  ["message du bas", "fond", "encre", 4.5],
  // Design « Épure » (26 novembre 2026) : bouton principal, filet épais,
  // réponse relue, barre de navigation du bas.
  ["texte du bouton principal", "sur-bouton", "bouton", 4.5],
  ["filet épais sur la page", "filet-fort", "fond", 3],
  ["magenta sur teinte", "magenta", "teinte", 4.5],
  // Invitation à installer : fond gris léger (26 novembre 2026).
  ["texte sur gris léger", "encre", "gris-leger", 4.5],
  ["violet sur gris léger", "violet", "gris-leger", 4.5],
  ["magenta sur gris léger", "magenta", "gris-leger", 4.5],
  ["texte adouci sur gris léger", "texte-doux", "gris-leger", 4.5],
  ["texte adouci sur teinte", "texte-doux", "teinte", 4.5],
  ["onglet inactif de la barre du bas", "nav-texte", "fond", 4.5],
  ["onglet actif de la barre du bas", "nav-icone-active", "fond", 4.5],
];

let echecs = 0;
for (const [nom, avant, arriere, seuil] of PAIRES) {
  for (const [theme, table] of [["clair", clair], ["sombre", sombre]]) {
    const rapport = contraste(table[avant], table[arriere]);
    const ok = rapport >= seuil;
    if (!ok) echecs++;
    const marque = ok ? "  " : "✗ ";
    console.log(`${marque}${theme.padEnd(7)} ${nom.padEnd(42)} ${rapport.toFixed(2)} (min ${seuil})`);
  }
}

console.log(
  echecs
    ? `\n${echecs} contraste(s) sous le seuil.`
    : "\nTous les contrastes atteignent le seuil WCAG AA."
);
if (echecs) process.exit(1);
