import { describe, expect, it } from 'vitest';
import { clampSplit, SPLIT_DEFAULT, SPLIT_MAX, SPLIT_MIN, splitFromPointer } from '../src/split';

describe('split divider', () => {
    it('starts with two thirds for the overview', () => {
        expect(SPLIT_DEFAULT).toBe(0.66);
        expect(clampSplit(undefined)).toBe(SPLIT_DEFAULT);
        expect(clampSplit('0.5')).toBe(SPLIT_DEFAULT);
        expect(clampSplit(Number.NaN)).toBe(SPLIT_DEFAULT);
    });

    it('keeps both panes usable', () => {
        expect(clampSplit(0)).toBe(SPLIT_MIN);
        expect(clampSplit(1)).toBe(SPLIT_MAX);
        expect(clampSplit(0.4)).toBe(0.4);
    });

    it('follows the pointer', () => {
        // Area from y=100, 614 px high, divider 14 px: 600 px usable.
        expect(splitFromPointer(100 + 7 + 300, 100, 614, 14)).toBe(0.5);
        expect(splitFromPointer(0, 100, 614, 14)).toBe(SPLIT_MIN);
        expect(splitFromPointer(5000, 100, 614, 14)).toBe(SPLIT_MAX);
        expect(splitFromPointer(300, 100, 10, 14)).toBe(SPLIT_DEFAULT);
    });
});
