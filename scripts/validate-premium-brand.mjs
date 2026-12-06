import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { parse } from "@babel/parser";

const read = (file) => readFileSync(file, "utf8");
const tokens = JSON.parse(read("design/hirefit-rebrand/03_Design_Tokens.json"));
const css = read("src/styles/hirefit-premium.css");
for (const [name, hex] of Object.entries(tokens.colors)) {
  assert(css.includes("--hf-" + name + ": " + hex + ";"), name);
}
const luminance = (hex) => {
  const rgb = hex.slice(1).match(/../g).map((v) => parseInt(v, 16) / 255);
  const linear = rgb.map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
};
const contrast = (a, b) => {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + .05) / (values[1] + .05);
};
for (const surface of ["#0B0D10", "#131E2D"]) {
  for (const text of ["#F4F1EB", "#B5B9C1", "#A5ABB4"]) assert(contrast(text, surface) >= 4.5);
  assert(contrast("#CDBB98", surface) >= 3);
}
assert(contrast("#0B0D10", "#CDBB98") >= 4.5);
const gold = read("public/brand/phoenix-gold.svg");
const geometry = gold.match(/d="([^"]+)"/)[1];
for (const file of ["phoenix-ivory.svg", "phoenix-dark.svg", "hirefit-horizontal.svg", "app-icon.svg"]) {
  const svg = read("public/brand/" + file);
  assert(svg.includes(geometry), "All identities must retain the same traced Phoenix");
  assert(!/<script|<image|foreignObject|https?:\/\/(?!www.w3.org)/i.test(svg));
}
assert.equal((geometry.match(/M/g) || []).length, 7);
// Verify the deterministic exports exist, are correctly sized RGBA PNGs, and are not empty.
for (const [name, size] of [
  ["phoenix-gold", 1024], ["phoenix-ivory", 1024], ["phoenix-dark", 1024],
  ["phoenix-16", 16], ["phoenix-32", 32], ["phoenix-180", 180],
]) {
  const png = readFileSync("public/brand/" + name + ".png");
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), size);
  assert.equal(png.readUInt32BE(20), size);
  assert.equal(png[25], 6, "Export must retain an alpha channel");
  assert(png.length > 200);
}

// Score hydration is business logic inside App.jsx: compare its actual parsed AST.
const before = execFileSync("git", ["show", "HEAD:src/App.jsx"], { encoding: "utf8", maxBuffer: 4e6 });
const after = read("src/App.jsx");
const findScore = (source) => parse(source, { sourceType: "module", plugins: ["jsx"] })
  .program.body.find((node) => node.type === "FunctionDeclaration" && node.id.name === "getNavCareerScore");
const clean = (value) => {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !["start", "end", "loc", "extra", "leadingComments", "trailingComments"].includes(key))
    .map(([key, item]) => [key, clean(item)]));
  return value;
};
assert(findScore(before));
assert.deepEqual(clean(findScore(after)), clean(findScore(before)), "Score calculation changed");
const changedBackend = execFileSync("git", ["diff", "--name-only", "--", "lib", "api", "server", "supabase/migrations"], { encoding: "utf8" });
assert.equal(changedBackend.trim(), "", "Brand changes must not touch backend/schema");
assert(css.includes("prefers-reduced-motion"));
assert(after.includes('src="/brand/phoenix-gold.svg"'));
assert(before.includes('VITE_HERO_VIDEO_URL') && after.includes('VITE_HERO_VIDEO_URL'));
process.stdout.write("PASS: approved palette, AA text/CTA contrast pairs, shared Phoenix geometry, score AST parity, unchanged backend/schema and reduced-motion support. Not a full accessibility audit.\n");
