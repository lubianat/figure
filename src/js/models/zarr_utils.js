import * as zarr from "zarrita";
import * as omezarr from "ome-zarr.js";
import { slice } from "zarrita";
import _ from 'underscore';
import { autoBoost } from "./auto_boost.js";
import { copyTile, cutTile } from "./tiles.js";
import { isRfc8Multiscale, fromRfc8, dtypeRange, collectionImages } from "./rfc7.js";
import { sceneImages, fromV06, isTableUrl, tableCsvUrl, tableImages } from "./collections.js";

// URL of a multiscale's array; RFC-8 paths may step out of the group ("../other.zarr/0")
// (relative sources resolve against the page, as fetch would)
export const arrayUrl = (source, path) => new URL(path, new URL(source.replace(/\/?$/, "/"), globalThis.location?.href)).href;
import { getJson, FILE_NOT_FOUND } from "../views/util.js";

const ZARRITA_ARRAY_CACHE = {};
const ZARR_DATA_CACHE = {};

// Raw store reads (shard indexes + chunk bytes), shared across renders, so changing Z
// or projection re-decodes chunks already downloaded instead of fetching them again.
// FIFO by entry count; byte-size LRU if memory bites
const READ_CACHE = new Map();
const READ_CACHE_MAX = 500;
// Sharded reads start with a suffix range (the shard index). zarrita does it as HEAD + range, which breaks
// on hosts that gzip (GitHub Pages: HEAD gives the compressed length). So: ask for the suffix directly
// ("bytes=-N"). If that fails (the host refuses the CORS preflight a suffix range needs):
// - small files (<= WHOLE_FILE_MAX): download the whole file once, serve its ranges from memory;
// - larger ones: zarrita's HEAD + range, as before (right on any host that doesn't gzip);
// - unknown size (no Content-Length, or the HEAD fails): the whole file, the read that is right everywhere.
// (Content-Encoding isn't readable cross-origin, so a big gzipped file still takes HEAD + range.)
// FIFO of 64 whole files; byte-size limit if memory bites
const WHOLE_FILES = new Map();
const WHOLE_FILE_MAX = 16 * 2 ** 20;
export function shardSafeStore(url) {
  const store = new zarr.FetchStore(url, {useSuffixRequest: true});
  const plain = new zarr.FetchStore(url);              // HEAD + range
  const suffixRead = store.getRange.bind(store);
  const rawGet = store.get.bind(store);                // not cachedStore's wrapper: whole files live in WHOLE_FILES only
  store.getRange = async (key, range, opts) => {
    const k = url + key;
    if (!WHOLE_FILES.has(k)) {
      try {
        return await suffixRead(key, range, opts);
      } catch (e) {
        if (!("suffixLength" in range)) throw e;
        // a concurrent read of the same file may have started the download meanwhile
        if (!WHOLE_FILES.has(k)) {
          const size = await fetch(arrayUrl(url, key.replace(/^\//, "")), {method: "HEAD"})
            .then(r => r.ok ? Number(r.headers.get("Content-Length") ?? NaN) : NaN, () => NaN);
          if (size > WHOLE_FILE_MAX && !WHOLE_FILES.has(k)) return plain.getRange(key, range, opts);
          if (!WHOLE_FILES.has(k)) {
            console.warn("Suffix range refused, reading the whole file", k);
            const p = rawGet(key, opts);
            p.catch(() => WHOLE_FILES.delete(k));   // don't cache failures
            WHOLE_FILES.set(k, p);
            if (WHOLE_FILES.size > 64) WHOLE_FILES.delete(WHOLE_FILES.keys().next().value);
          }
        }
      }
    }
    const all = await WHOLE_FILES.get(k);
    if (!all) return undefined;
    // slice() copies: zarrita views the shard index as BigUint64Array, which needs an aligned buffer
    return "suffixLength" in range ? all.slice(all.length - range.suffixLength) : all.slice(range.offset, range.offset + range.length);
  };
  return store;
}

function cachedStore(url) {
  const store = shardSafeStore(url);
  for (const fn of ["get", "getRange"]) {
    const orig = store[fn].bind(store);
    store[fn] = (...args) => {
      const key = url + JSON.stringify(args);
      if (!READ_CACHE.has(key)) {
        const p = orig(...args);
        p.catch(() => READ_CACHE.delete(key)); // don't cache failures
        READ_CACHE.set(key, p);
        if (READ_CACHE.size > READ_CACHE_MAX) READ_CACHE.delete(READ_CACHE.keys().next().value);
      }
      return READ_CACHE.get(key);
    };
  }
  return store;
}

// -> panel JSON, {Error}, or {collection: [image URLs]} for a collection (one panel per image):
// a draft RFC-8 collection, a 0.6 scene, or a BioFile Finder / MoBIE table (CSV or Google Sheet)
export async function loadZarrForPanel(zarrUrl) {

  if (isTableUrl(zarrUrl)) {
    try {
      const rsp = await fetch(tableCsvUrl(zarrUrl));
      if (!rsp.ok) throw new Error(`${rsp.status} ${rsp.statusText}`);
      return {collection: tableImages(await rsp.text())};
    } catch (error) {
      return {"Error": `Could not read the table: ${error.message}`};
    }
  }

  // a standalone RFC-8 JSON document: only collections (their images are Zarr groups)
  if (zarrUrl.endsWith(".json")) {
    try {
      const content = (await getJson(zarrUrl)).ome?.content;
      if (content?.type !== "collection") return {"Error": "Only RFC-8 collections can be opened from a .json file"};
      const url = new URL(zarrUrl, globalThis.location?.href).href;
      return {collection: await collectionImages(content, new URL("./", url).href, getJson, [url])};
    } catch (error) {
      return {"Error": error.toString()};
    }
  }

  // first check if we have a zarr image...
  let zarrJson;
  try {
    zarrJson = await getJson(zarrUrl + "/zarr.json");
    zarrJson = zarrJson.attributes?.ome;   // zarr v3
  } catch (error) {
    console.log("Error loading zarr.json:", error);
    if (error.toString().includes(FILE_NOT_FOUND)) {
      try {
        zarrJson = await getJson(zarrUrl + "/.zattrs");
      } catch (error2) {
        return {"Error": error2.toString()};
      }
    } else {
      return {"Error": error.toString()};
    }
  }
  if (!zarrJson) {
    return {"Error": "Failed to load Zarr metadata"};
  }
  if (zarrJson["bioformats2raw.layout"]) {
    return {"Error": "bioformats2raw.layout is not currently supported"};
  }
  if (zarrJson.plate) {
    return {"Error": "OME-Zarr Plates are not currently supported"};
  }
  if (zarrJson.scene) {
    return {collection: sceneImages(zarrJson.scene, arrayUrl(zarrUrl, ""))};
  }
  if (zarrJson.content?.type === "collection") {
    const base = arrayUrl(zarrUrl, "");   // absolute, ending in "/"
    return {collection: await collectionImages(zarrJson.content, base, getJson, [base.slice(0, -1)])};
  }

  let store = shardSafeStore(zarrUrl);

  // we load smallest array. Only need it for min/max values if not in 'omero' metadata
  let datasetIndex = -1;
  let arr, multiscale, omero, zarr_version, rfc7;
  try {
    if (isRfc8Multiscale(zarrJson)) {
      // draft RFC-8 v3 + RFC-7 (see models/rfc7.js); arrays may live in a sibling group ("../x.zarr/0")
      ({multiscale, omero, rfc7} = fromRfc8(zarrJson.content));
      zarr_version = "3";
      arr = await zarr.open(shardSafeStore(arrayUrl(zarrUrl, multiscale.datasets.at(-1).path)), {kind: "array"});
    } else {
      const msWithArray = await omezarr.getMultiscaleWithArray(store, datasetIndex);
      console.log("msWithArray", msWithArray);
      ({arr, multiscale, omero, zarr_version} = msWithArray);
      multiscale = fromV06(multiscale);
    }
  } catch (error) {
    console.error("Error loading Zarr:", error);
    return {"Error": error.toString()};
  }
  let zarrName = zarrUrl.split("/").pop();
  console.log("multiscale", multiscale);
  if (!multiscale) {
    return {"Error": `Failed to load multiscale`};
  }

  let imgName = multiscale.name || zarrName;
  let axes = multiscale.axes;
  let axesNames = axes?.map((axis) => axis.name) || ["t", "c", "z", "y", "x"];

  let datasets = multiscale.datasets;
  let zarrays = {};
  // 'consolidate' the metadata for all arrays
  for (let ds of datasets) {
    let path = ds.path;
    let ds_array = rfc7 ? await zarr.open(shardSafeStore(arrayUrl(zarrUrl, path)), {kind: "array"})
      : await omezarr.getArray(store, path, zarr_version);
    zarrays[path] = {shape: ds_array.shape, dtype: ds_array.dtype};
  }
  // store under 'arrays' key
  let zarr_attrs = {};

  // Only store what we need: axes and dataset paths (not coordinateTransformations etc)
  // This keeps the "data model" simpler.
  zarr_attrs["multiscales"] = [{
    "axes": axes,
    "datasets": datasets.map(ds => ({ "path": ds.path })),
  }];
  zarr_attrs["arrays"] = zarrays;
  zarr_attrs["zarr_version"] = zarr_version;

  if (multiscale.version) {
    zarr_attrs["version"] = multiscale.version;
  } else if (zarr_version == "3") {
    zarr_attrs["version"] = zarrJson.version;
  }

  let zarray = zarrays[datasets[0].path];
  console.log("zarray", zarray);

  let dtype = zarray.dtype;
  let shape = zarray.shape;
  let dims = shape.length;
  let sizeX = shape[dims - 1];
  let sizeY = shape[dims - 2];
  let sizeZ = 1;
  let sizeT = 1;
  let sizeC = 1;
  if (axesNames.includes("z")) {
    sizeZ = shape[axesNames.indexOf("z")];
  }
  let defaultZ = parseInt(sizeZ / 2);
  if (axesNames.includes("t")) {
    sizeT = shape[axesNames.indexOf("t")];
  }
  let defaultT = parseInt(sizeT / 2);
  if (axesNames.includes("c")) {
    sizeC = shape[axesNames.indexOf("c")];
  }

  // channels...
  // if no omero data, need to construct channels!
  let default_colors = [
    "FF0000",
    "00FF00",
    "0000FF",
    "FFFF00",
    "00FFFF",
    "FFFFFF",
  ];
  let chs = omero?.channels;
  let indices = {};
  if (axesNames.includes("z")) {
    indices["z"] = defaultZ;
  }
  // placeholder minmax values
  let minMaxs = _.range(sizeC).map((idx) => [0, 255]);
  let minMaxProvided = chs && chs.every((ch) => ch.window && ch.window.min != undefined && ch.window.max > ch.window.min);
  if (!minMaxProvided) {
    // load smallest array to get min/max values for every channel
    let slices = omezarr.getSlices(_.range(sizeC), arr.shape, axesNames, indices, shape);
    let promises = slices.map((chSlice) => zarr.get(arr, chSlice));
    let ndChunks = await Promise.all(promises);

    minMaxs = _.range(sizeC).map((idx) => {
      return omezarr.getMinMaxValues(ndChunks[idx]);
    });
  }

  // use channel metadata if provided, otherwise default values or values from smallest array
  let channels = _.range(sizeC).map((idx) => {
    let ch = chs ? chs[idx] : null;
    // RFC-7 color_image components: one shared window over the dtype range
    let rgb = rfc7?.color?.components.includes(idx) && !ch?.window && dtypeRange(dtype);
    let mm = rgb || [ch?.window?.min ?? minMaxs[idx][0], ch?.window?.max ?? minMaxs[idx][1]];

    return {
      label: ch?.label || rfc7?.channels[idx]?.name || "Ch" + idx,
      active: ch?.active !== undefined ? ch.active : true,
      color: ch?.color || default_colors[idx % default_colors.length],
      window: {
        min: mm[0],
        max: mm[1],
        start: ch?.window?.start ?? mm[0],
        end: ch?.window?.end ?? mm[1],
      },
    };
  });

  let deltaT = [];
  if (axesNames.includes("t")) {
    // if we have time units...
    let timeAxis = axes?.find((a) => a.name == "t");
    if (timeAxis && timeAxis.unit) {
      let secsIncrement = 1;
      let scaleTransform0 = multiscale.datasets[0].coordinateTransformations?.find(
        (ct) => ct.type == "scale"
      );
      if (scaleTransform0) {
        secsIncrement = scaleTransform0.scale[axesNames.indexOf("t")];
      }
      const LENGTH_UNITS = {
        "nanosecond": 1e-9,
        "microsecond": 1e-6,
        "millisecond": 1e-3,
        "second": 1,
        "minute": 60,
        "hour": 3600,
      };
      if (LENGTH_UNITS[timeAxis.unit]) {
        secsIncrement = secsIncrement * LENGTH_UNITS[timeAxis.unit];
        for(let t = 0; t < sizeT; t++) {
          deltaT.push(t * secsIncrement);
        }
      }
    }
  }

  let panelX = 0;
  let panelY = 0;
  let coords = {scale: 1};

  // ****** This is the Data Model ******
  //-------------------------------------
  // Any changes here will create a new version
  // of the model and will also have to be applied
  // to the 'version_transform()' function so that
  // older files can be brought up to date.
  // Also check 'previewSetId()' for changes.
  var n = {
    imageId: zarrUrl,
    name: imgName,
    width: sizeX * coords.scale,
    height: sizeY * coords.scale,
    sizeZ: sizeZ,
    theZ: defaultZ,
    sizeT: sizeT,
    theT: defaultT,
    rdefs: { model: "-" },
    channels: channels,
    orig_width: sizeX,
    orig_height: sizeY,
    x: panelX,
    y: panelY,
    // 'deltaT': data.deltaT,
    pixelsType: dtypeToPixelsType(dtype),
    // 'pixel_range': data.pixel_range,
    // let's dump the zarr data into the panel
    zarr: zarr_attrs,
  };

  if (deltaT.length > 0) {
    n['deltaT'] = deltaT;
  }
  if (rfc7?.channels.length) n['rfc7'] = rfc7;

  // handle pixel sizes if available
  // Use 'scale' from first 'coordinateTransforms' if available
  let datasetScale = multiscale.datasets[0].coordinateTransformations?.find(
    (ct) => ct.type == "scale"
  );
  let msScale = multiscale.coordinateTransformations?.find(
    (ct) => ct.type == "scale"
  );
  if (datasetScale) {
    for (let dimName of ["x", "y", "z"]) {
      axes.forEach((axis, idx) => {
        if (axis.name == dimName) {
          let dimScale = datasetScale.scale[idx];
          if (msScale) {
            // also apply any 'scale' on multiscale.coordinateTransformations
            dimScale = dimScale * msScale.scale[idx];
          }
          // One OF: angstrom, attometer, centimeter, decimeter, exameter, femtometer, foot, gigameter, hectometer, inch, kilometer, megameter, meter, micrometer, mile, millimeter, nanometer, parsec, petameter, picometer, terameter, yard, yoctometer, yottameter, zeptometer, zettameter
          if (axis.unit) {
            let unitKey = axis.unit.toUpperCase();
            n['pixel_size_' + dimName] = dimScale;
            n['pixel_size_' + dimName + '_unit'] = unitKey;
            if (LENGTH_UNITS[unitKey]) {
              n['pixel_size_' + dimName + '_symbol'] = LENGTH_UNITS[unitKey].symbol;
            }
          }
        }
      });
    }
  }

  console.log("Zarr Panel Model...", n);

  return n;
}

// e.g. "<u1" -> "uint8"
function dtypeToPixelsType(dtype) {
  let dt = "";
  if (dtype.includes("u")) {
    dt += "uint";
  } else if (dtype.includes("i")) {
    dt += "int";
  } else if (dtype.includes("f")) {
    dt += "float";
  }
  if (dtype.includes("8")) {
    dt += "64";
  } else if (dtype.includes("4")) {
    dt += "32";
  } else if (dtype.includes("2")) {
    dt += "16";
  } else if (dtype.includes("1")) {
    dt += "8";
  }
  return dt;
};

// Raw pixel data of each channel index in a region (for auto contrast): [y, x] typed arrays
export async function zarrChannelData(source, attrs, theZ, theT, chIndices, rect, targetSize=512, zProjection=null) {
  return (await loadZarrChunks(source, attrs, theZ, theT, chIndices, rect, targetSize, zProjection))?.ndChunks.map(c => c.data);
}

// Raw chunks (one [y, x] array per channel index, Z-projected if asked) for a region at about targetSize,
// and where to paste them on a canvas of the region's size. Reads go through the chunk and data caches.
// onTile({x, y, w, h, chunks, canvasSize}) is called per chunk-aligned tile as it arrives (canvas coords).
async function loadZarrChunks(source, attrs, theZ, theT, activeChIndicies, rect, targetSize, zProjection, onTile) {
  let paths = attrs.multiscales[0].datasets.map((d) => d.path);
  // for v0.3 each axes is a string, for v0.4+ it is an object
  let axes = attrs.multiscales[0].axes?.map((a) => a.name || a);
  // If no axes (v0.1, v0.2) it must be 5D
  axes = axes || ["t", "c", "z", "y", "x"];
  let zarrays = attrs.arrays;

  // Pick resolution where crop size is closest to targetSize
  // use the arrays themselves to determine 'scale', since we might
  // not have 'coordinateTransforms' for pre-v0.4 etc.
  let path;

  // size of full-size image
  let fullShape = zarrays[paths[0]].shape;

  let region_x = rect?.x || 0;
  let region_y = rect?.y || 0;
  let region_width = rect?.width || fullShape.at(-1);
  let region_height = rect?.height || fullShape.at(-2);
  let region_max_size = Math.max(region_width, region_height);

  let dsScales = paths.map((p) => zarrays[p].shape.at(-1) / fullShape.at(-1));
  // E.g. if dataset shape is 1/2 of fullShape then crop size will be half
  let cropSizes = dsScales.map((s) => region_max_size * s);

  // find the closest matching size...
  let targetScale;
  for (let i = 0; i < cropSizes.length; i++) {
    // if we've gone small enough, or at last one...
    if (cropSizes[i] <= targetSize || i == cropSizes.length - 1) {
      // projections: never above targetSize, the cap the byte-limit check counts on
      if ((zProjection && cropSizes[i] <= targetSize) || Math.abs(cropSizes[i] - targetSize) < Math.abs(cropSizes[Math.max(0, i - 1)] - targetSize)) {
        path = paths[i];
        targetScale = dsScales[i];
      } else {
        path = paths[Math.max(0, i - 1)];
        targetScale = dsScales[Math.max(0, i - 1)];
      }
      break;
    }
  }
  let array_rect = {
    x: Math.floor(region_x * targetScale),
    y: Math.floor(region_y * targetScale),
    width: Math.floor(region_width * targetScale),
    height: Math.floor(region_height * targetScale),
  };

  // Handle any Z-downsampling...
  let sizeZ = zarrays[paths[0]].shape[axes.indexOf("z")];
  let cropZ = zarrays[path].shape[axes.indexOf("z")];
  theZ = Math.floor(theZ *cropZ / sizeZ);
  // zProjection: {start, end, type} in full-res Z (inclusive), or null
  let zRange = zProjection && [
    Math.floor(zProjection.start * cropZ / sizeZ),
    Math.floor(zProjection.end * cropZ / sizeZ) + 1,
  ];

  // the canvas is the size of the requested array_rect (before clipping to the image)
  const canvasSize = {width: array_rect.width, height: array_rect.height};

  if (!path) {
    console.error(
      `Lowest resolution too large for rendering: > ${targetSize} x ${targetSize}`
    );
    return null;
  }

  let storeArrayPath = arrayUrl(source, path);
  let arr;
  if (ZARRITA_ARRAY_CACHE[storeArrayPath]) {
    arr = ZARRITA_ARRAY_CACHE[storeArrayPath];
  } else {
    let store = cachedStore(storeArrayPath);
    arr = await zarr.open(store, { kind: "array" });
    ZARRITA_ARRAY_CACHE[storeArrayPath] = arr;
  }

  let chDim = axes.indexOf("c");
  let shape = zarrays[path].shape;
  let dims = shape.length;

  // Need same logic as https://github.com/ome/omero-figure/blob/9cc36cde05bde4def7b62b07c2e9ae5f66712e96/omero_figure/views.py#L310
  // if we have a crop region outside the bounds of the image
  let array_shape = zarrays[path].shape;
  let size_x = array_shape.at(-1);
  let size_y = array_shape.at(-2);
  let paste_x = 0;
  let paste_y = 0;
  // let {x, y, width, height} = array_rect;
  if (array_rect.x < 0) {
    paste_x = - array_rect.x
    array_rect.width += array_rect.x;
    array_rect.x = 0;
  }
  if (array_rect.y < 0) {
    paste_y = - array_rect.y;
    array_rect.height += array_rect.y;
    array_rect.y = 0;
  }
  if (array_rect.x + array_rect.width > size_x) {
    array_rect.width = size_x - array_rect.x;
  }
  if (array_rect.y + array_rect.height > size_y) {
    array_rect.height = size_y - array_rect.y;
  }

  // Selection of one channel; x/y relative to array_rect (default: all of it)
  const slicesFor = (chIndex, x = 0, y = 0, w = array_rect.width, h = array_rect.height) => shape.map((dimSize, index) => {
    if (index == chDim) return chIndex;
    if (axes[index] == "x") return slice(array_rect.x + x, array_rect.x + x + w);
    if (axes[index] == "y") return slice(array_rect.y + y, array_rect.y + y + h);
    // z: TODO: handle case where lower resolution is downsampled in Z
    if (axes[index] == "z") return zRange ? slice(zRange[0], zRange[1]) : theZ;
    if (axes[index] == "t") return theT;
    return 0;
  });
  const keyOf = (chIndex) => `${source}/${path}/` + slicesFor(chIndex).map((sl, index) =>
    axes[index] == "z" && zRange ? `${zRange[0]}:${zRange[1]}:${zProjection.type || "max"}` :
    (sl !== null && typeof sl === "object") ? `${sl.start}:${sl.stop}` : "" + sl).join(",");
  const project = (data) => zRange ? omezarr.projectChunk(data, 0, zProjection.type || "max") : data;

  // Chunk-aligned tiles [x, y, w, h] covering array_rect (relative to it): each is drawn as soon as it arrives
  const cw = arr.chunks[axes.indexOf("x")], chh = arr.chunks[axes.indexOf("y")];
  const tiles = [];
  for (let y0 = Math.floor(array_rect.y / chh) * chh; y0 < array_rect.y + array_rect.height; y0 += chh) {
    for (let x0 = Math.floor(array_rect.x / cw) * cw; x0 < array_rect.x + array_rect.width; x0 += cw) {
      const x = Math.max(x0, array_rect.x), y = Math.max(y0, array_rect.y);
      tiles.push([x - array_rect.x, y - array_rect.y,
        Math.min(x0 + cw, array_rect.x + array_rect.width) - x, Math.min(y0 + chh, array_rect.y + array_rect.height) - y]);
    }
  }
  // Tile parts per channel; a tile goes to onTile once every channel has it
  const parts = tiles.map(() => ({}));
  const cachedFull = {};    // channels already in the cache: their tiles are cut from the full region
  let progress = !!onTile;  // off if a channel is loading in another render (no data to draw with)
  const tileReady = (ti, chIndex, chunk) => {
    parts[ti][chIndex] = chunk;
    if (!progress || activeChIndicies.some(c => !parts[ti][c] && !cachedFull[c])) return;
    const [x, y, w, h] = tiles[ti];
    onTile({x: paste_x + x, y: paste_y + y, w, h, canvasSize,
      chunks: activeChIndicies.map(c => parts[ti][c] || cutTile(cachedFull[c], x, y, w, h))});
  };

  const W = array_rect.width, H = array_rect.height;
  let promises = activeChIndicies.map((chIndex) => {
    let cacheKey = keyOf(chIndex);
    // If we have requested slice in cache, return that instead of loading chunks...
    if (ZARR_DATA_CACHE[cacheKey]) {
      if (ZARR_DATA_CACHE[cacheKey] !== "pending") {
        cachedFull[chIndex] = ZARR_DATA_CACHE[cacheKey];
        return ZARR_DATA_CACHE[cacheKey];
      } else {
        progress = false;
        // data is pending...
        // wait until data is populated, check every 100ms
        return new Promise((resolve, reject) => {
          let checkInterval = setInterval(() => {
            if (ZARR_DATA_CACHE[cacheKey] && ZARR_DATA_CACHE[cacheKey] !== "pending") {
              clearInterval(checkInterval);
              resolve(ZARR_DATA_CACHE[cacheKey]);
            } else if (!ZARR_DATA_CACHE[cacheKey]) {
              // the other load failed (it deletes its key)
              clearInterval(checkInterval);
              reject(new Error("Zarr load failed"));
            }
          }, 100);
        });
      }
    }

    // "pending" flag to avoid duplicate loads
    ZARR_DATA_CACHE[cacheKey] = "pending";
    // One read per tile (the same chunks a whole-region read would fetch), assembled into the region
    let out;
    return Promise.all(tiles.map(([x, y, w, h], ti) => zarr.get(arr, slicesFor(chIndex, x, y, w, h)).then((data) => {
      // c and t are indexed out, so z is the leading dim of a [z, y, x] chunk
      data = project(data);
      out ||= new data.data.constructor(W * H);
      copyTile(out, W, data.data, w, h, x, y);
      tileReady(ti, chIndex, data);
    }))).then(() => {
      const data = {data: out, shape: [H, W], stride: [W, 1]};
      ZARR_DATA_CACHE[cacheKey] = data;
      return data;
    }, (err) => {
      delete ZARR_DATA_CACHE[cacheKey];
      throw err;
    });
  });

  return {ndChunks: await Promise.all(promises), canvasSize, paste_x, paste_y};
}

// onProgress(jpegDataUrl), optional: called at most every 250 ms while tiles arrive, with what is drawn so far.
export async function renderZarrToSrc(source, attrs, theZ, theT, channels, rect, targetSize=500, zProjection=null, autoBoostOn=false, onProgress=null) {
  let activeChIndicies = [];
  let colors = [];
  let minMaxValues = [];
  let luts = [];
  let inverteds = [];
  channels.forEach((ch, index) => {
    if (ch.active) {
      activeChIndicies.push(index);
      colors.push(hexToRGB(ch.color));
      // an empty range (start == end) divides by zero in the LUT lookup and crashes rendering
      let start = Number(ch.window.start), end = Number(ch.window.end);
      minMaxValues.push([start, end > start ? end : start + 1]);
      luts.push(ch.color.endsWith(".lut") ? [...omezarr.getLutRgb(ch.color)] : undefined);
      inverteds.push(ch.reverseIntensity);
    }
  });

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  const startCanvas = (size) => {
    canvas.width = size.width;
    canvas.height = size.height;
    context.fillStyle = "#ddd";
    context.fillRect(0, 0, canvas.width, canvas.height);
  };
  // Progressive drawing: each tile as it arrives, a JPEG frame to onProgress at most every 250 ms
  let lastFrame = 0;
  const onTile = onProgress && ((t) => {
    if (!lastFrame) startCanvas(t.canvasSize), lastFrame = 1;
    // renderChunks reverses inverted LUTs in place: give it copies
    const rgba = omezarr.renderChunks(t.chunks, minMaxValues, colors, luts.map(l => l && [...l]), inverteds);
    context.putImageData(new ImageData(rgba, t.w, t.h), t.x, t.y);
    if (performance.now() - lastFrame > 250) {
      lastFrame = performance.now();
      onProgress(canvas.toDataURL("image/jpeg", 0.8));
    }
  });

  const loaded = await loadZarrChunks(source, attrs, theZ, theT, activeChIndicies, rect, targetSize, zProjection, onTile);
  if (!loaded) return;
  const {ndChunks, canvasSize, paste_x, paste_y} = loaded;
  startCanvas(canvasSize);
  let start = new Date().getTime();
  let rbgData = omezarr.renderChunks(
    ndChunks,
    minMaxValues,
    colors,
    luts,
    inverteds
  );
  console.log("renderChunks took", new Date().getTime() - start, "ms");
  if (autoBoostOn) autoBoost(rbgData);

  let chunk_width = ndChunks[0].shape.at(-1);
  let chunk_height = ndChunks[0].shape.at(-2);

  context.putImageData(new ImageData(rbgData, chunk_width, chunk_height), paste_x, paste_y);
  let dataUrl = canvas.toDataURL("image/png");
  return dataUrl;
}

export function hexToRGB(hex) {
  if (hex.startsWith("#")) hex = hex.slice(1);
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return [r, g, b];
}
