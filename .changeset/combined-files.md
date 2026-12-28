---
"postcss-local-keyframes": minor
---

Files that another plugin combines first, as postcss-import does, now keep their own prefix. Before, they all got the prefix of the main file, so two animations with the same name still clashed.

If one of those files uses a `local--` animation from another, mark the animation with `global--` in both. This includes names passed to a mixin from another file.
