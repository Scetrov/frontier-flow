import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { Transaction } from "@mysten/sui/transactions";
import { enableAction, setRule, withdrawRequirement } from "@evefrontier/world-sdk";
import { runV1ManifestValidation } from "../../scripts/check-world-package-references";
import {
  SUI_COIN_TYPE,
  V1_WORLD_MANIFESTS,
  buildV1MvrPackageMap,
  createV1SuiClient,
  getV1WorldManifest,
  resolveDefaultCoinType,
  toBrowserWorldConfig,
  validateV1WorldManifest,
} from "../data/v1WorldManifests";
import {
  buildV1RootMoveToml,
  loadBundledV1WorldSourceSnapshot,
  materializeV1DependencyFiles,
  normalizeVirtualMovePath,
} from "../compiler/v1MoveCompiler";
import { WORLD_SDK_NODE_CONFIG_STUB_ID, worldSdkBrowserStubPlugin } from "../build/worldSdkBrowserStubPlugin";
import { TERMINAL_MANIFEST_PLACEHOLDER } from "../terminal/htmlStamper";

describe("v1WorldManifests", () => {
  it("validates testnet:dev with EVE currency deployed", () => {
    const dev = getV1WorldManifest("testnet:dev");
    const result = validateV1WorldManifest(dev);

    expect(result.valid).toBe(true);
    expect(result.deployed).toBe(true);
    expect(result.hasEveCurrency).toBe(true);
    expect(result.errors).toEqual([]);
    expect(resolveDefaultCoinType(dev)).toContain("::EVE::EVE");
  });

  it("validates testnet:test without EVE currency and falls back to SUI", () => {
    const test = getV1WorldManifest("testnet:test");
    const result = validateV1WorldManifest(test);

    expect(result.valid).toBe(true);
    expect(result.deployed).toBe(true);
    expect(result.hasEveCurrency).toBe(false);
    expect(resolveDefaultCoinType(test)).toBe(SUI_COIN_TYPE);
  });

  it("keeps placeholder-only testnet:stillness write-gated", () => {
    const stillness = getV1WorldManifest("testnet:stillness");
    const result = validateV1WorldManifest(stillness);

    expect(result.valid).toBe(true);
    expect(result.deployed).toBe(false);
    expect(() => toBrowserWorldConfig(stillness)).toThrow(/placeholders/i);
  });

  it("rejects mixed-lineage shared objects atomically", () => {
    const dev = V1_WORLD_MANIFESTS["testnet:dev"];
    const tampered = {
      ...dev,
      sharedObjects: {
        ...dev.sharedObjects,
        objectRegistry: {
          ...dev.sharedObjects.objectRegistry,
          type: "0xdeadbeef::object_registry::ObjectRegistry",
        },
      },
    };
    const result = validateV1WorldManifest(tampered);

    expect(result.valid).toBe(false);
    expect(result.errors.some((message) => message.includes("objectRegistry"))).toBe(true);
  });

  it("constructs browser-safe WorldConfig and builds v1 PTBs with @evefrontier/world-sdk", async () => {
    const dev = getV1WorldManifest("testnet:dev");
    const config = toBrowserWorldConfig(dev);
    const mvrMap = buildV1MvrPackageMap(dev);
    const client = createV1SuiClient(dev);
    const tx = new Transaction();
    const entity = tx.object("0x00000000000000000000000000000000000000000000000000000000000000aa");
    const cap = tx.object("0x00000000000000000000000000000000000000000000000000000000000000bb");

    const req = withdrawRequirement(tx, config, 0x51n, {
      typeId: 88012n,
      variantId: 0n,
      minQuantity: 20n,
      maxQuantity: 20n,
    });
    enableAction(tx, config, entity, "buy_plates", [req], cap);
    setRule(tx, config, entity, cap, "CargoOut", "buy_plates", []);

    expect(mvrMap["@evefrontier/world-core-dev"]).toBe(dev.packages.core?.publishedAt);
    expect(mvrMap["@evefrontier/currency-dev"]).toBe(dev.packages.currency?.publishedAt);
    const serialized = JSON.parse(await tx.toJSON({ client })) as { commands: unknown[] };
    expect(serialized.commands.length).toBeGreaterThan(3);
  });

  it("stubs Node-only world-sdk config modules in Vite plugin", () => {
    const plugin = worldSdkBrowserStubPlugin();
    const resolveId = typeof plugin.resolveId === "function" ? plugin.resolveId : plugin.resolveId?.handler;
    const load = typeof plugin.load === "function" ? plugin.load : plugin.load?.handler;

    expect(resolveId).toBeDefined();
    expect(load).toBeDefined();

    const resolved = resolveId?.call({} as never, "./config/presets.js", "/node_modules/@evefrontier/world-sdk/dist/index.js", { attributes: {}, isEntry: false });
    expect(resolved).toBe(WORLD_SDK_NODE_CONFIG_STUB_ID);

    const untargeted = resolveId?.call({} as never, "./config/presets.js", "/src/App.tsx", { attributes: {}, isEntry: false });
    expect(untargeted).toBeNull();

    const stubCode = load?.call({} as never, WORLD_SDK_NODE_CONFIG_STUB_ID);
    expect(typeof stubCode).toBe("string");
    expect(stubCode).not.toContain("fileURLToPath");
  });

  it("materializes v1.1.26 multi-package dependencies with target addresses and no Published.toml", async () => {
    const snapshot = await loadBundledV1WorldSourceSnapshot();
    const dev = getV1WorldManifest("testnet:dev");
    const files = materializeV1DependencyFiles(snapshot, dev);

    expect(snapshot.version).toBe("v1.1.26");
    expect(files["dependencies/core/Move.toml"]).toContain(dev.packages.core?.publishedAt ?? "");
    expect(files["dependencies/core/Published.toml"]).toBeUndefined();
    expect(normalizeVirtualMovePath("dependencies/inventory/../core")).toBe("dependencies/core");
    expect(buildV1RootMoveToml("player_shop", ["inventory", "currency"])).toContain('edition = "2024"');
  });

  it("validates checked-in v1 manifests and bundled 10-package snapshot via integrity script", async () => {
    const report = await runV1ManifestValidation(process.cwd());

    expect(report.allPassed).toBe(true);
    expect(report.results.some((entry) => entry.layer === "v1-source-snapshot" && entry.passed)).toBe(true);
  });

  it("emits public/terminal-template.html without node:* or fileURLToPath references", async () => {
    const htmlPath = resolve(process.cwd(), "public", "terminal-template.html");
    const html = await readFile(htmlPath, "utf8");

    expect(html).not.toContain("fileURLToPath");
    expect(html).not.toContain("node:fs");
    expect(html).not.toContain("node:url");
    expect(html).toContain(TERMINAL_MANIFEST_PLACEHOLDER);
  });
});
