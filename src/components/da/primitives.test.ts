// @vitest-environment node
//
// Under happy-dom, Vite resolves the browser/client condition and Astro's
// plugin compiles the `.astro` components for the client, so the container
// finds no server renderer ("NoMatchingRenderer"). Rendering components is a
// server-side concern, so this file opts into the node environment.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, describe, expect, it } from 'vitest';
import BackToHome from '../BackToHome.astro';
import ScriptTitle from './ScriptTitle.astro';
import SectionLink from './SectionLink.astro';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

describe('ScriptTitle', () => {
  it('exposes the calligraphic title to assistive tech', async () => {
    const html = await container.renderToString(ScriptTitle, { props: { label: 'Infos Pratiques' } });
    expect(html).toMatch(/role="img"/);
    expect(html).toMatch(/aria-label="Infos Pratiques"/);
  });

  it('renders an h2 by default and an h1 on request', async () => {
    expect(await container.renderToString(ScriptTitle, { props: { label: 'X' } })).toMatch(/<h2[\s>]/);
    expect(await container.renderToString(ScriptTitle, { props: { label: 'X', as: 'h1' } })).toMatch(/<h1[\s>]/);
  });

  it('does not emit the other heading level', async () => {
    expect(await container.renderToString(ScriptTitle, { props: { label: 'X' } })).not.toMatch(/<h1[\s>]/);
    expect(
      await container.renderToString(ScriptTitle, { props: { label: 'X', as: 'h1' } }),
    ).not.toMatch(/<h2[\s>]/);
  });
});

describe('SectionLink', () => {
  it('links to the detail page with its label as accessible text', async () => {
    const html = await container.renderToString(SectionLink, {
      props: { href: '/infos-pratiques', label: 'Lire les infos pratiques' },
    });
    expect(html).toMatch(/href="\/infos-pratiques"/);
    expect(html).toContain('Lire les infos pratiques');
  });

  it('matches the visible focus treatment of BackToHome', async () => {
    const [html, reference] = await Promise.all([
      container.renderToString(SectionLink, { props: { href: '/x', label: 'X' } }),
      container.renderToString(BackToHome, { props: {} }),
    ]);
    const focusClasses = reference.match(/focus-visible:[a-z0-9-]+/g) ?? [];
    expect(focusClasses.length).toBeGreaterThan(0);
    for (const cls of focusClasses) {
      expect(html).toContain(cls);
    }
  });
});
