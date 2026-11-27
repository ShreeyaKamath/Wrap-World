import { spawnSync } from "node:child_process";
import { access, copyFile, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ffmpeg = process.env.WRAP_FFMPEG || "ffmpeg";
const frames = process.env.WRAP_FRAMES || join(tmpdir(), "wrapworld-trailer-frames");
const staging = join(frames, "encoding");
const destination = import.meta.dirname;
await mkdir(staging, { recursive: true });
const defaultFont = process.platform === "win32" ? join(process.env.WINDIR || "C:/Windows", "Fonts/arialbd.ttf") :
  "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
await copyFile(process.env.WRAP_TITLE_FONT || defaultFont, join(staging, "title-font.ttf"));

const segments = [
  ["01", 8, "WHAT IF THE EDGE WASN’T THE END?", "card"],
  ["02a", 5, "EVERY EDGE HIDES ANOTHER PATH."], ["02b", 5, "EVERY EDGE HIDES ANOTHER PATH."],
  ["03a", 4, "FOLD SPACE. CHANGE PERSPECTIVE.", "Cylinder"],
  ["03b", 4, "FOLD SPACE. CHANGE PERSPECTIVE.", "Torus"],
  ["03c", 4, "FOLD SPACE. CHANGE PERSPECTIVE.", "Möbius strip"],
  ["04a", 3, "ONE WORLD. ENDLESS POSSIBILITIES.", "Portal chains"],
  ["04b", 3, "ONE WORLD. ENDLESS POSSIBILITIES.", "Directional gravity"],
  ["04c", 2, "ONE WORLD. ENDLESS POSSIBILITIES.", "Seam switches"],
  ["04d", 3, "ONE WORLD. ENDLESS POSSIBILITIES.", "Mirror worlds"],
  ["04e", 2, "ONE WORLD. ENDLESS POSSIBILITIES.", "Orientation gates"],
  ["05a", 5, "CREATE. SOLVE. SHARE."], ["05b", 4, "CREATE. SOLVE. SHARE."], ["05c", 3, "CREATE. SOLVE. SHARE."],
  ["06", 10, "AND FIND A LITTLE MAGIC ALONG THE WAY."],
  ["07a", 3, "THE UNIVERSE IS YOUR PUZZLE.", "Daily topology"],
  ["07b", 3, "THE UNIVERSE IS YOUR PUZZLE.", "Mastery Gold"],
  ["07c", 4, "THE UNIVERSE IS YOUR PUZZLE.", "Time trial and replay"],
  ["08", 10, "WRAP WORLD", "final"]
];
function run(args) {
  const result = spawnSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd: staging, stdio: "inherit" });
  if (result.status !== 0) throw result.error ?? new Error(`FFmpeg exited with ${result.status}`);
}
const text = (source, options) => `drawtext=fontfile=title-font.ttf:textfile=${source}:fontcolor=0xf4faff:${options}`;
for (const [clip, seconds, title, detail] of segments) {
  await access(join(frames, clip, "0000.jpg"));
  await writeFile(join(staging, "title.txt"), title);
  const filters = ["scale=1920:1080", "fps=30", "setsar=1"];
  if (detail === "card" || detail === "final") {
    filters.push("drawbox=x=0:y=0:w=iw:h=ih:color=0x081021@0.79:t=fill",
      text("title.txt", `fontsize=${detail === "card" ? 64 : 128}:x=(w-tw)/2:y=(h-th)/2-32`));
    if (detail === "final") {
      await writeFile(join(staging, "subtitle.txt"), "Fold the edges. Rewrite the rules.");
      await writeFile(join(staging, "callout.txt"), "Play in your browser.");
      filters.push(text("subtitle.txt", "fontsize=44:x=(w-tw)/2:y=592"),
        text("callout.txt", "fontsize=32:x=(w-tw)/2:y=682:enable='gte(t,4)'"));
    }
    filters.push("fade=t=in:st=0:d=1", `fade=t=out:st=${seconds - .65}:d=0.65`);
  } else {
    filters.push("drawbox=x=0:y=950:w=iw:h=130:color=0x081021@0.92:t=fill",
      "drawbox=x=72:y=983:w=4:h=44:color=0x91ebd8:t=fill",
      text("title.txt", "fontsize=35:x=95:y=987"));
    if (detail) {
      await writeFile(join(staging, "detail.txt"), detail);
      filters.push(text("detail.txt", "fontsize=27:x=w-tw-80:y=992"));
    }
  }
  run(["-framerate", "8", "-i", join(frames, clip, "%04d.jpg"), "-t", String(seconds), "-vf", filters.join(","),
    "-c:v", "libx264", "-threads", "4", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", `${clip}.mp4`]);
  console.log(`Encoded ${clip}`);
}
await writeFile(join(staging, "timeline.txt"), segments.map(([clip]) => `file '${clip}.mp4'`).join("\n") + "\n");
const silent = resolve(destination, "wrap-world-trailer-silent.mp4");
run(["-f", "concat", "-safe", "1", "-i", "timeline.txt", "-c", "copy", "-movflags", "+faststart", silent]);

// Original synthesized score. Chord layers swell slowly and a quiet bell phrase crosses each change.
const seconds = segments.reduce((total, segment) => total + segment[1], 0);
const sampleRate = 44100, samples = seconds * sampleRate, wave = Buffer.alloc(44 + samples * 2);
wave.write("RIFF"); wave.writeUInt32LE(wave.length - 8, 4); wave.write("WAVEfmt ", 8);
wave.writeUInt32LE(16, 16); wave.writeUInt16LE(1, 20); wave.writeUInt16LE(1, 22);
wave.writeUInt32LE(sampleRate, 24); wave.writeUInt32LE(sampleRate * 2, 28);
wave.writeUInt16LE(2, 32); wave.writeUInt16LE(16, 34); wave.write("data", 36); wave.writeUInt32LE(samples * 2, 40);
const chords = [[110, 164.81, 261.63], [87.31, 130.81, 220], [65.41, 130.81, 196], [98, 146.83, 246.94]];
const tau = 2 * Math.PI;
for (let i = 0; i < samples; i++) {
  const t = i / sampleRate, measure = Math.floor(t / 5), beat = t % 5;
  const chord = chords[measure % chords.length];
  const swell = Math.sin(Math.PI * beat / 5) ** 1.3;
  let sound = 0;
  for (const [index, hz] of chord.entries()) {
    sound += Math.sin(tau * hz * beat + .1 * Math.sin(t * .8 + index)) * swell * (.09 - index * .015);
  }
  const bellTime = t % 1.25, bell = chord[Math.floor(beat / 1.25) % chord.length] * 4;
  sound += (Math.sin(tau * bell * bellTime) + .22 * Math.sin(tau * bell * 2 * bellTime)) *
    .048 * Math.min(1, bellTime * 22) * Math.exp(-5 * bellTime);
  sound *= Math.min(1, t / 2, (seconds - t) / 3);
  wave.writeInt16LE(Math.round(sound * 32767), 44 + 2 * i);
}
await writeFile(join(staging, "score.wav"), wave);
run(["-i", silent, "-i", "score.wav", "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac",
  "-b:a", "128k", "-shortest", "-movflags", "+faststart", resolve(destination, "wrap-world-trailer.mp4")]);
console.log(`Rendered both ${seconds}s trailers at 1920×1080 / 30 fps.`);
