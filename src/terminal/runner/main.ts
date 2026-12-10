import { getWallets, type Wallet, type WalletAccount } from "@mysten/wallet-standard";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { mvrName } from "@evefrontier/world-sdk";
import { validateTerminalManifest, type TerminalManifest } from "../manifest";
import { buildVisitorExecutionPtb, type VisitorExecutionInputs } from "../visitorPtb";

const DEFAULT_WALRUS_AGGREGATOR = "https://aggregator.walrus-testnet.walrus.space";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined && className.length > 0) {
    node.className = className;
  }
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function clear(node: HTMLElement): void {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

function readWalrusBlobIdFromHash(): string | null {
  const hash = window.location.hash.replace(/^#/, "");
  const params = new URLSearchParams(hash);
  const blobId = params.get("walrus");
  return blobId !== null && /^[A-Za-z0-9_-]{10,128}$/.test(blobId) ? blobId : null;
}

async function loadManifest(): Promise<TerminalManifest> {
  const embedded = document.getElementById("ff-terminal-manifest");
  const rawText = embedded !== null ? embedded.textContent.trim() : "";

  if (rawText.startsWith("{")) {
    const parsed: unknown = JSON.parse(rawText);
    const validation = validateTerminalManifest(parsed);
    if (!validation.valid || validation.manifest === null) {
      throw new Error(`Invalid embedded TerminalManifest: ${validation.errors.join("; ")}`);
    }
    return validation.manifest;
  }

  const blobId = readWalrusBlobIdFromHash();
  if (blobId !== null) {
    const response = await fetch(`${DEFAULT_WALRUS_AGGREGATOR}/v1/blobs/${encodeURIComponent(blobId)}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch Walrus manifest blob ${blobId} (${String(response.status)}).`);
    }
    const parsed: unknown = await response.json();
    const validation = validateTerminalManifest(parsed);
    if (!validation.valid || validation.manifest === null) {
      throw new Error(`Invalid Walrus TerminalManifest: ${validation.errors.join("; ")}`);
    }
    return validation.manifest;
  }

  throw new Error("No TerminalManifest embedded or specified in #walrus=<blobId>.");
}

function createManifestSuiClient(manifest: TerminalManifest): SuiGrpcClient {
  const packages: Record<string, string> = {};
  for (const [pkg, record] of Object.entries(manifest.target.packages)) {
    packages[mvrName(manifest.target.env, pkg)] = record.publishedAt;
  }

  return new SuiGrpcClient({
    network: manifest.target.env === "local" ? "localnet" : "testnet",
    baseUrl: manifest.target.rpcUrl,
    format: "text",
    mvr: { overrides: { packages } },
  });
}

function addInputField(
  container: HTMLElement,
  id: string,
  labelText: string,
  placeholder: string,
  defaultValue = "",
  type = "text",
): HTMLInputElement {
  const group = el("div", "field");
  const label = el("label", undefined, labelText);
  label.htmlFor = id;
  const input = el("input");
  input.id = id;
  input.type = type;
  input.placeholder = placeholder;
  input.value = defaultValue;
  group.append(label, input);
  container.append(group);
  return input;
}

async function mountTerminal(): Promise<void> {
  const root = document.getElementById("app");
  if (root === null) {
    return;
  }

  try {
    const manifest = await loadManifest();
    clear(root);

    const header = el("header", "masthead");
    header.append(
      el("p", "eyebrow", `Frontier Flow · ${manifest.target.targetId} · ${manifest.flowKind}`),
      el("h1", undefined, manifest.display.title),
      el("p", "subtitle", `${manifest.display.stationName} — ${manifest.display.summary}`),
    );
    root.append(header);

    const metaList = el("dl", "meta");
    const addMeta = (k: string, v: string) => {
      const row = el("div", "meta-row");
      row.append(el("dt", undefined, k), el("dd", "mono", v));
      metaList.append(row);
    };
    addMeta("Creation Entity", manifest.deployment.entityId);
    addMeta(
      manifest.deployment.sink.kind === "expose-action" ? "Action" : "Policy Permission",
      manifest.deployment.sink.kind === "expose-action"
        ? manifest.deployment.sink.actionName
        : manifest.deployment.sink.permission,
    );
    addMeta("Coin Type", manifest.deployment.coinType);
    addMeta("Docking Required", manifest.requiresDocking ? "Yes (in-game docked ship)" : "No (remote wallet execution)");
    root.append(metaList);

    // Wallet Standard connection section
    let connectedWallet: Wallet | null = null;
    let connectedAccount: WalletAccount | null = null;

    const walletCard = el("section", "card");
    walletCard.append(el("h2", undefined, "1 · Wallet Connection"));
    const walletStatus = el("p", "status", "No Sui wallet connected.");
    const walletBtn = el("button", "btn btn-secondary", "Connect Sui Wallet");
    walletBtn.type = "button";
    walletBtn.addEventListener("click", () => {
      void (async () => {
        const wallets = getWallets().get().filter((w) => "sui:signAndExecuteTransaction" in w.features);
        if (wallets.length === 0) {
          walletStatus.textContent = "No Sui Wallet Standard extension detected in this browser.";
          return;
        }
        const selected = wallets[0];
        const connectFeature = selected.features["standard:connect"] as
          | { connect: () => Promise<{ accounts: readonly WalletAccount[] }> }
          | undefined;
        if (!connectFeature) {
          walletStatus.textContent = `Wallet ${selected.name} does not expose standard:connect.`;
          return;
        }
        const res = await connectFeature.connect();
        connectedWallet = selected;
        if (res.accounts.length === 0) {
          connectedAccount = null;
          walletStatus.textContent = "Wallet connected, but no account was authorized.";
          return;
        }
        connectedAccount = res.accounts[0];
        walletStatus.textContent = `Connected: ${selected.name} (${connectedAccount.address})`;
      })();
    });
    walletCard.append(walletStatus, walletBtn);
    root.append(walletCard);

    // Dynamic flow-specific inputs
    const formCard = el("section", "card");
    formCard.append(el("h2", undefined, "2 · Transaction Inputs"));
    const inputs: Partial<Record<string, HTMLInputElement>> = {};

    if (manifest.requiresDocking) {
      inputs.dockedShipId = addInputField(formCard, "ship-id", "Docked Ship Entity ID", "0x...");
      inputs.dockedShipCapId = addInputField(formCard, "ship-cap-id", "Docked Ship AccessCap ID", "0x...");
    }

    if (manifest.flowKind === "dynamic-pricing") {
      inputs.quantity = addInputField(formCard, "qty", "Quantity", "10", "10", "number");
      inputs.maxCoinPaid = addInputField(formCard, "max-paid", "Max Coin Slippage Cap (raw base units)", "100000000000", "", "number");
    }

    if (manifest.flowKind === "tribe-rations" || manifest.flowKind === "pay-to-power") {
      inputs.characterId = addInputField(formCard, "char-id", "Your Character Entity ID", "0x...");
    }

    if (manifest.flowKind === "killmail-bounty") {
      inputs.killmailId = addInputField(formCard, "km-id", "Shared Killmail Object ID", "0x...");
    }

    if (manifest.flowKind === "rentable-billboard") {
      inputs.billboardName = addInputField(formCard, "bb-name", "New Creation Name", "My Corp Hub");
      inputs.billboardDescription = addInputField(formCard, "bb-desc", "New Description", "Fuel & supplies 24/7");
      inputs.billboardUrl = addInputField(formCard, "bb-url", "New URL (https://)", "https://example.wal.app");
      inputs.maxCoinPaid = addInputField(formCard, "bb-bid", "Payment / Bid (raw base units)", "25000000000", "", "number");
    }

    if (manifest.flowKind === "pay-to-power") {
      inputs.powerModuleId = addInputField(formCard, "pwr-mod", "Target Module Component ID", "81", "81", "number");
      inputs.powerOnline = addInputField(formCard, "pwr-on", "Desired State (true = online, false = shed load)", "false", "false");
    }

    const usesCoin = manifest.deployment.requirements.some(
      (r) =>
        r.kind === "custom-pay-coin"
        || r.kind === "custom-dynamic-price"
        || r.kind === "custom-tribe-quota"
        || r.kind === "custom-rent-billboard"
        || r.kind === "custom-pay-or-emergency",
    );
    if (usesCoin) {
      inputs.paymentCoinId = addInputField(
        formCard,
        "coin-id",
        `Payment Coin Object ID (optional for SUI gas split; required for ${manifest.deployment.coinType})`,
        "0x...",
      );
    }

    const execStatus = el("p", "status", "Ready to build and sign atomic PTB.");
    const execBtn = el("button", "btn btn-primary", "Build & Sign Transaction");
    execBtn.type = "button";
    execBtn.addEventListener("click", () => {
      void (async () => {
        if (!connectedWallet || !connectedAccount) {
          execStatus.textContent = "Connect a Sui wallet before executing.";
          return;
        }

        try {
          execStatus.textContent = "Building atomic PTB...";
          const readTrimmed = (key: string): string | undefined => {
            const val = inputs[key]?.value.trim() ?? "";
            return val.length > 0 ? val : undefined;
          };
          const qtyText = readTrimmed("quantity");
          const maxPaidText = readTrimmed("maxCoinPaid");
          const powerModText = readTrimmed("powerModuleId");
          const executionInputs: VisitorExecutionInputs = {
            senderAddress: connectedAccount.address,
            paymentCoinId: readTrimmed("paymentCoinId"),
            dockedShipId: readTrimmed("dockedShipId"),
            dockedShipCapId: readTrimmed("dockedShipCapId"),
            characterId: readTrimmed("characterId"),
            killmailId: readTrimmed("killmailId"),
            quantity: qtyText !== undefined ? Number(qtyText) : undefined,
            maxCoinPaidRaw: maxPaidText !== undefined ? BigInt(maxPaidText) : undefined,
            billboardName: inputs.billboardName?.value,
            billboardDescription: inputs.billboardDescription?.value,
            billboardUrl: inputs.billboardUrl?.value,
            powerModuleId: powerModText !== undefined ? Number(powerModText) : undefined,
            powerDesiredOnline: (inputs.powerOnline?.value.trim().toLowerCase() ?? "false") === "true",
          };

          const tx = buildVisitorExecutionPtb(manifest, executionInputs);
          const client = createManifestSuiClient(manifest);
          await tx.toJSON({ client });

          const feature = connectedWallet.features["sui:signAndExecuteTransaction"] as
            | {
                signAndExecuteTransaction: (input: {
                  transaction: unknown;
                  account: WalletAccount;
                  chain: string;
                }) => Promise<{ digest: string }>;
              }
            | undefined;

          if (!feature) {
            throw new Error(`Wallet ${connectedWallet.name} does not support sui:signAndExecuteTransaction.`);
          }

          const chain = manifest.target.env === "local" ? "sui:localnet" : "sui:testnet";
          const result = await feature.signAndExecuteTransaction({
            transaction: tx,
            account: connectedAccount,
            chain,
          });
          execStatus.textContent = `Confirmed! Digest: ${result.digest}`;
        } catch (err) {
          execStatus.textContent = `Execution failed: ${err instanceof Error ? err.message : String(err)}`;
        }
      })();
    });

    formCard.append(execBtn, execStatus);
    root.append(formCard);
  } catch (err) {
    clear(root);
    const box = el("section", "card error");
    box.append(
      el("h1", undefined, "Terminal Manifest Error"),
      el("p", undefined, err instanceof Error ? err.message : String(err)),
    );
    root.append(box);
  }
}

void mountTerminal();
