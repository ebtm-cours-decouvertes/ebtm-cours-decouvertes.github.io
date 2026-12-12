// Dessine la version traduite des schémas : l'image d'origine, chaque mot français recouvert d'un
// pavé de la couleur du fond (prise autour du pavé dans l'image même), puis le texte traduit à la
// même place. Le résultat a exactement la taille de l'original.
//   node scripts/traduire-schemas.mjs docs/traduction/schemas/<langue>.json app/contenu/<langue>/figures
// Puis déclarer les figures de la langue dans app/contenu/langues.json (« figures »).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
const { chromium } = await import(pathToFileURL(path.join(os.homedir(), ".claude/skills/verifier-animations/node_modules/playwright-core/index.mjs")).href);
const [description, sortie] = process.argv.slice(2);
const SCHEMAS = JSON.parse(fs.readFileSync(description, "utf8"));
const FIG = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "app", "contenu", "figures");
fs.mkdirSync(sortie, { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
for (const [nom, schema] of Object.entries(SCHEMAS)) {
  const img = "data:image/png;base64," + fs.readFileSync(`${FIG}/${nom}`).toString("base64");
  const p = await (await b.newContext({ deviceScaleFactor: 1, viewport: { width: 1000, height: 900 } })).newPage();
  await p.setContent(`<body style="margin:0"><div id="c" style="position:relative;display:inline-block;overflow:hidden"><img id="i" src="${img}" style="display:block"></div></body>`);
  await p.waitForFunction(() => document.getElementById("i").complete);
  await p.evaluate((schema) => {
    const i = document.getElementById("i");
    const c = document.getElementById("c");
    const toile = document.createElement("canvas");
    toile.width = i.naturalWidth;
    toile.height = i.naturalHeight;
    const ctx = toile.getContext("2d");
    ctx.drawImage(i, 0, 0);
    // Couleur du fond : la plus fréquente sur le pourtour du pavé.
    const fond = ([x, y, w, h]) => {
      const compte = new Map();
      const prendre = (px, py) => {
        const d = ctx.getImageData(Math.max(0, Math.min(toile.width - 1, px)), Math.max(0, Math.min(toile.height - 1, py)), 1, 1).data;
        const cle = `${Math.round(d[0] / 4) * 4},${Math.round(d[1] / 4) * 4},${Math.round(d[2] / 4) * 4}`;
        compte.set(cle, (compte.get(cle) || 0) + 1);
      };
      for (let k = 0; k <= w; k += 2) { prendre(x + k, y - 2); prendre(x + k, y + h + 2); }
      for (let k = 0; k <= h; k += 2) { prendre(x - 2, y + k); prendre(x + w + 2, y + k); }
      const [rgb] = [...compte.entries()].sort((a, b) => b[1] - a[1])[0];
      return `rgb(${rgb})`;
    };
    for (const pave of schema.paves) {
      const [x, y, w, h, angle = 0] = pave;
      const d = document.createElement("div");
      d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${fond(pave)};transform:rotate(${angle}deg);transform-origin:center`;
      c.append(d);
    }
    for (const t of schema.textes) {
      const s = document.createElement("div");
      // Le sens du texte vient de sa propre écriture (W3C, « dir=auto » pour un texte inséré) :
      // sans lui, une phrase arabe ou persane prenait le sens de la page, et sa virgule finale
      // passait en tête de ligne (relevé par la relecture du persan, 12 décembre 2026).
      s.dir = "auto";
      s.textContent = t.texte;
      s.style.cssText = `position:absolute;left:${t.x}px;top:${t.y}px;transform:translate(-50%,-50%) rotate(${t.angle || 0}deg);white-space:pre;text-align:center;
        font:${t.graisse || 400} ${t.taille}px/${t.interligne || 1.2} ${t.police};color:${t.couleur || "#333"};letter-spacing:${t.espacement || 0}`;
      c.append(s);
      // « largeurMax » : un texte traduit plus long que la place disponible est réduit jusqu'à tenir.
      if (t.largeurMax) {
        let taille = t.taille;
        while (s.offsetWidth > t.largeurMax && taille > 8) s.style.fontSize = `${(taille -= 0.5)}px`;
      }
      // « surFond » : un mot posé sur un trait (« ou » entre deux traits) reçoit un fond de la
      // couleur de l'image, à la largeur du mot traduit : le trait s'interrompt autour de lui,
      // quelle que soit sa longueur.
      if (t.surFond) {
        const marge = 8;
        const [x, y, w, h] = [t.x - s.offsetWidth / 2 - marge, t.y - s.offsetHeight / 2, s.offsetWidth + 2 * marge, s.offsetHeight];
        const d = document.createElement("div");
        d.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${fond([x, y, w, h])}`;
        s.before(d);
      }
    }
  }, schema);
  await p.waitForTimeout(300);
  await p.locator("#c").screenshot({ path: path.join(sortie, nom) });
  await p.close();
}
await b.close();
for (const nom of Object.keys(SCHEMAS)) {
  const a = fs.readFileSync(`${FIG}/${nom}`), n = fs.readFileSync(path.join(sortie, nom));
  console.log(nom, `original ${a.readUInt32BE(16)}×${a.readUInt32BE(20)}`, `traduit ${n.readUInt32BE(16)}×${n.readUInt32BE(20)}`);
}
