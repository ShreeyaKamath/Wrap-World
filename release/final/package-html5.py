"""Pack the plain static build for itch.io and validate the resulting archive."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

FINAL = Path(__file__).resolve().parent
DIST = FINAL.parents[1] / "dist"
OUT = FINAL / "wrap-world-html5.zip"

if not (DIST / "index.html").is_file() or (DIST / "showcase").exists():
    raise SystemExit("Run npm run build before packaging the game-only distribution.")

with ZipFile(OUT, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
    for file in sorted(DIST.rglob("*")):
        if file.is_file():
            archive.write(file, file.relative_to(DIST).as_posix())

with ZipFile(OUT) as archive:
    required = {"index.html", "sw.js", "manifest.webmanifest", "LICENSE",
                "src/vendor/three-r180/LICENSE", "css/fonts/inter-OFL.txt"}
    if not required <= set(archive.namelist()) or archive.testzip():
        raise SystemExit("The archive failed validation.")

digest = sha256(OUT.read_bytes()).hexdigest()
(FINAL / "SHA256SUMS.txt").write_text(f"{digest}  {OUT.name}\n", encoding="ascii")
print(f"{OUT.name}: {OUT.stat().st_size:,} bytes, root-level HTML verified")
