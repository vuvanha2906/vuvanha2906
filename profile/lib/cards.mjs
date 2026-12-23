// One function per card. Each returns the SVG text for one theme.
import { createHash } from "node:crypto";
import * as icons from "simple-icons";
import { CYCLE, anim, card, esc, n, rect, textWidth, wrap } from "./svg.mjs";
import { languageShares, random, streaks } from "./data.mjs";
import { LINE_ICONS, pixelText } from "./glyphs.mjs";

const FULL = 1280;
const HALF = 630;

/** A simple-icons logo by slug, or a line icon when there is none. */
function logo(slug, x, y, size, color) {
  const brand = icons[`si${slug.charAt(0).toUpperCase()}${slug.slice(1)}`];
  const at = `transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24)})"`;
  if (brand) return `<path ${at} d="${brand.path}" fill="${color}"/>`;
  return `<path ${at} d="${LINE_ICONS[slug] ?? LINE_ICONS.fallback}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function header({ theme, config, grid, data }) {
  const label = `${config.name}, ${config.role}, ${config.location}. Portrait of Mun the cat drawn in squares.`;
  return card({
    width: FULL, height: 420, theme, label, sample: data.sample,
    draw(t, text) {
      let body = "";
      // Photo: the build ripples diagonally.
      grid.forEach((shade, i) => {
        if (shade < 0) return;
        const col = i % 40;
        const row = Math.floor(i / 40);
        body += anim("pop", (col + row) * 0.02, rect(40 + col * 9, 30 + row * 9, 8, 8, t.photo[shade]));
      });

      const { cells, width } = pixelText(config.name);
      const cols = Math.max(50, width + 2);
      const rows = 13;
      const pitch = Math.min(16, 800 / cols);
      const x0 = 440;
      const y0 = 70;
      const size = pitch - 2;
      const offset = Math.floor((cols - width) / 2);
      const at = (col, row) => [x0 + col * pitch, y0 + row * pitch];
      const rnd = random(11);

      // Resting grid is empty; a random contribution graph covers it until the name lights up.
      let noise = "";
      for (let col = 0; col < cols; col++)
        for (let row = 0; row < rows; row++) {
          body += rect(...at(col, row), size, size, t.sq[0]);
          const level = Math.floor(rnd() * 4);
          if (level) noise += `<g class="noise" style="animation-delay:${n(col * 0.05)}s">${rect(...at(col, row), size, size, t.sq[level])}</g>`;
        }
      body += noise;

      let name = "";
      let clip = "";
      for (const { col, row } of cells) {
        const [x, y] = at(col + offset, row + 3);
        name += anim("lit", col * 0.05 + row * 0.01, rect(x, y, size, size, t.sq[3]));
        clip += rect(x, y, size, size, "#000");
      }
      body += name;
      body += `<g clip-path="url(#name)"><rect class="sweep" x="${x0 - 160}" y="${y0}" width="140" height="${rows * pitch}" fill="url(#light)" opacity="0"/></g>`;

      body += anim("fade", 2.2, text(x0, 330, config.role, { size: Math.min(30, 800 / (config.role.length * 0.6)), weight: 700 }));
      body += anim("fade", 2.6, text(x0, 372, config.location, { size: 20, fill: t.sub }));

      return {
        body,
        defs: `<clipPath id="name">${clip}</clipPath><linearGradient id="light"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`,
        css: `.noise{opacity:0;animation:noise ${CYCLE}s infinite backwards}
@keyframes noise{0%,8%{opacity:1}14%,92%{opacity:0}100%{opacity:1}}
.lit{animation:lit ${CYCLE}s infinite backwards}
@keyframes lit{0%,8%{opacity:0}14%,90%{opacity:1}96%,100%{opacity:0}}
.sweep{animation:sweep ${CYCLE}s infinite linear}
@keyframes sweep{0%,35%{opacity:1;transform:translateX(0)}55%{opacity:1;transform:translateX(960px)}56%,100%{opacity:0;transform:translateX(960px)}}`,
      };
    },
  });
}

export function about({ theme, config }) {
  const commits = config.about;
  const height = 100 + commits.length * 56;
  return card({
    width: FULL, height, theme,
    label: `About: ${commits.map((c) => `${c.message} (${c.date})`).join("; ")}`,
    draw(t, text) {
      let body = text(40, 52, "$ git log --graph --oneline", { size: 18, fill: t.sub });
      const top = 100;
      const length = (commits.length - 1) * 56;
      body += `<line class="branch" x1="52" y1="${top - 6}" x2="52" y2="${top - 6 + length}" stroke="${t.sq[3]}" stroke-width="3" stroke-dasharray="${length}"/>`;
      commits.forEach((c, i) => {
        const y = top + i * 56;
        const hash = createHash("sha1").update(c.message).digest("hex").slice(0, 7);
        let row = rect(43, y - 15, 18, 18, i ? t.card : t.sq[3], ` stroke="${t.sq[3]}" stroke-width="3"`);
        row += text(88, y, hash, { size: 18, fill: t.sq[3], weight: 700 });
        let x = 180;
        if (!i) {
          row += rect(x, y - 19, 168, 26, t.sq[1]) + text(x + 84, y, "(HEAD -> main)", { size: 15, weight: 700, anchor: "middle" });
          x += 184;
        }
        row += text(x, y, c.message, { size: 18 });
        row += text(FULL - 40, y, c.date, { size: 16, fill: t.sub, anchor: "end" });
        body += anim("fade", i * 0.55, row);
      });
      return {
        body,
        css: `.branch{animation:branch ${CYCLE}s infinite linear}
@keyframes branch{0%{stroke-dashoffset:${length};opacity:1}16%,88%{stroke-dashoffset:0;opacity:1}93%,100%{stroke-dashoffset:0;opacity:0}}`,
      };
    },
  });
}

export function stack({ theme, config }) {
  const tools = config.stack.slice(0, 16);
  const rows = Math.ceil(tools.length / 8);
  return card({
    width: FULL, height: 80 + rows * 136, theme, label: `Stack: ${tools.map((x) => x.name).join(", ")}`,
    draw(t, text) {
      let body = text(40, 52, "$ ls stack/", { size: 18, fill: t.sub });
      tools.forEach((tool, i) => {
        const x = 40 + (i % 8) * 152;
        const y = 76 + Math.floor(i / 8) * 136;
        const tile =
          rect(x, y, 136, 120, t.card, ` stroke="${t.border}" stroke-width="2"`) +
          logo(tool.icon, x + 46, y + 22, 44, t.sq[3]) +
          text(x + 68, y + 100, tool.name, { size: 15, anchor: "middle" });
        body += anim("flip", i * 0.12, tile);
      });
      return { body };
    },
  });
}

export function stats({ theme, data }) {
  const items = [
    ["Commits/yr", data.commits], ["PRs", data.pullRequests], ["Issues", data.issues],
    ["Stars", data.stars], ["Repos", data.repos],
  ];
  const max = Math.max(1, ...items.map(([, v]) => v));
  return card({
    width: HALF, height: 400, theme, sample: data.sample,
    label: `GitHub stats: ${items.map(([k, v]) => `${k} ${v}`).join(", ")}`,
    draw(t, text) {
      let body = text(32, 46, "Stats", { size: 22, weight: 700 });
      items.forEach(([name, value], i) => {
        const x = 59 + i * 112;
        const blocks = value ? Math.max(1, Math.round((Math.log10(value + 1) / Math.log10(max + 1)) * 9)) : 0;
        body += rect(x, 340, 64, 6, t.sq[0]);
        for (let b = 0; b < blocks; b++)
          body += anim("drop", i * 0.25 + b * 0.12, rect(x, 312 - b * 26, 64, 24, t.sq[b < 3 ? 2 : b < 6 ? 3 : 4]));
        body += anim("fade", i * 0.25 + blocks * 0.12, text(x + 32, 326 - blocks * 26, value.toLocaleString("en-US"), { size: 22, weight: 700, anchor: "middle" }));
        body += text(x + 32, 374, name, { size: 14, fill: t.sub, anchor: "middle" });
      });
      return { body };
    },
  });
}

export function languages({ theme, data }) {
  const shares = languageShares(data.languages);
  return card({
    width: HALF, height: 400, theme, sample: data.sample,
    label: `Languages: ${shares.map((s) => `${s.name} ${s.percent}%`).join(", ") || "none yet"}`,
    draw(t, text) {
      const colors = [t.sq[3], t.sq[4], t.sq[2], t.sq[1], t.sub, t.border];
      const owners = shares.flatMap((s, i) => Array(s.percent).fill(i));
      let body = text(32, 46, "Languages", { size: 22, weight: 700 });
      for (let i = 0; i < 100; i++) {
        const x = 32 + (i % 10) * 29;
        const y = 80 + Math.floor(i / 10) * 29;
        body += rect(x, y, 26, 26, t.sq[0]);
        if (i < owners.length) body += anim("pop", i * 0.03, rect(x, y, 26, 26, colors[owners[i]]));
      }
      shares.forEach((s, i) => {
        const y = 112 + i * 40;
        body += anim(
          "fade", 0.3 + i * 0.25,
          rect(348, y - 15, 18, 18, colors[i]) + text(376, y, s.name.slice(0, 15), { size: 16 }) +
            text(HALF - 28, y, `${s.percent}%`, { size: 16, fill: t.sub, anchor: "end" }),
        );
      });
      if (!shares.length) body += text(348, 112, "No code yet", { fill: t.sub });
      return { body };
    },
  });
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (iso) => `${Number(iso.slice(8))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const span = (range) => (range ? `${day(range[0])} - ${day(range[1])}` : "no active days");

export function streak({ theme, data }) {
  const { days, longest, current } = streaks(data.weeks);
  return card({
    width: FULL, height: 340, theme, sample: data.sample,
    label: `Contributions: ${data.total} in the last year, current streak ${current.length} days, longest ${longest.length} days.`,
    draw(t, text) {
      let body = text(40, 52, "Contribution streak", { size: 22, weight: 700 });
      const step = Math.min(0.18, 5 / Math.max(1, longest.length));
      let index = 0;
      let month = "";
      let lastLabel = -4;
      let run = "";
      data.weeks.slice(-53).forEach((week, w) => {
        const x = 40 + w * 16;
        const m = week[0].date.slice(5, 7);
        if (m !== month && w - lastLabel > 2) {
          body += text(x, 104, MONTHS[Number(m) - 1], { size: 13, fill: t.sub });
          lastLabel = w;
        }
        month = m;
        // The first week can be partial: place days by weekday.
        for (const d of week) {
          const y = 116 + new Date(`${d.date}T00:00:00Z`).getUTCDay() * 16;
          body += anim("pop", w * 0.035, rect(x, y, 13, 13, t.sq[d.level]));
          index = days.indexOf(d);
          if (longest.length && index >= longest.from && index <= longest.to)
            run += anim("run", 2.6 + (index - longest.from) * step, rect(x, y, 13, 13, t.sq[4], ` stroke="${t.text}" stroke-width="1.5"`));
        }
      });
      body += run;
      body += text(40, 268, "Less", { size: 13, fill: t.sub });
      t.sq.forEach((c, i) => (body += rect(84 + i * 18, 256, 14, 14, c)));
      body += text(180, 268, "More", { size: 13, fill: t.sub });

      const side = [
        [data.total.toLocaleString("en-US"), "contributions", "in the last year"],
        [`${current.length} days`, "current streak", span(current.range)],
        [`${longest.length} days`, "longest streak", span(longest.range)],
      ];
      side.forEach(([value, name, note], i) => {
        const y = 76 + i * 86;
        body += anim(
          "fade", 1 + i * 0.4,
          text(936, y, value, { size: 30, weight: 700, fill: t.sq[3] }) +
            text(936, y + 22, name, { size: 15 }) + text(936, y + 41, note, { size: 13, fill: t.sub }),
        );
      });
      return {
        body,
        css: `.run{animation:run ${CYCLE}s infinite backwards}
@keyframes run{0%{opacity:0}2%,90%{opacity:1}96%,100%{opacity:0}}`,
      };
    },
  });
}

export function projectsHeading({ theme }) {
  return card({
    width: FULL, height: 96, theme, label: "Projects",
    draw(t, text) {
      let body = "";
      [1, 2, 3, 4].forEach((level, i) => (body += anim("pop", i * 0.15, rect(40 + i * 30, 37, 22, 22, t.sq[level]))));
      body += anim("fade", 0.6, text(172, 57, "Projects", { size: 28, weight: 700 }));
      return { body };
    },
  });
}

export function project({ theme, item }) {
  return card({
    width: HALF, height: 230, theme, label: `${item.name}: ${item.description}`,
    draw(t, text) {
      let body = "";
      for (let i = 0; i < 4; i++) body += anim("pop", i * 0.1, rect(32 + i * 18, 26, 14, 14, t.sq[i + 1]));
      body += anim("fade", 0.3, text(32, 82, item.name, { size: 26, weight: 700 }));
      wrap(item.description, 17, HALF - 64).forEach((line, i) => (body += anim("fade", 0.6 + i * 0.2, text(32, 116 + i * 26, line, { size: 17, fill: t.sub }))));

      body += anim("fade", 1.3, rect(32, 189, 15, 15, t.sq[3]) + text(56, 202, item.language, { size: 15 }));
      let x = 80 + textWidth(item.language, 15);
      item.tags.forEach((tag, i) => {
        const w = textWidth(tag, 14) + 22;
        body += anim("pop", 1.5 + i * 0.15, rect(x, 182, w, 28, t.sq[0]) + text(x + w / 2, 201, tag, { size: 14, anchor: "middle" }));
        x += w + 10;
      });
      return { body };
    },
  });
}

export function link({ theme, item }) {
  return card({
    width: 300, height: 90, theme, label: item.label,
    draw(t, text) {
      const width = 42 + textWidth(item.label, 22);
      const x = (300 - width) / 2;
      let body = anim("pop", 0.1, logo(item.icon, x, 31, 28, t.sq[3]));
      body += anim("fade", 0.4, text(x + 42, 53, item.label, { size: 22, weight: 700 }));
      for (let i = 0; i < 17; i++) body += anim("pop", 0.6 + i * 0.05, rect(25 + i * 15, 70, 10, 6, t.sq[1 + (i % 4)]));
      return { body };
    },
  });
}

export function footer({ theme }) {
  return card({
    width: FULL, height: 150, theme, label: "git push origin main: Everything up-to-date",
    draw(t, text) {
      let body = anim("fade", 0, text(40, 48, "$ git push origin main", { size: 20, weight: 700 }));
      for (let i = 0; i < 60; i++) {
        body += rect(40 + i * 20, 68, 16, 24, t.sq[0]);
        body += anim("pop", 0.6 + i * 0.05, rect(40 + i * 20, 68, 16, 24, t.sq[i > 54 ? 4 : 3]));
      }
      body += anim("fade", 4, text(40, 126, "Everything up-to-date", { size: 18, fill: t.sub }));
      return { body };
    },
  });
}

export { esc };
