import gsap from 'gsap';

/**
 * Choreography of the envelope opening (devbook §1), in three movements:
 *
 * 1. The floral arch fades out and the envelope (already mounted, invisible —
 *    ruling R-5) fades in.
 * 2. The flap pivots and the card rises out of the pocket.
 * 3. The envelope flies (FLIP) into its reserved box in the hero, and the
 *    page's sections reveal themselves.
 *
 * It remains a single `gsap.timeline()` for movements 1 and 2 on purpose: the
 * phases overlap, and that overlap is what makes it read as one gesture
 * rather than a queue of separate animations. Nothing uses `ease: 'linear'`,
 * which is what produces the mechanical, old-school feel the devbook warns
 * about. Movement 3 is a self-adjusting tween driven outside the timeline's
 * fixed schedule (see `flyEnvelopeHome` below) because its target can change
 * mid-flight if the viewport resizes.
 */

/** Elements the timeline drives, resolved once from the DOM. */
export interface SceneElements {
  /** Floral arch behind the password form. Absent in replay mode, where the gate was never rendered. */
  arch: HTMLElement | null;
  /** Wrapper holding the envelope and, while locked, the password form. */
  stage: HTMLElement;
  /** The envelope artwork, measured to scale the card travel. */
  envelope: HTMLElement;
  /** Wrapper that carries the flap's rotation. */
  flap: HTMLElement;
  /** The artwork inside the flap, which carries the brightness. */
  flapFace: HTMLElement;
  card: HTMLElement;
  /*
    No `form` field: the password form is no longer animated on its own. It
    is a child of the gate root, and movement 1 fades that root as a whole,
    so the form travels with its arch and its calligraphy.
  */
  /** Container of the page's sections; revealed once the envelope lands. */
  sections: HTMLElement;
  /** Empty box in the hero reserved for the envelope (Task 5's FLIP target). */
  heroSlot: HTMLElement;
}

/**
 * Durations of the two phases that differ between a phone and a desktop.
 *
 * Only the flap and the card are tuned per device: they are the one stretch
 * of the choreography whose pace has to feel the same on a small screen,
 * where the same motion covers far less distance. The arch cross-fade and
 * the flight into the hero use fixed durations.
 */
interface Tempo {
  flap: number;
  card: number;
}

const DESKTOP_TEMPO: Tempo = { flap: 1.05, card: 0.95 };
const MOBILE_TEMPO: Tempo = { flap: 0.8, card: 0.7 };

/** How far the card rises, as a fraction of the envelope height. */
const CARD_RISE_RATIO = 0.62;

/** How far the flap swings. Stopping short of 180° reads as real paper. */
const FLAP_OPEN_DEGREES = -168;

/** Brightness of the flap's inner face once it has swung over. */
const FLAP_SHADED_BRIGHTNESS = 0.82;

/** Duration of the envelope's flight into the hero slot (movement 3). */
const FLIP_DURATION = 0.9;

/** Duration of a flight restarted mid-air after a resize. */
const FLIP_RESIZE_DURATION = 0.4;

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isSmallScreen(): boolean {
  return window.matchMedia('(max-width: 640px)').matches;
}

/**
 * Climb from `envelope` toward `stage`, `levels` DOM levels up, as long as
 * the candidate stays a descendant of `stage`. Stops early (returning the
 * last valid candidate) rather than escaping above `stage` — which matters
 * for the minimal DOM mounted by this file's unit tests, where the real
 * markup's intermediate wrappers do not exist and climbing blindly would
 * walk straight past `stage` up to `document.body`.
 */
function climbWithinStage(envelope: HTMLElement, stage: HTMLElement, levels: number): HTMLElement {
  let node: HTMLElement = envelope;
  for (let i = 0; i < levels; i += 1) {
    const parent = node.parentElement;
    if (!parent || parent === stage || !stage.contains(parent)) {
      break;
    }
    node = parent;
  }
  return node;
}

/**
 * The outer wrapper `Envelope.astro` renders — the element carrying the
 * component's `class` prop, two DOM levels above the artwork queried as
 * `[data-envelope]` (the `pt-[55%]` flap headroom sits in between). This is
 * the element Task 5's FLIP contract (see `Hero.astro`) says to measure and
 * fly, not the artwork itself.
 *
 * Falls back to the artwork when the structure is shallower than expected
 * (e.g. the minimal DOM mounted by this file's unit tests), so the sequence
 * never throws — it just flies a slightly smaller box.
 */
function envelopeOuterWrapper(scene: SceneElements): HTMLElement {
  return climbWithinStage(scene.envelope, scene.stage, 2);
}

/**
 * The wrapper `index.astro` fades between zero and full opacity to reveal
 * the envelope once the arch has faded — one level above the Envelope
 * wrapper above. Same fallback reasoning.
 */
function envelopeRevealWrapper(scene: SceneElements): HTMLElement {
  return climbWithinStage(scene.envelope, scene.stage, 3);
}

/**
 * Collect the elements of the scene.
 *
 * @param root - Element containing the scene.
 * @returns The elements, or `null` when the page has no opening sequence.
 */
