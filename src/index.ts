import type { Plugin, PluginCreator } from "postcss";
import { parseAnimationName } from "./animation-shorthand.ts";

export interface Options {
  /**
   * What goes before the names of local animations. `"<hash>"` means a prefix
   * made by `generateHashedPrefix` for each file.
   *
   * @default "<hash>"
   */
  prefix?: string;
  /**
   * Makes the prefix for a file. The default one only depends on its CSS.
   * `filename` is `undefined` if PostCSS doesn't know it.
   */
  generateHashedPrefix?: (filename: string | undefined, css: string) => string;
  /**
   * The scope of names without a `local--` or `global--` marker.
   *
   * @default "global"
   */
  defaultScope?: "global" | "local";
  /**
   * Pattern for names that are always global. Its first group is the final name.
   *
   * @default "^global--(.+)$"
   */
  globalRegExp?: string;
  /**
   * Pattern for names that are always local. Its first group is the name to prefix.
   *
   * @default "^local--(.+)$"
   */
  localRegExp?: string;
}

export interface LocalKeyframes extends PluginCreator<Options> {
  /** Makes a short hash of a text. Fast, but not safe for cryptography. */
  hash: (text: string) => string;
  /** The default `generateHashedPrefix` option. */
  generateHashedPrefix: (filename: string | undefined, css: string) => string;
}

const HASH_PREFIX = "<hash>";

// from: https://gist.github.com/jlevy/c246006675becc446360a798e2b2d781?permalink_comment_id=4738050#gistcomment-4738050
function hash(text: string): string {
  let result = 0;
  for (let i = 0; i < text.length; i++) {
    result = ((result << 5) - result + text.charCodeAt(i)) | 0;
  }
  return (result >>> 0).toString(36);
}

function generateHashedPrefix(
  _filename: string | undefined,
  css: string,
): string {
  return `_${hash(css).slice(-5)}_`;
}

function createPlugin({
  prefix = HASH_PREFIX,
  generateHashedPrefix: generatePrefix = generateHashedPrefix,
  defaultScope = "global",
  globalRegExp = "^global--(.+)$",
  localRegExp = "^local--(.+)$",
}: Options = {}): Plugin {
  const globalPattern = new RegExp(globalRegExp);
  const localPattern = new RegExp(localRegExp);
  const processed = new WeakSet<object>();
  let resolvedPrefix = prefix;

  function rename(name: string): string {
    if (globalPattern.test(name)) return name.replace(globalPattern, "$1");
    if (defaultScope === "global" && !localPattern.test(name)) return name;
    if (name.startsWith(resolvedPrefix)) return name;
    return resolvedPrefix + name.replace(localPattern, "$1");
  }

  return {
    postcssPlugin: "postcss-local-keyframes",

    Once(root) {
      if (prefix === HASH_PREFIX) {
        const { from, css } = root.source!.input;
        resolvedPrefix = generatePrefix(from, css);
      }
    },

    AtRule: {
      keyframes(atRule) {
        if (processed.has(atRule)) return;
        processed.add(atRule);
        atRule.params = rename(atRule.params);
      },
    },

    Declaration: {
      "animation-name"(decl) {
        if (processed.has(decl)) return;
        processed.add(decl);
        decl.value = rename(decl.value);
      },

      animation(decl, { result }) {
        if (processed.has(decl)) return;
        processed.add(decl);
        const name = parseAnimationName(decl.value);
        if (name) decl.value = decl.value.replace(name, rename(name));
        else
          decl.warn(result, "Can't get animation name from shorthand property");
      },
    },
  };
}

const plugin: LocalKeyframes = Object.assign(createPlugin, {
  postcss: true as const,
  hash,
  generateHashedPrefix,
});

export default plugin;
// What `require("postcss-local-keyframes")` returns in Node.js.
export { plugin as "module.exports" };
