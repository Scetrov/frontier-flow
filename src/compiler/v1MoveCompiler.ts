import { GitHubMovePackageFetcher } from "@zktx.io/sui-move-builder";
import {
  loadMoveBuilderLite,
  moveBuilderLiteWasmUrl,
  verifyMoveBuilderLiteIntegrity,
} from "./moveBuilderLite";
import {
  V1_ALL_PACKAGE_NAMES,
  V1_WORLD_CONTRACTS_VERSION,
  getV1WorldManifest,
  resolveDefaultCoinType,
  type V1PackageName,
  type V1WorldManifestBundle,
  type V1WorldTargetId,
} from "../data/v1WorldManifests";

export interface V1WorldSourceSnapshot {
  readonly version: string;
  readonly commit: string;
  readonly packages: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export interface V1CompilePackageRequest {
  readonly packageName: string;
  readonly moduleFileName: string;
  readonly moveSource: string;
  readonly targetId: V1WorldTargetId;
  readonly dependencies: readonly V1PackageName[];
  readonly manifestOverride?: V1WorldManifestBundle;
  readonly sourceSnapshot?: V1WorldSourceSnapshot;
  readonly silenceWarnings?: boolean;
}

export interface V1CompilePackageSuccess {
  readonly ok: true;
  readonly modules: readonly Uint8Array[];
  readonly modulesBase64: readonly string[];
  readonly dependencies: readonly string[];
  readonly digest: readonly number[];
  readonly targetId: V1WorldTargetId;
  readonly sourceVersionTag: string;
  readonly coinType: string;
  readonly warnings?: string;
}

export interface V1CompilePackageFailure {
  readonly ok: false;
  readonly error: string;
  readonly targetId: V1WorldTargetId;
}

export type V1CompilePackageResult = V1CompilePackageSuccess | V1CompilePackageFailure;

let cachedSnapshotPromise: Promise<V1WorldSourceSnapshot> | null = null;
let initializedCompiler = false;

function decodeBase64ToBytes(encoded: string): Uint8Array {
  if (typeof atob === "function") {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  return new Uint8Array(Buffer.from(encoded, "base64"));
}

/**
 * Normalises relative local Move dependency paths (e.g. `dependencies/inventory/../core`)
 * into canonical virtual-FS prefixes.
 */
export function normalizeVirtualMovePath(localPath: string): string {
  const segments: string[] = [];
  for (const segment of localPath.replace(/^\.\//, "").replace(/\/+$/g, "").split("/")) {
    if (segment === "..") {
      segments.pop();
    } else if (segment.length > 0 && segment !== ".") {
      segments.push(segment);
    }
  }

  return segments.join("/");
}

class V1VirtualPackageFetcher extends GitHubMovePackageFetcher {
  constructor(private readonly files: Readonly<Record<string, string>>) {
    super();
  }

  override fetchLocal = (localPath: string): Promise<Record<string, string>> => {
    const normalized = normalizeVirtualMovePath(localPath);
    const prefix = normalized.length > 0 ? `${normalized}/` : "";
    const out: Record<string, string> = {};

    for (const [filePath, content] of Object.entries(this.files)) {
      if (filePath.startsWith(prefix)) {
        out[filePath.slice(prefix.length)] = content;
      }
    }

    return Promise.resolve(out);
  };
}

/**
 * Loads the checked-in `v1.1.26` multi-package world-contracts source snapshot
 * from `public/v1-world-contracts/v1.1.26.json` (browser fetch or Node fs).
 */
export async function loadBundledV1WorldSourceSnapshot(): Promise<V1WorldSourceSnapshot> {
  if (cachedSnapshotPromise !== null) {
    return cachedSnapshotPromise;
  }

  cachedSnapshotPromise = (async () => {
    const relativePath = `v1-world-contracts/${V1_WORLD_CONTRACTS_VERSION}.json`;
    const isNodeRuntime = typeof process !== "undefined" && typeof process.versions.node === "string";

    if (!isNodeRuntime && typeof window !== "undefined" && typeof fetch === "function") {
      const base = import.meta.env.BASE_URL;
      const url = `${base.endsWith("/") ? base : `${base}/`}${relativePath}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to load v1 world-contracts snapshot (${String(response.status)}): ${url}`);
      }
      return (await response.json()) as V1WorldSourceSnapshot;
    }

    const { readFile } = await import("node:fs/promises");
    const { resolve } = await import("node:path");
    const filePath = resolve(process.cwd(), "public", relativePath);
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw) as V1WorldSourceSnapshot;
  })();

