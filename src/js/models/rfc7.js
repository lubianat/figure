// Draft RFC-8 v3 multiscales with RFC-7 channel metadata (github.com/lubianat/rfc7-example).
// UNSTABLE: both RFCs are drafts. This adapts a draft node to the 0.4/0.5 shape the loader reads,
// and keeps the RFC-7 channel ids, names and biochemical metadata for the Info tab.
// Ported from the vizarr fork in that repo (viewer/src/utils.ts, fromRfc8).

// The multiscale is the `content` of the `ome` object, with its arrays in `data`
export const isRfc8Multiscale = (ome) => ome?.content?.type === "multiscale" && Array.isArray(ome.content.data);

// Path of a Zarr-array locator (`relative` and `zarr` steps), relative to the group; may start with "../"
export function locatorPath(ref) {
  const custom = ref.steps.find((s) => s.type !== "relative" && s.type !== "zarr");
  if (custom) throw new Error(`Cannot resolve a locator with a "${custom.type}" step`);
  // non-empty segments, without "." ones, so "./" + "0" is "0", not "/0"
  return ref.steps.flatMap((s) => (s.path ?? "").split("/")).filter((p) => p && p !== ".").join("/");
}

// A plain id, or a locator ending in an `id` step
const refId = (r) => (typeof r === "string" ? r : r?.steps?.at(-1)?.id);
const chRef = (e) => refId(e.channel_ref ?? e.channel);

// -> {multiscale: {name, axes, datasets}, omero?, rfc7: {channels: [{id, name, bio}], color?}}
export function fromRfc8(node) {
  const traits = node.traits ?? [];
  const cs = node.coordinate_systems[0];
  const chans = (cs.coordinates ?? []).flatMap((c) => (c.elements ?? []).filter((e) => e.type === "channel"));
  const ids = chans.map((e) => e.id);
  const names = chans.map((e) => e.name);
  const byChannel = (entries = []) => ids.map((id) => entries.find((e) => chRef(e) === id));

  // multiscale -> physical scale, times each array's downsampling; translations ignored (figure has no use for them)
  // the transformation whose input is the multiscale itself (RFC-8 v3); first one for older drafts
  const cts = node.coordinate_transformations ?? [];
  const ct = cts.find((t) => refId(t.input) === node.id) ?? cts[0] ?? {};
  const s0 = (ct.type === "sequence" ? ct.transformations : [ct]).find((t) => t.type === "scale")?.scale;
  const multiscale = {
    name: node.name,
    axes: cs.axes,
    datasets: node.data.map((a) => {
      const s = (a.downsampling_transformations ?? []).find((t) => t.type === "scale")?.scale;
      const scale = cs.axes.map((_, i) => (s?.[i] ?? 1) * (s0?.[i] ?? 1));
      return { path: locatorPath(a.ref), coordinateTransformations: [{ type: "scale", scale }] };
    }),
  };

  const out = { multiscale, rfc7: { channels: [] } };
  // mock legacy_omero extension: the old omero block, channels by id
  const rendering = traits.find((t) => String(t.type).endsWith("#legacy_omero"));
  const rendered = byChannel(rendering?.channel_info ?? rendering?.channels);
  if (rendering && rendered.length && rendered.every((c) => c?.window && c.color)) {
    out.omero = { rdefs: rendering.rdefs, channels: rendered.map((c, i) => ({ ...c, label: c.label ?? names[i] })) };
  }
  // color_image: R, G, B shown as one true-color image, one shared window over the dtype range (set by the loader)
  const color = traits.find((t) => t.type === "color_image" && t.model === "multi-channel-RGB");
  const comps = ["R", "G", "B"].map((k) => ids.indexOf(refId(color?.components?.[k])));
  if (color && comps.every((i) => i >= 0) && new Set(comps).size === 3) {
    out.rfc7.color = { components: comps, color_space: color.color_space || "unknown" };
    out.omero ??= {
      channels: ids.map((_, i) => ({
        label: names[i],
        color: ["FF0000", "00FF00", "0000FF"][comps.indexOf(i)] ?? "FFFFFF",
        active: comps.includes(i),
      })),
    };
  }
  const bios = byChannel(traits.find((t) => t.type === "biochemical_metadata")?.channel_info);
  out.rfc7.channels = ids.map((id, i) => {
    const b = bios[i];
    return { id, name: names[i], ...(b && { bio: { ..._omit(b, "channel", "channel_ref"), entities: b.entities ?? [] } }) };
  });
  return out;
}

// Where a node reference points: {url, json} (json: a standalone JSON document, not a Zarr group).
// base: the location of the referencing document, a URL ending in "/". Only the built-in path steps.
export function locate(ref, base) {
  const dir = (u) => u.replace(/\/?$/, "/");
  let url = base, json = false;
  for (const s of ref.steps) {
    if (s.type === "relative") url = new URL(s.path, dir(url)).href;
    else if (s.type === "zarr") url = s.path ? new URL(s.path, dir(url)).href : url;
    else if (s.type === "json") json = true;
    else throw new Error(`Cannot resolve a locator with a "${s.type}" step`);
  }
  return { url: url.replace(/\/$/, ""), json };
}

// RFC-8 collection -> Zarr group URLs of its multiscale node references, nested collections included.
// Skipped (with a warning): multiscales defined inline, in standalone JSON, or by id; custom node types.
// fetchJson(url) -> parsed JSON; parents: collection documents above, to stop on cycles
export async function collectionImages(node, base, fetchJson, parents = []) {
  const urls = [];
  for (const n of node.nodes ?? []) {
    try {
      if (n.type === "collection" && !n.ref) {
        urls.push(...(await collectionImages(n, base, fetchJson, parents)));
      } else if (n.type === "collection") {
        const { url, json } = locate(n.ref, base);
        if (parents.includes(url)) throw new Error(`cycle through ${url}`);
        const doc = await fetchJson(json ? url : url + "/zarr.json");
        const content = (json ? doc.ome : doc.attributes?.ome)?.content;
        if (content?.type !== "collection") throw new Error(`${url} is not a collection`);
        urls.push(...(await collectionImages(content, json ? new URL("./", url).href : url + "/", fetchJson, [...parents, url])));
      } else if (n.type === "multiscale" && n.ref) {
        const { url, json } = locate(n.ref, base);
        if (json) throw new Error("only multiscales in their own Zarr group can be opened");
        urls.push(url);
      } else {
        throw new Error(`unsupported node`);
      }
    } catch (e) {
      console.warn(`RFC-8 collection: skipping node ${n.id} (${n.type}):`, e.message);
    }
  }
  return urls;
}

const _omit = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

// Full value range of a dtype: the RFC-7 shared window for color components (floats: 0-1)
export function dtypeRange(dtype) {
  const m = /^(u?)int(\d+)$/.exec(dtype);
  if (!m) return [0, 1];
  const bits = +m[2];
  return m[1] ? [0, 2 ** bits - 1] : [-(2 ** (bits - 1)), 2 ** (bits - 1) - 1];
}

// Link for a CURIE or URI in external_ids (CURIEs via Bioregistry)
export const idLink = (id) => (/^https?:\/\//.test(id) ? id : `https://bioregistry.io/${id}`);
