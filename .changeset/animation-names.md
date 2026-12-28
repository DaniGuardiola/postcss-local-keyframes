---
"postcss-local-keyframes": patch
---

Fix finding animation names in `animation` and `animation-name`:

- All the names in a list are renamed, not only the first one.
- `auto`, `steps()`, `linear()`, `step-start`, `step-end`, `calc()`, `var()`, decimal iteration counts, uppercase keywords, tabs and line breaks no longer hide the name.
- Names that contain a keyword, such as `both-in` or `reverse-spin`, are renamed as a whole.
- With `defaultScope: "local"`, `none`, `inherit` and similar keywords and `var()` are left alone.
- Quoted names get the prefix inside the quotes.
- Escapes are understood, so `l\6f cal--a` is the same as `local--a`.
- The new name is always valid. `global--linear` becomes `"linear"` in `animation`, because a plain `linear` is the timing function there. Special characters are escaped, also the ones in `prefix`, so write the prefix without escapes.
- `localRegExp` and `globalRegExp` now get one CSS name at a time, without quotes or escapes. Marks that aren't valid in a name, such as `%spin` or `local(spin)`, no longer work. Use letters, digits, `-` and `_`, or quote the name: `"%spin"`.
- `animation: none` and other values without a name no longer cause a warning.
