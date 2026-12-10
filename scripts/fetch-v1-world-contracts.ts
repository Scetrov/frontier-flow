import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

import {
  V1_ALL_PACKAGE_NAMES,
  V1_WORLD_CONTRACTS_COMMIT,
  V1_WORLD_CONTRACTS_VERSION,
} from "../src/data/v1WorldManifests";

const WORLD_CONTRACTS_REPOSITORY_URL = "https://github.com/evefrontier/world-contracts.git";
const EXCLUDED_ENTRIES = new Set(["tests", ".gitignore", "Move.lock", "build", "Published.toml"]);

const repositoryRoot = resolve(import.meta.dir, "..");
const outputPath = join(repositoryRoot, "public", "v1-world-contracts", `${V1_WORLD_CONTRACTS_VERSION}.json`);

function readPackageFiles(dir: string, prefix = ""): Record<string, string> {
  const result: Record<string, string> = {};
  const entries = readdirSync(dir).sort((a, b) => a.localeCompare(b));
  for (const entry of entries) {
    if (EXCLUDED_ENTRIES.has(entry)) {
      continue;
    }

    const fullPath = join(dir, entry);
    const relativePath = prefix.length > 0 ? `${prefix}/${entry}` : entry;
    if (statSync(fullPath).isDirectory()) {
      Object.assign(result, readPackageFiles(fullPath, relativePath));
    } else {
      result[relativePath] = readFileSync(fullPath, "utf8").replace(/\r\n/g, "\n");
    }
  }

  return result;
}

function resolveSourceCheckout(): string {
  const overrideDir = process.env.V1_WORLD_CONTRACTS_DIR;
  if (overrideDir !== undefined && overrideDir.trim().length > 0) {
    return resolve(overrideDir);
  }

  const vendorCheckout = join(repositoryRoot, "vendor", "world-contracts-v1");
  mkdirSync(join(repositoryRoot, "vendor"), { recursive: true });
  const clone = spawnSync(
    "git",
    ["clone", "--depth", "1", "--branch", V1_WORLD_CONTRACTS_VERSION, WORLD_CONTRACTS_REPOSITORY_URL, vendorCheckout],
    { encoding: "utf8", stdio: "pipe" },
  );
  if (clone.status !== 0 && !statSync(vendorCheckout, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error(clone.stderr || clone.stdout || "Failed to clone world-contracts v1");
  }

  return vendorCheckout;
}

function main(): void {
  const sourceRoot = resolveSourceCheckout();
  const packages: Record<string, Record<string, string>> = {};

  for (const pkgName of V1_ALL_PACKAGE_NAMES) {
    const pkgDir = join(sourceRoot, "contracts", pkgName);
    packages[pkgName] = readPackageFiles(pkgDir);
  }

  const snapshot = {
    version: V1_WORLD_CONTRACTS_VERSION,
    commit: V1_WORLD_CONTRACTS_COMMIT,
    packages,
  };

  mkdirSync(join(repositoryRoot, "public", "v1-world-contracts"), { recursive: true });
  writeFileSync(outputPath, `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  const totalFiles = Object.values(packages).reduce((sum, files) => sum + Object.keys(files).length, 0);
  console.log(`Wrote ${outputPath} (${Object.keys(packages).length} packages, ${totalFiles} files).`);
}

main();