  return cachedSnapshotPromise;
}

/**
 * Builds the virtual dependency tree for all v1 sibling packages with `[addresses]`
 * injected from the target `V1WorldManifestBundle` and `Published.toml` omitted.
 */
export function materializeV1DependencyFiles(
  snapshot: V1WorldSourceSnapshot,
  bundle: V1WorldManifestBundle,
): Record<string, string> {
  const virtualFiles: Record<string, string> = {};

  for (const pkgName of V1_ALL_PACKAGE_NAMES) {
    const pkgFiles = snapshot.packages[pkgName] as Readonly<Record<string, string>> | undefined;
    if (pkgFiles === undefined) {
      continue;
    }

    const published = bundle.packages[pkgName];
    const addressValue = published?.publishedAt ?? "0x0";

    for (const [relativePath, content] of Object.entries(pkgFiles)) {
      if (relativePath === "Published.toml") {
        continue;
      }

      if (relativePath === "Move.toml") {
        const hasAddresses = /\[addresses\]/m.test(content);
        virtualFiles[`dependencies/${pkgName}/Move.toml`] = hasAddresses
          ? content
          : `${content.trimEnd()}\n\n[addresses]\n${pkgName} = "${addressValue}"\n`;
      } else {
        virtualFiles[`dependencies/${pkgName}/${relativePath}`] = content;
      }
    }
  }

  return virtualFiles;
}

export function buildV1RootMoveToml(packageName: string, dependencies: readonly V1PackageName[]): string {
  const uniqueDeps = [...new Set<V1PackageName>(["core", ...dependencies])].sort((a, b) => a.localeCompare(b));
  const depLines = uniqueDeps.map((dep) => `${dep} = { local = "dependencies/${dep}" }`);

  return [
    "[package]",
    `name = "${packageName}"`,
    'edition = "2024"',
    "",
    "[dependencies]",
    ...depLines,
    "",
    "[addresses]",
    `${packageName} = "0x0"`,
    "",
  ].join("\n");
}

/**
 * Compiles a v1 player custom Move `Requirement` package against the multi-package
 * `world-contracts` v1 dependency graph in WASM via `@zktx.io/sui-move-builder`.
 */
export async function compileV1MovePackage(request: V1CompilePackageRequest): Promise<V1CompilePackageResult> {
  const bundle = request.manifestOverride ?? getV1WorldManifest(request.targetId);

  for (const dep of request.dependencies) {
    if (bundle.deployed && dep === "currency" && !bundle.hasEveCurrency) {
      return {
        ok: false,
        error: `Target "${bundle.targetId}" does not have the "currency" (EVE) package deployed. Switch to Coin<SUI> or target testnet:dev.`,
        targetId: request.targetId,
      };
    }
  }

  try {
    const snapshot = request.sourceSnapshot ?? await loadBundledV1WorldSourceSnapshot();
    const depFiles = materializeV1DependencyFiles(snapshot, bundle);
    const rootMoveToml = buildV1RootMoveToml(request.packageName, request.dependencies);
    const rootFiles: Record<string, string> = {
      "Move.toml": rootMoveToml,
      [`sources/${request.moduleFileName}`]: request.moveSource,
    };

    const builder = await loadMoveBuilderLite();
    if (!initializedCompiler) {
      await verifyMoveBuilderLiteIntegrity();
      await builder.initMovePackageBuilder({ wasm: moveBuilderLiteWasmUrl });
      initializedCompiler = true;
    }

    const fetcher = new V1VirtualPackageFetcher(depFiles);
    const network = bundle.env === "local" ? "testnet" : "testnet";
    const resolvedDependencies = await builder.resolveMovePackageDependencies({
      files: rootFiles,
      fetcher,
      network,
    });

    const buildResult = await builder.dumpMovePackage({
      files: rootFiles,
      resolvedDependencies,
      silenceWarnings: request.silenceWarnings ?? true,
      network,
    });

    if ("error" in buildResult) {
      return {
        ok: false,
        error: buildResult.error,
        targetId: request.targetId,
      };
    }

    const modulesBase64 = [...buildResult.modules];
    const modules = modulesBase64.map(decodeBase64ToBytes);

    return {
      ok: true,
      modules,
      modulesBase64,
      dependencies: [...buildResult.dependencies],
      digest: [...buildResult.digest],
      targetId: request.targetId,
      sourceVersionTag: snapshot.version,
      coinType: resolveDefaultCoinType(bundle),
      warnings: buildResult.warnings,
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
      targetId: request.targetId,
    };
  }
}
