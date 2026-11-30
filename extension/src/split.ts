/**
 * Ratio of the movable divider between the overview (top) and the planning
 * panes (bottom). Kept free of DOM access so the rules are testable.
 */

/** Initial share of the overview: two thirds list/calendar, one third details. */
export const SPLIT_DEFAULT = 0.66;
export const SPLIT_MIN = 0.15;
export const SPLIT_MAX = 0.85;
/** Step for the arrow keys on the divider. */
export const SPLIT_STEP = 0.05;

/** Limits a ratio to SPLIT_MIN…SPLIT_MAX; invalid values give the default. */
export function clampSplit(ratio: unknown): number {
    if (typeof ratio !== 'number' || !Number.isFinite(ratio)) {
        return SPLIT_DEFAULT;
    }
    return Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, Math.round(ratio * 1000) / 1000));
}

/**
 * Ratio for a pointer at `pointerY` in a split area starting at `top` with
 * `height` pixels (divider height `handle` excluded).
 */
export function splitFromPointer(pointerY: number, top: number, height: number, handle: number): number {
    const usable = height - handle;
    if (usable <= 0) {
        return SPLIT_DEFAULT;
    }
    return clampSplit((pointerY - top - handle / 2) / usable);
}
