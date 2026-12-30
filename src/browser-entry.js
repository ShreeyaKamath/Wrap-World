const url = new URL(location.href);
if (url.searchParams.get("engine") === "legacy" || url.hash.startsWith("#puzzle=")) {
  const legacy = new URL("legacy.html", url);
  legacy.search = url.search;
  legacy.hash = url.hash;
  location.replace(legacy);
} else {
  const { mountRecovery } = await import("./ui/reliability.js");
  const recovery = mountRecovery();
  try {
    const app = await import("./ui/atlas.js");
    recovery.ready(app.enterSimpleMode, app.diagnosticSettings);
  } catch (error) {
    recovery.report(error);
  }
}
