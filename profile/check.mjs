// Validates every card: parses as XML (librsvg), no scripts or outside files, README images exist.
import { access, readFile, readdir } from "node:fs/promises";
import sharp from "sharp";

const here = new URL("./", import.meta.url);
const out = new URL("cards/", here);
const problems = [];
let bytes = 0;

const files = (await readdir(out)).filter((f) => f.endsWith(".svg"));
for (const file of files) {
  const buffer = await readFile(new URL(file, out));
  const svg = buffer.toString("utf8");
  bytes += buffer.length;
  try {
    await sharp(buffer).png().toBuffer();
  } catch (error) {
    problems.push(`${file}: invalid SVG: ${error.message}`);
  }
  if (/<script|<foreignObject|\son\w+=|:hover/i.test(svg)) problems.push(`${file}: script, event handler or hover`);
  if (/(href=|url\()["']?https?:/i.test(svg)) problems.push(`${file}: outside file reference`);
  if (/NaN|undefined/.test(svg.replace(/base64,[^)]+/g, ""))) problems.push(`${file}: NaN or undefined in output`);
}

const readme = await readFile(new URL("../README.md", here), "utf8");
for (const [, path] of readme.matchAll(/(?:src|srcset)="([^"]+)"/g))
  await access(new URL(`../${path}`, here)).catch(() => problems.push(`README: missing ${path}`));
for (const [tag] of readme.matchAll(/<img [^>]*>/g)) if (!/alt="[^"]+"/.test(tag)) problems.push(`README: no alt: ${tag}`);

if (!files.length) problems.push("no cards rendered");
console.log(problems.length ? problems.join("\n") : `OK: ${files.length} cards, ${(bytes / 1024).toFixed(0)} KB in total.`);
process.exitCode = problems.length ? 1 : 0;
