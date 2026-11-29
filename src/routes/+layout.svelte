<script lang="ts">
	import type { LayoutProps } from './$types';
	import '../app.css';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg" />
	<link rel="apple-touch-icon" sizes="180x180" href="/favicon.png" />
	<link rel="manifest" href="/web-app-manifest.json" />
	<!-- No preload for the world geojson: it isn't needed for first paint and would compete with CSS on slow mobiles. -->
</svelte:head>

{@render children()}
