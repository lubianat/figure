// node src/js/models/groups.check.mjs
import assert from "node:assert";
import { newGroupId, panelsBBox, remapGroups, labelReach, groupLabelBox } from "./groups.js";

assert.notEqual(newGroupId(), newGroupId());
assert.deepStrictEqual(panelsBBox([{x: 10, y: 20, width: 100, height: 50}, {x: 120, y: 10, width: 30, height: 30}]),
  {x: 10, y: 10, width: 140, height: 60});

const panels = [{group_id: "a"}, {group_id: "a"}, {}, {group_id: "b"}];
const groups = remapGroups(panels, [{id: "a", labels: [{text: "A"}]}, {id: "b", labels: []}, {id: "c", labels: []}]);
assert.equal(panels[0].group_id, panels[1].group_id);
assert.notEqual(panels[0].group_id, "a");
assert.equal(panels[2].group_id, undefined);
assert.deepStrictEqual(groups.map((g) => g.id), [panels[0].group_id, panels[3].group_id]);
assert.equal(groups[0].labels[0].text, "A");
// group labels go beyond the members' own outside labels
const a = {x: 0, y: 100, width: 100, height: 100, labels: [{text: "A", size: 10, position: "top"}, {text: "two\nlines", size: 12, position: "top"}]},
  c = {x: 110, y: 100, width: 100, height: 100, labels: [{text: "inside", size: 30, position: "topleft"}, {text: "abcd", size: 10, position: "right"}]};
assert.deepStrictEqual(labelReach(a), {top: 10 + 5 + 24 + 5, bottom: 0, left: 0, right: 0});
assert.equal(labelReach(c).right, 5 + 24);
assert.equal(labelReach({labels: [{text: "v", size: 8, position: "leftvert"}], border: {showBorder: true, strokeWidth: 2}}).left, 2 + 8 + 5 + 5);
assert.deepStrictEqual(groupLabelBox([a, c]), {x: 0, y: 100 - 44, width: 210 + 29, height: 100 + 44});
// a panel lower down: its top labels don't reach the group's top edge
const low = {...a, y: 200};
assert.equal(groupLabelBox([c, low]).y, 100);
assert.deepStrictEqual(groupLabelBox([{x: 1, y: 2, width: 3, height: 4}]), {x: 1, y: 2, width: 3, height: 4});
console.log("ok");
