import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Platform-owned build helper. Non-PDF sites do not ship these extra assets.
// Never follow a source-tree symlink or crawl a dependency/cache directory.
function importsPdf(directory) {
  if (!existsSync(directory)) return false;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink() || ["node_modules", ".git", ".next", "dist", "out"].includes(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory() && importsPdf(path)) return true;
    if (entry.isFile() && /\.(?:[cm]?js|jsx|ts|tsx)$/.test(entry.name) && readFileSync(path, "utf8").includes("pdfjs-dist")) return true;
  }
  return false;
}
const root = process.cwd();
if (["app", "components", "lib"].some(directory => importsPdf(join(root, directory)))) {
  const packageRoot = join(root, "node_modules", "pdfjs-dist");
  const pkg = JSON.parse(readFileSync(join(packageRoot, "package.json"), "utf8"));
  if (pkg.version !== "6.3.289") throw new Error("PDF engine version differs from the approved template");
  const target = join(root, "public", "pdfjs");
  const resources = ["cmaps", "standard_fonts", "wasm", "iccs"];
  for (const name of resources) {
    const source = join(packageRoot, name);
    if (!statSync(source).isDirectory()) throw new Error(`Missing PDF engine resource directory: ${name}`);
  }
  mkdirSync(target, { recursive: true });
  cpSync(join(packageRoot, "build", "pdf.worker.min.mjs"), join(target, "pdf.worker.min.mjs"));
  cpSync(join(packageRoot, "LICENSE"), join(target, "LICENSE.txt"));
  for (const name of resources) cpSync(join(packageRoot, name), join(target, name), { recursive: true, force: true });
  writeFileSync(join(target, "engine-version.json"), JSON.stringify({ package: "pdfjs-dist", version: pkg.version, resources }));
  console.log(`PDF engine resources prepared from pdfjs-dist ${pkg.version}`);
} else {
  console.log("PDF engine resources skipped: no PDF.js imports in this site");
}

// Keep the worker, WASM runtime, and language models on the site's own origin.
// Only one of the three LSTM builds and the selected model load per conversion.
const ocr = join(root, "public", "ocr");
mkdirSync(ocr, { recursive: true });
const modules = join(root, "node_modules");
for (const file of ["worker.min.js", "worker.min.js.LICENSE.txt"]) {
  cpSync(join(modules, "tesseract.js", "dist", file), join(ocr, file));
}
cpSync(join(modules, "tesseract.js", "LICENSE.md"), join(ocr, "LICENSE.md"));
cpSync(join(modules, "tesseract.js-core", "LICENSE"), join(ocr, "LICENSE-core.txt"));
for (const variant of ["", "-simd", "-relaxedsimd"]) {
  const file = `tesseract-core${variant}-lstm.wasm.js`;
  cpSync(join(modules, "tesseract.js-core", file), join(ocr, file));
}
const languages = JSON.parse(readFileSync(join(root, "lib", "languages.json"), "utf8"));
const models = new Set(Object.values(languages).map(([, , model]) => model));
for (const model of models) {
  const file = `${model}.traineddata.gz`;
  cpSync(join(modules, "@tesseract.js-data", model, "4.0.0_best_int", file), join(ocr, file));
}
console.log(`Local OCR worker prepared with ${models.size} models`);
