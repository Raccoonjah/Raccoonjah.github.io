import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://raccoonjah.github.io',
  // /catalog/[direction]/ is a compatibility redirect, not a catalogue page.
  integrations: [sitemap({ filter: (page) => !/\/catalog\/[^/]+\/?$/.test(new URL(page).pathname) })],
  vite: { plugins: [tailwindcss()] },
});
