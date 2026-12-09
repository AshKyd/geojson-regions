<script lang="ts">
	import { configureIcons } from 'svelte-akui';
	import type { LayoutProps } from './$types';
	import '../app.css';

	// Icons are copied into static/ at build time (`npm run icons`) and fetched one by one when shown,
	// so no icon list is bundled into the page's JS.
	configureIcons({ baseUrl: '/bootstrap-icons' });

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg" />
	<link rel="apple-touch-icon" sizes="180x180" href="/favicon.png" />
	<link rel="manifest" href="/web-app-manifest.json" />
	<!-- No preload for the world geojson: it isn't needed for first paint and would compete with CSS on slow mobiles. -->
</svelte:head>

{@render children()}
