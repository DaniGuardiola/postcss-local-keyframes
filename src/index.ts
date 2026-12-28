import type { Plugin, PluginCreator } from "postcss";
import { renameAnimations, unescapeName } from "./animation-names.ts";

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
   * The scope of names without a `local--` or `global--` marker. With `"local"`,
   * only the animations defined in the same file get a prefix.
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

const KEYFRAMES = /^(?:-(?:webkit|moz|o|ms)-)?keyframes$/i;
const ANIMATION = /^(?:-(?:webkit|moz|o|ms)-)?animation(?:-name)?$/i;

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

  const isLocalByDefault = defaultScope === "local";

  // `local--a`, `a` and `"a"` can be the same animation.
  const getKey = (name: string) =>
    unescapeName(name.replace(localPattern, "$1"));

  return {
    postcssPlugin: "postcss-local-keyframes",

    // By now, other plugins have made their changes, unless they come later and also use `OnceExit`.
    OnceExit(root) {
      const input = root.source?.input;
      const filePrefix =
        prefix === HASH_PREFIX
          ? generatePrefix(input?.from, input?.css ?? root.toString())
          : prefix;

      function rename(name: string, isLocal: boolean): string {
        if (globalPattern.test(name)) return name.replace(globalPattern, "$1");
        if (!isLocal && !localPattern.test(name)) return name;
        return filePrefix + name.replace(localPattern, "$1");
      }

      const definedNames = new Set<string>();
      root.walkAtRules(KEYFRAMES, (atRule) => {
        atRule.params = renameAnimations(atRule.params, (name) => {
          if (!globalPattern.test(name)) definedNames.add(getKey(name));
          return rename(name, isLocalByDefault);
        });
      });
      root.walkDecls(ANIMATION, (decl) => {
        decl.value = renameAnimations(
          decl.value,
          (name) =>
            rename(name, isLocalByDefault && definedNames.has(getKey(name))),
          { shorthand: !/-name$/i.test(decl.prop) },
        );
      });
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
