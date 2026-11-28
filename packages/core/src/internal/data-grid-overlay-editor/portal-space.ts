import type { Rectangle } from "../data-grid/data-grid-types.js";

/**
 * The coordinate space of a portal element that sits inside a scaled ancestor (a zoomable canvas,
 * a CSS `transform: scale()`). The grid measures cells in viewport pixels; an editor portaled into
 * such an element is laid out in the element's own, unscaled pixels, and the ancestor's scale is
 * then applied to it, so every viewport value must be mapped back before it is used.
 *
 * The portal must be a positioned element (`position: relative` or `absolute`) so it is the
 * containing block of the editor, and it must share the grid's scale.
 */
export interface PortalSpace {
    /** The portal's top-left corner, in viewport pixels. */
    readonly left: number;
    readonly top: number;
    /** Viewport pixels per portal pixel. */
    readonly scale: number;
}

/** Bounds as plain edges, so a mapped rectangle need not be a `DOMRect`. */
export interface Edges {
    readonly left: number;
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
}

/**
 * Measures the space of `portal`, taking the scale from `scaled`, an element laid out at a known
 * width (the grid's canvas) under the same ancestor. Returns undefined when nothing can be measured.
 */
export function measurePortalSpace(
    portal: HTMLElement | null | undefined,
    scaled: HTMLElement | null | undefined
): PortalSpace | undefined {
    if (portal === null || portal === undefined) return undefined;
    const origin = portal.getBoundingClientRect();
    let scale = 1;
    if (scaled !== null && scaled !== undefined && scaled.offsetWidth > 0) {
        const measured = scaled.getBoundingClientRect().width / scaled.offsetWidth;
        if (Number.isFinite(measured) && measured > 0) scale = measured;
    }
    return { left: origin.left, top: origin.top, scale };
}

export function xToPortal(space: PortalSpace, x: number): number {
    return (x - space.left) / space.scale;
}

export function yToPortal(space: PortalSpace, y: number): number {
    return (y - space.top) / space.scale;
}

export function rectToPortal(space: PortalSpace, rect: Rectangle): Rectangle {
    return {
        x: xToPortal(space, rect.x),
        y: yToPortal(space, rect.y),
        width: rect.width / space.scale,
        height: rect.height / space.scale,
    };
}

export function edgesToPortal(space: PortalSpace, edges: Edges): Edges {
    return {
        left: xToPortal(space, edges.left),
        top: yToPortal(space, edges.top),
        right: xToPortal(space, edges.right),
        bottom: yToPortal(space, edges.bottom),
    };
}
