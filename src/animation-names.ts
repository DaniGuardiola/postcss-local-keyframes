import {
  isTokenCloseParen,
  isTokenComma,
  isTokenDelim,
  isTokenDimension,
  isTokenFunction,
  isTokenIdent,
  isTokenNumber,
  isTokenOpenParen,
  isTokenString,
  mutateIdent,
  stringify,
  tokenize,
  type CSSToken,
  type TokenIdent,
  type TokenString,
} from "@csstools/css-tokenizer";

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
  "revert-rule",
  "default",
];

const EASING_FUNCTIONS = ["linear", "steps", "cubic-bezier"];
/** Math functions that give a number for any arguments. */
const NUMBER_FUNCTIONS = [
  "sign",
  "sin",
  "cos",
  "tan",
  "pow",
  "sqrt",
  "log",
  "exp",
  "progress",
  "sibling-index",
  "sibling-count",
];
/** Math functions that give the same type as their arguments. */
const SAME_TYPE_FUNCTIONS = [
  "calc",
  "-webkit-calc",
  "min",
  "max",
  "clamp",
  "round",
  "mod",
  "rem",
  "abs",
  "hypot",
  "random",
];

/**
 * Reads the arguments of a function, up to its closing parenthesis. Returns the
 * power of time in the result: 1 for a time, 0 for a number, `NaN` if it isn't
 * known, as with `var()`.
 */
function readFunction(name: string, tokens: Iterable<CSSToken>): number {
  let result = -Infinity;
  let power = 0;
  let sign = 1;
  for (const token of tokens) {
    if (isTokenCloseParen(token)) break;
    if (isTokenFunction(token)) {
      power += sign * readFunction(token[4].value.toLowerCase(), tokens);
    } else if (isTokenOpenParen(token)) {
      power += sign * readFunction("calc", tokens);
    } else if (isTokenDimension(token) && /^m?s$/i.test(token[4].unit)) {
      power += sign;
    } else if (isTokenDelim(token) && /[*/]/.test(token[4].value)) {
      sign = token[4].value === "/" ? -1 : 1;
    } else if (isTokenDelim(token) || isTokenComma(token)) {
      // All terms and arguments have the same type, except keywords like `up`, which count as 0.
      result = Math.max(result, power);
      power = 0;
      sign = 1;
    }
  }
  if (NUMBER_FUNCTIONS.includes(name)) return 0;
  return SAME_TYPE_FUNCTIONS.includes(name) ? Math.max(result, power) : NaN;
}

/**
 * Finds which other property of the shorthand a token could be for, as its list
 * of keywords. For a function, also reads its arguments.
 */
function getShorthandKeywords(
  token: CSSToken,
  nextTokens: Iterable<CSSToken>,
): string[] | undefined {
  if (isTokenFunction(token)) {
    const name = token[4].value.toLowerCase();
    const power = readFunction(name, nextTokens);
    if (EASING_FUNCTIONS.includes(name)) return EASING;
    if (power === 0) return ITERATION_COUNT;
    return power === 1 ? DURATION : undefined;
  }
  if (isTokenNumber(token)) return ITERATION_COUNT;
  if (isTokenDimension(token)) {
    // A negative time can only be the delay.
    return token[4].value < 0 ? undefined : DURATION;
  }
  if (!isTokenIdent(token)) return undefined;
  const word = token[4].value.toLowerCase();
  return SHORTHAND_KEYWORDS.find((keywords) => keywords.includes(word));
}

function isName(token: CSSToken): token is TokenIdent | TokenString {
  return (
    isTokenString(token) ||
    (isTokenIdent(token) && !RESERVED.includes(token[4].value.toLowerCase()))
  );
}

function setName(
  token: TokenIdent | TokenString,
  name: string,
  keywords: string[],
): void {
  if (isTokenIdent(token) && !keywords.includes(name.toLowerCase())) {
    mutateIdent(token, name);
    return;
  }
  const quote = token[1].startsWith("'") ? "'" : '"';
  const escaped = name.replace(
    /["'\\\n\r\f]/g,
    (char) => `\\${char.charCodeAt(0).toString(16)} `,
  );
  token[1] = quote + escaped + quote;
}

/**
 * Renames the animations in the value of `animation` (the shorthand),
 * `animation-name` or `@keyframes`. `rename` works with names without escapes
 * or quotes.
 */
export function renameAnimations(
  value: string,
  rename: (name: string) => string,
  { shorthand = false }: { shorthand?: boolean } = {},
): string {
  const tokens = tokenize({ css: value });
  const iterator = tokens.values();
  const quotedKeywords = shorthand
    ? [...RESERVED, ...SHORTHAND_KEYWORDS.flat()]
    : RESERVED;
  const used = new Set<string[]>();
  let found = false;

  for (const token of iterator) {
    // Moves the iterator to the end of a function, so that its arguments aren't taken for names.
    const keywords = getShorthandKeywords(token, iterator);
    if (isTokenComma(token)) {
      found = false;
      used.clear();
    }
    if (found) continue;

    // Each property is set once: in `ease 1s ease`, the second `ease` is the name.
    if (shorthand && keywords && !used.has(keywords)) {
      used.add(keywords);
    } else if (isName(token)) {
      const name = rename(token[4].value);
      if (name !== token[4].value) setName(token, name, quotedKeywords);
      found = true;
    }
  }

  return stringify(...tokens);
}
