// Authored from reviewed narration. A question or warning never creates a literal event.
export const verbs =
  'walk run climb escape reach grab carry lift putDown push pull lock open ignite drop throw fall surround break crash react signal show ring switch'.split(
    ' ',
  );
const categories =
  'physical dialogue thought reaction prediction negation flashback explanation hypothetical offscreen'.split(
    ' ',
  );
const id = (s) => typeof s === 'string' && /^[a-zA-Z][\w-]{0,63}$/.test(s);
const short = (s) => typeof s === 'string' && s.trim().length > 0 && s.length <= 480;
const unique = (a) => Array.isArray(a) && a.length <= 256 && a.every(id) && new Set(a).size === a.length;
function check(ok, key) {
  if (!ok) throw RangeError('actionMap: ' + key);
}
function fields(o, names) {
  check(
    o &&
      typeof o === 'object' &&
      !Array.isArray(o) &&
      Object.keys(o).every((k) => names.split(' ').includes(k)),
    names,
  );
}
export function validateActionMap(m, duration) {
  if (m === undefined) return;
  fields(m, 'version required actions stillness contexts notes');
  check(
    m.version === 3 &&
      unique(m.required) &&
      m.required.length &&
      Array.isArray(m.actions) &&
      m.actions.length <= 256,
    'version, required IDs or actions',
  );
  let total = 0;
  const seen = new Set();
  const window = (b) =>
    Number.isFinite(b.startTime) &&
    Number.isFinite(b.endTime) &&
    b.startTime >= 0 &&
    b.endTime <= duration &&
    b.endTime > b.startTime;
  for (const b of m.actions) {
    fields(
      b,
      'actionId actorId verb targetId targetAnchor sourceLine sourcePhrase startTime endTime impactTime priority dependencies requiredMovement requiredContact requiredStateBefore requiredStateAfter requiredReaction requiredVisibility requiredEvidence actionCategory offscreenReason hand part members count persistUntil tolerance clip',
    );
    check(
      id(b.actionId) &&
        !seen.has(b.actionId) &&
        id(b.actorId) &&
        verbs.includes(b.verb) &&
        short(b.sourcePhrase) &&
        window(b),
      b.actionId,
    );
    check(!b.members?.includes?.(b.actorId), 'members exclude actor');
    check(
      unique(b.dependencies ?? []) && (b.dependencies ?? []).every((k) => seen.has(k)),
      'dependencies must precede ' + b.actionId,
    );
    seen.add(b.actionId);
    check(!b.targetId || b.actorId !== b.targetId, 'self target');
    check(
      ['critical', 'review'].includes(b.priority ?? 'critical') &&
        categories.includes(b.actionCategory ?? 'physical'),
      'priority or category',
    );
    check(['L', 'R', 'both'].includes(b.hand ?? 'R') && unique(b.members ?? []), 'hand or members');
    for (const key of [
      'targetId',
      'targetAnchor',
      'clip',
      'requiredReaction',
      'requiredStateBefore',
      'requiredStateAfter',
    ])
      if (key in b) check(id(b[key]), key);
    for (const k of ['sourceLine', 'part', 'offscreenReason', 'requiredEvidence'])
      if (k in b) check(short(b[k]), k);
    for (const k of ['requiredContact', 'requiredVisibility'])
      if (k in b) check(typeof b[k] === 'boolean', k);
    check(b.requiredVisibility !== false || short(b.offscreenReason), 'offscreen reason');
    if (b.impactTime !== undefined)
      check(
        Number.isFinite(b.impactTime) && b.impactTime >= b.startTime && b.impactTime <= b.endTime,
        'impactTime',
      );
    if (b.persistUntil !== undefined)
      check(
        Number.isFinite(b.persistUntil) && b.persistUntil >= b.endTime && b.persistUntil <= duration,
        'persistUntil',
      );
    if (b.tolerance !== undefined)
      check(Number.isFinite(b.tolerance) && b.tolerance >= 0.03 && b.tolerance <= 0.3, 'tolerance');
    total += ((b.persistUntil ?? b.endTime) - b.startTime) * (1 + (b.members?.length ?? 0));
    check(total <= Math.max(600, duration * 6), 'split excessively overlapping action windows');
    if (b.count !== undefined)
      check(Number.isInteger(b.count) && b.count >= 1 && b.count <= 128, 'count');
    if (b.requiredMovement !== undefined)
      check(Number.isFinite(b.requiredMovement) && b.requiredMovement > 0, 'movement');
  }
  check(
    m.required.every((k) => seen.has(k)) &&
      m.actions.every((b) => m.required.includes(b.actionId) || b.priority === 'review'),
    'missing required action',
  );
  for (const key of ['stillness', 'contexts', 'notes']) {
    const rows = m[key] ?? [];
    check(Array.isArray(rows) && rows.length <= 256, key);
    for (const b of rows) {
      if (key === 'notes') {
        fields(b, 'sourcePhrase actionCategory reason');
        check(
          short(b.sourcePhrase) && short(b.reason) && categories.includes(b.actionCategory),
          'interpretation',
        );
        continue;
      }
      fields(
        b,
        key === 'contexts' ? 'actorId startTime endTime mode' : 'actorId startTime endTime reason',
      );
      check(
        id(b.actorId) &&
          window(b) &&
          (key === 'contexts'
            ? ['quiet', 'listen', 'fear', 'anger', 'tired', 'storm', 'carry'].includes(b.mode)
            : short(b.reason)),
        key,
      );
    }
  }
}
export function actionTimes(b) {
  const impact = b.impactTime ?? (b.startTime + b.endTime) / 2;
  return [
    b.startTime,
    (b.startTime + impact) / 2,
    impact,
    (impact + b.endTime) / 2,
    Math.max(b.startTime, b.endTime - 0.001),
  ];
}
