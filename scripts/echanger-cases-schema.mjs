// Échange les cases gauche et droite d'un schéma qui se lit dans un ordre, pour une langue qui
// s'écrit de droite à gauche (docs/plan-arabe.md, décision du 12 décembre 2026) : dans « Comment
// le Christianisme a commencé », la crucifixion (en haut à gauche) précède la résurrection (en
// haut à droite) ; un lecteur arabe lit de droite à gauche. Les dessins ne sont pas retournés
// (Apple, « Right to left » : « Avoid flipping images like photographs, illustrations ») : chaque
// case garde son dessin et son texte, seules les places changent. Le titre et le trait
// horizontal ne bougent pas ; le trait vertical, dessiné à la main, se déplace avec les cases.
//   node scripts/echanger-cases-schema.mjs <image d'entrée> <image de sortie>
// À lancer après scripts/traduire-schemas.mjs, sur l'image traduite. Même taille en sortie.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Les rangées de chaque schéma, mesurées sur l'image d'origine (820 × 700) le 12 décembre 2026 :
// haut et bas de la rangée (sans le titre ni le trait horizontal, y 377 à 386), et bords du
// trait vertical qui sépare ses deux cases (x 371 à 378 en haut, 387 à 393 en bas).
// « raccord » : le trait vertical croisait le trait horizontal ; ce croisement, resté sur place,
// est recouvert par un morceau voisin du trait horizontal ([x, y, largeur, hauteur] pris, puis
// [x, y] où le poser). Couper aussi le trait horizontal le cassait en morceaux (essayé).
const SCHEMAS = {
  "origine-christianisme.png": {
    rangees: [
      { haut: 68, bas: 376, traitDebut: 369, traitFin: 380 },
      { haut: 389, bas: 700, traitDebut: 385, traitFin: 395 },
    ],
    raccord: { pris: [330, 372, 34, 21], pose: [364, 372] },
  },
};

const { chromium } = await import(pathToFileURL(path.join(os.homedir(), ".claude/skills/verifier-animations/node_modules/playwright-core/index.mjs")).href);
const [entree, sortie] = process.argv.slice(2);
const schema = SCHEMAS[path.basename(entree)];
if (!schema) {
  console.error(`Aucune rangée connue pour ${path.basename(entree)} (voir SCHEMAS).`);
  process.exit(1);
}
const navigateur = await chromium.launch({ channel: "chrome" });
try {
  const page = await navigateur.newPage();
  const donnees = await page.evaluate(
    async ([src, { rangees, raccord }]) => {
      const image = new Image();
      await new Promise((ok) => {
        image.onload = ok;
        image.src = src;
      });
      const toile = document.createElement("canvas");
      toile.width = image.width;
      toile.height = image.height;
      const ctx = toile.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const l = image.width;
      for (const r of rangees) {
        const h = r.bas - r.haut;
        const gauche = ctx.getImageData(0, r.haut, r.traitDebut, h);
        const trait = ctx.getImageData(r.traitDebut, r.haut, r.traitFin - r.traitDebut, h);
        const droite = ctx.getImageData(r.traitFin, r.haut, l - r.traitFin, h);
        // Droite, puis trait, puis gauche : la case de droite passe en premier.
        ctx.putImageData(droite, 0, r.haut);
        ctx.putImageData(trait, l - r.traitFin, r.haut);
        ctx.putImageData(gauche, l - r.traitFin + (r.traitFin - r.traitDebut), r.haut);
      }
      if (raccord) {
        const [x, y, w, h] = raccord.pris;
        ctx.putImageData(ctx.getImageData(x, y, w, h), raccord.pose[0], raccord.pose[1]);
      }
      return toile.toDataURL("image/png").split(",")[1];
    },
    ["data:image/png;base64," + fs.readFileSync(entree).toString("base64"), schema]
  );
  fs.writeFileSync(sortie, Buffer.from(donnees, "base64"));
  const a = fs.readFileSync(entree);
  const n = fs.readFileSync(sortie);
  console.log(`${path.basename(sortie)} : entrée ${a.readUInt32BE(16)}×${a.readUInt32BE(20)}, sortie ${n.readUInt32BE(16)}×${n.readUInt32BE(20)}`);
} finally {
  await navigateur.close();
}
