// Also inlined in the offline catalog. Keep this function independent of Node and the DOM.
export function search(entries, query = '', category = '', group = '') {
  if (category && !entries.some((e) => e.category === category))
    throw RangeError('Unknown category ' + category);
  if (typeof query !== 'string' || query.length > 500) throw RangeError('Use up to 500 characters');
  const selected = group.trim().toLowerCase();
  const inGroup = (e) => e.category === 'props' && e.group?.toLowerCase() === selected;
  if (selected && ((category && category !== 'props') || !entries.some(inGroup)))
    throw RangeError('Unknown object group ' + group);
  const split = (s) =>
    s
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .match(/[a-z0-9ñ]+/g) ?? [];
  const stop = new Set(
    'a an the of in is sa ang at mga ng na si ay pa para kay ni walang may isang'.split(' '),
  );
  const words = [...new Set(split(query).filter((t) => !stop.has(t)))];
  const raw = query.trim().toLowerCase();
  const rows = [];
  for (const e of entries) {
    if (category && category !== e.category) continue;
    if (selected && !inGroup(e)) continue;
    const id = e.id.toLowerCase();
    const main = split(e.id);
    const translated = split(e.nameTerms ?? '');
    const terms = split(
      [
        e.group,
        e.placement,
        e.role,
        e.aliasOf,
        e.keywords,
        e.category,
        e.actions,
        e.anchors,
        e.cleanProps,
        e.phases,
        e.joints,
        e.direction?.mode,
      ].join(' '),
    );
    const cue = split(e.cue ?? '');
    let score = id === raw ? 10000 : id.startsWith(raw) && raw ? 24 : 0;
    for (const t of words) {
      if (main.includes(t)) score += 16;
      else if (translated.includes(t)) score += 13;
      else if (terms.includes(t)) score += 10;
      else if (cue.includes(t)) score += 3;
      else if (t.length >= 3 && main.some((k) => k.startsWith(t))) score += 4;
    }
    if (score || !raw) rows.push({ entry: e, score });
  }
  return rows.sort((a, b) => b.score - a.score).map((r) => r.entry);
}
