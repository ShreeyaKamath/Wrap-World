import { checkPuzzleShape, compilePuzzle } from "./creator-schema.js";

export const MAX_CODE = 16000;
const PREFIX = "WW1";
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

// CRC-32 detects accidental corruption. It is not authentication.
function checksum(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ((crc ^ -1) >>> 0).toString(16).padStart(8, "0");
}
function encode(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function shareCode(puzzle) {
  compilePuzzle(puzzle);
  const bytes = encoder.encode(JSON.stringify(puzzle));
  if (bytes.length > Math.floor(MAX_CODE * .75) - 12) throw Error("The puzzle is too large to share.");
  return `${PREFIX}.${encode(bytes)}.${checksum(bytes)}`;
}

function extractCode(input) {
  if (typeof input !== "string" || input.length > MAX_CODE + 512) throw Error("The share code is too long.");
  const value = input.trim();
  if (!/^https?:\/\//i.test(value)) return value;
  let url;
  try { url = new URL(value); } catch { throw Error("This is not a valid share link."); }
  const params = new URLSearchParams(url.hash.slice(1));
  const code = params.get("puzzle");
  if (!code || params.getAll("puzzle").length !== 1) throw Error("The link does not contain a puzzle code.");
  return code;
}

export function readShareCode(input) {
  const code = extractCode(input);
  if (code.length > MAX_CODE) throw Error("The share code is too long.");
  const [version, payload, expected, ...extra] = code.split(".");
  if (version !== PREFIX) throw Error("Unsupported share-code version. Expected WW1.");
  if (extra.length || !/^[A-Za-z0-9_-]+$/.test(payload || "") || !/^[a-f0-9]{8}$/.test(expected || "")) throw Error("The share code is malformed.");
  let bytes;
  try { bytes = Uint8Array.from(atob(payload.replaceAll("-", "+").replaceAll("_", "/")), char => char.charCodeAt(0)); }
  catch { throw Error("The share-code payload is malformed."); }
  if (encode(bytes) !== payload || checksum(bytes) !== expected) throw Error("The puzzle code did not pass its integrity check.");
  let puzzle;
  try { puzzle = JSON.parse(decoder.decode(bytes)); } catch { throw Error("The payload is not a UTF-8 puzzle."); }
  checkPuzzleShape(puzzle);
  compilePuzzle(puzzle);
  return puzzle;
}

export function shareLink(code, location) {
  const url = new URL(location);
  url.hash = new URLSearchParams({ puzzle: code }).toString();
  return url.href;
}
