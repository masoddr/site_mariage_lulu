// @vitest-environment node
//
// happy-dom (the project-wide default environment) replaces the global `URL`
// with one that resolves relative URLs against a fake `http://localhost:3000`
// location instead of this file's real path, which breaks
// `readFileSync(new URL(..., import.meta.url))` below. This file only reads
// `.astro` source text from disk and never touches the DOM, so it opts back
// into the real Node `URL`.
//
// R-4: `experimental_AstroContainer` (astro/container) does import, but this
// project's vitest.config.ts does not register the Astro vite plugin, so
// `.astro` files cannot be transformed/imported as modules in this test
// runner (`import ScriptTitle from './ScriptTitle.astro'` fails with "invalid
// JS syntax" because Vite parses the raw template as plain JS). Falling back
// to reading the components' own source text and asserting on it, as settled
// for the artwork components in src/components/da/art/index.test.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const dir = new URL('.', import.meta.url);

describe('ScriptTitle', () => {
  const source = readFileSync(new URL('ScriptTitle.astro', dir), 'utf8');

  it('exposes the calligraphic title to assistive tech', () => {
    expect(source).toMatch(/role="img"/);
    expect(source).toMatch(/aria-label=\{label\}/);
  });

  it('renders an h2 by default and can render an h1 on request', () => {
    expect(source).toMatch(/as\s*=\s*'h2'/);
    expect(source).toMatch(/as\?:\s*'h1'\s*\|\s*'h2'/);
    expect(source).toMatch(/<Tag[\s>]/);
  });
});

describe('SectionLink', () => {
  const source = readFileSync(new URL('SectionLink.astro', dir), 'utf8');

  it('links to the href prop with its label as accessible text', () => {
    expect(source).toMatch(/href=\{href\}/);
    expect(source).toMatch(/\{label\}/);
  });

  it('matches BackToHome.astro focus-visible treatment', () => {
    const backToHome = readFileSync(new URL('../BackToHome.astro', dir), 'utf8');
    const focusClasses = backToHome.match(/focus-visible:[a-z0-9-]+/g) ?? [];
    expect(focusClasses.length).toBeGreaterThan(0);
    for (const cls of focusClasses) {
      expect(source).toContain(cls);
    }
  });
});
