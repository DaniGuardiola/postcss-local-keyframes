# PostCSS Local Keyframes

Stop `@keyframes` names from clashing between CSS files. This [PostCSS](https://github.com/postcss/postcss) plugin adds a prefix to the animations you mark with `local--`, different for each file.

```css
@keyframes local--spin {
  to {
    rotate: 360deg;
  }
}

.loader {
  animation: local--spin 1s linear infinite;
}
```

becomes

```css
@keyframes _430h8_spin {
  to {
    rotate: 360deg;
  }
}

.loader {
  animation: _430h8_spin 1s linear infinite;
}
```

A local animation only works in the file that defines it. Animations without the mark stay as they are.

If you use CSS Modules, you don't need this: they already do it.

## Install

```sh
npm install --save-dev postcss postcss-local-keyframes
```

Then add it to your PostCSS config:

```js
// postcss.config.mjs
import localKeyframes from "postcss-local-keyframes";

export default {
  plugins: [localKeyframes()],
};
```

Loading it by name works too, for tools that ask for that:

```js
// postcss.config.mjs
export default {
  plugins: {
    "postcss-local-keyframes": { defaultScope: "local" },
  },
};
```

It needs Node.js 22.12 or later. In a CommonJS config, use `require("postcss-local-keyframes")`.

## Local by default

With `defaultScope: "local"`, every animation defined in the file gets the prefix without a mark. Use `global--` for the ones other files need:

```css
@keyframes fade-in {
  from {
    opacity: 0;
  }
}

@keyframes global--spin {
  to {
    rotate: 360deg;
  }
}

.loader {
  animation:
    fade-in 0.2s,
    spin 1s linear infinite;
}
```

becomes

```css
@keyframes _7the9_fade-in {
  from {
    opacity: 0;
  }
}

@keyframes spin {
  to {
    rotate: 360deg;
  }
}

.loader {
  animation:
    _7the9_fade-in 0.2s,
    spin 1s linear infinite;
}
```

Names that aren't defined in the file stay as they are, so any other file can use `spin`.

## Options

- **`defaultScope`**: `"global"` (default) or `"local"`. The scope of the names you don't mark.
- **`prefix`**: a fixed prefix, such as `"my-app-"`, instead of a different one for each file.
- **`generateHashedPrefix`**: a function that makes the prefix for each file. It gets the file name (`undefined` if PostCSS doesn't know it) and the CSS. The default prefix is a short hash of the CSS, so it's the same in every build until the file changes.
- **`localRegExp`** and **`globalRegExp`**: the patterns for marked names, as strings. The defaults are `"^local--(.+)$"` and `"^global--(.+)$"`. The group is the name without the mark. Marked names have to be valid in CSS, so `%spin` only works in quotes: `"%spin"`.

To make your own prefix with the same hash function (fast, but not for security), use `localKeyframes.hash`:

```js
// postcss.config.mjs
import localKeyframes from "postcss-local-keyframes";

export default {
  plugins: [
    localKeyframes({
      generateHashedPrefix: (filename, css) =>
        `my-app-${localKeyframes.hash(css)}-`,
    }),
  ],
};
```

## Good to know

- Names inside custom properties and `var()` aren't changed. With `--enter: local--spin 1s`, `animation: var(--enter)` won't find the animation. Write the name in `animation` or `animation-name` instead.
- When another plugin, such as postcss-import, combines files first, each file still uses its own animations. If it doesn't define a local animation, it gets the one from the other combined files.
- Tailwind CSS doesn't keep track of the original files in production builds, so the files it combines count as one. Use different names in them.
- Process each file only once. A second time, `defaultScope: "local"` adds another prefix, also to the animations that were marked with `global--`.

## Acknowledgments

This plugin was forked from [postcss-prefix-keyframe](https://github.com/VitaliyR/postcss-prefix-keyframe) by [VitaliyR](https://github.com/VitaliyR).
