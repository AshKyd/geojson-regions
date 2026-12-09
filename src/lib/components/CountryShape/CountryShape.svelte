<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';
	import { Padding, Tooltip } from 'svelte-akui';
	import { prefersReducedMotion } from 'svelte/motion';
	import MiniMap from '#lib/components/MiniMap/MiniMap.svelte';
	import type { MapPaths } from '#lib/utils/mapTypes.ts';
	import { formatDistance } from '#lib/utils/scaleBar.ts';
	import { SHAPE_HEIGHT, SHAPE_PADDING, SHAPE_WIDTH } from '#lib/utils/shapeFraming.ts';

	interface Props {
		/** The map, projected at build time and drawn in the browser. */
		map: MapPaths;
		/** The country being shown. */
		target: { code: string; name: string };
		/** Identifies the point of view on screen; when it changes the old map fades out and the new one in. */
		shapeKey: string;
		/** Short name of the graphic: the country and the point of view it is drawn from. */
		title: string;
		/** What the graphic shows, for screen readers and search engines; says nothing about the geography itself. */
		description: string;
	}

	let { map, target, shapeKey, title, description }: Props = $props();
	/** Unique per instance, so the mask below can't clash with another on the page. */
	const maskId = $props.id();

	const width = SHAPE_WIDTH;
	const height = SHAPE_HEIGHT;
	const padding = SHAPE_PADDING;

	const fadeDuration = $derived(prefersReducedMotion.current ? 0 : 300);

	// ─── Client-only drawing ─────────────────────────────────────────────────

	/**
	 * The shapes are drawn only in the browser. The page's data already carries the paths for
	 * hydration, so drawing them into the HTML as well sent them twice, and SVG shapes never count
	 * towards LCP anyway. The server still renders the empty <svg>: its viewBox holds the map's space
	 * open (no layout shift) and its <title>/<desc> stay in the HTML for search engines.
	 */
	let isMounted = $state(false);
	onMount(() => (isMounted = true));

	// ─── Tooltip ─────────────────────────────────────────────────────────────

	let tooltip = $state({ visible: false, name: '', x: 0, y: 0 });

	const hideTooltip = () => (tooltip.visible = false);

	/**
	 * One listener for the whole map: pointer events bubble up from whichever shape is under the
	 * pointer, which names itself with `data-name`. The tooltip is pinned to the pointer, because a
	 * shape's own centre can be open ocean (Fiji, Russia are drawn in pieces) or off the edge of the
	 * map, whereas the pointer is always over a part that's actually visible.
	 */
	function showTooltipForShape(event: PointerEvent) {
		const name = (event.target as Element).closest('[data-name]')?.getAttribute('data-name');
		if (!name) return hideTooltip();
		tooltip = { visible: true, name, x: event.clientX, y: event.clientY - 12 };
	}
</script>

<!-- The tooltip is fixed to the viewport, so scrolling the page would leave it behind. -->
<svelte:window onscroll={hideTooltip} />

