---
"postcss-local-keyframes": patch
---

Fix finding animation names in `animation` and `animation-name`:

- All the names in a list are renamed, not only the first one.
- `auto`, `steps()`, `linear()`, `step-start`, `step-end`, `calc()`, `var()`, decimal iteration counts, uppercase keywords, tabs and line breaks no longer hide the name.
- Names that contain a keyword, such as `both-in` or `reverse-spin`, are renamed as a whole.
- With `defaultScope: "local"`, `none`, `inherit` and similar keywords and `var()` are left alone.
- Quoted names get the prefix inside the quotes.
- `animation: none` and other values without a name no longer cause a warning.
