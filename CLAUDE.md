# CLAUDE.md — Glide Data Grid Fork

## What This Is
Fork of @glideapps/glide-data-grid v6.0.4-alpha25 with custom changes.
Upstream: https://github.com/glideapps/glide-data-grid
Fork: https://github.com/benweinberg89/glide-data-grid

## Repo Structure
- Monorepo — the grid package lives at `packages/core/`
- Source: `packages/core/src/`
- Built output: `packages/core/dist/` (gitignored — built locally, not committed)
- Build config: `config/build-util.sh`, `config/linaria.json`

## Building
Requires bash 4+ (macOS ships bash 3). Build from `packages/core/`:
```bash
cd packages/core
PATH="/opt/homebrew/bin:$(pwd)/../../node_modules/.bin:$PATH" /opt/homebrew/bin/bash build.sh
```
This compiles ESM + CJS to `dist/` and generates `dist/index.css`.

**After any source change, rebuild dist/ locally.** dist/ is gitignored and not committed.
Consuming projects import from `dist/`, not `src/`.

## Key Source Paths (under packages/core/src/)
- `internal/data-grid/render/data-grid-render.ts` — main render orchestrator
- `internal/data-grid/render/data-grid-render.cells.ts` — cell rendering + damage repaints
- `internal/data-grid/render/data-grid-render.lines.ts` — grid line rendering
- `internal/data-grid/render/data-grid-render.header.ts` — header rendering
- `internal/data-grid/render/data-grid.render.rings.ts` — highlight rings + collab cursor labels
- `internal/data-grid/render/data-grid-lib.ts` — shared render utilities
- `internal/data-grid/color-parser.ts` — color blending (blend, withAlpha)
- `internal/data-grid-overlay-editor/` — cell editor overlays
- `internal/data-grid-search/` — search bar
- `data-editor/data-editor.tsx` — main DataEditor React component
- `common/styles.ts` — theme interface + CSS variable generation

## Architecture Notes
- Canvas 2D rendering, not DOM — most visual changes happen in the render pipeline
- CSS-in-JS via linaria/wyw-in-js (styled components in .tsx files)
- Damage repaints: only dirty cells are re-rendered, then grid lines and highlight rings are redrawn on top
- Theme flows through a `FullTheme` object and CSS custom properties (--gdg-*)

## Custom Changes (on top of v6.0.4-alpha25)

This fork is permanent: upstream has merged nothing since 2026-01-21, so nothing
here is waiting to be upstreamed. Every change the fork carries is listed below,
by the prop or behaviour a consumer sees. Keep this list current in the same
commit as the change.

### Rendering and theme
1. Transparent/translucent grid backgrounds
2. Opaque editor overlays (`bgCellEditor` theme value / CSS var)
3. Header bottom border rendering
4. Cell clip/fill during damage repaints
5. Grid line restoration during damage repaints
6. Opaque grid line colors
7. Transparent border preservation in `blend()`
8. `rowSpan` on a cell: vertical cell merging, with selection, fill handle and
   clip regions aware of it (port of upstream PR #949)
9. Grid lines no longer draw through `rowSpan` cells on a hover repaint
10. `experimental.renderScale`: draw at the device pixel ratio times a scaled
    ancestor's scale, so a grid under a CSS zoom stays sharp
11. The fill handle's press zone scales with a scaled grid

### Selection and highlight
12. Highlight region labels (collab cursor name pills)
13. `labelOptions` on a highlight region: label font size, scaling with cell
    width, min/max size, max length
14. Dashed-outline highlight region style
15. `drawSelectionRing` prop: hide the internal selection range outline
16. `experimental.mergedSelectionRing`: one contour around the union of a
    multi-range selection, fills not stacking (row + range may stack to two)
17. Multi-range copy (`experimental.mergedSelectionCopyMode`, enclosing-rect
    or compact) and skip-cell paste: unselected holes paste as "leave alone"
18. Column header drag-select, mirroring row marker drag-select

### Row markers
19. `formatLabel` on `RowMarkerOptions`: custom row marker text
20. Selected row marker: `textHeaderSelected` text, solid `accentColor` fill
21. Checkbox checkmark no longer hidden by the selected row's accent fill
22. Marker cell: accent painted under the checkbox, checkbox x stable with
    `drawHandle`

### Drag and drop
23. Drag-and-drop polish: no focus ring during a column drag
24. Row-marker drags forward to `onDragStart`, so a caller can opt in to drag-out
25. `onDragStart` may call `setData` more than once; every mime is forwarded,
    not only the last

### Columns
26. Column label passthrough in `DataEditor`
27. Double-click column auto-size fix: the DnD layer no longer fires resize-end
    when no drag occurred; `normalSizeColumn` calls `onColumnResizeEnd` to
    persist the measured width (needs `getCellsForSelection` on the DataEditor)
28. `menuIconAlwaysVisible` on a column: header menu icon shown without hover

### Scrolling
29. `experimental.lockVerticalScroll`: no wheel/touch vertical scroll and no
    vertical autoscroll during a drag.
30. `experimental.visibleRowBounds`: selection by mouse and keyboard clamped to
    a row range
31. `experimental.scrollRowBounds`: scroll within a row range without crossing
    it, for stitched multi-section grids

### Cell editor overlay
32. `experimental.editorAnchorToCell`: the editor follows its cell on scroll,
    including page/container scroll (tracked per animation frame), clipped
    under frozen cells and the header
33. The editor flips above its cell when there is no room below
34. `experimental.editorFlipHorizontal`: the editor grows leftward at the
    grid's right edge, clamped to the visible grid
35. `experimental.closeEditorOnScroll`, optionally `{ ignoreSelector }`:
    closes the editor when the grid or page scrolls, except scrolls from inside
    the editor (a portalled menu)
36. `experimental.editorInPortalSpace`: lay the editor out in the pixels of a
    scaled portal element, so under a CSS zoom it is the cell's own size and
    moves with it

## Packed builds

A consumer that commits a packed build (`npm pack` in `packages/core/` after
building) names it for the commit it came from, and that commit is tagged here
`build-<first 8 characters of the commit>`. The changes between two such builds
are `git log build-<old>..build-<new>`.

## Developer Context
- Python developer, not a software engineer — learning TypeScript and React with AI assistance
- Comfortable reading code but not fluent in TS generics, advanced type patterns, or React internals
- Canvas 2D API is new territory — explain coordinate math, clip regions, and draw order when relevant
- When modifying render code, explain what the change does visually (e.g. "this draws the border 1px lower")
- Map TS/React concepts to Python equivalents where helpful

## Rules
- Edit TypeScript source in `src/`, never edit `dist/` directly
- Rebuild dist/ locally after source changes (do not commit dist/)
- Keep changes focused — one logical change per commit
