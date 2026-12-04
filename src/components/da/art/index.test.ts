// @vitest-environment node
//
// happy-dom (the project-wide default environment) replaces the global `URL`
// with one that resolves relative URLs against a fake `http://localhost:3000`
// location instead of this file's real path, which breaks
// `readFileSync(new URL(...))` below. This file only reads `.astro` files from
// disk and never touches the DOM, so it opts back into the real Node `URL`.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = new URL('.', import.meta.url);
const components = readdirSync(dir).filter((f) => f.endsWith('.astro'));

// `CoinRoses.astro` and `ArcheFlorale.astro` render an `<Image>` instead of an
// inline `<svg>`: their sources (`Fichier 12.svg` at 1 Mo, `Fichier 3.svg` at
// 700 Ko) stayed well above the 60 Ko inlining budget even after SVGO, so they
// were rasterised to PNG instead (see task-2-report.md). They therefore carry
// no `viewBox` and are exempted from the assertions below.
const WEIGHT_EXCEPTIONS = new Set(['CoinRoses.astro', 'ArcheFlorale.astro']);

const inlineSvgComponents = components.filter((f) => !WEIGHT_EXCEPTIONS.has(f));

describe('DA artwork components', () => {
  it('ships all sixteen artworks', () => {
    expect(components).toHaveLength(16);
  });

  it.each(inlineSvgComponents)('%s carries no <style> block and no .cls- class', (file) => {
    const svg = readFileSync(new URL(file, dir), 'utf8');
    expect(svg).not.toMatch(/<style[\s>]/i);
    expect(svg).not.toMatch(/\bcls-\d/);
  });

  it.each(inlineSvgComponents)('%s has a viewBox and no fixed width/height', (file) => {
    const svg = readFileSync(new URL(file, dir), 'utf8');
    expect(svg).toMatch(/viewBox="/);
    expect(svg).not.toMatch(/<svg[^>]*\s(width|height)=/i);
  });
});
