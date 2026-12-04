// node src/js/models/groups.check.mjs
import assert from "node:assert";
import { newGroupId, panelsBBox, remapGroups } from "./groups.js";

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
console.log("ok");
