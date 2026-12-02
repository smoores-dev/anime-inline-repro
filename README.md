# Layout animation pins the children of inlined elements, so they jump to the nearest positioned ancestor

**Version:** anime.js 5.0.0
**Browser:** All

## Summary

The layout API deliberately excludes elements that are adjacent to a text node from
position animation, so text flow is not broken. That exclusion does not extend to the
element's descendants: a child of an inlined element is still pinned with
`position: absolute`, `left/top: 0`, an explicit `width`/`height` and a `translate`.

The result is that descendants of inlined blocks/flexblocks "jump" to the top left of
their grandparent textblock during layout animations, because that is the nearest positioned
ancestor.

## Repro

`index.html` in this folder (single file, anime from the CDN by default):

```
http://localhost:8123/                                   # animejs@5.0.0 from jsDelivr
http://localhost:8123/?src=./anime-unpatched/dist/modules/index.js
http://localhost:8123/?src=./anime-patched/dist/modules/index.js
```

Click "Toggle the spacer block" to see the effect. As the spacer animates in, the `chip__label` "Ada" jumps to the top left of its div, then jumps back once it finishes.

This is the relevant markup:

```html
<div class="block">My name is <span class="chip"><span class="chip__label">Ada</span></span> and I design tools.</div>
```

```css
.chip { display: inline-flex; vertical-align: baseline; box-sizing: border-box; border: 1px solid; padding: 2px 7px; }
```

`measure.mjs` samples the page every frame and reports two distances: how far the label gets
from its chip (primary — it should stay put), and how far the chip gets from its own line of
text (secondary — absolutizing the label also removes the baseline the inline-flex chip is
aligned by, so the chip lifts out of the line while the text beside it dips):

| build | label left its chip by | chip left its line by | label `position` during the animation |
| --- | --- | --- | --- |
| 5.0.0 (CDN and local) | **96.48 px** | **12.80 px** | `absolute` |
| 5.0.0 + patch below | **0.00 px** | **0.00 px** | `static` |

## Cause

`isInlined` is computed per element from its own siblings
(`dist/modules/layout/layout.js:438`):

```js
node.isInlined = hasAdjacentText;
```

A child of a skipped element is an ordinary target, so it still gets (`layout.js:1588`):

```js
$el.style.position = 'absolute';
$el.style.left = '0px';
$el.style.top = '0px';
$el.style.translate = `${x}px ${y}px`;
```

The child's coordinates are resolved relative to its *parent's* recorded box, but the parent
was never pinned, so the render in the wrong position.

## Suggested fix

```js
const isInlinedSubtree = (node) => {
  let n = node && node.parentNode;
  while (n) {
    if (n.isInlined) return true;
    n = n.parentNode;
  }
  return false;
};
```

```diff
@@ pin loop (targets) @@
         const oldNodeState = oldNode.properties;
+        // Children of an inlined element ride on the parent's text reflow
+        if (isInlinedSubtree(newNode)) continue;

@@ animated loop @@
-        if (!newNode.isScaling && oldNodeState.width !== newNodeState.width) {
+        if (!newNode.isScaling && !isInlinedSubtree(newNode) && oldNodeState.width !== newNodeState.width) {
-        if (!newNode.isScaling && oldNodeState.height !== newNodeState.height) {
+        if (!newNode.isScaling && !isInlinedSubtree(newNode) && oldNodeState.height !== newNodeState.height) {
-        if (!newNode.hasTransform && !newNode.isInlined) {
+        if (!newNode.hasTransform && !newNode.isInlined && !isInlinedSubtree(newNode)) {
```

You can see this in effect with http://localhost:8123/?src=./anime-patched/dist/modules/index.js. The `chip__label` stays
in place.

This should be safe — the goal of the `isInlined` check is to ensure that inlined nodes don't transform
out of the flow and mess up the text, so their children should also remain in place. A skipped
descendant needs no compensation either: it is laid out inside an element anime left in flow, so it
moves with the text by construction.

## Files

| file | what |
| --- | --- |
| `index.html` | the reproduction, anime 5.0.0 from the CDN unless `?src=` overrides it |
| `serve.mjs` | `node serve.mjs 8123` |
| `measure.mjs` | Playwright runner for the table above (needs `@playwright/test`; run it from a folder that resolves it) |
| `anime-unpatched/` | stock anime 5.0.0 |
| `anime-patched/` | anime 5.0.0 with the patch applied |
| `animejs-5.0.0-inlined-subtree.patch` | the patch, against 5.0.0 |
| `make-patch.mjs` | `node make-patch.mjs <path-to-layout.js>` re-applies the edits to a 5.0.x module, and fails loudly if an anchor moves |

The patches touch `dist/modules/` only, which is what the `import` / `require` entry points resolve to.
`dist/bundles/anime.umd.js` and the minified bundles are left alone, so they still show the bug.
