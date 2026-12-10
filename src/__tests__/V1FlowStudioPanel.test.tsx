import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { V1FlowStudioPanel } from "../components/V1FlowStudioPanel";
import { V1_EXAMPLE_FLOWS, getV1ExampleFlow, type V1ExampleFlowTemplate } from "../data/v1ExampleFlows";

describe("V1FlowStudioPanel", () => {
  it("renders all seven Cycle 8 starter flow buttons and notifies template loader", () => {
    const onLoadTemplate = vi.fn<(template: V1ExampleFlowTemplate) => void>();
    const vending = getV1ExampleFlow("vending-buyback");
    if (vending === undefined) throw new Error("Missing vending-buyback template");

    render(
      <V1FlowStudioPanel
        edges={vending.edges}
        nodes={vending.nodes}
        onLoadTemplate={onLoadTemplate}
      />,
    );

    for (const template of V1_EXAMPLE_FLOWS) {
      expect(screen.getByRole("button", { name: template.name })).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("button", { name: "06 · Rentable Station Billboard" }));
    expect(onLoadTemplate).toHaveBeenCalledTimes(1);
    expect(onLoadTemplate.mock.calls[0][0].flowKind).toBe("rentable-billboard");
  });

  it("gates export buttons when placeholder-only testnet:stillness target is selected", () => {
    const kit = getV1ExampleFlow("kit-bundler");
    if (kit === undefined) throw new Error("Missing kit-bundler template");
    render(<V1FlowStudioPanel edges={kit.edges} nodes={kit.nodes} />);

    expect(screen.getByText(/Zero-Move Setup PTB/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download Standalone Terminal/i })).not.toBeDisabled();

    fireEvent.change(screen.getByLabelText("v1 Target Environment"), {
      target: { value: "testnet:stillness" },
    });

    expect(screen.getByText(/placeholders/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download Standalone Terminal/i })).toBeDisabled();
  });

  it("publishes a TerminalManifest blob to Walrus and surfaces the metadata.url link", async () => {
    const bounty = getV1ExampleFlow("killmail-bounty");
    if (bounty === undefined) throw new Error("Missing killmail-bounty template");
    const onPublishWalrusManifest = vi.fn(() => Promise.resolve({ blobId: "walrus-blob-987654" }));

    render(
      <V1FlowStudioPanel
        edges={bounty.edges}
        nodes={bounty.nodes}
        onPublishWalrusManifest={onPublishWalrusManifest}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Publish Terminal to Walrus/i }));

    await waitFor(() => {
      expect(onPublishWalrusManifest).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Published Walrus manifest blob walrus-blob-987654\./)).toBeInTheDocument();
      expect(screen.getByText(/metadata\.url → https:\/\//)).toBeInTheDocument();
    });
  });
});
