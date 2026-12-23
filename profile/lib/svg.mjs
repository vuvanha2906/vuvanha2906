// Shared drawing helpers: theme colours, animation loop, per-card font subset.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import subsetFont from "subset-font";

export const CYCLE = 12; // seconds: build, hold, clear

export const THEMES = {
  light: {
    card: "#F2F9FC", border: "#CFE6F0", text: "#0B1A22", sub: "#56737F",
    sq: ["#E0EFF6", "#BAE0F2", "#7CC4E8", "#2A9FD6", "#0F6E9E"],
    // Photo shades, indexed from the brightest pixel to the darkest.
    photo: ["#B5DEF2", "#93CFEC", "#6CBBE3", "#2A9FD6", "#1785BC", "#0F6E9E", "#0A4A6C"],
  },
  dark: {
    card: "#0A1216", border: "#17303B", text: "#F2F9FC", sub: "#8AA9B6",
    sq: ["#10222B", "#0C4460", "#12688F", "#2A9FD6", "#6CCBF5"],
    photo: ["#D6F1FF", "#9EDCFA", "#6CCBF5", "#2A9FD6", "#12688F", "#0E5274", "#0B3A52"],
  },
};

const require = createRequire(import.meta.url);
const fontFile = (w) =>
  require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`);
const FONTS = { 400: await readFile(fontFile(400)), 700: await readFile(fontFile(700)) };

export const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const n = (v) => Math.round(v * 100) / 100;

/** JetBrains Mono is monospaced: every glyph is 0.6em wide. */
export const textWidth = (s, size) => [...String(s)].length * size * 0.6;

export function wrap(s, size, width, maxLines = 3) {
  const max = Math.floor(width / (size * 0.6));
  const lines = [""];
  for (const word of String(s).split(/\s+/)) {
    const line = lines.at(-1);
    if (!line) lines[lines.length - 1] = word;
    else if (line.length + 1 + word.length <= max) lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, max - 3)}...`;
  }
  return lines;
}

export const rect = (x, y, w, h, fill, extra = "") =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(w, h) * 0.18)}" fill="${fill}"${extra}/>`;

/** Wraps markup in an animated group. The resting state is always the finished drawing. */
export const anim = (cls, delay, inner) =>
  `<g class="${cls}" style="animation-delay:${n(delay)}s">${inner}</g>`;

const BASE_CSS = `
.pop,.flip,.drop,.fade{animation:${CYCLE}s infinite backwards;transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}.flip{animation-name:flip}.drop{animation-name:drop}.fade{animation-name:fade}
@keyframes pop{0%{opacity:0;transform:scale(0)}4%{opacity:1;transform:scale(1.15)}6%,88%{opacity:1;transform:scale(1)}93%,100%{opacity:0;transform:scale(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}6%,88%{opacity:1;transform:scaleX(1)}93%,100%{opacity:0;transform:scaleX(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-60px)}5%{opacity:1;transform:translateY(3px)}7%,88%{opacity:1;transform:translateY(0)}93%,100%{opacity:0;transform:translateY(0)}}
@keyframes fade{0%{opacity:0}6%,88%{opacity:1}93%,100%{opacity:0}}`;

/**
 * Builds one card. `draw(t, text)` returns { body, css?, defs? }; `text()` draws a string
 * and records its letters so the embedded font only holds what the card uses.
 */
export async function card({ width, height, theme, label, sample = false, draw }) {
  const t = THEMES[theme];
  const used = { 400: new Set(), 700: new Set() };
  const text = (x, y, s, { size = 16, weight = 400, fill = t.text, anchor = "start", extra = "" } = {}) => {
    for (const ch of String(s)) used[weight].add(ch);
    return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" xml:space="preserve"${extra}>${esc(s)}</text>`;
  };

  let { body, css = "", defs = "" } = await draw(t, text);
  if (sample) body += text(width - 16, 22, "Sample data", { size: 13, fill: t.sub, anchor: "end" });

  let fonts = "";
  for (const weight of [400, 700]) {
    if (!used[weight].size) continue;
    const woff2 = await subsetFont(FONTS[weight], [...used[weight]].sort().join(""), { targetFormat: "woff2" });
    fonts += `@font-face{font-family:JBM;font-weight:${weight};src:url(data:font/woff2;base64,${woff2.toString("base64")}) format("woff2")}`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>${fonts}text{font-family:JBM,monospace}${BASE_CSS}${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<defs>${defs}</defs>
<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${t.card}" stroke="${t.border}" stroke-width="2"/>
${body}
</svg>
`;
}
