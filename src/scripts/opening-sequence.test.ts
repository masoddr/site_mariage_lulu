import { beforeEach, describe, expect, it, vi } from 'vitest';
import { jumpToOpenState, readScene } from './opening-sequence';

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
