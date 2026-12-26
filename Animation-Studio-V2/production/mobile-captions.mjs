// Estimate Arial Black in ems for reproducible line breaks in Node and WebGL.
// Actual glyph widths are checked again at draw time.
const unfinished = /^(?:a|an|the|at|on|for|with|to|by|in|of|ng|sa|mga|ang|si|ni|kay|nang|na|and|or)$/i;
function em(line) {
  return [...line].reduce(
    (n, c) => n + (/[MW@%]/.test(c) ? 1 : /[ilI.,'! ]/.test(c) ? 0.34 : /[A-Z]/.test(c) ? 0.8 : 0.63),
    0,
  );
}
export function wrapPhrase(text) {
  const words = text.split(' ');
  if (em(text) <= 11.2) return [text];
  let best = Infinity,
    lines = [text];
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' '),
      b = words.slice(i).join(' ');
    const score =
      Math.max(em(a), em(b)) +
      (/[,.:;!?]$/.test(a) ? -0.75 : 0) +
      (unfinished.test(words[i - 1]) ? 1.8 : 0);
    if (score < best) {
      best = score;
      lines = [a, b];
    }
  }
  return lines;
}
const clean = (s) => s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase();
export function splitPhrases(c) {
  const words = c.text.trim().split(/\s+/);
  const parts = [];
  let first = 0;
  while (first < words.length) {
    let end = first;
    for (; end < words.length && end - first < 8; end++) {
      const lines = wrapPhrase(words.slice(first, end + 1).join(' '));
      if (lines.some((line) => em(line) > 11.9)) break;
    }
    if (end === first) throw RangeError('Caption word too wide. Shorten or split the word.');
    if (end < words.length) {
      for (let i = end; i >= first + 3; i--)
        if (/[,.:;!?]$/.test(words[i - 1])) {
          end = i;
          break;
        }
      if (words.length - end === 1 && end - first > 3) end--;
      while (end - first > 2 && unfinished.test(words[end - 1])) end--;
    }
    const time = c.time + (c.duration * first) / words.length;
    const phrase = words.slice(first, end);
    const mark = c.highlight && phrase.some((w) => clean(w) === clean(c.highlight));
    parts.push({
      time,
      duration: c.time + (c.duration * end) / words.length - time,
      text: phrase.join(' '),
      emphasis: c.emphasis,
      ...(mark ? { highlight: c.highlight } : {}),
    });
    first = end;
  }
  if (c.highlight && !parts.some((p) => p.highlight)) throw RangeError('Missing highlighted word');
  return parts;
}
export function mobileType(c, width, aspect) {
  const lines = wrapPhrase(c.text);
  const fit = (width * aspect) / Math.max(...lines.map(em));
  const fontHeight = Math.max(0.03, Math.min(0.036, fit));
  return { lines, fontHeight, height: lines.length === 1 ? 0.054 : 0.088, tooWide: fit < 0.03 };
}
export function drawPhrase(ctx, layout, c, w, h) {
  const max = layout.width * w;
  const size = layout.fontHeight * h;
  ctx.font = '900 ' + size + 'px "Arial Black", Arial, sans-serif';
  ctx.lineWidth = size * 0.14;
  ctx.textAlign = 'left';
  const ink = ctx.fillStyle;
  for (const [i, line] of layout.lines.entries()) {
    const y = h * layout.y + (i - (layout.lines.length - 1) / 2) * size * 1.16;
    const length = ctx.measureText(line).width;
    const scale = Math.min(1, max / Math.max(length, 1));
    if (scale * layout.fontHeight < 0.0299)
      throw RangeError('Caption too wide at phone size. Split this phrase: ' + line);
    ctx.save();
    ctx.translate(w * layout.x, y);
    ctx.scale(scale, 1);
    const start = -length / 2;
    ctx.strokeText(line, start, 0);
    ctx.fillStyle = ink;
    ctx.fillText(line, start, 0);
    if (c.highlight) {
      ctx.fillStyle = '#ffdb4e';
      for (const match of line.matchAll(/\S+/g))
        if (clean(match[0]) === clean(c.highlight))
          ctx.fillText(match[0], start + ctx.measureText(line.slice(0, match.index)).width, 0);
    }
    ctx.restore();
  }
}
