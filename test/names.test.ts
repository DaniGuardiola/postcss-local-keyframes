import { describe, expect, test } from "bun:test";
import postcss from "postcss";
import plugin, { type Options } from "../src/index.ts";

function run(css: string, options: Options = {}): string {
  const result = postcss([plugin({ prefix: "X_", ...options })]).process(css, {
    from: "a.css",
  });
  expect(result.warnings()).toEqual([]);
  return result.css;
}

describe("names marked with local--", () => {
  test.each([
    ["animation: local--a 1s, local--b 2s", "animation: X_a 1s, X_b 2s"],
    ["animation: 1s local--a,2s local--b", "animation: 1s X_a,2s X_b"],
    ["animation: other 1s, local--b 2s", "animation: other 1s, X_b 2s"],
    ["animation-name: local--a, local--b", "animation-name: X_a, X_b"],
    ["animation-name: other, local--b", "animation-name: other, X_b"],
    ["animation: 1s step-end local--a", "animation: 1s step-end X_a"],
    ["animation: 1s steps(4, end) local--a", "animation: 1s steps(4, end) X_a"],
    ["animation: local--both-in 1s both", "animation: X_both-in 1s both"],
    ["animation: local--a\n 1s", "animation: X_a\n 1s"],
    ["animation: 1s\tlocal--a\tlinear", "animation: 1s\tX_a\tlinear"],
    ["animation: var(--time) local--a", "animation: var(--time) X_a"],
    ["animation: auto linear both local--a", "animation: auto linear both X_a"],
    ["animation: local--a 1s !important", "animation: X_a 1s !important"],
    ['animation-name: "local--a"', 'animation-name: "X_a"'],
  ])("%j", (input, output) => {
    expect(run(`a { ${input} }`)).toBe(`a { ${output} }`);
  });
});

