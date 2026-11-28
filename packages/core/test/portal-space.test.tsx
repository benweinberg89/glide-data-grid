/* eslint-disable sonarjs/no-duplicate-string */
import * as React from "react";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { vi, expect, describe, test, beforeEach, afterEach } from "vitest";
import {
    edgesToPortal,
    measurePortalSpace,
    rectToPortal,
} from "../src/internal/data-grid-overlay-editor/portal-space.js";
import type { DataEditorProps } from "../src/index.js";
import { EventedDataEditor, basicProps, prep, sendClick, standardBeforeEach, standardAfterEach } from "./test-utils.js";

function rectAt(x: number, y: number, width: number, height: number): DOMRect {
    return {
        x,
        y,
        left: x,
        top: y,
        width,
        height,
        right: x + width,
        bottom: y + height,
        toJSON: () => ({}),
    } as DOMRect;
}

describe("portal-space", () => {
    test("maps viewport pixels into a scaled portal's own pixels", () => {
        const space = { left: 100, top: 50, scale: 2 };
        expect(rectToPortal(space, { x: 300, y: 150, width: 200, height: 68 })).toEqual({
            x: 100,
            y: 50,
            width: 100,
            height: 34,
        });
        expect(edgesToPortal(space, { left: 100, top: 50, right: 2100, bottom: 2050 })).toEqual({
            left: 0,
            top: 0,
            right: 1000,
            bottom: 1000,
        });
    });

    test("takes the scale from the grid's canvas, and 1 when it has no width", () => {
        const portal = document.createElement("div");
        const canvas = document.createElement("canvas");
        vi.spyOn(portal, "getBoundingClientRect").mockReturnValue(rectAt(10, 20, 0, 0));
        vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(rectAt(10, 20, 250, 100));
        vi.spyOn(canvas, "offsetWidth", "get").mockReturnValue(1000);
        expect(measurePortalSpace(portal, canvas)).toEqual({ left: 10, top: 20, scale: 0.25 });
        vi.spyOn(canvas, "offsetWidth", "get").mockReturnValue(0);
        expect(measurePortalSpace(portal, canvas)).toEqual({ left: 10, top: 20, scale: 1 });
        expect(measurePortalSpace(null, canvas)).toBeUndefined();
    });
});

// The test runner does not build the grid's styles, so the editor's box is stubbed to show the
// placement it is handed.
vi.mock("../src/internal/data-grid-overlay-editor/data-grid-overlay-editor-style.js", () => {
    return {
        DataGridOverlayEditorStyle: React.forwardRef<HTMLDivElement, any>((p, ref) => {
            const { targetX, targetY, targetWidth, targetHeight, as: _as, ...rest } = p;
            return (
                <div
                    ref={ref}
                    {...rest}
                    data-x={targetX}
                    data-y={targetY}
                    data-width={targetWidth}
                    data-height={targetHeight}
                />
            );
        }),
    };
});

/** Cell [1, 1] of `basicProps`, in the grid's own pixels. */
const CELL = { x: 150, y: 68, width: 161, height: 33 };

function placement(overlay: HTMLElement | null) {
    expect(overlay).not.toBeNull();
    const el = overlay as HTMLElement;
    return {
        x: Number(el.dataset.x),
        y: Number(el.dataset.y),
        width: Number(el.dataset.width),
        height: Number(el.dataset.height),
    };
}

