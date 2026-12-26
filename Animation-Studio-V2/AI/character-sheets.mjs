// One source for the offline renderer and card crop coordinates.
export const sheets = {
  characters: { name: 'Hybrid-Cast', columns: 7, width: 206, height: 324 },
  costumes: { name: 'Hybrid-Costumes', columns: 6, width: 221, height: 335 },
};
export const labelHeight = 32;
export function previewCell(category, i) {
  const { columns, width, height } = sheets[category];
  return [(i % columns) * width, Math.floor(i / columns) * (height + labelHeight), width, height];
}
