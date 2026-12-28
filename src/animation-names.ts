import valueParser, { type Node } from "postcss-value-parser";

const DURATION = ["auto"];
const EASING = [
  "linear",
  "ease",
  "ease-in",
  "ease-out",
  "ease-in-out",
  "step-start",
  "step-end",
];
const ITERATION_COUNT = ["infinite"];
const DIRECTION = ["normal", "reverse", "alternate", "alternate-reverse"];
const FILL_MODE = ["none", "forwards", "backwards", "both"];
const PLAY_STATE = ["running", "paused"];
const SHORTHAND_KEYWORDS = [
  DURATION,
  EASING,
  ITERATION_COUNT,
  DIRECTION,
  FILL_MODE,
  PLAY_STATE,
];

/** Keywords that CSS doesn't allow as animation names, unless they are quoted. */
const RESERVED = [
  "none",
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "default",
];

/** Resolves escapes, so that `a\:b` and `"a:b"` give the same name. */
export function unescapeName(name: string): string {
  return name.replace(
    /\\(?:([\da-f]{1,6})\s?|([^]))/gi,
    (_, hex?: string, char?: string) => {
      if (!hex) return char!;
      const codePoint = parseInt(hex, 16);
      return codePoint > 0x10ffff ? "\ufffd" : String.fromCodePoint(codePoint);
    },
  );
}

/** Splits a value into nodes, with each escaped name in one node. */
function parse(value: string): Node[] {
  const { nodes } = valueParser(value);
  for (let i = nodes.length - 3; i >= 0; i--) {
    const [word, space, rest] = nodes.slice(i, i + 3) as [Node, Node, Node];
    // The space in `\31 a` ends the escape, not the name.
    if (
      word.type === "word" &&
      /(?<!\\)(?:\\\\)*\\[\da-f]{1,6}$/i.test(word.value) &&
      space.type === "space" &&
      space.value.length === 1 &&
      rest.type === "word"
    ) {
      word.value += space.value + rest.value;
      nodes.splice(i + 1, 2);
    }
  }
  return nodes;
}

/** Finds which other property of the shorthand a node could be for, as its list of keywords. */
function getShorthandKeywords(node: Node): string[] | undefined {
  if (node.type === "function") {
    return /^(?:linear|steps|cubic-bezier)$/i.test(node.value)
      ? EASING
      : undefined;
  }
  if (node.type !== "word") return undefined;
  const number = valueParser.unit(node.value);
  if (number) {
    if (!number.unit) return ITERATION_COUNT;
    // A negative time can only be the delay.
    return number.number.startsWith("-") ? undefined : DURATION;
  }
  const word = unescapeName(node.value).toLowerCase();
  return SHORTHAND_KEYWORDS.find((keywords) => keywords.includes(word));
}

function isName(node: Node): boolean {
  if (node.type === "string") return true;
  return (
    node.type === "word" &&
    !valueParser.unit(node.value) &&
    !RESERVED.includes(unescapeName(node.value).toLowerCase())
  );
}

/**
 * Renames the animations in the value of `animation` (the shorthand),
 * `animation-name` or `@keyframes`.
 */
export function renameAnimations(
  value: string,
  rename: (name: string) => string,
  { shorthand = false }: { shorthand?: boolean } = {},
): string {
  const nodes = parse(value);
  const used = new Set<string[]>();
  let found = false;

  for (const node of nodes) {
    if (node.type === "div" && node.value === ",") {
      found = false;
      used.clear();
    }
    if (found) continue;

    // Each property is set once: in `ease 1s ease`, the second `ease` is the name.
    const keywords = shorthand ? getShorthandKeywords(node) : undefined;
    if (keywords && !used.has(keywords)) {
      used.add(keywords);
    } else if (isName(node)) {
      node.value = rename(node.value);
      found = true;
    }
  }

  return valueParser.stringify(nodes);
}
