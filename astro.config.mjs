import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://raccoonjah.github.io',
  integrations: [sitemap({ filter: (page) => !/\/catalog\/black\/?$/.test(new URL(page).pathname) })],
  vite: { plugins: [tailwindcss()] },
});
