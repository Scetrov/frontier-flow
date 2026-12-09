import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const REPO_ROOT = resolve(import.meta.dirname, "../..");
const INDEX_CSS_PATH = resolve(REPO_ROOT, "src/index.css");
const FONT_WOFF2_PATH = resolve(REPO_ROOT, "public/fonts/ConfiniumMono-Variable.woff2");
const FONT_LICENSE_PATH = resolve(REPO_ROOT, "public/fonts/OFL.txt");

function extractRuleBlocks(css: string): readonly { readonly header: string; readonly body: string }[] {
  const blocks: { readonly header: string; readonly body: string }[] = [];
  const blockPattern = /([^{}]+)\{([^{}]+)\}/g;

  for (const match of css.matchAll(blockPattern)) {
    const header = match[1].trim();
    const body = match[2];

    blocks.push({ header, body });
  }

  return blocks;
}

describe("Confinium Mono typography migration", () => {
  it("bundles the self-hosted Confinium Mono WOFF2 font and OFL license", () => {
    const fontBytes = readFileSync(FONT_WOFF2_PATH);
    const licenseText = readFileSync(FONT_LICENSE_PATH, "utf8");

    expect(fontBytes.subarray(0, 4).toString("ascii")).toBe("wOF2");
    expect(fontBytes.byteLength).toBeGreaterThan(0);
    expect(licenseText).toContain("SIL OPEN FONT LICENSE Version 1.1");
  });

  it("declares @font-face for Confinium Mono Web scaled down by 10%", () => {
    const css = readFileSync(INDEX_CSS_PATH, "utf8");
    const fontFaceBlocks = extractRuleBlocks(css).filter((block) => block.header.includes("@font-face"));

    expect(fontFaceBlocks).toHaveLength(1);
    const fontFaceBody = fontFaceBlocks[0]?.body ?? "";

    expect(fontFaceBody).toContain('font-family: "Confinium Mono Web";');
    expect(fontFaceBody).toContain('src: url("/fonts/ConfiniumMono-Variable.woff2") format("woff2");');
    expect(fontFaceBody).toContain("font-weight: 100 700;");
    expect(fontFaceBody).toContain("font-style: normal;");
    expect(fontFaceBody).toContain("font-display: swap;");
    expect(fontFaceBody).toContain("size-adjust: 90%;");
  });

  it("replaces Disket Mono with Confinium Mono Web and applies uppercase in CSS", () => {
    const css = readFileSync(INDEX_CSS_PATH, "utf8");
    const blocks = extractRuleBlocks(css);
    const confiniumRules = blocks.filter(
      (block) => !block.header.includes("@font-face") && block.body.includes('"Confinium Mono Web"'),
    );

    expect(css).not.toContain("Disket Mono");
    expect(confiniumRules.length).toBeGreaterThanOrEqual(65);

    for (const rule of confiniumRules) {
      expect(rule.body, `Expected uppercase transform on ${rule.header}`).toContain("text-transform: uppercase;");
    }
  });

  it("preserves non-Disket body and Move source code font stacks", () => {
    const css = readFileSync(INDEX_CSS_PATH, "utf8");
    const blocks = extractRuleBlocks(css);
    const rootBlock = blocks.find((block) => block.header === ":root");
    const moveCodeBlock = blocks.find((block) => block.header === ".ff-move-source__code");
    const moveLineNumberBlock = blocks.find((block) => block.header === ".ff-move-source__line-number");

    expect(rootBlock?.body).toContain('font-family: "Inter", system-ui, -apple-system, sans-serif;');
    expect(moveCodeBlock?.body).toContain('font-family: "Fira Code", "SFMono-Regular", monospace;');
    expect(moveLineNumberBlock?.body).toContain('font-family: "Fira Code", "SFMono-Regular", monospace;');
  });
});
