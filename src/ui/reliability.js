export const VERSION = "3.0.0";

export function diagnostics(error, browser, settings = {}) {
  const selected = {};
  for (const key of ["quality", "foldMode", "calm", "palette", "followMotion", "muted"]) {
    if (["string", "boolean"].includes(typeof settings[key])) selected[key] = settings[key];
  }
  const name = error?.name;
  return { version: VERSION, browser, settings: selected,
    lastError: /^[A-Za-z]{1,32}Error$/.test(name) ? name : "UnexpectedError" };
}

export function mountRecovery() {
  const dialog = document.getElementById("atlas-recovery");
  let last;
  let running = false;
  let settings = () => ({});
  let simple = () => {};
  function report(error) {
    last = error;
    if (dialog.open) return;
    for (const open of document.querySelectorAll("dialog[open]")) open.close();
    dialog.showModal();
  }
  addEventListener("error", event => { if (event.error) report(event.error); });
  addEventListener("unhandledrejection", event => { event.preventDefault(); report(event.reason); });
  addEventListener("atlas-error", event => report(event.detail));
  document.getElementById("atlas-simple").onclick = () => {
    dialog.close();
    if (running) simple();
    else {
      const address = new URL(location.href);
      address.searchParams.set("simple", "1");
      location.replace(address);
    }
  };
  document.getElementById("atlas-copy-diagnostics").onclick = async () => {
    const text = JSON.stringify(diagnostics(last, navigator.userAgent, settings()), null, 2);
    const note = document.getElementById("atlas-diagnostics");
    try { await navigator.clipboard.writeText(text); note.textContent = "Diagnostics copied."; }
    catch { note.textContent = text; }
  };
  return { report, ready(enterSimple, readSettings) { running = true; simple = enterSimple; settings = readSettings; } };
}

export async function registerUpdates(canOffer, button, note) {
  if (!("serviceWorker" in navigator)) return () => {};
  let registration;
  let accepted = false;
  const controller = navigator.serviceWorker.controller;
  const refresh = () => {
    button.hidden = !(controller && registration?.waiting && canOffer());
  };
  try {
    registration = await navigator.serviceWorker.register("sw.js");
    if (!registration) return () => {};
  } catch {
    note.textContent = "Offline setup is unavailable. You can still play online.";
    return () => {};
  }
  function watch(worker) {
    worker?.addEventListener("statechange", () => {
      if (worker.state === "redundant" && controller && !registration.waiting) {
        note.textContent = "The update did not finish. Your current version is still available.";
      }
      refresh();
    });
  }
  watch(registration.installing);
  registration.addEventListener("updatefound", () => watch(registration.installing));
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (accepted) location.reload(); });
  button.onclick = () => {
    if (canOffer() && registration.waiting) {
      accepted = true;
      registration.waiting.postMessage("ACTIVATE_UPDATE");
      button.disabled = true;
    }
  };
  refresh();
  return refresh;
}
