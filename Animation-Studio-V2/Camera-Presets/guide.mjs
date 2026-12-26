// Shared by the offline lab and the discovery catalog.
export function cameraGuide(markdown) {
  const entries = new Map();
  for (const line of markdown.split(/\r?\n/)) {
    const row = line.match(/^\| `(\w+)` \| ([^|]+) \|$/);
    if (!row) continue;
    if (entries.has(row[1])) throw Error('Duplicate camera cue ' + row[1]);
    entries.set(row[1], row[2].trim());
  }
  return Object.fromEntries(entries);
}
