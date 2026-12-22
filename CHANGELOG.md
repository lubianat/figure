# Changelog: `biad-integration` prototype

**This branch is a prototype. It is not an OME release.** It is aimed at BioImage Archive (BIA) OME-Zarr images, and also takes plain web images (Wikimedia Commons, iNaturalist, CORS-enabled JPG/PNG).

It is built on:
1. [ome/figure](https://github.com/ome/figure) `master` at `c23e9b4` (0.1.2.dev0);
2. the commits of [ome/figure#12](https://github.com/ome/figure/pull/12), "Browser based export" by Will Moore: a PDF made in the browser with jsPDF from the panels' rendered `src`, tagged `proto/base-pr12`. The Python-only commits of that PR are left out, because upstream has since removed `ome_figure/`;
3. this branch's work, tagged `proto/0.N-*`.

The tags have no `v` prefix on purpose: upstream's `pages.yml` deploys every `v*` tag to GitHub Pages.

Code changed by more than one entry appears once, in its final form.

The branch needs the local [ome-zarr.js fork](https://github.com/lubianat/ome-zarr.js) (branch `volume_projections`), checked out as `../ome-zarr.js` (the `file:` dependency in `package.json`). That fork supplies `projectChunk`, `renderChunks` and `getLutRgb`. It replaces the `ome-zarr.js 0.0.22` that PR #12 depends on.

## Open an image by URL
Use upstream's existing `?image=` parameter, which can be repeated. It takes Zarr URLs and, since proto/0.6, Commons, iNaturalist and image URLs, for example:
`?image=https://…/image.ome.zarr` or `?image=https://commons.wikimedia.org/wiki/File:…`.
`?file=` stays for figure JSON only. An earlier version of this branch had `?file=` also open Zarr images; that was dropped.

## proto/0.10-rfc7

- **Draft RFC-7 channel metadata** (unstable: RFC-7 and its RFC-8 base are drafts). Opens the example files of
  [lubianat/rfc7-example](https://github.com/lubianat/rfc7-example), e.g.
  `?image=https://tiago.bio.br/rfc7-example/data/rfc7_2_bio.zarr`:
  - the RFC-8 v3 multiscale (`ome.content`, arrays by locator, also in a sibling group such as `../rfc8_image.zarr/0`);
  - channel names from the RFC-7 channel elements, including the implicit unary axis;
  - `color_image`: R, G, B shown as one true-color image with one full-range window;
  - the mock `legacy_omero` extension as rendering settings;
  - `biochemical_metadata` in the Info tab: entities and roles, linked ids (via Bioregistry), relationships, signal type, labeling.
- **Sharded Zarr on hosts that gzip** (GitHub Pages): the shard index is now read with a direct suffix range; if the
  host refuses that cross-origin, the whole shard is read once. Hosts that allow it (EBI) now skip a HEAD per shard.
- **Projections over the byte limit (Zarr).** Pick a lower Resolution in Projection settings: sizes too large for
  the chosen Z range are marked and can't be picked. The limit counts only the projected planes, and exports keep the cap.
- **Draft RFC-8 collections.** A collection (in a Zarr group, or a standalone `.json`) opens one panel per multiscale
  it references, nested collections included. Inline multiscales and custom node types are skipped.
- **0.6 scenes and image tables.** A 0.6 `scene` group opens one panel per image it transforms (transforms not
  applied yet). 0.6 multiscales get their axes and pixel sizes from `coordinateSystems`. A BioFile Finder CSV
  (`File Path`) or MoBIE table (`uri`, also a Google Sheet link) opens one panel per image; over 20 asks first.
- **ome/figure#43** cherry-picked: GitHub release on tag (upstream's workflow; it does not run in this fork).

## proto/0.8-biostac

- **BioSTAC metadata.** A Zarr URL that is not a BIA study image is looked up in the
  [BioSTAC](https://github.com/lubianat/BioSTAC) index (`items-by-url.parquet`, sorted by URL). Only the row
  group that can hold the URL is read. A match fills the panel's `biostac` attribute (title, study,
  organism, imaging method, license, page), shown in the Info tab and in Image Sources.
- **Errors.** A panel whose image fails to load says so instead of spinning forever.
- **Commons upload.** BIA uploads are added to Category:Images from BioImage Archive.
- **Fork.** Deployed at tiago.bio.br/figure, with a "Prototype fork" badge in the navbar.

## proto/0.7-exm

### Loading
- **Zarr panels fill in chunk by chunk** while they load, like Vizarr, instead of showing only a spinner. The region is read as chunk-aligned tiles, so the requests are the same chunks as before. Each tile is drawn as soon as it arrives, and the panel shows a JPEG frame at most every 250 ms.
  - The final PNG is unchanged: byte-identical on S-BIAD4319.
  - Partial frames never reach the panel's saved `src`, so exports only see the finished image.
  - Trade-offs: a few hundred ms more CPU on a slow load (tile copies, the extra per-tile render, JPEG frames). Projections fill in more coarsely, because a tile appears only once all its Z planes are in. Large chunks (1024 px and up) fill in only a few steps.

### Expansion microscopy
- **Labels tab > Scalebar > Expansion microscopy**, collapsed by default. The **expansion factor** (e.g. 4) is its only setting. With it set, the scalebar becomes two bars in the same corner:
  - the usual bar, labelled e.g. **10 µm (expanded)**: the size as imaged, in the expanded sample;
  - stacked just inside it, a plainly labelled bar (e.g. **2 µm**) for the biological size: expanded ÷ factor. Only the expanded bar carries a note, so the unmarked number is the real size. Its length is derived, not entered: the main length ÷ factor, rounded down to 1, 2, 2.5 or 5 × 10ⁿ. Its style comes from the main bar.
- Hiding the scalebar hides both. Clearing the factor goes back to one plainly labelled bar.
- Saved in the figure as panel `expansion_factor`. Both bars appear in the canvas, the jsPDF export and the browser PNG/TIFF export.

## proto/0.6-web-images

### Web images
Add them with `?image=`, or via **Add Images** (toolbar, or the new **Add Image** button in the welcome dialog). There, OME-Zarr stays the main input; plain 2D images go under a separate, collapsed **Add a complementary image** section.
- **Wikimedia Commons:** a file page (`commons.wikimedia.org/wiki/File:…`) or an `upload.wikimedia.org` URL, original or thumbnail.
  - **Info tab:** title, author, date, description, licence and the usual credit line ("Author, licence, via Wikimedia Commons"), each with an ⊕ add-as-label button.
  - **TIFF:** Commons' own JPEG rendering is used, so no TIFF decoder is needed.
  - **Size:** images are loaded at up to 3000 px wide.
- **iNaturalist:**
  - **An observation URL** brings its photos, each with its own attribution and licence, plus the taxon, date and place. With several photos, a picker asks which ones to add; nothing is chosen by default for you.
  - **All-rights-reserved photos** are shown in the picker but can't be picked: iNaturalist doesn't let other sites use them.
  - **A photo URL** is used exactly as given and linked to its photo page. It has no credit line, because the public API can't look up a photo's observation.
- **Any other JPG/PNG URL** works if its server allows cross-origin use (CORS), which export needs; otherwise a dialog explains why it was refused.
- **Not yet:** TIFF from other hosts, because browsers can't decode TIFF. Web images have no pixel size, so no scalebar.

### Image sources
- **The Image Sources button**, next to "Add Figure Legend", lists every distinct image in the figure with a link, credit and licence:
  - Commons and iNaturalist credit lines;
  - BIA accession, licence and DOI;
  - Zarr URL;
  - OMERO image ID.
- **Copy** puts the list on the clipboard as markdown.
- **Add to Legend** appends an "Image sources" section to the figure legend (replacing an earlier one), so it also appears on the jsPDF info page.

### Display
- **The Auto button**, next to Brightness (Zarr only), sets each active channel's range from the pixels the panel is drawn from, using the current Z/T or projection.
  - The range runs from the 0.1st to the 99.8th percentile, close to Fiji's "Auto".
  - It reuses the data already loaded for display, so it doesn't download anything again.
- **The projection buttons' tooltip** now says why they are disabled: a single Z-plane, or a big image.

### BioImage Archive
- **Fix:** the file-list row now also shows for newer BIA entries such as S-BIAD2095. In those entries the field is named `attributes_from_file_reference_<uuid>`; matching only the exact name `attributes_from_file_reference` missed them.

### Groups
- **A selected group** shows a "Group of N panels" banner and only the **Labels** and **Export** tabs; Info, Preview, ROIs, scalebar and colorbar stay per-panel. The Info tab's ⊕ buttons label single panels only.
- **Group labels sit outside the members' own outside labels** (top, bottom, left, right, vertical) instead of printing over them, on screen, in the jsPDF and in PNGs. Left/right label widths are estimated from character counts.
- **Fix:** the Edit menu's Group/Ungroup shortcuts no longer overlap the item names.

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
