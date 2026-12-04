const surLeMac = ["localhost", "127.0.0.1"].includes(location.hostname);

export function installerHorsConnexion() {
  if ("serviceWorker" in navigator && surLeMac) {
    navigator.serviceWorker.getRegistrations().then((inscrits) => inscrits.forEach((s) => s.unregister()));
    if ("caches" in window) caches.keys().then((noms) => noms.forEach((nom) => caches.delete(nom)));

    const SUIVIS = [
      "index.html",
      "style.css",
      "js/main.js",
      ...[...document.querySelectorAll('link[rel="modulepreload"]')].map((l) => l.getAttribute("href")),
      "contenu/fr/eglise.json",
    ];
    let empreinte = null;
    setInterval(async () => {
      if (document.hidden) return;
      try {
        const dates = await Promise.all(
          SUIVIS.map((f) => fetch(f, { method: "HEAD", cache: "no-store" }).then((r) => r.headers.get("last-modified")))
        );
        const nouvelle = dates.join("|");
        if (empreinte && nouvelle !== empreinte) location.reload();
        empreinte = nouvelle;
      } catch {

      }
    }, 1000);
  } else if ("serviceWorker" in navigator) {

    const enregistrer = () =>
      navigator.serviceWorker.register("./service-worker.js").catch((erreur) => {
        console.warn("Mode hors connexion indisponible :", erreur);
      });
    if (document.readyState === "complete") enregistrer();
    else window.addEventListener("load", enregistrer);
  }
}