export function readScene(root: ParentNode = document): SceneElements | null {
  const arch = root.querySelector<HTMLElement>('[data-gate-arch]');
  const stage = root.querySelector<HTMLElement>('[data-envelope-stage]');
  const envelope = root.querySelector<HTMLElement>('[data-envelope]');
  const flap = root.querySelector<HTMLElement>('[data-envelope-flap]');
  const flapFace = root.querySelector<HTMLElement>('[data-envelope-flap-face]');
  const card = root.querySelector<HTMLElement>('[data-envelope-card]');
  const sections = root.querySelector<HTMLElement>('[data-sections]');
  const heroSlot = root.querySelector<HTMLElement>('[data-hero-envelope-slot]');

  // `arch` is intentionally not in this guard: it is absent in replay mode,
  // where the gate markup was never rendered (Review Focus n°5).
  if (!stage || !envelope || !flap || !flapFace || !card || !sections || !heroSlot) {
    return null;
  }

  return {
    arch,
    stage,
    envelope,
    flap,
    flapFace,
    card,
    sections,
    heroSlot,
  };
}

/**
 * Wait until freshly injected, eagerly-loaded artwork is decoded.
 *
 * Without this the FLIP measurement would land on a half-loaded hero.
 *
 * Only `loading="eager"` images are waited on. `root` is now `[data-sections]`,
 * which holds all seven sections injected at once — most of their images are
 * `loading="lazy"` and the browser does not start fetching them until they
 * near the viewport (which never happens here, since the stage still covers
 * the screen). Waiting on `decode()` for those would hang forever; the hero's
 * own images are the only ones this measurement actually depends on, and they
 * are all `loading="eager"` (see `Hero.astro`).
 *
 * @param root - Element whose images should be ready.
 */
export async function waitForImages(root: ParentNode): Promise<void> {
  const images = Array.from(root.querySelectorAll('img')).filter(
    (image) => image.loading !== 'lazy',
  );
  await Promise.all(
    images.map((image) => (image.decode ? image.decode().catch(() => undefined) : undefined)),
  );
}

/**
 * Move the envelope's outer wrapper into its reserved hero box and hand it
 * back to normal document flow, clearing any leftover flight transform.
 */
function settleEnvelopeInHero(scene: SceneElements): void {
  const envelopeOuter = envelopeOuterWrapper(scene);
  gsap.set(envelopeOuter, { clearProps: 'all' });
  if (envelopeOuter !== scene.heroSlot && envelopeOuter.parentElement !== scene.heroSlot) {
    scene.heroSlot.appendChild(envelopeOuter);
  }
}

/**
 * Put the scene straight into its final state, with no animation.
 *
 * This is the whole of what an `open`-mode visitor and a `prefers-reduced-
 * motion` visitor ever see, so it must reproduce the END of the choreography,
 * not merely reveal the page: the envelope sits in the hero slot with its
 * flap swung open and its card risen out of the pocket, which is the hero's
 * image in the art direction. The flap and card poses reuse the timeline's
 * own constants so the two paths cannot drift apart.
 */
export function jumpToOpenState(scene: SceneElements): void {
  // Reparent first: the card's travel is a fraction of the envelope's height,
  // and that height is the hero slot's, not the full-screen stage's.
  // Moving the envelope out of the stage also takes it out of the wrapper
  // that ruling R-5 fades to zero while locked, so no opacity needs undoing.
  settleEnvelopeInHero(scene);
  gsap.set(scene.flap, { rotateX: FLAP_OPEN_DEGREES });
  gsap.set(scene.flapFace, { filter: `brightness(${FLAP_SHADED_BRIGHTNESS})` });
  gsap.set(scene.card, {
    y: -scene.envelope.getBoundingClientRect().height * CARD_RISE_RATIO,
  });
  gsap.set(scene.stage, { autoAlpha: 0, display: 'none' });
  gsap.set(scene.sections, { autoAlpha: 1 });
}

/**
 * Fly the envelope's outer wrapper to its hero slot (FLIP), restarting from
 * wherever it currently sits whenever the viewport resizes mid-flight
 * (Review Focus n°3). This is deliberately the simplest approach that
 * handles a resize correctly: kill the in-flight tween and launch a fresh,
 * shorter one from the envelope's current (already partially interpolated)
 * position to the freshly measured target, rather than trying to mutate a
 * running tween's end values in place.
 */
