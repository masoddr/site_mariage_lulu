// @vitest-environment node
//
// happy-dom (the project-wide default environment) replaces the global `URL`
// with one that resolves relative URLs against a fake `http://localhost:3000`
// location instead of this file's real path, which breaks
// `readFileSync(new URL(...))` below. This file only reads `index.astro` from
// disk and never touches the DOM, so it opts back into the real Node `URL`.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const index = readFileSync(new URL('./index.astro', import.meta.url), 'utf8');

describe('locked home page', () => {
  it('renders no section component outside the unlocked branch', () => {
    // Les sections n'entrent dans la page que par le partiel protégé par cookie.
    for (const section of [
      'Hero', 'InfosPratiquesSection', 'DomaineVerdeBand', 'PhotosSection',
      'ProgrammeSection', 'DressCodeSection', 'RsvpSection',
    ]) {
      expect(index).not.toMatch(new RegExp(`import\\s+${section}\\b`));
    }
  });

  it('still renders on demand so the cookie can be read', () => {
    expect(index).toMatch(/export const prerender = false/);
  });
});
