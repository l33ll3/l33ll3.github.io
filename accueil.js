// Accueil : l'icône de l'app choisie s'agrandit jusqu'à remplir la carte et révèle sa scène entière,
// pendant que l'ancienne retourne dans son icône.

const DUREE = 320; // l'icône s'ouvre
const TEXTE = { delay: 120, duration: 120 }; // le texte arrive avant qu'elle ait fini
const TELEPHONE = { delay: 150, duration: 170 }; // puis le téléphone, qui se pose en même temps qu'elle
const COURBE = "cubic-bezier(.5, 0, .12, 1)";

const liste = document.querySelector(".voeux");
const voeux = [...liste.querySelectorAll(".voeu")];
const blocs = [...document.querySelectorAll(".entete, .intro, .voeu, .pied")]; // tout ce qui se déplace sur téléphone
const ordinateur = matchMedia("(min-width: 1000px)");
const calme = matchMedia("(prefers-reduced-motion: reduce)");
let enCours = []; // les animations à arrêter si on clique pendant le mouvement

const partie = (voeu, nom) => voeu.querySelector("." + nom);

// La place d'un élément dans la liste, et celle du dessin dans cet élément.
function place(element) {
  const l = liste.getBoundingClientRect();
  const r = element.getBoundingClientRect();
  return { x: r.left - l.left, y: r.top - l.top, l: r.width, h: r.height };
}
function cadreIcone(voeu) {
  const icone = partie(voeu, "icone");
  const p = place(icone);
  // L'icône est le carré de 1024 placé à (900, 20) dans la scène de 2500 × 1100.
  const k = p.l / 1024;
  return { ...p, rayon: getComputedStyle(icone).borderRadius, dx: -900 * k, dy: -20 * k, largeur: 2500 * k };
}
function cadreScene(voeu) {
  const scene = partie(voeu, "scene");
  const p = place(scene);
  const dessin = place(scene.querySelector("img"));
  const rayon = ordinateur.matches ? getComputedStyle(partie(voeu, "carte")).borderRadius : "26px 26px 0 0";
  return { ...p, rayon, dx: dessin.x - p.x, dy: dessin.y - p.y, largeur: dessin.l };
}

function voler(voeu, de, vers) {
  const vol = document.createElement("div");
  vol.className = "vol " + voeu.classList[1]; // cpret, clibre ou cquizz, pour ses couleurs
  vol.setAttribute("aria-hidden", "true");
  const dessin = partie(voeu, "scene").querySelector("img").cloneNode();
  const base = Math.max(de.largeur, vers.largeur);
  dessin.style.width = base + "px";
  vol.append(dessin);
  liste.append(vol);

  const boite = (c) => ({ left: c.x + "px", top: c.y + "px", width: c.l + "px", height: c.h + "px", borderRadius: c.rayon });
  const image = (c) => ({ transform: `translate(${c.dx}px, ${c.dy}px) scale(${c.largeur / base})` });
  const options = { duration: DUREE, easing: COURBE, fill: "both" };
  const mouvement = vol.animate([boite(de), boite(vers)], options);
  dessin.animate([image(de), image(vers)], options);
  enCours.push(() => { mouvement.cancel(); vol.remove(); });
  return mouvement.finished.catch(() => {});
}

function arreter() {
  enCours.forEach((fin) => fin());
  enCours = [];
  document.documentElement.classList.remove("arrivee");
  voeux.forEach((v) => partie(v, "carte").classList.remove("en-vol"));
}

function basculer(nouveau) {
  voeux.forEach((v) => {
    v.toggleAttribute("data-ouvert", v === nouveau);
    partie(v, "tuile").setAttribute("aria-expanded", v === nouveau);
  });
}

function entrer(voeu) {
  const options = { easing: "cubic-bezier(.2, .8, .3, 1)", fill: "backwards" };
  const texte = partie(voeu, "contenu").animate([{ opacity: 0, transform: "translateX(-12px)" }, { opacity: 1, transform: "none" }], { ...options, ...TEXTE });
  const telephone = partie(voeu, "telephone").animate([{ opacity: 0, transform: "translateY(70px)" }, { opacity: 1, transform: "none" }], { ...options, ...TELEPHONE });
  enCours.push(() => { texte.cancel(); telephone.cancel(); });
}

async function choisir(nouveau) {
  const ancien = voeux.find((v) => v.hasAttribute("data-ouvert"));
  if (nouveau === ancien) return;
  arreter();

  const telephone = !ordinateur.matches;
  const avant = {
    icone: cadreIcone(nouveau),
    scene: cadreScene(ancien),
    hauts: blocs.map((b) => b.getBoundingClientRect().top),
    liste: liste.getBoundingClientRect().top,
  };
  basculer(nouveau);

  if (telephone) {
    // La carte s'ouvre à la place de la tuile touchée : la page ne saute pas.
    const i = blocs.indexOf(nouveau);
    scrollBy({ top: nouveau.getBoundingClientRect().top - avant.hauts[i], behavior: "instant" });
    partie(nouveau, "carte").focus({ preventScroll: true });
  }
  if (calme.matches) return;

  const carte = partie(nouveau, "carte");
  carte.classList.add("en-vol");
  const decalage = avant.liste - liste.getBoundingClientRect().top;
  const depuis = (c) => ({ ...c, y: c.y + decalage });
  // Mesuré avant que les tuiles ne glissent.
  const apres = { icone: cadreIcone(ancien), scene: cadreScene(nouveau) };

  if (telephone) {
    const ecarts = blocs.map((b, i) => avant.hauts[i] - b.getBoundingClientRect().top);
    blocs.forEach((b, i) => {
      const ecart = ecarts[i];
      if (Math.abs(ecart) < 1) return;
      const glisse = b.animate([{ transform: `translateY(${ecart}px)` }, { transform: "none" }], { duration: DUREE, easing: COURBE });
      enCours.push(() => glisse.cancel());
    });
    const ouvre = carte.animate(
      [{ clipPath: "inset(0 -8px calc(100% - 104px) 0 round 30px)" }, { clipPath: "inset(0 -8px -8px 0 round 30px)" }],
      { duration: DUREE, easing: COURBE },
    );
    enCours.push(() => ouvre.cancel());
  }

  voler(ancien, depuis(avant.scene), apres.icone);
  entrer(nouveau);
  const moi = enCours;
  await voler(nouveau, depuis(avant.icone), apres.scene);
  if (moi === enCours) arreter(); // sinon, un autre choix est arrivé entre-temps
}

voeux.forEach((v) => partie(v, "tuile").addEventListener("click", () => choisir(v)));

// Première visite sur ordinateur : la première app s'ouvre toute seule, pour montrer l'effet.
// C'est index.html qui décide, avant le premier affichage, pour que la carte ne clignote pas.
async function arrivee() {
  if (!document.documentElement.classList.contains("arrivee")) return;
  const voeu = voeux[0];
  const moi = enCours;
  try {
    await Promise.race([
      Promise.all([partie(voeu, "scene").querySelector("img").decode(), document.fonts.ready]),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
  } catch { /* sans l'image, on montre quand même la carte */ }
  await new Promise((r) => setTimeout(r, 150));
  if (moi !== enCours || !voeu.hasAttribute("data-ouvert")) return;
  partie(voeu, "carte").classList.add("en-vol");
  document.documentElement.classList.remove("arrivee");
  entrer(voeu);
  await voler(voeu, cadreIcone(voeu), cadreScene(voeu));
  if (moi === enCours) arreter();
}
arrivee();
