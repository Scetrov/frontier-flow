import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { build } from "vite";
import { worldSdkBrowserStubPlugin } from "../src/build/worldSdkBrowserStubPlugin";
import { TERMINAL_MANIFEST_PLACEHOLDER } from "../src/terminal/htmlStamper";

const repositoryRoot = resolve(import.meta.dir, "..");
const tempOutDir = join(repositoryRoot, ".tmp-terminal-build");
const outputHtmlPath = join(repositoryRoot, "public", "terminal-template.html");

const TERMINAL_CSS = `:root{color-scheme:dark;--bg:#1a0a0a;--panel:#2d1515;--ink:#fafae5;--muted:#c7b8b3;--accent:#ff4700;--border:#3a3a3a;--ok:#1abc9c}
*{box-sizing:border-box;border-radius:0}body{margin:0;background:var(--bg);color:var(--ink);font-family:Inter,system-ui,sans-serif;line-height:1.5}
main{width:min(94%,48rem);margin:2rem auto;display:grid;gap:1rem}
.masthead,.card{border:1px solid var(--border);background:var(--panel);padding:1.1rem 1.25rem}
.eyebrow{margin:0;color:#ff875e;font:700 .72rem monospace;text-transform:uppercase;letter-spacing:.1em}
h1{margin:.25rem 0;font:700 1.4rem monospace;text-transform:uppercase}h2{margin:0 0 .75rem;font:700 .95rem monospace;text-transform:uppercase}
.subtitle,.status{margin:.35rem 0 0;color:var(--muted);font-size:.88rem}.mono{font-family:monospace;overflow-wrap:anywhere}
.meta{margin:0;border:1px solid var(--border);background:#211111;padding:.85rem 1.1rem;display:grid;gap:.45rem}
.meta-row{display:flex;justify-content:space-between;gap:1rem;border-bottom:1px solid var(--border);padding-bottom:.35rem;font-size:.82rem}
.meta-row dt{color:var(--muted)}.meta-row dd{margin:0}
.field{display:grid;gap:.25rem;margin-bottom:.75rem}label{font:700 .72rem monospace;text-transform:uppercase;color:var(--muted)}
input{padding:.55rem .65rem;border:1px solid var(--border);background:#120808;color:var(--ink);font:400 .85rem monospace}
.btn{padding:.6rem .9rem;border:1px solid var(--accent);background:var(--accent);color:#0b0b0b;font:700 .75rem monospace;text-transform:uppercase;cursor:pointer}
.btn-secondary{background:transparent;color:var(--ink);border-color:var(--border)}.btn:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.error{border-color:#ff3b30}`;

async function main(): Promise<void> {
  rmSync(tempOutDir, { recursive: true, force: true });

  await build({
    configFile: false,
    root: repositoryRoot,
    plugins: [worldSdkBrowserStubPlugin()],
    build: {
      outDir: tempOutDir,
      emptyOutDir: true,
      minify: true,
      lib: {
        entry: join(repositoryRoot, "src/terminal/runner/main.ts"),
        formats: ["es"],
        fileName: () => "terminal-runner.js",
      },
      rollupOptions: {
        output: {
          codeSplitting: false,
        },
      },
    },
  });

  const bundledJs = readFileSync(join(tempOutDir, "terminal-runner.js"), "utf8");
  const safeJs = bundledJs.replace(/<\/script>/gi, "<\\/script>");

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Frontier Flow · Player Terminal</title>
  <style>${TERMINAL_CSS}</style>
</head>
<body>
  <main id="app" aria-live="polite"><p class="status">Loading Frontier Flow terminal…</p></main>
  <script type="application/json" id="ff-terminal-manifest">${TERMINAL_MANIFEST_PLACEHOLDER}</script>
  <script type="module">${safeJs}</script>
</body>
</html>
`;

  mkdirSync(join(repositoryRoot, "public"), { recursive: true });
  writeFileSync(outputHtmlPath, html, "utf8");
  rmSync(tempOutDir, { recursive: true, force: true });
  console.log(`Built standalone terminal template: ${outputHtmlPath} (${(html.length / 1024).toFixed(1)} kB)`);
}

await main();
