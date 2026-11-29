// Runtuh — the two build materials and how strain shows on them.
// Wood bends further before it snaps; steel is stiffer but snaps sooner.
// Strain is drawn as a glow that runs green -> amber -> red.
export const MATERIALS = {
  wood: {
    label: 'Kayu',
    color: '#b57e3f',
    dark: '#8a5a28',
    light: '#e0aa63',
    stiffness: 0.9,
    breakStrain: 0.1,
    density: 1.0,
  },
  steel: {
    label: 'Baja',
    color: '#9aa7b5',
    dark: '#5f6d7a',
    light: '#ccd6df',
    stiffness: 1.0,
    breakStrain: 0.04,
    density: 2.2,
  },
};

function mixHex(a, b, k) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * k));
  return `rgb(${out[0]}, ${out[1]}, ${out[2]})`;
}

export function strainColor(strain, limit) {
  const t = Math.max(0, Math.min(1, strain / limit));
  if (t < 0.5) return mixHex('#7ec850', '#ffc93c', t / 0.5);
  return mixHex('#ffc93c', '#ff4d3d', (t - 0.5) / 0.5);
}
