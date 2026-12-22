const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const calm = () => reducedMotion.matches || document.body.dataset.calm === "true";

export function foldNavigation(event, change) {
  if (!event.isTrusted || calm() || !document.startViewTransition) {
    change();
    return;
  }
  document.body.dataset.dioramaTransition = "true";
  const transition = document.startViewTransition(change);
  transition.finished.catch(() => {}).finally(() => {
    delete document.body.dataset.dioramaTransition;
  });
}

export function installDioramaMotion() {
  const ring = document.createElement("span");
  ring.className = "diorama-pointer";
  ring.setAttribute("aria-hidden", "true");
  document.body.append(ring);
  addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || calm() || !matchMedia("(pointer: fine)").matches) {
      ring.removeAttribute("data-visible");
      return;
    }
    ring.style.translate = `${event.clientX}px ${event.clientY}px`;
    ring.toggleAttribute("data-visible", true);
    ring.toggleAttribute("data-action", Boolean(event.target.closest?.("button,a,summary")));
  }, { passive: true });
  document.addEventListener("pointerleave", () => ring.removeAttribute("data-visible"));
  document.addEventListener("click", event => {
    if (calm() || !event.isTrusted || !event.detail || !event.target.closest?.("button,a,summary,.stage")) return;
    const ripple = document.createElement("span");
    ripple.className = "diorama-ripple";
    ripple.setAttribute("aria-hidden", "true");
    ripple.style.left = `${event.clientX}px`;
    ripple.style.top = `${event.clientY}px`;
    ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
    document.body.append(ripple);
  });
}
