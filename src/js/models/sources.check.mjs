import assert from "node:assert";
import { sourceLine, figureSources, legendWithSources } from "./sources.js";

const commons = { name: "x", web: { title: "Zebrafish [detail]", page: "https://commons.wikimedia.org/wiki/File:Z.tif",
  attribution: "Hakkinen2013, CC BY-SA 3.0, via Wikimedia Commons", source: "Wikimedia Commons" } };
const bare = { web: { title: "a.jpg", page: "https://example.org/a.jpg", source: "example.org" } };
const bia = { name: "img", biad: { accession: "S-BIAD1", doi: "10.6019/S-BIAD1", image_label: "IM1",
  license: { label: "CC0" }, links: { study: "https://www.ebi.ac.uk/biostudies/BioImages/studies/S-BIAD1" } } };
const zarr = { name: "z", imageId: "https://x.org/a.ome.zarr" };
const omero = { name: "cells.tif", imageId: 123 };

assert.equal(sourceLine(commons), "[Zebrafish \\[detail\\]](https://commons.wikimedia.org/wiki/File:Z.tif), Hakkinen2013, CC BY-SA 3.0, via Wikimedia Commons");
assert.equal(sourceLine(bare), "[a.jpg](https://example.org/a.jpg), example.org");
assert.equal(sourceLine(bia), "[IM1](https://www.ebi.ac.uk/biostudies/BioImages/studies/S-BIAD1), BioImage Archive S-BIAD1, CC0, [doi:10.6019/S-BIAD1](https://doi.org/10.6019/S-BIAD1)");
assert.equal(sourceLine(zarr), "[z](https://x.org/a.ome.zarr)");
assert.equal(sourceLine(omero), "cells.tif, OMERO Image ID 123");
assert.equal(figureSources([commons, omero, commons]).length, 2);

const once = legendWithSources("My legend.", [omero]);
assert.equal(once, "My legend.\n\n**Image sources**\n\n- cells.tif, OMERO Image ID 123");
// added again: replaced, not duplicated
assert.equal(legendWithSources(once, [omero, zarr]), "My legend.\n\n**Image sources**\n\n- cells.tif, OMERO Image ID 123\n- [z](https://x.org/a.ome.zarr)");
assert.equal(legendWithSources("", [zarr]), "**Image sources**\n\n- [z](https://x.org/a.ome.zarr)");
console.log("ok");
