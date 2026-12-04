/// <reference types="vitest/config" />
// `getViteConfig` registers Astro's Vite plugin, which is what lets Vitest
// transform `.astro` files so `experimental_AstroContainer` can render them
// for real. Test files that read source text from disk opt back into the node
// environment with a file-local `// @vitest-environment node` docblock.
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    environment: 'happy-dom',
    include: ['src/**/*.test.ts'],
  },
});
