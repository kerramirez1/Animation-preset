import { catalog } from './catalog.mjs';
import { search } from './search.mjs';

try {
  const args = process.argv.slice(2);
  const limit = args.includes('--all') ? Infinity : 10;
  const json = args.includes('--json');
  const category = args.find((a) => a.startsWith('--category='))?.slice(11) ?? '';
  const group =
    args
      .find((a) => a.startsWith('--group='))
      ?.slice(8)
      .trim() ?? '';
  const unknown = args.find(
    (a) =>
      a.startsWith('--') &&
      !['--json', '--all'].includes(a) &&
      !a.startsWith('--category=') &&
      !a.startsWith('--group='),
  );
  if (unknown) throw Error('Unknown option ' + unknown);
  const query = args
    .filter((a) => !a.startsWith('--'))
    .join(' ')
    .trim();
  if (!query && !category && !group)
    throw Error('Use npm run find -- "larawan" --category=props [--group="Wall art"] [--json] [--all]');
  const matches = search(catalog(), query, category, group);
  const shown = matches.slice(0, limit);
  if (json) console.log(JSON.stringify(shown, null, 2));
  else {
    console.log(
      shown.length +
        ' of ' +
        matches.length +
        ' matches' +
        (shown.length < matches.length ? ' (use --all for more)' : ''),
    );
    for (const e of shown) {
      const { category, id, source, keywords, nameTerms, capability, ...details } = e;
      console.log(category + '/' + id + '  [' + capability + ']  ' + source);
      for (const [name, value] of Object.entries(details)) {
        if (value == null || value.length === 0) continue;
        console.log(
          '  ' +
            name +
            '  ' +
            (Array.isArray(value)
              ? value.join(', ')
              : typeof value === 'object'
                ? JSON.stringify(value)
                : value),
        );
      }
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
