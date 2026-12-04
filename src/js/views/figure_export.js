// PNG export drawn from the model, not from the DOM: a list of draw operations goes to a <canvas>.
// PDF export is src/js/export/figure_to_pdf.js (jsPDF); this adds PNG next to it.
// Layout follows Figure_To_Pdf.py (draw_labels, draw_scalebar), so exports match the script.
// ponytail: no colorbars; add a 'colorbar' op porting draw_colorbar if needed.
import * as marked from "marked";
import DOMPurify from "dompurify";
import { scalebarsOf } from "../models/exm.js";

const SPACER = 5;
const FONT = "Helvetica, Arial, sans-serif";
const ON_PAGE = ["top", "bottom", "left", "right", "leftvert", "rightvert"];

// Markdown label -> [{text, bold, italic}]
export function textSegments(md) {
    const div = document.createElement("div");
    div.innerHTML = DOMPurify.sanitize(marked.parse(md));
    const segs = [];
    const walker = document.createTreeWalker(div, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const n = walker.currentNode;
        if (n.parentNode === div && !n.data.trim()) continue;  // newlines between blocks
        segs.push({text: n.data.replace(/\s+/g, " "),
            bold: !!n.parentElement.closest("strong,b"), italic: !!n.parentElement.closest("em,i")});
    }
    if (segs.length) segs[segs.length - 1].text = segs[segs.length - 1].text.trimEnd();
    return segs;
}

function loadImage(src) {
    const img = new Image();
    img.src = src;
    return img.decode().then(() => img);
}

// Panel image (+ ROIs) rasterized at k px per pt, with crop, rotation and flips applied.
async function panelCanvas(p, k) {
    const w = p.get("width"), h = p.get("height"),
        vp = p.getViewportAsRect(),
        s = w / vp.width,                          // pt per image pixel
        cx = vp.x + vp.width / 2, cy = vp.y + vp.height / 2,
        rotation = p.get("rotation") || 0;
    let rect, src;
    if (p.get("zarr")) {
        rect = vp;
        if (rotation % 360) {   // rotated: render a square that covers the panel at any angle
            const d = Math.hypot(vp.width, vp.height);
            rect = {x: cx - d / 2, y: cy - d / 2, width: d, height: d};
        }
        const native = Math.max(rect.width, rect.height);
        src = await p.get_zarr_full_res_src(rect, Math.min(native, native * s * k));
    } else {
        // OMERO renders the whole plane, or a 1.5x padded viewport for big images (see get_img_src)
        rect = {x: 0, y: 0, width: p.get("orig_width"), height: p.get("orig_height")};
        if (p.is_big_image()) {
            const l = Math.max(vp.width, vp.height) * 1.5;
            rect = {x: cx - l / 2, y: cy - l / 2, width: l, height: l};
        }
        src = await p.get_img_src();
    }
    const c = document.createElement("canvas");
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    const ctx = c.getContext("2d");
    // Same transform as the panel's css: scale/rotate about the panel centre
    ctx.scale(k, k);
    ctx.translate(w / 2, h / 2);
    ctx.scale(p.get("horizontal_flip") ? -1 : 1, p.get("vertical_flip") ? -1 : 1);
    ctx.rotate(rotation * Math.PI / 180);
    const img = await loadImage(src);
    ctx.drawImage(img, (rect.x - cx) * s, (rect.y - cy) * s, rect.width * s, rect.height * s);
    if (p.get("shapes")?.length) {
        let svg;
        p.trigger("shapes_svg", el => { svg = el; });
        if (svg) {
            const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], {type: "image/svg+xml"}));
            try {
                const ow = p.get("orig_width"), oh = p.get("orig_height");
                ctx.drawImage(await loadImage(url), -cx * s, -cy * s, ow * s, oh * s);
            } finally {
                URL.revokeObjectURL(url);
            }
        }
    }
    return c;
}

