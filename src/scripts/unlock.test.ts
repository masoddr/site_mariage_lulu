import { beforeEach, describe, expect, it, vi } from 'vitest';

import { initHomePage } from './unlock';

/**
 * Minimal DOM for `replay` mode, missing `data-hero-envelope-slot` (and
 * therefore every other scene hook): `readScene()` returns `null` from this
 * markup, the exact shape of the bug this suite defends against — a
 * markup change dropping one of the seven hooks `readScene` requires must
 * not turn "correct password, valid session" into a permanently blank page.
 */
function mountIncompleteScene(): void {
  document.body.innerHTML = `
    <div data-home data-mode="replay"></div>
    <div data-sections style="visibility:hidden">
      <p>Infos Pratiques</p>
    </div>`;
}

beforeEach(() => {
  mountIncompleteScene();
  vi.restoreAllMocks();
});

describe('initHomePage fallback when the scene cannot be read', () => {
  it('reveals the sections instead of leaving them hidden forever', async () => {
    const sections = document.querySelector<HTMLElement>('[data-sections]')!;
    expect(sections.style.visibility).toBe('hidden');

    initHomePage('replay');
    // `openEnvelope` awaits `waitForImages` (no images here, resolves on the
    // microtask queue) before reading the scene, so let that settle.
    await Promise.resolve();
    await Promise.resolve();

    expect(sections.style.visibility, 'the worst case is a hidden page with no error').not.toBe(
      'hidden',
    );
  });

  it('does not throw, even with no scene hooks present at all', async () => {
    document.body.innerHTML = `
      <div data-home data-mode="replay"></div>
      <div data-sections style="visibility:hidden"></div>`;

    expect(() => initHomePage('replay')).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();
  });
});
