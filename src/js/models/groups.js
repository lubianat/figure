// Panel groups: panels share a `group_id`; figure.groups = [{id, labels}].
// ponytail: no nested groups; grouping again replaces a panel's group.

export function newGroupId() {
  return "g" + Math.random().toString(36).slice(2, 10);
}

// Bounding box of [{x, y, width, height}]
export function panelsBBox(panels) {
  const x = Math.min(...panels.map((p) => p.x)),
    y = Math.min(...panels.map((p) => p.y)),
    x2 = Math.max(...panels.map((p) => p.x + p.width)),
    y2 = Math.max(...panels.map((p) => p.y + p.height));
  return { x, y, width: x2 - x, height: y2 - y };
}

const SPACER = 5;  // between labels and panel edge, as in figure_to_pdf.js computeLabelDraws

// How far a panel's outside labels (top, bottom, left, right, leftvert, rightvert) reach beyond each edge, in pt.
// ponytail: horizontal left/right label width estimated at 0.6 em per character; measure text if that's too rough
export function labelReach(p) {
  const b = p.border?.showBorder ? p.border.strokeWidth : 0,
    by = (pos) => (p.labels || []).filter((l) => l.position === pos),
    lines = (l) => String(l.text).split("\n"),
    stack = (ls) => ls.length ? b + ls.reduce((s, l) => s + parseInt(l.size, 10) * lines(l).length + SPACER, 0) : 0,
    wide = (ls) => ls.length ? b + SPACER + Math.max(...ls.map((l) => 0.6 * parseInt(l.size, 10) * Math.max(...lines(l).map((t) => t.length)))) : 0;
  return {
    top: stack(by("top")),
    bottom: stack(by("bottom")) && stack(by("bottom")) + SPACER,
    left: Math.max(stack(by("leftvert")) && stack(by("leftvert")) + SPACER, wide(by("left"))),
    right: Math.max(stack(by("rightvert")) && stack(by("rightvert")) + SPACER, wide(by("right"))),
  };
}

// The box a group's labels are laid out around: the members' bounding box, grown by however far
// the members' own outside labels stick out of it, so group labels sit beyond them instead of on top.
export function groupLabelBox(members) {
  const bb = panelsBBox(members),
    out = (f) => Math.max(0, ...members.map(f));
  const r = members.map(labelReach),
    top = out((p, i) => r[i].top - (p.y - bb.y)),
    left = out((p, i) => r[i].left - (p.x - bb.x)),
    bottom = out((p, i) => r[i].bottom - (bb.y + bb.height - p.y - p.height)),
    right = out((p, i) => r[i].right - (bb.x + bb.width - p.x - p.width));
  return { x: bb.x - left, y: bb.y - top, width: bb.width + left + right, height: bb.height + top + bottom };
}

// Pasted panels must not join the copied group: new ids for groups and members.
export function remapGroups(panelsJson, groups) {
  const ids = {};
  for (const p of panelsJson) {
    if (p.group_id) p.group_id = ids[p.group_id] ||= newGroupId();
  }
  return groups
    .filter((g) => ids[g.id])
    .map((g) => ({ ...structuredClone(g), id: ids[g.id] }));
}
