#!/usr/bin/env node
// Prépare la description des schémas d'une langue pour scripts/traduire-schemas.mjs : reprend les
// positions, polices et pavés du schéma anglais (docs/traduction/schemas/en.json, vérifié pixel par
// pixel) et y met les textes de la langue (docs/traduction/schemas/textes-<langue>.json, clés = textes
// français, « / » = retour à la ligne). Chaque texte reçoit une largeur maximale : trop long, il est
// réduit par traduire-schemas.mjs plutôt que de déborder.
//   node scripts/construire-schemas-langue.mjs <langue>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dossier = path.join(racine, "docs", "traduction", "schemas");
const langue = process.argv[2];
const modele = JSON.parse(fs.readFileSync(path.join(dossier, "en.json"), "utf8"));
const textes = JSON.parse(fs.readFileSync(path.join(dossier, `textes-${langue}.json`), "utf8"));

// Dans l'ordre des textes du modèle anglais : la clé française et la largeur disponible (px).
const PLACES = {
  "trinite.png": [["LE PÈRE", 220], ["est", 30], ["n'est pas", 95], ["n'est pas", 95], ["est", 50], ["est", 50], ["n'est pas", 190], ["DIEU", 150], ["LE FILS", 120], ["LE SAINT-ESPRIT", 300]],
  "origine-christianisme.png": [["Comment le Christianisme a commencé", 720], ["Après un ministère public, / Christ est publiquement crucifié", 330], ["Christ ressuscite publiquement / d'un tombeau public", 345], ["Christ se montre / publiquement aux gens", 310], ["Les gens racontent / à tout le monde ce qu'ils ont vu", 320]],
  "origine-autres-religions.png": [["Comment les autres religions ont commencé", 735], ["Songe privé & perso / au sujet de Dieu", 280], ["Rencontre privée avec être angélique", 370], ["ou", 90, true], ["ou", 90, true], ["Idée perso au sujet de Dieu", 300], ["Une personne raconte / aux autres ce qu'elle aurait vu", 310]],
};
// Polices avec repli pour les alphabets absents des premières (cyrillique : Helvetica Neue, Georgia).
const repli = (police) => police.replace("'Iowan Old Style', Georgia, serif", "'Iowan Old Style', Georgia, 'Times New Roman', serif");

const sortie = {};
for (const [figure, places] of Object.entries(PLACES)) {
  const dict = textes[figure] || {};
  const norm = (s) => s.replace(/[’']/g, "'").trim();
  const trouver = (cle) => {
    const k = Object.keys(dict).find((x) => norm(x) === norm(cle));
    if (!k) throw new Error(`${langue} : texte manquant pour « ${cle} » (${figure})`);
    return dict[k];
  };
  sortie[figure] = {
    paves: modele[figure].paves,
    textes: modele[figure].textes.map((t, i) => {
      const [cle, largeurMax, surFond] = places[i];
      const traduit = trouver(cle).split(/\s*\/\s*/).join("\n");
      // L'écriture arabe (arabe, persan) paraît plus petite que le latin à taille égale : un
      // cinquième de plus (Apple, « Right to left » : agrandir d'environ deux points). Vu le
      // 12 décembre 2026 sur le « est » vertical de la Trinité, à peine lisible en persan.
      const taille = /[\u0600-\u06FF]/.test(traduit) ? Math.round(t.taille * 1.2) : t.taille;
      return { ...t, texte: traduit, taille, police: repli(t.police), largeurMax, ...(surFond ? { surFond } : {}) };
    }),
  };
}
fs.writeFileSync(path.join(dossier, `${langue}.json`), JSON.stringify(sortie, null, 1) + "\n");
console.log(`docs/traduction/schemas/${langue}.json écrit (${Object.keys(sortie).length} schémas).`);
