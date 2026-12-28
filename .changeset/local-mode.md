---
"postcss-local-keyframes": minor
---

With `defaultScope: "local"`, only the animations defined in the same file, or in one combined with it, get a prefix. References to any other animation keep their name, so shared animations work without `global--`.

If you relied on every name getting the prefix, mark those with `local--`.

Names that already start with the prefix now get it too. Before, `@keyframes x-a` and `@keyframes a` both became `x-a` with `prefix: "x-"`. This means that processing a file twice adds the prefix twice.
