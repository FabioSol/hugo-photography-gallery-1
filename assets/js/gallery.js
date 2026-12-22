// gallery-1: Rooms. Places notes, loads photos around the viewer, opens the page where its URL points,
// and keeps the address bar on the current photo. ?debug=1 tags where each note was placed.
import { loadAround } from "js/photography/plate.js";
import { follow } from "js/photography/follow.js";
import { zoomable } from "js/photography/zoom.js";

const q = new URLSearchParams(location.search);
if (q.get("debug")) document.documentElement.classList.add("debug");
history.scrollRestoration = "manual";

const root = document.querySelector(".exhibition");
const entrance = root.querySelector(".entrance");
const onScreen = el => Math.abs(el.getBoundingClientRect().top) < innerHeight / 2;
// Where the viewer is, remembered while scrolling and frozen during a resize (rotation, Safari's bars collapsing):
// the browser's own scroll adjustments after a resize would otherwise move us to another story or photo.
let resizing = false;
let here = null;               // the story on screen (null = the entrance)

const stories = [...root.querySelectorAll(".story")].map(story => {
  const strip = story.querySelector(".strip");
  const plates = [...story.querySelectorAll(".plate")];
  // pinch / double-tap zooms a photo inside its frame; while zoomed, swiping along the wall pauses
  const zooms = plates.map(pl => zoomable(pl, { onChange: z => { strip.style.overflowX = z ? "hidden" : ""; } }));
  const unzoom = (except = null) => zooms.forEach((z, k) => { if (plates[k] !== except) z.reset(); });
  const placed = [...story.querySelectorAll(".frame")].filter(f => f.querySelector(".note")).map(frame => {
    const slide = frame.closest(".slide");
    const noteSlide = slide.nextElementSibling;
    return { frame, slide, noteSlide, noteText: noteSlide.querySelector(".wall-text"), label: frame.querySelector(".label"),
      note: frame.querySelector(".note"), cap: frame.querySelector(".cap"), plate: frame.querySelector(".plate") };
  });
  const visible = () => [...strip.children].filter(c => !c.hidden);
  const current = () => visible()[Math.round(strip.scrollLeft / strip.clientWidth)];
  let t, last = null;          // the slide on screen in this story
  const update = () => {
    if (resizing) return;
    story.classList.add("show"); clearTimeout(t); t = setTimeout(() => story.classList.remove("show"), 1500);
    const slide = current();
    if (slide !== last) unzoom(slide?.querySelector(".plate"));   // moved on: the previous photo zooms back out
    last = slide;
    loadAround(plates, Number(slide?.dataset.photoIndex ?? 0));
    if (slide && onScreen(story)) follow(slide.dataset.url, slide.dataset.title);
  };
  strip.addEventListener("scroll", update, { passive: true });
  return { story, strip, plates, placed, visible, current, update, unzoom, last: () => last };
});

/* Where does each note go? Beside (side wall >= 200px and the note no taller than the photo),
   else below (photo + note fit the screen; the pair is centred together), else its own slide after the photo. */
function placeNote(n) {
  const { frame, label, note, noteText, noteSlide, slide, plate, cap } = n;
  label.prepend(note); noteSlide.hidden = true; noteText.replaceChildren();
  const sr = slide.getBoundingClientRect(), pr = plate.getBoundingClientRect();
  const side = sr.right - parseFloat(getComputedStyle(slide).paddingRight) - pr.right - 24;
  if (side >= 200) {
    frame.dataset.place = "beside";
    frame.style.setProperty("--beside-w", Math.min(side, 300) + "px");
    if (label.offsetHeight <= pr.height) return "beside";
  }
  frame.dataset.place = "below";
  if (frame.offsetHeight <= slide.clientHeight - 24) return "below";
  frame.dataset.place = "own slide";
  noteText.append(note, cap.cloneNode(true));
  noteSlide.hidden = false;
  return "own slide";
}
function layout() {
  const report = [];
  for (const s of stories) {
    const keep = s.last() || s.current();                                // stay on the same photo/text across a rotation
    for (const n of s.placed) report.push({ photo: n.plate.dataset.id, place: placeNote(n) });
    if (!keep) continue;
    const target = keep.hidden ? s.visible().find(v => v.dataset.photoIndex === keep.dataset.photoIndex) : keep;
    s.strip.scrollLeft = Math.max(0, s.visible().indexOf(target)) * s.strip.clientWidth;
  }
  if (q.get("debug")) console.table(report);
}

/* Open where the URL points: the entrance, a story's title card, or a photo */
function start() {
  const id = root.dataset.start;
  if (!id) return scrollTo(0, 0);
  const slide = root.querySelector(`.slide[data-id="${CSS.escape(id)}"]`);
  const story = slide ? slide.closest(".story") : root.querySelector(`.story[data-story="${CSS.escape(id)}"]`);
  const s = stories.find(s => s.story === story);
  if (!s) return;
  here = story;
  scrollTo(0, story.offsetTop);
  s.strip.scrollLeft = slide ? s.visible().indexOf(slide) * s.strip.clientWidth : 0;
}

// Re-apply the opening position after the first frame and once the page has fully loaded (late layout: images,
// fonts, Safari's bars settling), until the viewer touches anything, so a shared link always lands on its photo.
let touched = false;
for (const ev of ["touchstart", "wheel", "keydown", "mousedown"]) addEventListener(ev, () => { touched = true; }, { passive: true, once: true });
const settleStart = () => { if (!touched) start(); };

layout();
start();
requestAnimationFrame(() => {
  settleStart();
  stories.forEach(s => s.update());
  document.documentElement.classList.remove("js-pending");
});
addEventListener("load", () => requestAnimationFrame(settleStart), { once: true });

addEventListener("scroll", () => {
  if (resizing) return;
  const s = stories.find(s => onScreen(s.story));
  here = s ? s.story : (onScreen(entrance) ? null : here);
  if (s) s.update();
  else if (onScreen(entrance)) follow(root.dataset.url, root.dataset.title);
}, { passive: true });

// A width change (rotation) moves everything: re-anchor on the remembered story and slide. A height-only change is
// Safari's bars collapsing or growing mid-swipe: scroll snapping handles it, and re-anchoring would yank the viewer
// back to where the swipe started.
// The layout width (not innerWidth): pinch-zoom on iPhone changes innerWidth, and must never look like a rotation.
const width = () => document.documentElement.clientWidth;
let rt, lastWidth = width();
addEventListener("resize", () => {
  const rotated = width() !== lastWidth;
  if (rotated) { resizing = true; stories.forEach(s => s.unzoom()); }
  clearTimeout(rt);
  rt = setTimeout(() => {
    layout();                                   // re-place notes; restores each story's slide
    if (rotated) {
      lastWidth = width();
      scrollTo(0, here ? here.offsetTop : 0);   // and the story itself, now that heights changed
      requestAnimationFrame(() => requestAnimationFrame(() => { resizing = false; }));
    }
  }, 150);
});

addEventListener("keydown", e => {
  const s = stories.find(s => onScreen(s.story));
  if (!s) return;
  if (e.key === "ArrowRight") s.strip.scrollBy({ left: s.strip.clientWidth, behavior: "smooth" });
  if (e.key === "ArrowLeft") s.strip.scrollBy({ left: -s.strip.clientWidth, behavior: "smooth" });
});
