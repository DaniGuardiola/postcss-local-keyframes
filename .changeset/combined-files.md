---
"postcss-local-keyframes": patch
---

Files that another plugin combines first, as postcss-import does, now keep their own prefix. Before, they all got the prefix of the main file, so two animations with the same name still clashed.

If a file uses a local animation that it doesn't define, it gets the one from the other combined files, as before.

This needs to know which file each rule comes from. Tailwind CSS drops that in production builds, so there you still need different names.
