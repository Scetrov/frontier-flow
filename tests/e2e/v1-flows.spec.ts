import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

import { emitV1FlowPlan } from "../../src/compiler/v1Emitter";
import { V1_EXAMPLE_FLOWS } from "../../src/data/v1ExampleFlows";
import { stampStandaloneTerminalHtml } from "../../src/terminal/htmlStamper";
import { createTerminalManifest } from "../../src/terminal/manifest";
import { clearStorageAndMarkTutorialSeen } from "./fixtures/storage";

const SAMPLE_ENTITY_ID = "0x00000000000000000000000000000000000000000000000000000000000000aa";
const SAMPLE_PKG_ID = "0x000000000000000000000000000000000000000000000000000000000000beef";

test.describe("Cycle 8 World Contracts v1 flows", () => {
  test("hides legacy Authorize/Simulate nav, exposes v1 palette, and opens two-step v1 Deploy studio", async ({ page, isMobile }) => {
    test.skip(isMobile, "Desktop workspace layout assertion.");

    await clearStorageAndMarkTutorialSeen(page);
    page.on("dialog", (dialog) => {
      void dialog.accept();
    });
    await page.goto("/");

    // Primary nav shows Visual / Code / Deploy only (legacy v0 Authorize & Simulate hidden)
    await expect(page.getByRole("button", { name: "Visual" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Code" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Deploy" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Authorize" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Simulate" })).toHaveCount(0);

    // Cycle 8 v1 palette tab is active by default
    const v1Tab = page.getByRole("tab", { name: "Cycle 8 v1" });
    await expect(v1Tab).toBeVisible();
    await expect(v1Tab).toHaveAttribute("aria-selected", "true");

    // All 7 seeded Cycle 8 player flows appear in Saved Contract selector
    const contractSelect = page.getByLabel("Saved contract", { exact: true });
    await expect(contractSelect).toBeVisible();
    for (const template of V1_EXAMPLE_FLOWS) {
      await expect(contractSelect.locator(`option[value="${template.name}"]`)).toHaveCount(1);
    }

    // Select Flow #5 (Zero-Move Kit Bundler) and confirm it becomes active
    const kitFlow = V1_EXAMPLE_FLOWS[4];
    await contractSelect.selectOption(kitFlow.name);
    await expect(page.getByLabel("Contract name", { exact: true })).toHaveValue(kitFlow.name);

    // Navigate to Deploy view and verify the two-step v1 owner deploy & terminal panel
    const deployTab = page.getByRole("button", { name: "Deploy" });
    await expect(deployTab).toBeEnabled({ timeout: 20_000 });
    await deployTab.click();

    await expect(page.getByRole("region", { name: "Cycle 8 v1 Player Flows" })).toBeVisible();
    await expect(page.getByText(/Step 1 · Skipped \(Zero-Move Fast Path\)/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Download Standalone Terminal/i })).toBeEnabled();
  });

  test("shows read-only migration banner when a legacy v0 turret contract is loaded", async ({ page, isMobile }) => {
    test.skip(isMobile, "Desktop workspace layout assertion.");

    await clearStorageAndMarkTutorialSeen(page);
    await page.addInitScript(() => {
      const legacyContract = {
        id: "contract:legacy-turret-yaml",
        name: "Legacy Turret Export",
        description: "Imported v0 smart turret graph",
        nodes: [
          { id: "n1", type: "aggression", position: { x: 80, y: 80 }, data: { type: "aggression", label: "Aggression" } },
          { id: "n2", type: "addToQueue", position: { x: 380, y: 80 }, data: { type: "addToQueue", label: "Add to Queue" } },
        ],
        edges: [
          { id: "e1", source: "n1", sourceHandle: "priority", target: "n2", targetHandle: "priority_in" },
        ],
        updatedAt: new Date(0).toISOString(),
        legacyReadOnly: true,
      };
      window.localStorage.setItem(
        "frontier-flow:contracts",
        JSON.stringify({
          version: 2,
          activeContractName: legacyContract.name,
          contracts: [legacyContract],
        }),
      );
    });

    await page.goto("/");

    const banner = page.getByRole("status", { name: "Legacy turret flow read-only notice" });
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Legacy v0 Turret (Read-Only)");
    await expect(page.getByRole("button", { name: "Export YAML" })).toBeEnabled();
  });

  test("renders stamped standalone HTML terminals for all 7 flows with zero XSS execution", async ({ page }) => {
    const templateHtml = await readFile(resolve(process.cwd(), "public", "terminal-template.html"), "utf8");
    const xssPayload = '</script><img src=x onerror="window.__ffXss=1">Station Alpha';

    for (const template of V1_EXAMPLE_FLOWS) {
      const plan = emitV1FlowPlan({
        nodes: template.nodes,
        edges: template.edges,
        targetId: "testnet:dev",
      });
      expect(plan.ok).toBe(true);

      const manifest = createTerminalManifest({
        plan,
        entityId: SAMPLE_ENTITY_ID,
        tenant: "stillness",
        stationName: xssPayload,
        publishedPackageId: plan.movePublishRequired ? SAMPLE_PKG_ID : null,
      });

      const stamped = stampStandaloneTerminalHtml(templateHtml, manifest);
      await page.setContent(stamped, { waitUntil: "domcontentloaded" });

      await expect(page.locator("header.masthead h1")).toBeVisible();
      await expect(page.locator("header.masthead .subtitle")).toContainText("Station Alpha");
      await expect(page.locator("header.masthead .subtitle")).toContainText("<img src=x");
      await expect(page.locator("img")).toHaveCount(0);

      const xssTriggered = await page.evaluate(() => Boolean((window as unknown as Record<string, unknown>).__ffXss));
      expect(xssTriggered).toBe(false);
    }
  });
});
