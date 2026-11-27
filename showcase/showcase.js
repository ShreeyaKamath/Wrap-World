const gallery = document.querySelector(".gallery");
const dialog = document.querySelector(".lightbox");
let opener;
gallery.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link || !dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  opener = link;
  const image = dialog.querySelector("img");
  image.src = link.href;
  image.alt = link.querySelector("img").alt;
  dialog.querySelector("p").textContent = link.querySelector("span").textContent;
  dialog.showModal();
});
dialog.querySelector("button").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => opener?.focus());
document.querySelector("video source").addEventListener("error", () => {
  document.querySelector(".media-status").hidden = false;
});

const preview = document.querySelector(".hero-preview video");
const previewToggle = document.querySelector(".hero-motion");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let inView = false, playingRequested;
function syncHero() {
  const automatic = !calm.matches && !navigator.connection?.saveData;
  if (document.hidden || !inView || !(playingRequested ?? automatic)) { preview.pause(); return; }
  if (!preview.hasAttribute("src")) preview.src = preview.dataset.clip;
  if (preview.paused) preview.play().catch(() => {});
}
previewToggle.hidden = false;
previewToggle.addEventListener("click", () => { playingRequested = preview.paused; syncHero(); });
preview.addEventListener("playing", () => { preview.toggleAttribute("data-playing", true); previewToggle.textContent = "Pause preview"; });
preview.addEventListener("pause", () => { preview.removeAttribute("data-playing"); previewToggle.textContent = "Play preview"; });
preview.addEventListener("error", () => { previewToggle.hidden = true; preview.removeAttribute("data-playing"); });
calm.addEventListener("change", () => { playingRequested = undefined; syncHero(); });
document.addEventListener("visibilitychange", syncHero);
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; syncHero(); }, { threshold: .25 });
  observer.observe(preview.parentElement);
} else {
  inView = true;
  playingRequested = false;
}
