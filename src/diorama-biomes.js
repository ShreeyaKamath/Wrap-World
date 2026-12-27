export const biomes = [
  ["#263f37", "#507662", "#8ac397", "#ffd486", 0x355c4e],
  ["#244c66", "#477c8f", "#75b6cf", "#ffcc93", 0x345e79],
  ["#263b29", "#546845", "#91a968", "#ffe19a", 0x425740],
  ["#432935", "#85545c", "#d08c81", "#ffd27d", 0x774852],
  ["#354b62", "#557b97", "#a9c6df", "#ffc293", 0x4b6888],
  ["#6a332c", "#a56342", "#db9472", "#ffdc8a", 0x874937],
  ["#254d49", "#4f8577", "#81bbac", "#ffcb9a", 0x36695f],
  ["#3b482a", "#6b7945", "#b1bc77", "#ffd18a", 0x536139],
  ["#633448", "#996370", "#d998a8", "#ffd8a0", 0x79475c],
  ["#38374b", "#646074", "#aaa5c7", "#ffe49f", 0x54526d],
];

export function biomeFor(chapter) {
  const [sky, horizon, clay, sun, wall] = biomes[chapter - 1] ?? biomes[0];
  return { sky, horizon, clay, sun, wall };
}

export function applyBiome(element, chapter) {
  const { sky, horizon, clay, sun } = biomeFor(chapter);
  for (const [key, color] of Object.entries({ sky, horizon, clay, sun })) {
    element.style.setProperty(`--d-${key}`, color);
  }
}
