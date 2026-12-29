# Changelog

## 0.1.0

### Minor Changes

- The package is now ES modules only, needs Node.js 22.12 or later, and includes TypeScript types.
  
  If you are on an older Node.js, upgrade it or stay on 0.0.2. Otherwise your PostCSS config keeps working: `require("postcss-local-keyframes")` still returns the plugin, and so does loading it by name.
  
  Only `postcss-local-keyframes` itself can be imported now. If you load `postcss-local-keyframes/index.js`, use the package name instead. The internal `postcss-local-keyframes/lib/animationShorthand.js` has no replacement.
- With `defaultScope: "local"`, only the animations defined in the same file, or in one combined with it, get a prefix. References to any other animation keep their name, so shared animations work without `global--`.
  
  If you relied on every name getting the prefix, mark those with `local--`.
  
  Names that already start with the prefix now get it too. Before, `@keyframes x-a` and `@keyframes a` both became `x-a` with `prefix: "x-"`. This means that processing a file twice adds the prefix twice.

### Patch Changes

- Fix finding animation names in `animation` and `animation-name`:
  
  - All the names in a list are renamed, not only the first one.
  - `auto`, `steps()`, `linear()`, `step-start`, `step-end`, `calc()`, `var()`, decimal iteration counts, uppercase keywords, tabs and line breaks no longer hide the name.
  - Names that contain a keyword, such as `both-in` or `reverse-spin`, are renamed as a whole.
  - With `defaultScope: "local"`, `none`, `inherit` and similar keywords and `var()` are left alone.
  - Quoted names get the prefix inside the quotes.
  - Escapes are understood, so `l\6f cal--a` is the same as `local--a`.
  - The new name is always valid. `global--linear` becomes `"linear"` in `animation`, because a plain `linear` is the timing function there. Special characters are escaped, also the ones in `prefix`, so write the prefix without escapes.
  - `localRegExp` and `globalRegExp` now get one CSS name at a time, without quotes or escapes. Marks that aren't valid in a name, such as `%spin` or `local(spin)`, no longer work. Use letters, digits, `-` and `_`, or quote the name: `"%spin"`.
  - `animation: none` and other values without a name no longer cause a warning.
- Files that another plugin combines first, as postcss-import does, now keep their own prefix. Before, they all got the prefix of the main file, so two animations with the same name still clashed.
  
  If a file uses a local animation that it doesn't define, it gets the one from the other combined files, as before.
  
  This needs to know which file each rule comes from. Tailwind CSS drops that in production builds, so there you still need different names.
- Fix files getting the prefix of another file when one plugin instance processes several at the same time, and a crash with CSS trees built in JavaScript. Animations that other plugins add or change are now renamed too. Plugins that do it in `OnceExit` have to come before this one.
  
  `generateHashedPrefix` now gets `undefined` when the CSS has no file name, instead of a random one made by PostCSS.
- Rename animations in vendor-prefixed rules and properties too, such as `@-webkit-keyframes` and `-webkit-animation`. The plugin can now go before or after Autoprefixer.

## 0.0.2

- Fix: crash when no configuration was passed to the plugin.

## 0.0.1

Initial release with hashed prefix support.

---

This project adheres to [Semantic Versioning](http://semver.org/).
