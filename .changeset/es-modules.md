---
"postcss-local-keyframes": minor
---

The package is now ES modules only, needs Node.js 22.12 or later, and includes TypeScript types.

If you are on an older Node.js, upgrade it or stay on 0.0.2. Otherwise your PostCSS config keeps working: `require("postcss-local-keyframes")` still returns the plugin, and so does loading it by name.

Only `postcss-local-keyframes` itself can be imported now. If you load `postcss-local-keyframes/index.js`, use the package name instead. The internal `postcss-local-keyframes/lib/animationShorthand.js` has no replacement.
