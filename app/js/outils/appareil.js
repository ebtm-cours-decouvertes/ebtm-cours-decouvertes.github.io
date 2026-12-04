export const moinsDeMouvement = window.matchMedia("(prefers-reduced-motion: reduce)");

export const auDoigt = window.matchMedia("(pointer: coarse)");

export const dureeDuStyle = (nom) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(nom)) || 0;

export function dejaInstallee() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

export function surIPhone() {
  const ua = navigator.userAgent;

  return /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function versionSafari() {
  const ua = navigator.userAgent;
  if (/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)) return 0;
  const trouve = /Version\/(\d+)/.exec(ua);
  return trouve ? Number(trouve[1]) : 0;
}

export function surOrdinateur() {
  return !auDoigt.matches && !dejaInstallee();
}

export const prochaineImage = () =>
  new Promise((suite) => {
    requestAnimationFrame(() => suite());
    setTimeout(suite, 50);
  });

export const attendre = (ms) => new Promise((suite) => setTimeout(suite, ms));

export const grandEcran = window.matchMedia("(min-width: 600px)");
