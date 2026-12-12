import { icone, TRACES } from "../outils/icones.js";
import { deDroiteAGauche, t } from "../outils/textes.js";
import { ETIQUETTES, etiquetteDe } from "./donnees.js";

const MARGE = 12;

export function creerMenuType(carte, { surChoix }) {
  const titre = carte.querySelector(".feuille__titre");
  titre.innerHTML = `
    <button type="button" class="note-type" id="note-type" aria-haspopup="menu" aria-expanded="false"
        aria-controls="note-type-menu" aria-describedby="note-type-aide">
      <span class="pastille" aria-hidden="true"></span><span class="note-type__nom"></span>${icone(TRACES.chevronBas, 18)}
    </button>
    <span class="visuellement-cache" id="note-type-aide">${t("notes.fenetre.type")}</span>`;
  const bouton = titre.querySelector(".note-type");

  const menu = document.createElement("div");
  menu.className = "note-menu";
  menu.id = "note-type-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-labelledby", "note-type-aide");
  menu.tabIndex = -1;
  menu.innerHTML = `
    <div class="note-menu__interieur">
      <div class="note-menu__tete" aria-hidden="true"></div>
      <div class="note-menu__autres"></div>
    </div>`;
  carte.appendChild(menu);
  const interieur = menu.querySelector(".note-menu__interieur");

  let ouvert = false;

  const lignes = () => [...menu.querySelectorAll(".note-menu__ligne")];

  let depuisLeDebut = 0;
  function caler() {
    const b = bouton.getBoundingClientRect();
    const c = carte.getBoundingClientRect();
    depuisLeDebut = (deDroiteAGauche() ? c.right - b.right : b.left - c.left) - MARGE;
    menu.style.insetInlineStart = `${depuisLeDebut}px`;
    menu.style.top = `${b.top - c.top}px`;
    menu.style.width = `${b.width + 2 * MARGE}px`;
    menu.style.height = `${b.height}px`;
  }

  function mettreAJour(cle) {
    const e = etiquetteDe(cle);
    bouton.querySelector(".pastille").className = `pastille pastille--${e.cle}`;
    bouton.querySelector(".note-type__nom").textContent = e.nom;
    menu.querySelector(".note-menu__tete").innerHTML =
      `<span class="pastille pastille--${e.cle}"></span><span>${e.nom}</span>${icone(TRACES.chevronBas, 18)}`;
    menu.querySelector(".note-menu__autres").innerHTML = ETIQUETTES.filter((x) => x.cle !== cle)
      .map(
        (x) =>
          `<button type="button" class="note-menu__ligne" role="menuitem" tabindex="-1" data-type="${x.cle}">` +
          `<span class="pastille pastille--${x.cle}" aria-hidden="true"></span>${x.nom}</button>`
      )
      .join("");
  }

  function ouvrir(focusSur = "premier") {
    if (ouvert) return;
    ouvert = true;
    caler();
    menu.offsetWidth;
    menu.classList.add("note-menu--ouvert");
    bouton.setAttribute("aria-expanded", "true");
    const largeurMax = carte.clientWidth - depuisLeDebut - 8;
    menu.style.width = `${Math.min(interieur.offsetWidth, largeurMax)}px`;
    menu.style.height = `${interieur.offsetHeight}px`;

    if (focusSur === "menu") return menu.focus({ preventScroll: true });
    const toutes = lignes();
    (focusSur === "dernier" ? toutes.at(-1) : toutes[0])?.focus({ preventScroll: true });
  }

  function fermer({ rendreFocus = false } = {}) {
    if (!ouvert) return;
    ouvert = false;
    menu.classList.remove("note-menu--ouvert");
    bouton.setAttribute("aria-expanded", "false");
    caler();
    if (rendreFocus) bouton.focus({ preventScroll: true });
  }

  bouton.addEventListener("click", (evenement) =>
    ouvert ? fermer({ rendreFocus: true }) : ouvrir(evenement.detail > 0 ? "menu" : "premier")
  );
  bouton.addEventListener("keydown", (evenement) => {
    if (evenement.key !== "ArrowDown" && evenement.key !== "ArrowUp") return;
    evenement.preventDefault();
    ouvrir(evenement.key === "ArrowUp" ? "dernier" : "premier");
  });

  menu.addEventListener("click", (evenement) => {
    const ligne = evenement.target.closest(".note-menu__ligne");
    if (!ligne) return fermer({ rendreFocus: true });
    fermer({ rendreFocus: true });
    surChoix(ligne.dataset.type);
  });

  menu.addEventListener("keydown", (evenement) => {
    const toutes = lignes();
    const rang = toutes.indexOf(document.activeElement);
    const aller = (i) => toutes[(i + toutes.length) % toutes.length].focus({ preventScroll: true });
    if (evenement.key === "ArrowDown") aller(rang + 1);
    else if (evenement.key === "ArrowUp") aller(rang < 0 ? toutes.length - 1 : rang - 1);
    else if (evenement.key === "Home") aller(0);
    else if (evenement.key === "End") aller(toutes.length - 1);
    else if (evenement.key === "Escape") {

      evenement.stopPropagation();
      fermer({ rendreFocus: true });
    } else if (evenement.key === "Tab") {
      fermer();
      return;
    } else return;
    evenement.preventDefault();
  });

  carte.addEventListener("click", (evenement) => {
    if (ouvert && !menu.contains(evenement.target) && !bouton.contains(evenement.target)) fermer();
  });

  return { mettreAJour, fermer, estOuvert: () => ouvert, caler };
}
