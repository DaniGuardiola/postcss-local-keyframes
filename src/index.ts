import type { Input, Node, Plugin, PluginCreator } from "postcss";
import { renameAnimations } from "./animation-names.ts";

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

/** The prefix and the animations of a file. */
interface Scope {
  prefix: string;
  definedNames: Set<string>;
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

  return {
    postcssPlugin: "postcss-local-keyframes",

    // By now, other plugins have made their changes, unless they come later and also use `OnceExit`.
    OnceExit(root) {
      const scopes = new Map<Input | undefined, Scope>();

      // Other plugins can put several files in one tree, as postcss-import does.
      function getScope(node: Node): Scope {
        const nodeInput = node.source?.input;
        // Nodes that other plugins make may not come from a file.
        const input = nodeInput?.file ? nodeInput : root.source?.input;
        let scope = scopes.get(input);
        if (!scope) {
          scope = {
            prefix:
              prefix === HASH_PREFIX
                ? generatePrefix(input?.file, input?.css ?? root.toString())
                : prefix,
            definedNames: new Set(),
          };
          scopes.set(input, scope);
        }
        return scope;
      }

      function rename(name: string, scope: Scope): string {
        if (globalPattern.test(name)) return name.replace(globalPattern, "$1");
        const localName = name.replace(localPattern, "$1");
        const isLocal =
          localPattern.test(name) ||
          (isLocalByDefault && scope.definedNames.has(localName));
        return isLocal ? scope.prefix + localName : name;
      }

      root.walkAtRules(KEYFRAMES, (atRule) => {
        const scope = getScope(atRule);
        atRule.params = renameAnimations(atRule.params, (name) => {
          if (!globalPattern.test(name)) {
            scope.definedNames.add(name.replace(localPattern, "$1"));
          }
          return rename(name, scope);
        });
      });
      root.walkDecls(ANIMATION, (decl) => {
        const scope = getScope(decl);
        decl.value = renameAnimations(
          decl.value,
          (name) => rename(name, scope),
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
