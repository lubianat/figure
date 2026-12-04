import assert from "node:assert";
import { parseCommonsTitle, isWebImageUrl, commonsMeta, stripHtml, parseInat, inatLicense, inatPhotos } from "./web_image.js";

const T = "File:Zebrafish 30hpf larvae.tif";
assert.equal(parseCommonsTitle("https://commons.wikimedia.org/wiki/File:Zebrafish_30hpf_larvae.tif"), T);
assert.equal(parseCommonsTitle("https://upload.wikimedia.org/wikipedia/commons/f/f4/Zebrafish_30hpf_larvae.tif"), T);
assert.equal(parseCommonsTitle("https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/Zebrafish_30hpf_larvae.tif/lossy-page1-500px-Zebrafish_30hpf_larvae.tif.jpg"), T);
assert.equal(parseCommonsTitle("https://commons.wikimedia.org/wiki/File:Drosophila_melanogaster_-_side_(aka).jpg"), "File:Drosophila melanogaster - side (aka).jpg");
assert.equal(parseCommonsTitle("https://commons.wikimedia.org/wiki/File:A%C3%A9.png"), "File:Aé.png");
assert.equal(parseCommonsTitle("https://example.org/x.jpg"), null);

assert(isWebImageUrl("https://commons.wikimedia.org/wiki/File:Zebrafish_30hpf_larvae.tif"));
assert(isWebImageUrl("https://example.org/a/photo.JPG?x=1"));
assert(isWebImageUrl("https://example.org/a.tiff"));
assert(!isWebImageUrl("https://example.org/image.ome.zarr"));
assert(!isWebImageUrl("1234"));

assert.equal(stripHtml('<a href="x">Hakkinen&amp;Co</a>\n <i>x</i>'), "Hakkinen&Co x");

const meta = commonsMeta({
  descriptionurl: "https://commons.wikimedia.org/wiki/File:Zebrafish_30hpf_larvae.tif",
  extmetadata: {
    ObjectName: { value: "Zebrafish 30hpf larvae" },
    ImageDescription: { value: "Larvae of zebrafish, <i>Danio rerio</i> (detail)." },
    Artist: { value: '<a href="//commons.wikimedia.org/w/index.php?title=User:Hakkinen2013&amp;action=edit">Hakkinen2013</a>' },
    LicenseShortName: { value: "CC BY-SA 3.0" },
    LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/3.0" },
    DateTimeOriginal: { value: "2012-12-24" },
  },
});
assert.equal(meta.author, "Hakkinen2013");
assert.equal(meta.description, "Larvae of zebrafish, Danio rerio (detail).");
assert.deepEqual(meta.license, { label: "CC BY-SA 3.0", uri: "https://creativecommons.org/licenses/by-sa/3.0" });
assert.equal(meta.attribution, "Hakkinen2013, CC BY-SA 3.0, via Wikimedia Commons");
assert.equal(commonsMeta({ extmetadata: {} }).license, null);
assert.deepEqual(parseInat("https://www.inaturalist.org/observations/1000000"), { observation: "1000000" });
assert.deepEqual(parseInat("https://inaturalist.org/observations/42?x=1"), { observation: "42" });
assert.deepEqual(parseInat("https://inaturalist-open-data.s3.amazonaws.com/photos/1196415/original.jpg"), { photo: "1196415" });
assert.deepEqual(parseInat("https://static.inaturalist.org/photos/77/large.jpeg"), { photo: "77" });
assert.equal(parseInat("https://example.org/photos/1/a.jpg"), null);
assert(isWebImageUrl("https://www.inaturalist.org/observations/1000000"));
assert.deepEqual(inatLicense("cc-by-nc-sa"), { label: "CC BY-NC-SA", uri: "https://creativecommons.org/licenses/by-nc-sa/4.0/" });
assert.equal(inatLicense("cc0").label, "CC0");
assert.equal(inatLicense(null), null);
const ph = inatPhotos({ id: 1000000, observed_on: "2014-05-11", place_guess: "Christchurch",
  taxon: { name: "Hemiphaga novaeseelandiae", preferred_common_name: "Kererū" }, user: { login: "jon_sullivan", name: "Jon Sullivan" },
  photos: [{ url: "https://inaturalist-open-data.s3.amazonaws.com/photos/1196415/square.jpg", license_code: "cc-by",
    attribution: "(c) Jon Sullivan, some rights reserved (CC BY)" }, { url: "https://static.inaturalist.org/photos/2/square.jpeg", license_code: null, attribution: "(c) X, all rights reserved" }] });
assert.equal(ph.length, 2);
assert.equal(ph[0].src, "https://inaturalist-open-data.s3.amazonaws.com/photos/1196415/large.jpg");
assert.equal(ph[0].title, "Kererū (Hemiphaga novaeseelandiae)");
assert.equal(ph[0].page, "https://www.inaturalist.org/observations/1000000");
assert.equal(ph[0].attribution, "(c) Jon Sullivan, some rights reserved (CC BY), via iNaturalist");
assert.equal(ph[1].license, null);
console.log("ok");
