const VERSION = "2026-12-11-5";
const CACHE = `cours-decouvertes-${VERSION}`;

const FICHIERS = [
  "./",
  "./index.html",
  "./style.css",
  "./js/main.js",
  "./js/donnees/contenu.js",
  "./js/donnees/enregistrement.js",
  "./js/donnees/langue.js",
  "./js/ecrans/a-propos.js",
  "./js/ecrans/accueil.js",
  "./js/ecrans/eglise.js",
  "./js/ecrans/lecon.js",
  "./js/ecrans/plus.js",
  "./js/fenetres/confirmation.js",
  "./js/fenetres/figure.js",
  "./js/fenetres/itineraire.js",
  "./js/fenetres/verset.js",
  "./js/hors-connexion.js",
  "./js/installation.js",
  "./js/interface/annonce.js",
  "./js/interface/appui.js",
  "./js/interface/bandeaux.js",
  "./js/interface/ecriture.js",
  "./js/interface/feuilles.js",
  "./js/interface/glisser.js",
  "./js/interface/lecture.js",
  "./js/interface/liens.js",
  "./js/interface/page.js",
  "./js/navigation/barre-du-bas.js",
  "./js/navigation/ecran.js",
  "./js/navigation/fenetres.js",
  "./js/navigation/historique.js",
  "./js/navigation/routeur.js",
  "./js/notes/donnees.js",
  "./js/notes/fenetre.js",
  "./js/notes/liste.js",
  "./js/notes/menu-type.js",
  "./js/notes/passages.js",
  "./js/notes/retrait.js",
  "./js/notes/selection.js",
  "./js/outils/appareil.js",
  "./js/outils/html.js",
  "./js/outils/icones.js",
  "./js/outils/textes.js",
  "./js/reglages.js",
  "./polices/inter-tight.woff2",
  "./polices/bricolage-grotesque.woff2",
  "./manifest.webmanifest",
  "./icones/icone.svg",
  "./icones/icone-192.png",
  "./icones/icone-512.png",
  "./icones/icone-maskable-512.png",
  "./icones/icone-180.png",
  "./icones/logo-ebtm-silhouette.png",
  "./icones/coche-terminee.svg",
  "./qr-cours-decouvertes.png",
  "./contenu/langues.json",
  "./contenu/fr/index.json",
  "./contenu/fr/interface.json",
  "./contenu/fr/a-propos.json",
  "./contenu/fr/eglise.json",
  "./contenu/fr/versets.json",
  "./contenu/fr/versets-documents.json",
];

const FICHIERS_D_UNE_LANGUE = ["index.json", "interface.json", "a-propos.json", "eglise.json", "versets.json", "versets-documents.json"];

const depuisServeur = (adresse) => new Request(adresse, { cache: "reload" });

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(FICHIERS.map(depuisServeur));

      try {

        const ajouter = (adresse) => cache.add(depuisServeur(adresse));
        const langues = await (await cache.match("./contenu/langues.json")).json();
        const suite = [];
        for (const langue of langues) {
          const { code } = langue;
          const dossier = `./contenu/${code}`;

          suite.push(...(langue.figures || []).map((f) => ajouter(`${dossier}/figures/${f}`)));
          const fichiers = FICHIERS_D_UNE_LANGUE.filter((f) => langue.versets || !f.startsWith("versets"));
          if (code !== "fr") await Promise.allSettled(fichiers.map((f) => ajouter(`${dossier}/${f}`)));
          const reponse = await cache.match(`${dossier}/index.json`);
          if (!reponse) continue;
          const index = await reponse.json();
          suite.push(
            ...index.lecons.map((l) => ajouter(`${dossier}/lecons/${l.fichier}`)),
            ...(index.documents || []).map((d) => ajouter(`${dossier}/documents/${d.fichier}`))
          );
          if (code === "fr") suite.push(...(index.figures || []).map((f) => ajouter(`./contenu/figures/${f}`)));
        }
        await Promise.allSettled(suite);
      } catch (erreur) {
        console.warn("Leçons non mises en cache à l'installation :", erreur);
      }
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    (async () => {
      const noms = await caches.keys();
      await Promise.all(noms.filter((nom) => nom !== CACHE).map((nom) => caches.delete(nom)));
      await self.clients.claim();
    })()
  );
});

const ANCIENNE_ADRESSE =
  /^(.*\/contenu\/)((?:index|interface|a-propos|eglise|versets|versets-documents)\.json|(?:lecons|documents)\/[^/]+)$/;

self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  const url = new URL(requete.url);
  if (requete.method !== "GET" || url.origin !== self.location.origin) return;

  const ancienne = url.pathname.match(ANCIENNE_ADRESSE);
  if (ancienne) {
    const adresse = `${ancienne[1]}fr/${ancienne[2]}`;
    evenement.respondWith(
      (async () => (await (await caches.open(CACHE)).match(adresse)) || fetch(adresse, { cache: "no-cache" }))()
    );
    return;
  }

  evenement.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const enCache = await cache.match(requete, { ignoreSearch: true });

      const depuisReseau = fetch(requete.url, { cache: "no-cache" })
        .then((reponse) => {
          if (reponse && reponse.ok) cache.put(requete, reponse.clone());
          return reponse;
        })
        .catch(() => null);

      if (enCache) {
        evenement.waitUntil(depuisReseau);
        return enCache;
      }
      const reponse = await depuisReseau;
      if (reponse) return reponse;

      if (requete.mode === "navigate") return cache.match("./index.html");
      return new Response("Hors connexion", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    })()
  );
});
