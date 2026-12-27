const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(pointer: fine)");
const calm = () => reducedMotion.matches || document.body.dataset.calm === "true";

export function deliverAtlasStar(origin, target) {
  target.focus({ preventScroll: true });
  if (calm() || !target.animate) return;
  const mark = target.querySelector(".node-token") || target;
  const end = mark.getBoundingClientRect();
  const token = document.createElement("span");
  token.className = "atlas-flight-token";
  token.setAttribute("aria-hidden", "true");
  token.textContent = "✦";
  token.style.left = `${origin.left + origin.width / 2}px`;
  token.style.top = `${origin.top + origin.height / 2}px`;
  document.body.append(token);
  const dx = end.left + end.width / 2 - origin.left - origin.width / 2;
  const dy = end.top + end.height / 2 - origin.top - origin.height / 2;
  const styles = getComputedStyle(token);
  const flight = token.animate([
    { transform: "translate(-50%, -50%) rotateY(-65deg) scale(.5)" },
    { transform: `translate(calc(-50% + ${dx * .55}px), calc(-50% + ${dy * .55 - 46}px)) rotateY(0deg)` },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.38)` }
  ], { duration: parseFloat(styles.getPropertyValue("--d-atlas-flight")), easing: styles.getPropertyValue("--d-ease").trim() });
  flight.finished.then(() => {
    if (mark.isConnected && !calm()) mark.animate([{ scale: "1" }, { scale: "1.24" }, { scale: "1" }], {
      duration: parseFloat(styles.getPropertyValue("--d-fold"))
    });
  }).catch(() => {}).finally(() => token.remove());
}

export function foldNavigation(event, change) {
  if (!event.isTrusted || calm() || !document.startViewTransition) {
    change();
    return;
  }
  const transition = document.startViewTransition(change);
  transition.ready.catch(() => {});
  transition.finished.catch(() => {});
}

export function installDioramaMotion() {
  const ring = document.createElement("span");
  ring.className = "diorama-pointer";
  ring.setAttribute("aria-hidden", "true");
  document.body.append(ring);
  addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || calm() || !finePointer.matches) {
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
    document.body.append(ripple);
    const animation = ripple.getAnimations()[0];
    if (animation) animation.finished.catch(() => {}).finally(() => ripple.remove());
    else ripple.remove();
  });
}
