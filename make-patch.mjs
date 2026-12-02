import fs from "node:fs";

const p = process.argv[2];
let s = fs.readFileSync(p, "utf8");

const helperAnchor = "const recordNodeState = (node, $measure, computedStyle, skipMeasurements) => {";
const helper = [
  "// A node whose ancestor was skipped because it is inlined must not be pinned either:",
  "// the ancestor is reflowed with its text, so pinning a descendant double-animates it and",
  "// removes it from the ancestor's baseline participation.",
  "const isInlinedSubtree = (node) => {",
  "  let n = node && node.parentNode;",
  "  while (n) {",
  "    if (n.isInlined) return true;",
  "    n = n.parentNode;",
  "  }",
  "  return false;",
  "};",
  "",
  "",
].join("\n");

const W = "        if (!newNode.isScaling && oldNodeState.width !== newNodeState.width) {";
const H = "        if (!newNode.isScaling && oldNodeState.height !== newNodeState.height) {";
const T = "        if (!newNode.hasTransform && !newNode.isInlined) {";
const PIN = "        const oldNodeState = oldNode.properties;\n\n        // muteNodeTransition(newNode);";

const replacements = [
  [helperAnchor, helper + helperAnchor],
  [PIN, "        const oldNodeState = oldNode.properties;\n        // Children of an inlined element ride on the parent's text reflow\n        if (isInlinedSubtree(newNode)) continue;\n\n        // muteNodeTransition(newNode);"],
  [W, "        if (!newNode.isScaling && !isInlinedSubtree(newNode) && oldNodeState.width !== newNodeState.width) {"],
  [H, "        if (!newNode.isScaling && !isInlinedSubtree(newNode) && oldNodeState.height !== newNodeState.height) {"],
  [T, "        if (!newNode.hasTransform && !newNode.isInlined && !isInlinedSubtree(newNode)) {"],
];

for (const [from, to] of replacements) {
  const count = s.split(from).length - 1;
  if (count !== 1) throw new Error(`anchor found ${count}x (expected 1): ${from.slice(0, 70)}`);
  s = s.replace(from, to);
}
fs.writeFileSync(p, s);
console.log("patched", p);
