import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { serveBrotliGeojson } from './vite-plugins/serveBrotliGeojson.ts';

export default defineConfig({
	// Rolldown's "PLUGIN_TIMINGS" advice is noise for a build this small.
	build: { rolldownOptions: { checks: { pluginTimings: false } } },
	test: { include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'] },
	plugins: [
		serveBrotliGeojson(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Fully prerendered; Caddy serves the output, including the pre-compressed .br files.
			adapter: adapter({ fallback: '404.html' }),

			// Inline every stylesheet (the largest is ~16KB) so first paint doesn't wait on a round trip
			// per CSS file. Costs a few KB of Brotli per page, which is cheaper than the requests on mobile.
			inlineStyleThreshold: 20_000,

			prerender: {
				// Outlines are committed only as .geojson.br, which the crawler can't see under the .geojson
				// URL the pages link to. Caddy and the dev server serve those; anything else 404ing is a real error.
				handleHttpError: ({ path, message }) => {
					if (path.endsWith('.geojson')) return;
					throw new Error(message);
				}
			}
		})
	]
});
