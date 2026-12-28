---
"postcss-local-keyframes": patch
---

Fix files getting the prefix of another file when one plugin instance processes several at the same time, and a crash with CSS trees built in JavaScript. Animations that other plugins add or change are now renamed too. Plugins that do it in `OnceExit` have to come before this one.

`generateHashedPrefix` now gets `undefined` when the CSS has no file name, instead of a random one made by PostCSS.
