let annonce = null;

function creerAnnonce() {
  annonce = document.createElement("div");
  annonce.className = "annonce";
  annonce.setAttribute("role", "status");
  annonce.inert = true;
  annonce.innerHTML = '<span class="annonce__texte"></span><button type="button" class="annonce__bouton" hidden></button>';
  document.body.appendChild(annonce);
}

let minuterieAnnonce = null;

let actionAnnonce = null;

let finAnnonce = null;

export let annonceGardee = false;

export function annoncer(texte, action) {
  clearTimeout(minuterieAnnonce);
  if (finAnnonce && (!action || action.fin !== finAnnonce)) finAnnonce();
  finAnnonce = action && action.fin ? action.fin : null;
  annonceGardee = Boolean(action && action.garder);
  annonce.querySelector(".annonce__texte").textContent = texte;
  const bouton = annonce.querySelector(".annonce__bouton");
  actionAnnonce = action ? action.faire : null;
  bouton.hidden = !action;
  if (action) bouton.textContent = action.libelle;
  annonce.inert = false;
  annonce.classList.add("annonce--visible");

  minuterieAnnonce = setTimeout(cacherAnnonce, action ? 4000 : 3500);
}

export function cacherAnnonce({ sansFin = false } = {}) {
  clearTimeout(minuterieAnnonce);
  annonce.classList.remove("annonce--visible");
  annonce.inert = true;
  actionAnnonce = null;
  annonceGardee = false;
  const fin = finAnnonce;
  finAnnonce = null;
  if (fin && !sansFin) fin();
}

export function installerAnnonce() {
  creerAnnonce();

  annonce.querySelector(".annonce__bouton").addEventListener("click", () => {
    const faire = actionAnnonce;
    cacherAnnonce({ sansFin: true });
    if (faire) faire();
  });
}