function flyEnvelopeHome(scene: SceneElements, onLanded: () => void): void {
  const envelopeOuter = envelopeOuterWrapper(scene);
  let flight: gsap.core.Tween | null = null;

  // Shared by `onComplete` and `onReposition`'s own kill path, so the
  // listeners cannot survive the flight: previously they were removed only
  // inside `onComplete`, which never runs when the flight is killed from
  // outside (e.g. the page navigating away mid-sequence), leaking a
  // listener that would keep relaunching flights on an already-settled
  // envelope.
  const detach = (): void => {
    window.removeEventListener('resize', onReposition);
    window.removeEventListener('scroll', onReposition);
  };

  const launch = (duration: number): void => {
    const from = envelopeOuter.getBoundingClientRect();
    // Measured here, at launch time (and again on every resize/scroll)
    // rather than once up front — the hero slot's position can change if
    // the viewport is resized, or simply scrolled, mid-flight (the document
    // stays scrollable during the sequence), and this is the one call site
    // every restart shares.
    const to = scene.heroSlot.getBoundingClientRect();
    const currentX = Number(gsap.getProperty(envelopeOuter, 'x')) || 0;
    const currentY = Number(gsap.getProperty(envelopeOuter, 'y')) || 0;
    const currentScale = Number(gsap.getProperty(envelopeOuter, 'scaleX')) || 1;

    flight = gsap.to(envelopeOuter, {
      x: currentX + (to.left + to.width / 2) - (from.left + from.width / 2),
      y: currentY + (to.top + to.height / 2) - (from.top + from.height / 2),
      scale: currentScale * (to.width / from.width),
      duration,
      ease: 'power3.inOut',
      onComplete: () => {
        detach();
        settleEnvelopeInHero(scene);
        onLanded();
      },
      // Covers a kill from outside this function (e.g. the tween's owner
      // tearing the page down mid-flight): `onComplete` never fires for a
      // killed tween, so without this the listeners would outlive the
      // flight. `onReposition` also kills the tween itself before
      // relaunching, which runs this too, but `launch` re-attaches the
      // listeners right after, so that path is unaffected.
      onInterrupt: detach,
    });
  };

  const onReposition = (): void => {
    flight?.kill();
    launch(FLIP_RESIZE_DURATION);
  };

  launch(FLIP_DURATION);
  window.addEventListener('resize', onReposition);
  window.addEventListener('scroll', onReposition, { passive: true });
}

/**
 * Play the full opening sequence.
 *
 * Honours `prefers-reduced-motion` by jumping to the final state instead, as
 * required by devbook §1.3.
 *
 * @param scene - Elements returned by `readScene`.
 * @returns The timeline, which is awaitable, or `null` when motion is reduced.
 */
export function playOpeningSequence(scene: SceneElements): gsap.core.Timeline | null {
  if (prefersReducedMotion()) {
    jumpToOpenState(scene);
    return null;
  }

  const tempo = isSmallScreen() ? MOBILE_TEMPO : DESKTOP_TEMPO;
  const cardRise = scene.envelope.getBoundingClientRect().height * CARD_RISE_RATIO;
  const reveal = envelopeRevealWrapper(scene);

  const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } });

  if (import.meta.env.DEV) {
    // Lets the choreography be stepped through frame by frame from the console
    // or a browser test. Stripped from the production bundle.
    (window as unknown as { __luluTimeline?: gsap.core.Timeline }).__luluTimeline = timeline;
  }

  timeline.set(scene.sections, { autoAlpha: 0 });

  // Movement 1: the gate fades out and the envelope fades in. Skipped
  // entirely in replay mode, where there is no arch and the envelope is
  // already visible (ruling R-5 only hides it behind the gate).
  //
  // The element faded is the gate's ROOT, not `[data-gate-arch]` alone: the
  // arch hook sits on the artwork layer only, and its siblings — the
  // "Lucie & Lucas" calligraphy and the password form — would otherwise
  // linger on screen, floating over the opening envelope.
  if (scene.arch) {
    const gate = scene.arch.parentElement ?? scene.arch;
    timeline.set(reveal, { autoAlpha: 0 });
    timeline.to(gate, { autoAlpha: 0, duration: 0.5 }, 0);
    timeline.to(reveal, { autoAlpha: 1, duration: 0.6 }, '<0.15');
  }

  // Movement 2: unchanged from the previous two-phase sequence. The flap
  // pivots on its top edge in 3D, dimming as its shadowed inner face comes
  // into view.
  timeline.to(
    scene.flap,
    { rotateX: FLAP_OPEN_DEGREES, duration: tempo.flap, ease: 'power2.inOut' },
    scene.arch ? '+=0.1' : 0,
  );
  timeline.set(scene.flapFace, { filter: 'brightness(1)' }, '<');
  timeline.to(
    scene.flapFace,
    { filter: `brightness(${FLAP_SHADED_BRIGHTNESS})`, duration: tempo.flap, ease: 'power1.in' },
    '<',
  );

  // The card starts sliding before the flap has finished swinging. That
  // overlap is what removes the "one step at a time" feel.
  timeline.to(scene.card, { y: -cardRise, duration: tempo.card }, `-=${tempo.flap * 0.45}`);

  // Movement 3: the envelope flies into the hero slot and the sections
  // reveal themselves. This step's duration is not fixed in the timeline's
  // schedule (it can restart on resize), so it runs as a `call()` that kicks
  // off its own self-managing tween rather than a timeline-native `to()`.
  timeline.call(() => {
    flyEnvelopeHome(scene, () => {
      gsap.set(scene.stage, { autoAlpha: 0, display: 'none' });
      gsap.to(scene.sections, { autoAlpha: 1, duration: 0.5 });
    });
  }, undefined, '+=0.12');

  return timeline;
}
