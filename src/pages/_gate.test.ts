// @vitest-environment node
//
// This suite boots a real Astro dev server and asserts on the bytes it sends
// back. happy-dom (the project-wide default environment) is not wanted here:
// nothing in this file touches a DOM, and it replaces globals like `URL` and
// `fetch` with browser-shaped ones.
import { type ChildProcess, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SESSION_COOKIE, createSessionToken } from '../lib/session';

/*
  Ruling R-7: the property this file defends is "a locked visitor never
  receives section content". That is a property of the HTTP RESPONSE, not of
  how `index.astro` happens to be written. An earlier version of this test
  grepped `index.astro` for `import <Component>` statements, which forbade a
  perfectly correct implementation (`{unlocked && <Hero />}` — a direct import
  rendered conditionally, where the branch simply never runs while locked) and
  pushed the page into a contorted server-side self-fetch just to satisfy the
  regex. So: request the page for real, once without a cookie and once with a
  valid one, and look at what comes back.
*/

/** Section copy that must never reach a locked visitor. */
const SECTION_COPY = [
  'Infos Pratiques',
  'Programme',
  'Dress Code',
  'Confirmez',
  'rafraîchissements',
];

const index = readFileSync(new URL('./index.astro', import.meta.url), 'utf8');

const root = new URL('../../', import.meta.url);

let server: ChildProcess;
let origin: string;
let password: string;

/**
 * Poll `/` until the dev server serves it, so the suite never races the boot.
 *
 * A connection error is not the only "not ready yet" signal: while Vite is
 * still optimizing dependencies the server can accept the connection and
 * answer 404 for a page it will happily render a moment later. So this waits
 * for an actual 200 rather than merely for something to pick up the socket.
 */
async function waitForServer(url: string, timeoutMs = 45_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastStatus = 'no response';
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
      lastStatus = `HTTP ${response.status}`;
    } catch (error) {
      lastStatus = String(error);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Dev server did not serve ${url} within ${timeoutMs}ms (last: ${lastStatus})`);
}

beforeAll(async () => {
  // The dev server refuses to boot without `SITE_PASSWORD`, and the test needs
  // the same value to mint a session cookie the server will accept.
  if (!process.env.SITE_PASSWORD) {
    process.loadEnvFile(new URL('.env', root));
  }
  password = process.env.SITE_PASSWORD ?? '';
  expect(password, 'SITE_PASSWORD must be set (see .env.example)').not.toBe('');

  /*
    Spawned as a child process rather than through Astro's programmatic `dev()`
    because, inside Vitest, `import('astro')` resolves to the client-side
    runtime entry, which has no `dev` export. Running the real CLI also makes
    this unambiguously a test of what the server sends over the wire.

    The port is fixed but unusual, to avoid colliding with a dev server the
    developer may already have on 4321. `--ignore-lock` is required for the
    same reason: Astro keeps a single-dev-server lock per project and would
    otherwise refuse to start, telling us to reuse the one on 4321.

    `AI_AGENT`/`CLAUDECODE` are stripped from the child's environment because
    Astro auto-detects an agent session and forces the dev server into
    background mode, which is incompatible with `--ignore-lock` and would also
    detach the process from this suite's control. Deleting them makes the
    child an ordinary foreground dev server that `afterAll` can kill.

    `VITEST` is stripped for a sharper reason: Astro's Vite plugin branches on
    it and skips installing the page-routing middleware, so an inherited
    `VITEST=true` yields a dev server that answers 404 for every page. The
    child must look like a plain `npm run dev`, not like a test runner.
  */
  const port = 4399;
  origin = `http://localhost:${port}`;
  const env = { ...process.env };
  delete env.AI_AGENT;
  delete env.CLAUDECODE;
  delete env.VITEST;
  delete env.VITEST_POOL_ID;
  delete env.VITEST_WORKER_ID;
  env.NODE_ENV = 'development';
  server = spawn(
    process.execPath,
    ['node_modules/astro/bin/astro.mjs', 'dev', '--port', String(port), '--ignore-lock'],
    { cwd: fileURLToPath(root), env, stdio: 'ignore' },
  );
  await waitForServer(`${origin}/`);
}, 60_000);

afterAll(() => {
  server?.kill();
});

/** Fetch `/`, optionally carrying a valid unlock session. */
async function fetchHome(withSession: boolean): Promise<string> {
  const headers: Record<string, string> = {};
  if (withSession) {
    const token = await createSessionToken(password);
    headers.cookie = `${SESSION_COOKIE}=${token}`;
  }
  const response = await fetch(`${origin}/`, { headers });
  expect(response.status).toBe(200);
  return response.text();
}

describe('home page password gate', () => {
  it('sends no section content to a visitor without a session', async () => {
    const html = await fetchHome(false);
    for (const copy of SECTION_COPY) {
      expect(html, `locked response leaked ${copy}`).not.toContain(copy);
    }
  });

  it('sends the section content to a visitor holding a valid session', async () => {
    const html = await fetchHome(true);
    for (const copy of SECTION_COPY) {
      expect(html, `unlocked response is missing ${copy}`).toContain(copy);
    }
  });

  it('still renders on demand so the cookie can be read', () => {
    expect(index).toMatch(/export const prerender = false/);
  });
});

/*
  `/partials/lettre` is the route that actually serves the protected section
  markup to the browser: `unlock.ts` fetches it client-side right after a
  correct password, and `index.astro` never renders the sections itself for
  that flow. The 403 check inside the partial (ruling: see its own header
  comment) was previously untested — only `/` was covered above — so a
  regression there would leak section content through this second entry
  point with nothing to catch it.
*/
describe('the lettre partial', () => {
  it('refuses a visitor without a session', async () => {
    const response = await fetch(`${origin}/partials/lettre`);
    expect(response.status).toBe(403);
  });

  it('serves the section content to a visitor holding a valid session', async () => {
    const token = await createSessionToken(password);
    const response = await fetch(`${origin}/partials/lettre`, {
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
    });
    expect(response.status).toBe(200);
    const html = await response.text();
    for (const copy of SECTION_COPY) {
      expect(html, `lettre partial is missing ${copy}`).toContain(copy);
    }
  });
});

/*
  The hero reserves an EMPTY box for the envelope (`Hero.astro`'s contract):
  nothing is ever rendered inside it, because the envelope is moved there by
  `opening-sequence.ts`. That makes the envelope's presence in the page a
  precondition of the hero being complete, in every mode — including `open`,
  where nothing animates and `jumpToOpenState` simply drops it into the slot.

  An earlier version of `index.astro` mounted the stage only when the opening
  sequence was going to run (`willAnimate`), so a returning, already-unlocked
  visitor landed on a hero with a hole in it. Like the gate property above
  this is a property of the response, so it is tested the same way.
*/
describe('the envelope the hero slot expects', () => {
  it('is mounted for an already-unlocked visitor, who sees no animation', async () => {
    const html = await fetchHome(true);
    expect(html, 'the hero reserved no box for the envelope').toContain(
      'data-hero-envelope-slot',
    );
    for (const hook of ['data-envelope-stage', 'data-envelope-flap', 'data-envelope-card']) {
      expect(html, `open-mode response is missing ${hook}`).toContain(hook);
    }
  });
});
