// Renders the intro video with an installed Chrome. No ffmpeg or npm packages.
//   node video/source/render.mjs              writes video/intro.<lang>.mp4 and poster.<lang>.jpg
//   node video/source/render.mjs 2,9 /tmp/x   writes only still frames at those seconds
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const [stills = "", out = dirname(here)] = process.argv.slice(2);
const chrome = process.env.CHROME ?? "google-chrome";
const types = { ".html": "text/html", ".js": "text/javascript" };

function render(lang) {
  return new Promise((resolve, reject) => {
    let browser, profile;
    const finish = (error) => {
      clearTimeout(timer);
      server.close();
      browser?.once("exit", () => rm(profile, { recursive: true, force: true, maxRetries: 5 }).then(() => (error ? reject(error) : resolve())));
      browser?.kill();
    };
    const timer = setTimeout(() => finish(new Error(`${lang}: timed out`)), 180_000);
    const server = createServer(async (req, res) => {
      const name = basename(new URL(req.url, "http://x").pathname);
      if (req.method === "POST") {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        if (name === "error") { res.end(); return finish(new Error(`${lang}: ${body}`)); }
        if (name !== "done") { await writeFile(join(out, name), body); console.log(join(out, name), body.length); }
        res.end();
        if (name === "done") finish();
        return;
      }
      try {
        const file = await readFile(join(here, name));
        res.setHeader("content-type", types[name.slice(name.lastIndexOf("."))] ?? "application/octet-stream");
        res.end(file);
      } catch { res.writeHead(404).end(); }
    });
    server.listen(0, "127.0.0.1", async () => {
      profile = await mkdtemp(join(tmpdir(), "rswa-video-"));
      browser = spawn(chrome, ["--headless=new", `--user-data-dir=${profile}`, "--no-first-run", "--disable-extensions",
        "--disable-background-networking", `http://127.0.0.1:${server.address().port}/render.html?lang=${lang}&stills=${stills}`], { stdio: "ignore" });
      browser.once("error", finish);
    });
  });
}

await Promise.all(["en", "ko"].map(render));
