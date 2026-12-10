import { validateTerminalManifest, type TerminalManifest } from "./manifest";

export const TERMINAL_MANIFEST_PLACEHOLDER = "__FRONTIER_FLOW_TERMINAL_MANIFEST__";

/**
 * Escapes JSON for safe embedding inside an HTML `<script type="application/json">`
 * tag, preventing premature script-tag breakout (`</script>` or HTML comments).
 */
export function serializeManifestForHtmlScript(manifest: TerminalManifest): string {
  const validation = validateTerminalManifest(manifest);
  if (!validation.valid) {
    throw new Error(`Refusing to stamp invalid TerminalManifest: ${validation.errors.join("; ")}`);
  }

  return JSON.stringify(manifest, null, 2)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Stamps a validated `TerminalManifest` into the pre-built standalone static
 * HTML terminal template, ready for self-hosting or Walrus Sites deployment.
 */
export function stampStandaloneTerminalHtml(templateHtml: string, manifest: TerminalManifest): string {
  if (!templateHtml.includes(TERMINAL_MANIFEST_PLACEHOLDER)) {
    throw new Error("Terminal HTML template is missing the manifest placeholder marker.");
  }

  const escapedJson = serializeManifestForHtmlScript(manifest);
  return templateHtml.replace(TERMINAL_MANIFEST_PLACEHOLDER, escapedJson);
}

/**
 * Loads the pre-built `public/terminal-template.html` in the browser and
 * stamps it with `manifest`.
 */
export async function buildStampedTerminalHtml(manifest: TerminalManifest): Promise<string> {
  const base = import.meta.env.BASE_URL;
  const url = `${base.endsWith("/") ? base : `${base}/`}terminal-template.html`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch terminal-template.html (${String(response.status)}).`);
  }
  const template = await response.text();
  return stampStandaloneTerminalHtml(template, manifest);
}

/**
 * Triggers a browser file download of a stamped standalone `index.html`.
 */
export function downloadStampedTerminalHtml(html: string, filename = "index.html"): void {
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
