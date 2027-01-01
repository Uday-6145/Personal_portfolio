import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const USUAL = '<script defer src="/_vercel/insights/script.js"></script>';

/**
 * Vercel Web Analytics counts visits with a script that has its own address in every project, and Vercel names that
 * address only while it builds the site. This writes it into both pages. Without it they keep the usual address.
 */
function visitCounter() {
  let out;
  return {
    name: 'visit-counter',
    apply: 'build',
    configResolved(config) {
      out = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      let own = {};
      try {
        own = JSON.parse(process.env.VITE_VERCEL_OBSERVABILITY_CLIENT_CONFIG ?? process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG ?? '{}').analytics ?? {};
      } catch {
        // Not readable: the usual address works too.
      }
      const path = (value) => /^\/?[\w./-]+$/.test(value ?? '') && `/${value.replace(/^\//, '')}`;
      if (!path(own.scriptSrc)) return console.log('Visit counter: usual address');
      const ends = ['view', 'event', 'session'].map((name) => [name, path(own[`${name}Endpoint`])]).filter(([, to]) => to);
      const script = `<script defer src="${path(own.scriptSrc)}"${ends.map(([name, to]) => ` data-${name}-endpoint="${to}"`).join('')}></script>`;
      for (const page of ['index.html', 'bolkar/index.html']) {
        const file = resolve(out, page);
        writeFileSync(file, readFileSync(file, 'utf8').replace(USUAL, script));
      }
      console.log('Visit counter: own address');
    },
  };
}

export default defineConfig({
  plugins: [react(), visitCounter()],
  server: {
    port: 5173,
    open: false,
  },
});
