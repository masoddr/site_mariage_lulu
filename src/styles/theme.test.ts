// @vitest-environment node
//
// happy-dom (the project-wide default environment) replaces the global `URL`
// with one that resolves relative URLs against a fake `http://localhost:3000`
// location instead of this file's real path, which breaks
// `readFileSync(new URL(...))` below. This file only reads a CSS file from
// disk and never touches the DOM, so it opts back into the real Node `URL`.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./global.css', import.meta.url), 'utf8');

describe('@theme tokens', () => {
  it.each([
    ['--color-ink-brown', '#391d05'],
    ['--color-olive', '#696d47'],
    ['--color-butter', '#f4e5b5'],
    ['--color-cream', '#faf8f2'],
    ['--color-taupe', '#cdbdab'],
  ])('declares %s as %s', (token, value) => {
    expect(css).toMatch(new RegExp(`${token}:\\s*${value};`, 'i'));
  });

  it('keeps the existing forest and paper tokens', () => {
    expect(css).toMatch(/--color-forest:\s*#374f35;/i);
    expect(css).toMatch(/--color-paper:\s*#e9e7e1;/i);
  });
});