describe("editorInPortalSpace", () => {
    vi.mock("../src/common/resize-detector", () => {
        return {
            useResizeDetector: () => ({ ref: undefined, width: 1000, height: 1000 }),
        };
    });

    beforeEach(() => {
        standardBeforeEach();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        standardAfterEach();
    });

    // The grid is drawn at twice its size by a scaled ancestor, and the portal sits at the grid's
    // top-left corner under the same scale.
    function scaledGrid(experimental: { editorInPortalSpace?: boolean }, extra: Partial<DataEditorProps> = {}) {
        const scale = 2;
        const origin = { x: 100, y: 50 };
        const PortalHost: React.FC = () => {
            const portal = React.useRef<HTMLDivElement>(null);
            return (
                <>
                    <EventedDataEditor
                        {...basicProps}
                        {...extra}
                        portalElementRef={portal}
                        experimental={experimental}
                    />
                    <div ref={portal} data-testid="portal" style={{ position: "relative" }} />
                </>
            );
        };
        render(<PortalHost />);
        vi.spyOn(screen.getByTestId("portal"), "getBoundingClientRect").mockReturnValue(
            rectAt(origin.x, origin.y, 0, 0)
        );
        const canvas = screen.getByTestId("data-grid-canvas");
        vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(
            rectAt(origin.x, origin.y, 1000 * scale, 1000 * scale)
        );
        vi.spyOn(canvas, "offsetWidth", "get").mockReturnValue(1000);
        return { canvas, scale, origin };
    }

    test("lays the editor out at the cell's own size and place in the portal", async () => {
        vi.useFakeTimers();
        const { canvas, scale, origin } = scaledGrid({ editorInPortalSpace: true });
        prep();
        const x = origin.x + 230 * scale;
        const y = origin.y + 84 * scale;
        sendClick(canvas, { clientX: x, clientY: y });
        sendClick(canvas, { clientX: x, clientY: y });
        await act(() => new Promise(r => window.setTimeout(r, 500)));

        const input = screen.getByDisplayValue("Data: 1, 1");
        const overlay = input.closest<HTMLElement>("[id^='gdg-overlay-']");
        expect(overlay).not.toBeNull();
        expect(screen.getByTestId("portal").contains(overlay)).toBe(true);
        // One bloom pixel either side, in the portal's pixels, never the viewport's.
        expect(placement(overlay)).toEqual({
            x: CELL.x - 1,
            y: CELL.y - 1,
            width: CELL.width + 2,
            height: CELL.height + 2,
        });
    });

    test("without it, the editor is placed in viewport pixels as before", async () => {
        vi.useFakeTimers();
        const { canvas, scale, origin } = scaledGrid({});
        prep();
        const x = origin.x + 230 * scale;
        const y = origin.y + 84 * scale;
        sendClick(canvas, { clientX: x, clientY: y });
        sendClick(canvas, { clientX: x, clientY: y });
        await act(() => new Promise(r => window.setTimeout(r, 500)));

        const overlay = screen.getByDisplayValue("Data: 1, 1").closest<HTMLElement>("[id^='gdg-overlay-']");
        expect(placement(overlay)).toEqual({
            x: origin.x + CELL.x * scale - 1,
            y: origin.y + CELL.y * scale - 1,
            width: CELL.width * scale + 2,
            height: CELL.height * scale + 2,
        });
    });

    test("finds a scaled grid's fill handle across its whole drawn size", async () => {
        vi.useFakeTimers();
        const hovered = vi.fn();
        const { canvas, scale, origin } = scaledGrid({}, { fillHandle: true, onItemHovered: hovered });
        prep();
        const x = origin.x + (CELL.x + CELL.width / 2) * scale;
        const y = origin.y + (CELL.y + CELL.height / 2) * scale;
        sendClick(canvas, { clientX: x, clientY: y });
        // The handle is drawn 1.5 to 5.5 grid pixels in from the cell's corner, so 3 to 11 viewport
        // pixels at twice the size: a point 10 pixels in is on it.
        const right = origin.x + (CELL.x + CELL.width) * scale;
        const bottom = origin.y + (CELL.y + CELL.height) * scale;
        fireEvent.pointerMove(canvas, { clientX: right - 10, clientY: bottom - 10 });
        const last = hovered.mock.calls.at(-1)?.[0];
        expect(last?.kind).toBe("cell");
        expect(last?.isFillHandle).toBe(true);
    });
});

describe("renderScale", () => {
    beforeEach(() => {
        standardBeforeEach();
    });

    afterEach(() => {
        vi.useRealTimers();
        standardAfterEach();
    });

    test("draws as many pixels as a scaled grid covers on screen", async () => {
        vi.useFakeTimers();
        render(<EventedDataEditor {...basicProps} experimental={{ renderScale: 2 }} />);
        prep();
        const canvas = screen.getByTestId("data-grid-canvas") as HTMLCanvasElement;
        expect(canvas.width).toBe(2000);
        expect(canvas.style.width).toBe("1000px");
    });

    test("draws at the device's own ratio without it", async () => {
        vi.useFakeTimers();
        render(<EventedDataEditor {...basicProps} />);
        prep();
        const canvas = screen.getByTestId("data-grid-canvas") as HTMLCanvasElement;
        expect(canvas.width).toBe(1000);
    });
});
