const openers = new WeakMap();
const observed = new WeakSet();

export function showGameDialog(dialog, opener = document.activeElement) {
  if (dialog.open) return;
  openers.set(dialog, { opener, previous: document.activeElement });
  if (!observed.has(dialog)) {
    observed.add(dialog);
    dialog.addEventListener("close", () => {
      if (dialog.open) return;
      const { opener: target, previous } = openers.get(dialog) || {};
      openers.delete(dialog);
      const focused = document.activeElement;
      if (focused && focused !== document.body && focused !== target && focused !== previous && !dialog.contains(focused)) return;
      if (target?.isConnected && !target.closest("[hidden]") && !target.disabled &&
          (!document.querySelector("dialog[open]") || target.closest("dialog[open]"))) target.focus({ preventScroll: true });
    });
  }
  if (typeof dialog.showModal === "function") dialog.showModal();
  else document.getElementById("platformNotice").hidden = false;
}
