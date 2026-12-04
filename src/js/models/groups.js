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
