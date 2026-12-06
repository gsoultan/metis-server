import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Every light-dark() in the app picks its colour from the CSS color-scheme.
 * index.css is not in a layer, so whatever it sets wins over Mantine's own
 * rule, which follows the theme the app is in. Set to "light dark", a computer
 * in dark mode painted the light theme's lanes and panels dark.
 */
describe('color-scheme', () => {
  it('follows the theme the app is in, not the computer', () => {
    const css = readFileSync(join(import.meta.dir, '..', 'index.css'), 'utf8');
    const declared = [...css.matchAll(/^\s*color-scheme:\s*([^;]+);/gm)].map((match) => match[1].trim());
    expect(declared).toEqual(['var(--mantine-color-scheme, light)']);
  });
});