function labelOps(p, pageColor) {
    const x = p.get("x"), y = p.get("y"), width = p.get("width"), height = p.get("height"),
        border = p.get("border"),
        bw = border?.showBorder ? border.strokeWidth : 0,
        bs = SPACER + bw,
        positions = {};
    for (const l of p.get("labels") || []) {
        let color = l.color;
        // same colour as the page and outside the panel: flip it, as the panel view does
        if (color.toLowerCase() == pageColor.toLowerCase() && ON_PAGE.includes(l.position)) {
            color = color === "000000" ? "ffffff" : "000000";
        }
        (positions[l.position] ||= []).push({segs: textSegments(p.get_label_text(l.text)), size: +l.size, color});
    }
    const ops = [],
        text = (l, x, y, align = "left", rot = 0) => ops.push({type: "text", ...l, x, y, align, rot});
    for (const [key, labels] of Object.entries(positions)) {
        let lx, ly;
        if (key === "topleft" || key === "topright") {
            lx = key === "topleft" ? x + SPACER : x + width - SPACER;
            ly = y + SPACER;
            for (const l of labels) { text(l, lx, ly, key === "topleft" ? "left" : "right"); ly += l.size + SPACER; }
        } else if (key === "bottomleft" || key === "bottomright") {
            lx = key === "bottomleft" ? x + SPACER : x + width - SPACER;
            ly = y + height;
            for (const l of labels.reverse()) { ly -= l.size + SPACER; text(l, lx, ly, key === "bottomleft" ? "left" : "right"); }
        } else if (key === "top") {
            ly = y - bw;
            for (const l of labels.reverse()) { ly -= l.size + SPACER; text(l, x + width / 2, ly, "center"); }
        } else if (key === "bottom") {
            ly = y + height + bs;
            for (const l of labels) { text(l, x + width / 2, ly, "center"); ly += l.size + SPACER; }
        } else if (key === "left" || key === "right") {
            const total = labels.reduce((t, l) => t + l.size, 0) + SPACER * (labels.length - 1);
            ly = y + (height - total) / 2;
            for (const l of labels) {
                if (key === "left") text(l, x - bs, ly, "right"); else text(l, x + width + bs, ly);
                ly += l.size + SPACER;
            }
        } else if (key === "leftvert") {
            // reads bottom-to-top; the text's top faces left
            lx = x - bs;
            for (const l of labels.reverse()) { lx -= l.size + SPACER; text(l, lx, y + height / 2, "center", -90); }
        } else if (key === "rightvert") {
            lx = x + width + bs;
            for (const l of labels.reverse()) { lx += l.size + SPACER; text(l, lx, y + height / 2, "center", 90); }
        }
    }
    return ops;
}

// One bar per scalebarsOf() entry: ExM panels can have a measured and a pre-expansion bar
function scalebarOps(p) {
    return scalebarsOf(p.toJSON()).flatMap(({sb, pixel_size_x}) => scalebarBarOps(p, sb, pixel_size_x));
}

function scalebarBarOps(p, sb, pixelSize) {
    if (!sb?.show || !(pixelSize > 0)) return [];
    const x = p.get("x"), y = p.get("y"), width = p.get("width"), height = p.get("height"),
        spacer = sb.margin ?? 10,
        position = sb.position || "bottomright",
        half = Math.floor((sb.height ?? 3) / 2),
        right = position.endsWith("right"),
        lx = right ? x + width - spacer : x + spacer;
    let ly = position.startsWith("top") ? y + spacer + (sb.stack ?? 0) + half : y + height - spacer - (sb.stack ?? 0) - half;
    const pixelUnit = p.get("pixel_size_x_unit"),
        unit = sb.units || pixelUnit,
        convert = LENGTH_UNITS[unit] && LENGTH_UNITS[pixelUnit] ? LENGTH_UNITS[unit].microns / LENGTH_UNITS[pixelUnit].microns : 1,
        length = convert * (sb.length / pixelSize) * width / p.getViewportAsRect().width,
        lxEnd = right ? lx - length : lx + length,
        color = sb.color,
        ops = [{type: "line", x1: lx, y1: ly, x2: lxEnd, y2: ly, width: sb.height ?? 3, color}];
    if (sb.show_label) {
        const size = parseInt(sb.font_size) || 10,
            symbol = LENGTH_UNITS[unit]?.symbol || unit;
        ly = position.startsWith("bottom") ? ly - size - 5 - half : ly + 5 + half;
        ops.push({type: "text", segs: [{text: `${sb.length} ${symbol}${sb.suffix}`}], size, color,
            // ExM labels line up: anchor them at the bar's corner end so they stay inside the panel
            x: sb.edge ? lx : (lx + lxEnd) / 2, y: ly, align: sb.edge ? (right ? "right" : "left") : "center", rot: 0});
    }
    return ops;
}

function borderOps(p) {
    const b = p.get("border");
    if (!b?.showBorder) return [];
    const sw = b.strokeWidth;
    return [{type: "rect", x: p.get("x") - sw / 2, y: p.get("y") - sw / 2,
        w: p.get("width") + sw, h: p.get("height") + sw, width: sw, color: b.color.replace("#", "")}];
}

async function panelOps(p, k, pageColor) {
    return [{type: "image", canvas: await panelCanvas(p, k), x: p.get("x"), y: p.get("y"), w: p.get("width"), h: p.get("height")},
        ...borderOps(p), ...scalebarOps(p), ...labelOps(p, pageColor)];
}

// All draw ops for the figure, in figure coordinates (pt), each tagged with its page index.
async function figureOps(figureModel, k) {
    const pageColor = figureModel.get("page_color") || "ffffff",
        pw = figureModel.get("paper_width"), ph = figureModel.get("paper_height"),
        gap = figureModel.get("paper_spacing"), cols = figureModel.get("page_col_count"),
        pageOf = (x, y) => Math.floor(y / (ph + gap)) * cols + Math.floor(x / (pw + gap)),
        tag = (ops, page) => ops.map(o => ({...o, page}));
    const panels = await Promise.all(figureModel.panels.map(async p => {
        const c = p.get_centre();
        return tag(await panelOps(p, k, pageColor), pageOf(c.x, c.y));
    }));
    // group labels, laid out around each group's bounding box
    const groups = figureModel.get("groups").map(g => figureModel.groupModel(g.id)).filter(Boolean)
        .map(m => tag(labelOps(m, pageColor), pageOf(m.get("x") + m.get("width") / 2, m.get("y") + m.get("height") / 2)));
    return [...panels, ...groups].flat();
}