<div class="shape">
	<!-- Hover-only extra: each shape already has its own aria-label, so the wrapper needs no role. -->
	<div
		class="stack"
		role="presentation"
		onpointermove={showTooltipForShape}
		onpointerleave={hideTooltip}
	>
		{#key shapeKey}
			<svg
				viewBox="0 0 {width} {height}"
				role="img"
				aria-labelledby="{maskId}-{shapeKey}-title"
				aria-describedby="{maskId}-{shapeKey}-desc"
				in:fade={{ duration: fadeDuration }}
				out:fade={{ duration: fadeDuration }}
			>
				<title id="{maskId}-{shapeKey}-title">{title}</title>
				<desc id="{maskId}-{shapeKey}-desc">{description}</desc>
				{#if isMounted}
					<!-- Fades in on first draw; switching point of view fades the whole <svg> instead. -->
					<g in:fade={{ duration: fadeDuration }}>
						<!--
							Borders are masked to the outside of the country rather than just drawn under its fill:
							the fill is see-through in dark mode, so anything beneath it would still show. Strokes
							straddle the edge, so this also keeps the inner half from eating into the shape.
							The ids carry the key because the old and new maps are on the page together while fading.
						-->
						<!--
							The country's outline is the biggest thing in the map, so it's defined once and
							drawn three times (mask, border, fill) with <use>.
						-->
						<defs>
							<path id="{maskId}-{shapeKey}-outline" class="outline" d={map.target} />
						</defs>
						<mask id="{maskId}-{shapeKey}" maskUnits="userSpaceOnUse" x="0" y="0" {width} {height}>
							<rect {width} {height} fill="white" />
							<use href="#{maskId}-{shapeKey}-outline" fill="black" />
						</mask>
						<g mask="url(#{maskId}-{shapeKey})">
							{#each map.neighbours as { code, name, d } (code)}
								<path class="neighbour" role="img" aria-label={name} data-name={name} {d} />
							{/each}
							<use class="border" href="#{maskId}-{shapeKey}-outline" />
						</g>
						<use
							class="target"
							role="img"
							aria-label={target.name}
							data-name={target.name}
							href="#{maskId}-{shapeKey}-outline"
						/>
						{#if map.scale}
							<!-- Bottom-right scale bar, true east-west at the country's latitude. -->
							<g
								class="scale"
								transform="translate({width - padding - map.scale.pixels} {height - padding})"
							>
								<title>Scale at the country's latitude</title>
								<path d="M0 -6 V0 H{map.scale.pixels} V-6" />
								<text x={map.scale.pixels} y="-12" text-anchor="end"
									>{formatDistance(map.scale.km)}</text
								>
							</g>
						{/if}
					</g>
				{/if}
			</svg>
		{/key}
	</div>
	<div class="minimap">
		<MiniMap centre={map.centre} code={target.code} />
	</div>
	<Tooltip visible={tooltip.visible} x={tooltip.x} y={tooltip.y} position="top">
		<Padding size="s">{tooltip.name}</Padding>
	</Tooltip>
</div>

<style>
	.shape {
		position: relative;
		overflow: hidden;
	}
	/* Top-left corner, decorative: it must not block the tooltip's hover on the shape beneath. */
	.minimap {
		position: absolute;
		top: 0.75rem;
		left: 0.75rem;
		width: min(10rem, 30%);
		pointer-events: none;
	}
	svg {
		display: block;
		width: 100%;
		height: auto;
	}
	/* The old and new maps share one cell, so they cross-fade in place. */
	.stack {
		display: grid;
	}
	.stack > svg {
		grid-area: 1 / 1;
	}
	path {
		vector-effect: non-scaling-stroke;
		pointer-events: none;
	}
	/*
		The shared outline sets no paint of its own, so each <use> styles its copy. It also takes its
		hit-testing from the <use>, so the fill can show the tooltip while the border stays click-through.
	*/
	.outline {
		pointer-events: inherit;
	}
	.scale path {
		fill: none;
		stroke: white;
		stroke-width: 2px;
	}
	.scale text {
		fill: white;
		font-size: 16px;
		/* A dark halo keeps the label readable on any background. */
		paint-order: stroke;
		stroke: #000a;
		stroke-width: 3px;
		pointer-events: none;
	}
	/* Neighbours are context: a barely-there fill and a hairline border, with a name on hover. */
	.neighbour,
	.border {
		stroke: white;
		stroke-linejoin: round;
	}
	.neighbour {
		fill: rgb(255 255 255 / 0.08);
		stroke-width: 0.5px;
		pointer-events: auto;
	}
	/* The mask hides the inner half of the main country's border, so 4px here shows as 2px. */
	.border {
		fill: none;
		stroke-width: 4px;
		pointer-events: none;
	}
	.target {
		pointer-events: auto;
		fill: var(--map-link-selected);
		stroke: none;
	}
</style>
