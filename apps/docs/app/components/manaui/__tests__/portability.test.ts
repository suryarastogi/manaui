/**
 * Rules a registry component has to keep to work in someone else's project,
 * checked against the source (see AGENTS.md).
 */
/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sources = readdirSync(DIR)
  .filter((file) => file.endsWith('.tsx'))
  .map((file) => ({ file, source: readFileSync(path.join(DIR, file), 'utf8') }));

describe('registry components', () => {
  it('never use a numeric ms-* margin, which mana-font reads as a mana symbol', () => {
    // mana-font styles `.ms-2::before` with the {2} glyph, and unlayered CSS
    // beats Tailwind's utilities, so `ms-2` on any element draws a stray
    // glyph before it. `ms ms-2` (a real symbol) and `ms-[0.5rem]` are fine.
    const offenders = sources.flatMap(({ file, source }) =>
      [...source.matchAll(/(?<!\bms )(?<![\w-])ms-\d[\w.]*/g)].map(
        (match) => `${file}: ${match[0]}`,
      ),
    );
    expect(offenders).toEqual([]);
  });

  it('import only what a consumer is sure to have', () => {
    const allowed = [
      /^react$/,
      /^react-dom$/,
      /^@manaui\/core$/,
      /^lucide-react$/,
      /^@\/lib\/utils$/,
      /^@\/components\/ui\/dialog$/,
      /^@\/components\/manaui\/[\w-]+$/,
    ];
    const offenders = sources.flatMap(({ file, source }) =>
      [...source.matchAll(/from '([^']+)'/g)]
        .map((match) => match[1]!)
        .filter((from) => !allowed.some((pattern) => pattern.test(from)))
        .map((from) => `${file}: ${from}`),
    );
    expect(offenders).toEqual([]);
  });
});
