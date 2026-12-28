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

test("keeps files apart when another plugin has combined them", () => {
  const root = postcss.parse("a { animation: b, c }", { from: "a.css" });
  for (const name of ["b", "c"]) {
    const css = `@keyframes a {} @keyframes ${name} {} a { animation: a }`;
    root.append(postcss.parse(css, { from: `${name}.css` }));
  }
  // Made by a plugin, so it belongs to the main file.
  root.append(postcss.parse("@keyframes c {}"));

  const { css } = postcss([
    plugin({
      defaultScope: "local",
      generateHashedPrefix: (filename = "") => `${basename(filename, ".css")}_`,
    }),
  ]).process(root, { from: "a.css" });

  expect(css.replace(/\} ?@/g, "}\n@")).toBe(
    `a { animation: b, a_c }
@keyframes b_a {}
@keyframes b_b {} a { animation: b_a }
@keyframes c_a {}
@keyframes c_c {} a { animation: c_a }
@keyframes a_c {}`,
  );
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
