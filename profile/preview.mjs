// Local preview of README.md in light and dark at GitHub's README width.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const port = Number(process.env.PORT ?? 4178);

async function page(theme) {
  const readme = await readFile(new URL("README.md", root), "utf8");
  const body = readme.replace(
    /<picture><source[^>]*srcset="([^"]+)"><img src="([^"]+)"([^>]*)><\/picture>/g,
    (_, dark, light, rest) => `<img src="/${theme === "dark" ? dark : light}"${rest}>`,
  );
  const [bg, fg, border] = theme === "dark" ? ["#0d1117", "#e6edf3", "#30363d"] : ["#ffffff", "#1f2328", "#d1d9e0"];
  const other = theme === "dark" ? "light" : "dark";
  return `<!doctype html><meta charset="utf-8"><title>Profile preview (${theme})</title>
<style>body{margin:0;background:${bg};color:${fg};font:14px system-ui}main{box-sizing:border-box;width:896px;margin:24px auto;padding:24px;border:1px solid ${border};border-radius:6px}a{color:inherit}p{margin:0 0 16px}img{max-width:100%;vertical-align:middle}nav{text-align:center;padding-top:16px}</style>
<nav>${theme} mode | <a href="/?theme=${other}">switch to ${other}</a></nav><main>${body}</main>`;
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  try {
    if (url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(await page(url.searchParams.get("theme") === "dark" ? "dark" : "light"));
    } else if (/^\/profile\/cards\/[\w-]+\.svg$/.test(url.pathname)) {
      const svg = await readFile(new URL(`.${url.pathname}`, root));
      res.writeHead(200, { "content-type": "image/svg+xml", "cache-control": "no-store" });
      res.end(svg);
    } else {
      res.writeHead(404).end();
    }
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () => console.log(`Preview: http://localhost:${port}/  (dark: http://localhost:${port}/?theme=dark)`));
