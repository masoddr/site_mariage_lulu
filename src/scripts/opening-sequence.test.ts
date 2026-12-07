import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jumpToOpenState, readScene, waitForImages } from './opening-sequence';

/** Minimal DOM carrying every hook the scene reads. */
function mountScene(): void {
  document.body.innerHTML = `
    <div data-gate-arch></div>
    <div data-envelope-stage>
      <div data-envelope>
        <div data-envelope-flap><img data-envelope-flap-face></div>
        <div data-envelope-card></div>
      </div>
    </div>
    <div data-sections><div data-hero-envelope-slot></div></div>`;
}

beforeEach(mountScene);

describe('readScene', () => {
  it('resolves without the panel and shapes the letter used to provide', () => {
    const scene = readScene();
    expect(scene).not.toBeNull();
    expect(scene!.heroSlot).toBeInstanceOf(HTMLElement);
  });

  it('still resolves when the gate arch is absent, as in replay mode', () => {
    document.querySelector('[data-gate-arch]')!.remove();
    expect(readScene()).not.toBeNull();
  });

  it('returns null when the hero slot is missing', () => {
    document.querySelector('[data-hero-envelope-slot]')!.remove();
    expect(readScene()).toBeNull();
  });
});

describe('jumpToOpenState', () => {
  it('leaves the sections visible and the stage gone', () => {
    jumpToOpenState(readScene()!);
    const stage = document.querySelector<HTMLElement>('[data-envelope-stage]')!;
    const sections = document.querySelector<HTMLElement>('[data-sections]')!;
    expect(stage.style.display).toBe('none');
    expect(sections.style.visibility).not.toBe('hidden');
    expect(Number(sections.style.opacity || '1')).toBe(1);
  });

  /**
   * `jumpToOpenState` is the whole of what an `open`-mode visitor and a
   * `prefers-reduced-motion` visitor ever see, so it has to reproduce the END
   * of the choreography rather than merely reveal the page: an envelope left
   * sealed in the hero is the wrong picture, and not the one the art
   * direction shows.
   */
  it('leaves the envelope posed open, flap swung and card risen', () => {
    jumpToOpenState(readScene()!);
    const flap = document.querySelector<HTMLElement>('[data-envelope-flap]')!;
    const card = document.querySelector<HTMLElement>('[data-envelope-card]')!;
    expect(flap.style.transform, 'the flap is still sealed').toMatch(/rotate|matrix/);
    expect(card.style.transform, 'the card never left the pocket').toMatch(/translate|matrix/);
  });
});

describe('waitForImages', () => {
  /**
   * Attach an `<img>` whose `decode()` is controlled by the test.
   *
   * @param root - Where to append the image.
   * @param loading - Value of the `loading` attribute.
   * @param settles - Whether its `decode()` ever resolves.
   * @returns The spy standing in for `decode()`.
   */
  function mountImage(
    root: HTMLElement,
    loading: 'eager' | 'lazy',
    settles: boolean,
  ): ReturnType<typeof vi.fn> {
    const image = document.createElement('img');
    image.loading = loading;
    const decode = vi.fn(() => (settles ? Promise.resolve() : new Promise<void>(() => {})));
    Object.defineProperty(image, 'decode', { value: decode });
    root.appendChild(image);
    return decode;
  }

  /**
   * Regression guard for the worst failure this page can have.
   *
   * `unlock.ts` awaits `waitForImages` on `[data-sections]`, which now holds
   * all seven sections at once. Most of their artwork is `loading="lazy"`,
   * and the browser does not fetch a lazy image until it nears the viewport
   * — which never happens while the full-screen stage still covers it. So
   * those `decode()` promises never settle. Waiting on them hung the `await`
   * forever and the opening sequence never started: a correct password
   * opened nothing at all.
   */
  it('resolves without waiting on a lazy image that never decodes', async () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const eager = mountImage(root, 'eager', true);
    mountImage(root, 'lazy', false);

    const outcome = await Promise.race([
      waitForImages(root).then(() => 'resolved'),
      new Promise((resolve) => setTimeout(() => resolve('hung'), 50)),
    ]);

    expect(outcome, 'waitForImages hung on a lazy image').toBe('resolved');
    // The eager artwork is what the hero measurement depends on, so it must
    // still be awaited rather than skipped along with the lazy ones.
    expect(eager).toHaveBeenCalled();
  });
});

describe('playOpeningSequence', () => {
  it('jumps straight to the open state when motion is reduced', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((q) =>
      ({ matches: q.includes('prefers-reduced-motion'), media: q } as MediaQueryList));
    const { playOpeningSequence } = await import('./opening-sequence');
    expect(playOpeningSequence(readScene()!)).toBeNull();
    expect(document.querySelector<HTMLElement>('[data-envelope-stage]')!.style.display).toBe('none');
  });
});