const canvasFont = (o, s) => `${s.italic ? "italic " : ""}${s.bold ? "bold " : ""}${o.size}px ${FONT}`;

// Bounding box of draw ops (text measured with ctx), in figure coordinates
function opsBounds(ctx, ops) {
    const xs = [], ys = [], add = (x, y) => { xs.push(x); ys.push(y); };
    for (const o of ops) {
        if (o.type === "image") {
            add(o.x, o.y); add(o.x + o.w, o.y + o.h);
        } else if (o.type === "rect") {
            add(o.x - o.width / 2, o.y - o.width / 2); add(o.x + o.w + o.width / 2, o.y + o.h + o.width / 2);
        } else if (o.type === "line") {
            add(o.x1, o.y1 - o.width / 2); add(o.x2, o.y2 + o.width / 2);
        } else if (o.type === "text") {
            const total = o.segs.reduce((t, s) => (ctx.font = canvasFont(o, s), t + ctx.measureText(s.text).width), 0),
                a = o.rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a),
                start = o.align === "left" ? 0 : o.align === "center" ? -total / 2 : -total;
            for (const along of [start, start + total]) {
                for (const d of [0, 1.2 * o.size]) add(o.x + along * cos - d * sin, o.y + along * sin + d * cos);
            }
        }
    }
    const x = Math.min(...xs), y = Math.min(...ys);
    return {x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y};
}

// Text runs start at (x, y) = top of the text box, advancing along the rotated x axis.
// ponytail: baseline at 0.8 * font size below the top, both backends; fine for Helvetica.
export function layoutText(o, measure) {
    const widths = o.segs.map(measure),
        total = widths.reduce((a, b) => a + b, 0),
        a = o.rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    let along = o.align === "left" ? 0 : o.align === "center" ? -total / 2 : -total;
    return o.segs.map((s, i) => {
        const down = 0.8 * o.size,
            pos = {x: o.x + along * cos - down * sin, y: o.y + along * sin + down * cos};
        along += widths[i];
        return {...s, ...pos};
    });
}

function drawToCanvas(ctx, ops) {
    for (const o of ops) {
        if (o.type === "image") {
            ctx.drawImage(o.canvas, o.x, o.y, o.w, o.h);
        } else if (o.type === "line" || o.type === "rect") {
            ctx.strokeStyle = "#" + o.color;
            ctx.lineWidth = o.width;
            if (o.type === "rect") {
                ctx.strokeRect(o.x, o.y, o.w, o.h);
            } else {
                ctx.beginPath(); ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.stroke();
            }
        } else if (o.type === "text") {
            const font = s => canvasFont(o, s);
            ctx.fillStyle = "#" + o.color;
            ctx.textBaseline = "alphabetic";
            for (const s of layoutText(o, s => (ctx.font = font(s), ctx.measureText(s.text).width))) {
                ctx.save();
                ctx.font = font(s);
                ctx.translate(s.x, s.y);
                ctx.rotate(o.rot * Math.PI / 180);
                ctx.fillText(s.text, 0, 0);
                ctx.restore();
            }
        }
    }
}

export async function figureToPng(figureModel, dpi) {
    const k = dpi / 72,
        size = figureModel.getFigureSize(),
        c = document.createElement("canvas");
    c.width = Math.round(size.w * k);
    c.height = Math.round(size.h * k);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#" + (figureModel.get("page_color") || "ffffff");
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(k, k);
    drawToCanvas(ctx, await figureOps(figureModel, k));
    return c.toDataURL("image/png");
}

// A group's panels with their own and the group's labels, cropped to what is drawn.
export async function groupToPng(figureModel, groupId, dpi) {
    const k = dpi / 72,
        pageColor = figureModel.get("page_color") || "ffffff",
        members = figureModel.panels.filter(p => p.get("group_id") === groupId),
        ops = [...(await Promise.all(members.map(p => panelOps(p, k, pageColor)))).flat(),
            ...labelOps(figureModel.groupModel(groupId), pageColor)],
        c = document.createElement("canvas"),
        ctx = c.getContext("2d"),
        b = opsBounds(ctx, ops), pad = 2;
    c.width = Math.ceil((b.w + 2 * pad) * k);
    c.height = Math.ceil((b.h + 2 * pad) * k);
    ctx.fillStyle = "#" + pageColor;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.scale(k, k);
    ctx.translate(pad - b.x, pad - b.y);
    drawToCanvas(ctx, ops);
    return c.toDataURL("image/png");
}
