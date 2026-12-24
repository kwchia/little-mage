import { defineConfig, type Plugin } from 'vite';

/** One plain script instead of a module, so the built game also runs inside sandboxed frames such as a Claude artifact. */
const plainScript: Plugin = {
  name: 'plain-script',
  enforce: 'post',
  transformIndexHtml: { order: 'post', handler: html => html.replace(/<script type="module" crossorigin/g, '<script defer').replace(/ crossorigin(?=[ >])/g, '') },
};

export default defineConfig(({ command }) => ({
  base: './', // relative paths, so the built game runs from any folder on any host
  plugins: command === 'build' ? [plainScript] : [],
  build: { chunkSizeWarningLimit: 2000, assetsInlineLimit: 100_000, modulePreload: false, rolldownOptions: { output: { format: 'iife' } } },
}));