describe("local by default", () => {
  test.each([
    ["a", "1s step-end a", "1s step-end X_a"],
    ["a", "steps(4, end) 1s a", "steps(4, end) 1s X_a"],
    ["a", "linear(0, 0.5 50%, 1) 1s a", "linear(0, 0.5 50%, 1) 1s X_a"],
    ["a", "calc(1s * 2) a", "calc(1s * 2) X_a"],
    ["a", "var(--time) a", "var(--time) X_a"],
    ["a", "3 1s a", "3 1s X_a"],
    ["a", "1s 2.5 a", "1s 2.5 X_a"],
    ["a", "-.5s 1S a", "-.5s 1S X_a"],
    ["a", "1s LINEAR Infinite a", "1s LINEAR Infinite X_a"],
    ["a", "1s ease a", "1s ease X_a"],
    ["a", "none, a 1s", "none, X_a 1s"],
    ["a", "auto linear a", "auto linear X_a"],
    ["a", "AUTO 1s a", "AUTO 1s X_a"],
    ["a", "-1s auto a", "-1s auto X_a"],
    ["a", "auto a, auto a", "auto X_a, auto X_a"],
    ["auto", "1s auto", "1s X_auto"],
    ["auto", "auto auto", "auto X_auto"],
    ["reverse-spin", "reverse-spin 1s", "X_reverse-spin 1s"],
    ["linear-wipe", "linear-wipe 1s linear", "X_linear-wipe 1s linear"],
    ["none-shall-pass", "none-shall-pass 1s", "X_none-shall-pass 1s"],
    ["pulse2s", "pulse2s 1s", "X_pulse2s 1s"],
    ["ease", "ease 1s ease", "ease 1s X_ease"],
    ["linear", "1s steps(2) linear", "1s steps(2) X_linear"],
    ["infinite", "1s 2 infinite", "1s 2 X_infinite"],
    ["a\\:b", "a\\:b 1s", "X_a\\:b 1s"],
    ["\\31 a", "\\31 a 1s", "X_\\31 a 1s"],
    ["\\31", "\\31  1s", "X_\\31  1s"],
    ['"a b"', '"a b" 1s', '"X_a b" 1s'],
    ["'a'", "'a' 1s", "'X_a' 1s"],
  ])("@keyframes %s with animation: %j", (name, input, output) => {
    const renamed = name.replace(/^["']?/, "$&X_");
    expect(
      run(`@keyframes ${name} {} a { animation: ${input} }`, {
        defaultScope: "local",
      }),
    ).toBe(`@keyframes ${renamed} {} a { animation: ${output} }`);
  });

  test.each([
    ...[
      "none",
      "inherit",
      "initial",
      "unset",
      "revert",
      "revert-layer",
      "INHERIT",
    ],
    ...["var(--x)", "var(--x, 1s)"],
  ])("leaves %s alone", (value) => {
    const css = `a { animation: ${value}; animation-name: ${value} }`;
    expect(run(css, { defaultScope: "local" })).toBe(css);
  });

  test("leaves a shorthand without a name alone", () => {
    const css = "a { animation: 1s; animation: 1s ease none }";
    expect(run(css, { defaultScope: "local" })).toBe(css);
  });

  test("only renames animations defined in the same file", () => {
    expect(
      run(
        "@keyframes a {} a { animation: a 1s, shared 2s; animation-name: shared, a }",
        { defaultScope: "local" },
      ),
    ).toBe(
      "@keyframes X_a {} a { animation: X_a 1s, shared 2s; animation-name: shared, X_a }",
    );
  });

  test("finds the definition after its use, and in nested rules", () => {
    expect(
      run("a { animation: a 1s } @media print { @keyframes a {} }", {
        defaultScope: "local",
      }),
    ).toBe("a { animation: X_a 1s } @media print { @keyframes X_a {} }");
  });

  test("doesn't count a global definition", () => {
    expect(
      run("@keyframes global--a {} a { animation: a 1s, global--a 1s }", {
        defaultScope: "local",
      }),
    ).toBe("@keyframes a {} a { animation: a 1s, a 1s }");
  });

  test.each([
    ["local--a", "a", "X_a", "X_a"],
    ["a", "local--a", "X_a", "X_a"],
    ['"a"', "a", '"X_a"', "X_a"],
    ["a\\:b", '"a:b"', "X_a\\:b", '"X_a:b"'],
  ])(
    "@keyframes %s is the same as animation-name: %s",
    (name, reference, renamedName, renamedReference) => {
      expect(
        run(`@keyframes ${name} {} a { animation-name: ${reference} }`, {
          defaultScope: "local",
        }),
      ).toBe(
        `@keyframes ${renamedName} {} a { animation-name: ${renamedReference} }`,
      );
    },
  );

  test("keeps names apart when one already starts with the prefix", () => {
    expect(
      run("@keyframes X_a {} @keyframes a {} a { animation: X_a 1s, a 1s }", {
        defaultScope: "local",
      }),
    ).toBe(
      "@keyframes X_X_a {} @keyframes X_a {} a { animation: X_X_a 1s, X_a 1s }",
    );
  });

  test("allows keywords of the shorthand in animation-name", () => {
    expect(
      run("@keyframes ease {} a { animation-name: ease }", {
        defaultScope: "local",
      }),
    ).toBe("@keyframes X_ease {} a { animation-name: X_ease }");
  });
});

test.each(["-webkit-", "-moz-", "-o-", "-WEBKIT-"])(
  "renames in %s rules and properties",
  (vendor) => {
    expect(
      run(
        `@${vendor}keyframes local--a {} a { ${vendor}animation: local--a 1s; ${vendor}animation-name: local--a }`,
      ),
    ).toBe(
      `@${vendor}keyframes X_a {} a { ${vendor}animation: X_a 1s; ${vendor}animation-name: X_a }`,
    );
  },
);

test("uses the prefix as it is, even if it looks like a replacement pattern", () => {
  expect(
    run("@keyframes local--a {} a { animation: local--a 1s }", {
      prefix: "$&",
    }),
  ).toBe("@keyframes $&a {} a { animation: $&a 1s }");
});
