# Changelog: `biad-integration` prototype

**This branch is a prototype. It is not an OME release.** It is aimed at BioImage Archive (BIA) OME-Zarr images.

It is built on:
1. [ome/figure](https://github.com/ome/figure) `master` at `c23e9b4` (0.1.2.dev0);
2. the commits of [ome/figure#12](https://github.com/ome/figure/pull/12), "Browser based export" by Will Moore: a PDF made in the browser with jsPDF from the panels' rendered `src`, tagged `proto/base-pr12`. The Python-only commits of that PR are left out, because upstream has since removed `ome_figure/`;
3. this branch's work, tagged `proto/0.N-*`.

The tags have no `v` prefix on purpose: upstream's `pages.yml` deploys every `v*` tag to GitHub Pages.

Code changed by more than one entry appears once, in its final form.

The branch needs the local [ome-zarr.js fork](https://github.com/lubianat/ome-zarr.js) (branch `volume_projections`), checked out as `../ome-zarr.js` (the `file:` dependency in `package.json`). That fork supplies `projectChunk`, `renderChunks` and `getLutRgb`. It replaces the `ome-zarr.js 0.0.22` that PR #12 depends on.

## Open a Zarr image by URL
Use upstream's existing `?image=` parameter, which accepts Zarr URLs and can be repeated, for example:
`?image=https://…/image.ome.zarr`.
`?file=` stays for figure JSON only. An earlier version of this branch had `?file=` also open Zarr images; that was dropped.

## proto/0.5-groups

### Panel groups
- **Group or ungroup panels** with **Edit → Group / Ungroup** (Ctrl+G / Ctrl+Shift+G).
- **Selecting:** clicking a grouped panel selects the whole group, and moving or resizing it moves the whole group. Double-click a panel to select it alone.
- **Group labels:** with a group selected, the **Labels** tab and the **Info** tab's ⊕ buttons add labels around the group's bounding box, using the same positions, sizes and colours as panel labels. The **Preview** tab still applies to each panel individually.
- **Exports:**
  - the jsPDF export (`figure_to_pdf.js`) and the browser PNG both draw group labels;
  - the **Export** tab downloads a selected group as a PNG at 300 dpi: its panels, their labels and the group's labels.
- **Saving, undo, copy/paste:** groups are saved in the figure as `groups: [{id, labels}]`, with `group_id` on each member panel. Undo works, and a pasted group gets new ids.
- **Limits:**
  - groups cannot contain other groups;
  - group labels move to the new position when a drag ends, not during it;
  - `[time]`-style codes only work in panel labels.
- **The OMERO.script export** (Figure_To_Pdf.py in omero-figure) doesn't draw group labels yet.

## proto/0.4-model-export

### Export
- **PDF** comes from PR #12's jsPDF export, unchanged. It draws vector shapes, scalebars, colorbars and an info page, with one page per figure page.
- **"PNG (browser, 300 dpi)"** is added next to it in the export menu. That menu now also appears in the standalone app; the OMERO-script options stay OMERO-only.
  - **How it's drawn:** from the figure model, not from the screen. Zarr panels are re-rendered at up to 300 dpi, never above the image's native resolution, with crop, rotation, flips and ROIs applied.
  - **Labels, scalebars and borders:** laid out like `Figure_To_Pdf.py` (OMERO's export script).
  - **Not yet:** colorbars.
- Internal: label `[expression]` parsing moved from the panel view to `PanelModel.get_label_text`.

### BioImage Archive
- **Labels from metadata:** an ⊕ button next to every study field and file-list value in **Info** adds it as a label, styled from the Labels tab form.
- **Commons upload page:** now includes the image's file-list row as a wikitable. Values go in `<nowiki>`, and the table is dropped if the URL would exceed the roughly 8 KB that Commons accepts.

### Display
- **Brightness − / +:** scales the range of every active channel (0.8× or 1.25× the width, start fixed). It changes the channel ranges rather than adding a separate multiplier, so it works for OMERO and Zarr panels, is saved in the figure, and every exporter respects it.
- **Projection button:** one click turns projection on or off. The ▾ caret holds the settings: Z start and end as typed boxes kept in sync with the two-handle slider (Enter projects), type, resolution, **Project** and **Turn off**.

## proto/0.3-bia-tools

- **Upload to Commons:** for a single BIA panel whose licence Commons accepts, this opens Wikimedia Commons' `Special:Upload` with the filename and `{{Information}}` text filled in: description, date, source and DOI, the first study authors from BioStudies, and the licence template. CC0 and CC BY / BY-SA only; NC and ND licences never get the button. The panel PNG export uses the same filename.
- **Auto boost (Zarr):** doubles the contrast when under 1% of pixels are in the brightest fifth. Same rule as ome-zarr.js `autoBoost`, but always applied.

## proto/0.2-projection-ui

- **Projection dropdown:** projection, Z range (two-handle slider, defaulting to the whole stack), type and resolution, set from a dropdown with an Apply button.
- **Projection limit:** a separate 1 GB limit for Zarr images; OMERO keeps 256 MB.
- **Export tab, one Zarr panel:** a PNG at native resolution, including labels, scalebar and ROIs, captured from the screen with html-to-image.
- **Fix:** an empty channel window (start = end) no longer breaks rendering.

## proto/0.1-zarr-projections

- **BIA metadata:** BioImage Archive images show their study (accession, title, licence, DOI, source file, file-list row) in the **Info** tab.
- **Z-projections of Zarr images, computed in the browser:**
  - **types:** max, mean, sum and focus (focus stacking), from the ome-zarr.js fork;
  - **resolution:** reads only the resolution the panel needs, with an optional size cap. A projection has to read every Z plane;
  - **caching:** raw chunk reads are cached, so chunks deep in Z aren't downloaded again.

## History notes
- **2026-12-04, first rebase:** onto upstream `c23e9b4`. Dropped a limit raise and its revert, and a package-lock sync upstream already had. Merged two small fixes into the commits they fix.
  - Earlier history: branch `biad-integration-pre-rebase`.
- **2026-12-04, rebuilt on PR #12:** upstream, then PR #12, then this branch.
  - **Dropped:**
    - this branch's print-dialog PDF and html-to-image figure PNG (PR #12 provides the PDF);
    - this branch's own jsPDF export;
    - the `?file=<zarr>` overload (upstream's `?image=` already covers it).
  - **Kept as upstream and the PR wrote it:**
    - the PR's model `src` and in-browser cropping;
    - the PR's jsPDF dependency (^3.0.4);
    - upstream's removal of the Python code.
  - Previous version: branch `biad-integration-pre-pr12`.
