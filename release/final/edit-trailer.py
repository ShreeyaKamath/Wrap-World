"""Assemble the release trailer from gameplay captures and screenshots."""
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

FINAL = Path(__file__).resolve().parent
MEDIA = FINAL / "media"
RELEASE = FINAL.parent
FFMPEG = os.environ.get("WRAP_FFMPEG", "ffmpeg")


def run(*arguments):
    subprocess.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *arguments], check=True)


def assemble():
    # Source, seconds, in-point. Still images use real browser captures.
    shots = [
        (MEDIA / "banner.jpg", 3, 0),
        (MEDIA / "title-animation.webm", 1.8, 0),
        (MEDIA / "main-menu.jpg", 2.2, 0),
        (MEDIA / "gameplay-with-audio.webm", 7.8, 0),
        (RELEASE / "trailer/wrap-world-trailer.mp4", 13, 29.6),
        (RELEASE / "phase-12b/chapter-2.jpg", 3, 0),
        (RELEASE / "phase-12b/chapter-8.jpg", 3, 0),
        (RELEASE / "phase-12b/chapter-10.jpg", 3, 0),
        (MEDIA / "mochi-follow.webm", 10.2, 1),
        (MEDIA / "victory.jpg", 3, 0),
        (MEDIA / "banner.jpg", 3, 0),
    ]
    frame = "scale=960:540:force_original_aspect_ratio=decrease,pad=960:540:(ow-iw)/2:(oh-ih)/2:color=0x12192b,setsar=1,fps=30"
    with TemporaryDirectory(prefix="wrap-trailer-") as directory:
        scratch = Path(directory)
        for index, (source, length, start) in enumerate(shots):
            clip = scratch / f"{index:02}.mp4"
            timing = ["-loop", "1"] if source.suffix == ".jpg" else ["-ss", str(start)]
            run(*timing, "-i", str(source), "-t", str(length), "-an", "-vf", frame,
                "-c:v", "libx264", "-preset", "fast", "-crf", "19", "-pix_fmt", "yuv420p", str(clip))
        sequence = scratch / "shots.txt"
        sequence.write_text("".join(f"file '{index:02}.mp4'\n" for index in range(len(shots))), encoding="ascii")
        seconds = sum(length for _, length, _ in shots)
        # The earlier trailer's original instrumental backs the montage. Use the
        # actual game mixer for the playable Cylinder Shortcut sequence at 7s.
        audio = (
            f"[1:a]volume='if(between(t,7,14.8),0.10,0.72)':eval=frame,"
            f"afade=t=in:d=0.65,afade=t=out:st={seconds-1.5}:d=1.5[bed];"
            "[2:a]atrim=duration=7.8,adelay=7000:all=1[game];"
            "[bed][game]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.88[mix]"
        )
        run("-f", "concat", "-safe", "0", "-i", str(sequence),
            "-i", str(RELEASE / "trailer/wrap-world-trailer.mp4"),
            "-i", str(MEDIA / "gameplay-with-audio.webm"), "-t", str(seconds),
            "-filter_complex", audio, "-map", "0:v", "-map", "[mix]", "-c:v", "copy",
            "-c:a", "aac", "-movflags", "+faststart", str(MEDIA / "trailer.mp4"))


if __name__ == "__main__":
    assemble()
