import { useState } from "react";
import type { FlowEdge, FlowNode } from "../types/nodes";
import { V1_EXAMPLE_FLOWS, type V1ExampleFlowTemplate } from "../data/v1ExampleFlows";
import { V1_WORLD_MANIFESTS, type V1WorldTargetId } from "../data/v1WorldManifests";
import { createTerminalManifest } from "../terminal/manifest";
import { buildStampedTerminalHtml, downloadStampedTerminalHtml } from "../terminal/htmlStamper";
import { buildWalrusTerminalRunnerUrl } from "../terminal/walrusTerminalPublisher";
import {
  useV1Deployment,
  type V1DeploymentController,
  type V1WalletSessionLike,
} from "../hooks/useV1Deployment";

export interface V1FlowStudioPanelProps {
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
  readonly walletSession?: V1WalletSessionLike | null;
  readonly deploymentOverride?: V1DeploymentController;
  readonly onLoadTemplate?: (template: V1ExampleFlowTemplate) => void;
  readonly onPublishWalrusManifest?: (manifestJson: string) => Promise<{ readonly blobId: string }>;
}

const DEFAULT_FALLBACK_PKG_ID = "0x000000000000000000000000000000000000000000000000000000000000beef";

/**
 * Cycle 8 World Contracts v1 deployment & external Walrus terminal studio:
 * orchestrates Creation pre-flight inspection, two-step owner deploy (Move 2024
 * publish if required + owner setup PTB), standalone HTML terminal stamping,
 * Walrus manifest publishing, and `metadata::Metadata.url` linking.
 */
