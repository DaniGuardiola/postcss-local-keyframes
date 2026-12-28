import { expect, test } from "bun:test";
import { basename, resolve } from "node:path";
import postcss from "postcss";
import plugin from "../src/index.ts";

test("keeps files apart when one plugin instance handles several at once", async () => {
  const wait = { postcssPlugin: "wait", Once: () => Bun.sleep(1) };
  const processor = postcss([plugin(), wait]);
  const files = ["top: 0", "top: 1px"].map(
    (start) =>
      `@keyframes local--a { from { ${start} } } a { animation: local--a 1s }`,
  );

  const results = await Promise.all(
    files.map((css) => processor.process(css, { from: "a.css" })),
  );

  expect(results.map(({ css }) => css)).toEqual(
    files.map((css) =>
      css.replaceAll("local--", plugin.generateHashedPrefix("a.css", css)),
    ),
  );
});

test("hashes the CSS of a root that doesn't come from a file", () => {
  const root = postcss.root();
  root.append(
    postcss.atRule({ name: "keyframes", params: "local--a", nodes: [] }),
  );
  const prefix = plugin.generateHashedPrefix(undefined, root.toString());

  const { css } = postcss([plugin()]).process(root, { from: undefined });

  expect(css).toBe(`@keyframes ${prefix}a {}`);
});

function getNames(css: string): string[] {
  return css.match(/@keyframes \S+|animation: [^}]*\w/g) ?? [];
}

/** Combines files as postcss-import does, and returns the names in the output. */
function combine(files: [from: string | undefined, css: string][]): string[] {
  const root = postcss.root();
  for (const [from, css] of files) root.append(postcss.parse(css, { from }));
  root.source = root.first!.source!; // The first one is the main file.
  const { css } = postcss([
    plugin({
      defaultScope: "local",
      generateHashedPrefix: (filename = "") => `${basename(filename, ".css")}_`,
    }),
  ]).process(root, { from: "a.css" });
  return getNames(css);
}

test("keeps files apart when another plugin has combined them", () => {
  expect(
    combine([
      ["a.css", "@keyframes x {} a { animation: x, local--x }"],
      ["b.css", "@keyframes x {} b { animation: x, local--x }"],
      ["c.css", "@keyframes local--x {} c { animation: x, local--x }"],
    ]),
  ).toEqual([
    "@keyframes a_x",
    "animation: a_x, a_x",
    "@keyframes b_x",
    "animation: b_x, b_x",
    "@keyframes c_x",
    "animation: c_x, c_x",
  ]);
});

test("finds animations defined in another of the combined files", () => {
  expect(
    combine([
      ["a.css", "@keyframes x {} a { animation: y, local--y, z, local--z }"],
      ["b.css", "@keyframes y {} b { animation: x, local--x, z, local--z }"],
    ]),
  ).toEqual([
    "@keyframes a_x",
    "animation: b_y, b_y, z, a_z",
    "@keyframes b_y",
    "animation: a_x, a_x, z, b_z",
  ]);
});

test("uses the last definition if several other files have one", () => {
  expect(
    combine([
      ["a.css", "a { animation: x }"],
      ["b.css", "@keyframes x {}"],
      ["c.css", "@keyframes x {}"],
    ]),
  ).toEqual(["animation: c_x", "@keyframes b_x", "@keyframes c_x"]);
});

test("prefers a global animation to a local one of another file", () => {
  expect(
    combine([
      ["a.css", "@keyframes global--x {}"],
      ["b.css", "@keyframes x {} b { animation: x }"],
      ["c.css", "c { animation: x, local--x }"],
    ]),
  ).toEqual([
    "@keyframes x",
    "@keyframes b_x",
    "animation: b_x",
    "animation: x, b_x",
  ]);
});

test("counts CSS without a file name as part of the main file", () => {
  expect(
    combine([
      ["a.css", "a { animation: x }"],
      [undefined, "@keyframes x {}"],
      ["b.css", "@keyframes x {}"],
    ]),
  ).toEqual(["animation: a_x", "@keyframes a_x", "@keyframes b_x"]);
});

test("gives a file one prefix, also if another plugin adds CSS to it", () => {
  const css = "@keyframes local--x {} a { animation: local--x }";
  const root = postcss.parse(css, { from: "a.css" });
  root.prepend(postcss.parse("b { animation: local--x }", { from: "a.css" }));
  const prefix = plugin.generateHashedPrefix("a.css", css);

  const result = postcss([plugin()]).process(root, { from: "a.css" });

  expect(getNames(result.css)).toEqual([
    `animation: ${prefix}x`,
    `@keyframes ${prefix}x`,
    `animation: ${prefix}x`,
  ]);
});

test("gives generateHashedPrefix the file name only if there is one", () => {
  const filenames: (string | undefined)[] = [];
  const processor = postcss([
    plugin({
      generateHashedPrefix(filename) {
        filenames.push(filename);
        return "X_";
      },
    }),
  ]);

  for (const from of ["/a.css", undefined]) {
    void processor.process("@keyframes local--a {}", { from }).css;
  }

  expect(filenames).toEqual([resolve("/a.css"), undefined]);
});

test("renames what other plugins write, even if they come later", () => {
  const variables = {
    postcssPlugin: "variables",
    Declaration(decl: postcss.Declaration) {
      decl.value = decl.value.replace("$name", "local--a");
    },
  };

  const { css } = postcss([plugin({ prefix: "X_" }), variables]).process(
    "@keyframes local--a {} a { animation: $name 1s }",
    { from: "a.css" },
  );

  expect(css).toBe("@keyframes X_a {} a { animation: X_a 1s }");
});
