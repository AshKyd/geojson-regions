/**
 * Pixel distance a simplified outline may stray from the original. The page map is 960 units wide
 * and shown at 960px or less (about 360px on a phone), so 1 unit is never more than a pixel on screen.
 */
export const SIMPLIFY_TOLERANCE_PX = 1;

/** Smallest number of points that still makes a ring with any area. */
const MIN_RING_POINTS = 3;

type Point = readonly [number, number];

// ─── Geometry ────────────────────────────────────────────────────────────────

/** Squared distance from `point` to the segment `start`–`end`. Squared, to skip the square root. */
const squaredSegmentDistance = ([x, y]: Point, [startX, startY]: Point, [endX, endY]: Point) => {
	const dx = endX - startX;
	const dy = endY - startY;
	const lengthSquared = dx * dx + dy * dy;
	// Where the point's foot falls along the segment, clamped to its ends.
	const along =
		lengthSquared === 0
			? 0
			: Math.max(0, Math.min(1, ((x - startX) * dx + (y - startY) * dy) / lengthSquared));
	const offsetX = startX + along * dx - x;
	const offsetY = startY + along * dy - y;
	return offsetX * offsetX + offsetY * offsetY;
};

/**
 * Douglas–Peucker: keeps the fewest points that stay within `tolerance` of the original line.
 * Unlike dropping points near their neighbour, it also removes long runs of nearly straight points,
 * which is most of a detailed coastline once it's shrunk to screen size.
 *
 * Uses an explicit stack rather than recursion: a 10m coastline can have tens of thousands of points
 * in one ring, which can recurse deep enough to overflow the call stack.
 */
const douglasPeucker = (points: Point[], tolerance: number): Point[] => {
	if (points.length <= 2) return points;
	const toleranceSquared = tolerance * tolerance;
	const keep = new Uint8Array(points.length);
	keep[0] = 1;
	keep[points.length - 1] = 1;
	const spans: [number, number][] = [[0, points.length - 1]];

	while (spans.length) {
		const [first, last] = spans.pop()!;
		const start = points[first]!;
		const end = points[last]!;
		let furthestIndex = -1;
		let furthestDistance = toleranceSquared;
		for (let index = first + 1; index < last; index++) {
			const distance = squaredSegmentDistance(points[index]!, start, end);
			if (distance > furthestDistance) {
				furthestIndex = index;
				furthestDistance = distance;
			}
		}
		if (furthestIndex === -1) continue;
		keep[furthestIndex] = 1;
		spans.push([first, furthestIndex], [furthestIndex, last]);
	}

	return points.filter((_, index) => keep[index]);
};

// ─── Path text ───────────────────────────────────────────────────────────────

/** Rounds to whole pixels and drops any point that then lands on the one before it. */
const roundPoints = (points: Point[]) =>
	points
		.map(([x, y]): Point => [Math.round(x), Math.round(y)])
		.filter((point, index, all) => {
			const previous = all[index - 1];
			return !previous || previous[0] !== point[0] || previous[1] !== point[1];
		});

/**
 * Joins numbers the way SVG path data allows: a minus sign already separates two numbers, so the
 * space is only needed before a positive one. `[5, -3, 2]` → `5-3 2`.
 */
const joinNumbers = (numbers: number[]) =>
	numbers.map((value, index) => (index === 0 || value < 0 ? `${value}` : ` ${value}`)).join('');

/** One ring as `M x y l dx dy …`, relative steps after the first point since they are shorter. */
const ringToPath = (points: Point[], closed: boolean) => {
	const [[startX, startY] = [0, 0]] = points;
	const steps = points
		.slice(1)
		.flatMap(([x, y], index) => [x - points[index]![0], y - points[index]![1]]);
	return `M${joinNumbers([startX, startY])}l${joinNumbers(steps)}${closed ? 'z' : ''}`;
};

// ─── Public ──────────────────────────────────────────────────────────────────

/**
 * Shrinks a projected SVG path for drawing on the page: simplifies each ring to within `tolerance`
 * pixels, rounds to whole pixels and writes it with relative steps. Shared borders stay lined up
 * because neighbouring countries' points round the same way. Rings that end up smaller than a
 * triangle (islands under a pixel) are dropped, since they could not be seen anyway.
 * Expects the `M x,y L x,y … Z` form that d3's `geoPath` produces.
 */
export const simplifyPath = (path: string, tolerance = SIMPLIFY_TOLERANCE_PX) =>
	(path.match(/M[^M]*/g) ?? [])
		.flatMap((ring) => {
			const closed = ring.trimEnd().endsWith('Z');
			const points = [...ring.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(
				([, x = '0', y = '0']): Point => [Number(x), Number(y)]
			);
			const kept = roundPoints(douglasPeucker(points, tolerance));
			// A closed ring that came back round to its first point doesn't need that point twice.
			const [first] = kept;
			const last = kept.at(-1);
			const ringPoints =
				closed && kept.length > 1 && first && last && first[0] === last[0] && first[1] === last[1]
					? kept.slice(0, -1)
					: kept;
			if (ringPoints.length < MIN_RING_POINTS) return [];
			return [ringToPath(ringPoints, closed)];
		})
		.join('');
