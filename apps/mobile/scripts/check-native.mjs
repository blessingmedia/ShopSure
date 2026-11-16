import ts from "typescript";
import fs from "node:fs";
import path from "node:path";

// Catch native rendering errors that TypeScript accepts (notably stray JSX text)
// and keep browser globals/DOM elements out of the native application.
const textContainers = new Set(["Text", "Label", "Heading"]);
let failures = 0;
function check(file) {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const fail = (node, message) => {
    const { line } = source.getLineAndCharacterOfPosition(
      node.getStart(source),
    );
    process.stderr.write(`${file}:${line + 1}: ${message}\n`);
    failures++;
  };
  const textParent = (node) => {
    let parent = node.parent;
    while (parent && ts.isJsxFragment(parent)) parent = parent.parent;
    return parent && ts.isJsxElement(parent)
      ? parent.openingElement.tagName.getText(source)
      : "";
  };
  const visit = (node) => {
    if (
      ts.isJsxText(node) &&
      !textContainers.has(textParent(node)) &&
      (node.text.trim() || (!/[\r\n]/.test(node.text) && node.text.length))
    )
      fail(node, "Text must be inside a native Text, Label or Heading.");
    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      ts.isStringLiteral(node.expression) &&
      node.expression.text &&
      !textContainers.has(textParent(node))
    )
      fail(node, "Literal JSX text must be inside a native text component.");
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      /^[a-z]/.test(node.tagName.getText(source))
    )
      fail(node, "DOM elements cannot render in React Native.");
    if (
      ts.isIdentifier(node) &&
      ["window", "document", "localStorage", "sessionStorage"].includes(
        node.text,
      ) &&
      !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node)
    )
      fail(node, "Use a native platform adapter instead of a browser global.");
    ts.forEachChild(node, visit);
  };
  visit(source);
}
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.tsx?$/.test(file)) check(file);
  }
}
walk("app");
walk("src");
if (failures) process.exitCode = 1;
else process.stdout.write("Native text, platform and element checks passed.\n");