// oxlint-disable-next-line max-lines-per-function, complexity
export function V1FlowStudioPanel({
  nodes,
  edges,
  walletSession = null,
  deploymentOverride,
  onLoadTemplate,
  onPublishWalrusManifest,
}: V1FlowStudioPanelProps) {
  const internalDeployment = useV1Deployment({
    nodes,
    edges,
    walletSession,
  });
  const deploy = deploymentOverride ?? internalDeployment;

  const [tenant, setTenant] = useState("stillness");
  const [stationName, setStationName] = useState("Outpost #14");
  const [stationDescription, setStationDescription] = useState("Player-operated Frontier Flow terminal");
  const [terminalStatus, setTerminalStatus] = useState<string | null>(null);
  const [walrusRunnerUrl, setWalrusRunnerUrl] = useState<string | null>(null);

  const effectivePackageId = deploy.publishedPackageId.trim().length > 0
    ? deploy.publishedPackageId.trim()
    : DEFAULT_FALLBACK_PKG_ID;

  const handleDownloadHtml = async () => {
    try {
      setTerminalStatus("Stamping standalone HTML terminal...");
      const manifest = createTerminalManifest({
        plan: deploy.plan,
        entityId: deploy.entityId,
        tenant,
        stationName,
        publishedPackageId: deploy.plan.movePublishRequired ? effectivePackageId : null,
      });
      const html = await buildStampedTerminalHtml(manifest);
      downloadStampedTerminalHtml(html, `${deploy.plan.moduleName}-terminal.html`);
      setTerminalStatus("Downloaded standalone HTML terminal (Walrus Sites ready).");
    } catch (error) {
      setTerminalStatus(error instanceof Error ? error.message : String(error));
    }
  };

  const handlePublishWalrus = async () => {
    if (onPublishWalrusManifest === undefined) {
      setTerminalStatus("Connect a Sui wallet to publish the TerminalManifest blob to Walrus.");
      return;
    }

    try {
      setTerminalStatus("Publishing TerminalManifest JSON blob to Walrus...");
      const manifest = createTerminalManifest({
        plan: deploy.plan,
        entityId: deploy.entityId,
        tenant,
        stationName,
        publishedPackageId: deploy.plan.movePublishRequired ? effectivePackageId : null,
      });
      const { blobId } = await onPublishWalrusManifest(JSON.stringify(manifest));
      const baseOrigin = typeof window !== "undefined" && window.location.origin.startsWith("https://")
        ? window.location.origin
        : "https://frontier-flow.wal.app";
      const url = buildWalrusTerminalRunnerUrl(baseOrigin, blobId);
      setWalrusRunnerUrl(url);
      setTerminalStatus(`Published Walrus manifest blob ${blobId}.`);
    } catch (error) {
      setTerminalStatus(error instanceof Error ? error.message : String(error));
    }
  };

  const handleLinkMetadataUrl = async () => {
    if (walrusRunnerUrl === null) {
      return;
    }
    await deploy.linkMetadataUrl({
      name: stationName,
      description: stationDescription,
      url: walrusRunnerUrl,
    });
  };

  const combinedStatus = terminalStatus ?? deploy.statusMessage;

  return (
    <section aria-label="Cycle 8 v1 Player Flows" className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] p-4 text-[var(--cream-white)]">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ui-border-dark)] pb-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--brand-orange)]">
            Cycle 8 · World Contracts v1.1.26
          </p>
          <h2 className="text-base font-bold uppercase tracking-[0.08em]">
            Two-Step Owner Deploy &amp; Walrus Terminal
          </h2>
        </div>

        <label className="flex items-center gap-2 text-xs uppercase tracking-[0.08em]">
          <span>Target</span>
          <select
            aria-label="v1 Target Environment"
            className="border border-[var(--ui-border-dark)] bg-[var(--bg-primary)] px-2 py-1 text-xs"
            onChange={(event) => { deploy.setTargetId(event.target.value as V1WorldTargetId); }}
            value={deploy.targetId}
          >
            {Object.values(V1_WORLD_MANIFESTS).map((entry) => (
              <option key={entry.targetId} value={entry.targetId}>
                {entry.label}
              </option>
            ))}
          </select>
        </label>
      </header>

      {!deploy.manifestBundle.deployed && (
        <p className="mb-3 border-l-2 border-[var(--brand-orange)] bg-[var(--bg-primary)] p-2 text-xs text-[var(--text-secondary)]" role="status">
          {deploy.manifestBundle.undeployedReason}
        </p>
      )}

      {onLoadTemplate !== undefined && (
        <div className="mb-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
            Starter Templates (7 Player Flows)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {V1_EXAMPLE_FLOWS.map((template) => (
              <button
                key={template.id}
                className="border border-[var(--ui-border-dark)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs uppercase tracking-[0.06em] hover:border-[var(--brand-orange)]"
                onClick={() => { onLoadTemplate(template); }}
                type="button"
              >
                {template.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mb-4 grid gap-3 border border-[var(--ui-border-dark)] bg-[var(--bg-primary)] p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold uppercase tracking-[0.08em]">Flow Status</span>
          <span>
            {deploy.plan.ok
              ? `${deploy.plan.flowKind} · ${deploy.plan.movePublishRequired ? "Custom Move 2024" : "Zero-Move Setup PTB"} · ${deploy.plan.coinType}`
              : deploy.plan.diagnostics[0]?.message ?? "Graph incomplete"}
          </span>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-[var(--text-secondary)]">Creation Entity ID</span>
            <input
              className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-2 py-1 font-mono text-xs"
              onChange={(e) => { deploy.setEntityId(e.target.value); }}
              value={deploy.entityId}
            />
          </label>
          <label className="grid gap-1">
            <span className="text-[var(--text-secondary)]">Tenant / Station Name</span>
            <div className="grid grid-cols-2 gap-1">
              <input
                aria-label="Tenant"
                className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-2 py-1 font-mono text-xs"
                onChange={(e) => { setTenant(e.target.value); }}
                value={tenant}
              />
              <input
                aria-label="Station Name"
                className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-2 py-1 text-xs"
                onChange={(e) => { setStationName(e.target.value); }}
                value={stationName}
              />
            </div>
          </label>
          <label className="grid gap-1">
            <span className="text-[var(--text-secondary)]">Character Entity ID (optional if AccessCap parked)</span>
            <input
              className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-2 py-1 font-mono text-xs"
              onChange={(e) => { deploy.setCharacterId(e.target.value); }}
              placeholder="0x..."
              value={deploy.characterId}
            />
          </label>
          <label className="grid gap-1">
            <span className="text-[var(--text-secondary)]">Character AccessCap ID (optional)</span>
            <input
              className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-2 py-1 font-mono text-xs"
              onChange={(e) => { deploy.setCharacterCapId(e.target.value); }}
              placeholder="0x..."
              value={deploy.characterCapId}
            />
          </label>
          {deploy.plan.movePublishRequired && (
            <label className="grid gap-1 sm:col-span-2">
              <span className="text-[var(--text-secondary)]">Published Custom Move Package ID (populated by Step 1 or enter existing)</span>
              <input
                className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-2 py-1 font-mono text-xs"
                onChange={(e) => { deploy.setPublishedPackageId(e.target.value); }}
                placeholder={DEFAULT_FALLBACK_PKG_ID}
                value={deploy.publishedPackageId}
              />
            </label>
          )}
          <label className="grid gap-1 sm:col-span-2">
            <span className="text-[var(--text-secondary)]">Metadata Description (for metadata::edit)</span>
            <input
              className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-2 py-1 text-xs"
              onChange={(e) => { setStationDescription(e.target.value); }}
              value={stationDescription}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--ui-border-dark)] pt-2">
          <button
            className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.08em] hover:border-[var(--brand-orange)] disabled:opacity-45"
            disabled={!deploy.manifestBundle.deployed || deploy.isInspecting}
            onClick={() => { void deploy.inspectCreation(); }}
            type="button"
          >
            {deploy.isInspecting ? "Inspecting Creation..." : "Pre-Flight · Inspect Creation"}
          </button>

          {deploy.plan.movePublishRequired ? (
            <button
              className="border border-[var(--brand-orange)] bg-[var(--brand-orange)] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-dark)] disabled:opacity-45"
              disabled={!deploy.canPublishMove || deploy.step1Status === "compiling" || deploy.step1Status === "signing"}
              onClick={() => { void deploy.publishMovePackage(); }}
              type="button"
            >
              {deploy.step1Status === "compiling"
                ? "Step 1 · Compiling Move..."
                : deploy.step1Status === "signing"
                  ? "Step 1 · Signing Publish..."
                  : "Step 1 · Publish Move Package"}
            </button>
          ) : (
            <span className="border border-[var(--ui-border-dark)] bg-[var(--bg-secondary)] px-2.5 py-1.5 font-mono text-[0.7rem] text-[var(--socket-entity)]">
              Step 1 · Skipped (Zero-Move Fast Path)
            </span>
          )}

          <button
            className="border border-[var(--brand-orange)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[var(--cream-white)] hover:border-[var(--cream-white)] disabled:opacity-45"
            disabled={!deploy.canExecuteSetup || deploy.step2Status === "signing"}
            onClick={() => { void deploy.executeSetupPtb(); }}
            type="button"
          >
            {deploy.step2Status === "signing" ? "Step 2 · Signing Setup PTB..." : "Step 2 · Sign Owner Setup PTB"}
          </button>
        </div>

        {deploy.preconditions !== null && deploy.preconditions.blockers.length > 0 && (
          <ul className="space-y-1 border-l-2 border-[var(--brand-orange)] pl-2 text-xs text-[var(--brand-orange)]" role="alert">
            {deploy.preconditions.blockers.map((blocker) => (
              <li key={blocker}>{blocker}</li>
            ))}
          </ul>
        )}

        {deploy.preconditions !== null && deploy.preconditions.warnings.length > 0 && (
          <ul className="space-y-1 border-l-2 border-[var(--socket-signal)] pl-2 text-xs text-[var(--text-secondary)]">
            {deploy.preconditions.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          className="border border-[var(--brand-orange)] bg-[var(--brand-orange)] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-dark)] disabled:opacity-45"
          disabled={!deploy.plan.ok || !deploy.manifestBundle.deployed}
          onClick={() => { void handleDownloadHtml(); }}
          type="button"
        >
          Download Standalone Terminal (HTML)
        </button>
        <button
          className="border border-[var(--ui-border-dark)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.08em] hover:border-[var(--brand-orange)] disabled:opacity-45"
          disabled={!deploy.plan.ok || !deploy.manifestBundle.deployed}
          onClick={() => { void handlePublishWalrus(); }}
          type="button"
        >
          Publish Terminal to Walrus
        </button>
        {walrusRunnerUrl !== null && (
          <button
            className="border border-[var(--ui-border-dark)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.08em] hover:border-[var(--brand-orange)] disabled:opacity-45"
            disabled={deploy.inspection === null || deploy.inspection.custody.kind === "missing"}
            onClick={() => { void handleLinkMetadataUrl(); }}
            type="button"
          >
            Link URL to Creation Metadata
          </button>
        )}
      </div>

      {deploy.errorMessage !== null && (
        <p className="mt-2 text-xs text-[var(--brand-orange)]" role="alert">
          {deploy.errorMessage}
        </p>
      )}
      {combinedStatus !== null && (
        <p className="mt-2 text-xs text-[var(--text-secondary)]" role="status">
          {combinedStatus}
        </p>
      )}
      {deploy.publishDigest !== null && (
        <p className="mt-1 font-mono text-xs text-[var(--socket-entity)]">
          Step 1 digest → {deploy.publishDigest}
        </p>
      )}
      {deploy.setupDigest !== null && (
        <p className="mt-1 font-mono text-xs text-[var(--socket-entity)]">
          Step 2 digest → {deploy.setupDigest}
        </p>
      )}
      {walrusRunnerUrl !== null && (
        <p className="mt-1 font-mono text-xs text-[var(--socket-entity)]">
          metadata.url → {walrusRunnerUrl}
        </p>
      )}
      {deploy.metadataDigest !== null && (
        <p className="mt-1 font-mono text-xs text-[var(--socket-entity)]">
          metadata::edit digest → {deploy.metadataDigest}
        </p>
      )}
    </section>
  );
}
