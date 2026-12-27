const url = new URL(location.href);
if (url.searchParams.get("engine") === "legacy" || url.hash.startsWith("#puzzle=")) {
  const legacy = new URL("legacy.html", url);
  legacy.search = url.search;
  legacy.hash = url.hash;
  location.replace(legacy);
} else {
  await import("./ui/atlas.js");
}
