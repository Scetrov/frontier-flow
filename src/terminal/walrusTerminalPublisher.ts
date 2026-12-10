import type { WriteBlobFlow } from "@mysten/walrus";
import { createWalrusGraphClient, type WalrusGraphClient } from "../utils/walrusGraphClient";
import { validateTerminalManifest, type TerminalManifest } from "./manifest";

export interface WalrusTerminalPublisher {
  readonly createPublishManifestFlow: (manifest: TerminalManifest) => WriteBlobFlow;
  readonly readManifestBlob: (blobId: string) => Promise<TerminalManifest>;
}

/**
 * Builds the shareable runner URL pointing at a published Walrus manifest blob.
 */
export function buildWalrusTerminalRunnerUrl(runnerBaseUrl: string, blobId: string): string {
  const trimmedBase = runnerBaseUrl.trim().replace(/\/+$/, "");
  if (!/^https:\/\/[^\s]+$/i.test(trimmedBase)) {
    throw new Error("Runner base URL must be a valid https:// URL.");
  }
  const encodedBlobId = encodeURIComponent(blobId.trim());
  return `${trimmedBase}/terminal-template.html#walrus=${encodedBlobId}`;
}

/**
 * Reuses Frontier Flow's existing `@mysten/walrus` client (`createWalrusGraphClient`)
 * to publish and read declarative `TerminalManifest` JSON blobs.
 */
export function createWalrusTerminalPublisher(
  walrusClient: WalrusGraphClient = createWalrusGraphClient(),
): WalrusTerminalPublisher {
  return {
    createPublishManifestFlow(manifest: TerminalManifest): WriteBlobFlow {
      const validation = validateTerminalManifest(manifest);
      if (!validation.valid) {
        throw new Error(`Cannot publish invalid TerminalManifest: ${validation.errors.join("; ")}`);
      }
      return walrusClient.createPublishFlow(JSON.stringify(manifest));
    },

    async readManifestBlob(blobId: string): Promise<TerminalManifest> {
      const rawText = await walrusClient.readGraphYaml(blobId.trim());
      const parsed: unknown = JSON.parse(rawText);
      const validation = validateTerminalManifest(parsed);
      if (!validation.valid || validation.manifest === null) {
        throw new Error(`Invalid Walrus TerminalManifest (${blobId}): ${validation.errors.join("; ")}`);
      }
      return validation.manifest;
    },
  };
}
