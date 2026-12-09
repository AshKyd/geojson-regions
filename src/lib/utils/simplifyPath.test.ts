import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { simplifyPath } from './simplifyPath.ts';

describe('simplifyPath', () => {
	it('writes the first point absolute and the rest as relative steps', () => {
		assert.equal(simplifyPath('M0,0L10,0L10,10Z', 1), 'M0 0l10 0 0 10z');
	});

	it('drops points within the tolerance of a straight run', () => {
		assert.equal(simplifyPath('M0,0L5,0.3L10,0L10,10Z', 1), 'M0 0l10 0 0 10z');
	});

	it('keeps points that stray further than the tolerance', () => {
		assert.equal(simplifyPath('M0,0L5,3L10,0L10,10Z', 1), 'M0 0l5 3 5-3 0 10z');
	});

	it('rounds to whole pixels', () => {
		assert.equal(simplifyPath('M0.4,0.6L10.2,0L10,9.7Z', 1), 'M0 1l10-1 0 10z');
	});

	it('keeps every ring', () => {
		assert.equal(
			simplifyPath('M0,0L10,0L10,10ZM20,20L30,20L30,30Z', 1),
			'M0 0l10 0 0 10zM20 20l10 0 0 10z'
		);
	});

	it('drops rings that shrink below a triangle', () => {
		assert.equal(simplifyPath('M0,0L0.2,0L0.2,0.2ZM20,20L30,20L30,30Z', 1), 'M20 20l10 0 0 10z');
	});

	it('leaves an open line open', () => {
		assert.equal(simplifyPath('M0,0L5,0L5,5', 1), 'M0 0l5 0 0 5');
	});

	it('handles negative coordinates', () => {
		assert.equal(simplifyPath('M-10,-10L-5,-10L-5,-5Z', 1), 'M-10-10l5 0 0 5z');
	});

	it('simplifies a long ring without overflowing the stack', () => {
		const wiggles = Array.from(
			{ length: 200_000 },
			(_, index) => `L${index / 100},${index % 2 ? 0.1 : 0}`
		);
		assert.equal(simplifyPath(`M0,0${wiggles.join('')}L2000,50Z`, 1), 'M0 0l2000 0 0 50z');
	});

	it('returns an empty string for an empty path', () => {
		assert.equal(simplifyPath('', 1), '');
	});
});
