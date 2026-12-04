export function equiperBandeau(rangee) {
  const boutons = Array.from(rangee.querySelectorAll(":scope > button"));
  if (boutons.length < 2) return;
  const bulle = document.createElement("span");
  bulle.className = "bandeau-bulle";
  bulle.setAttribute("aria-hidden", "true");

  bulle.hidden = true;
  rangee.classList.add("bandeau--equipe");

  const cadreBulle = document.createElement("span");
  cadreBulle.className = "bandeau-cadre";
  cadreBulle.setAttribute("aria-hidden", "true");
  cadreBulle.append(bulle);

  rangee.prepend(cadreBulle);
  let place = -1;
  let cadre = null;
  let largeurConnue = rangee.offsetWidth;

  const choisi = () => boutons.findIndex((b) => b.matches('[aria-selected="true"], [aria-pressed="true"]'));

  const mesurer = (index) => {
    const bouton = boutons[index].getBoundingClientRect();
    const bandeau = cadreBulle.getBoundingClientRect();
    return {
      x: bouton.left - bandeau.left,
      y: bouton.top - bandeau.top,
      largeur: bouton.width,
      hauteur: bouton.height,
    };
  };
  const poser = (index, voyage) => {
    bulle.classList.toggle("bandeau-bulle--posee", !voyage);
    cadre = mesurer(index);
    bulle.style.top = `${cadre.y}px`;
    bulle.style.width = `${cadre.largeur}px`;
    bulle.style.height = `${cadre.hauteur}px`;
    bulle.style.setProperty("--bulle-x", `${cadre.x}px`);
    bulle.classList.remove("bandeau-bulle--bouge");

    void bulle.offsetWidth;
    if (voyage) bulle.classList.add("bandeau-bulle--bouge");
    else bulle.classList.remove("bandeau-bulle--posee");
    place = index;
  };
  const suivre = () => {
    const index = choisi();
    bulle.hidden = index < 0;
    if (index < 0) place = -1;
    else if (index !== place) poser(index, place >= 0);
    else {

      const mesure = mesurer(index);
      const bouge = ["x", "y", "largeur", "hauteur"].some((cle) => mesure[cle] !== cadre[cle]);
      if (bouge) poser(index, false);
    }
  };

  suivre();

  if ("ResizeObserver" in window) {
    new ResizeObserver(() => {
      if (rangee.offsetWidth === largeurConnue) return;
      largeurConnue = rangee.offsetWidth;
      if (place >= 0) poser(place, false);
    }).observe(rangee);
  }

  const veille = new MutationObserver(suivre);
  for (const bouton of boutons) {
    veille.observe(bouton, {
      attributes: true,
      attributeFilter: ["aria-selected", "aria-pressed"],
      childList: true,
      characterData: true,
      subtree: true,
    });
  }
}
