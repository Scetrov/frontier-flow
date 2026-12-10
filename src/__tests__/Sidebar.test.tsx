import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Sidebar from "../components/Sidebar";
import { authorableNodeDefinitions } from "../data/node-definitions";
import type { NodeDefinition } from "../types/nodes";
import { UI_STATE_STORAGE_KEY } from "../utils/uiStateStorage";

const singleCategoryDefinitions: readonly NodeDefinition[] = [
  {
    type: "enteredAttacked",
    label: "Entered / Attacked",
    description: "Trigger combat automations.",
    color: "var(--brand-orange)",
    category: "event-trigger",
    sockets: [
      {
        id: "priority",
        type: "priority",
        position: "right",
        direction: "output",
        label: "priority",
      },
    ],
  },
];

const twoCategoryDefinitions: readonly NodeDefinition[] = [
  {
    type: "enteredAttacked",
    label: "Entered / Attacked",
    description: "Trigger combat automations.",
    color: "var(--brand-orange)",
    category: "event-trigger",
    sockets: [],
  },
  {
    type: "hpRatio",
    label: "HP Ratio",
    description: "Returns the health ratio.",
    color: "var(--socket-value)",
    category: "data-extractor",
    sockets: [],
  },
];

const splitDataCategoryDefinitions: readonly NodeDefinition[] = [
  {
    type: "enteredAttacked",
    label: "Entered / Attacked",
    description: "Trigger combat automations.",
    color: "var(--brand-orange)",
    category: "event-trigger",
    sockets: [],
  },
  {
    type: "listTribe",
    label: "List of Tribe",
    description: "Curate tribe lists.",
    color: "var(--socket-entity)",
    category: "static-data",
    sockets: [],
  },
  {
    type: "hpRatio",
    label: "HP Ratio",
    description: "Returns the health ratio.",
    color: "var(--socket-value)",
    category: "data-extractor",
    sockets: [],
  },
  {
    type: "booleanOr",
    label: "OR",
    description: "Combine boolean inputs.",
    color: "var(--socket-signal)",
    category: "logic-gate",
    sockets: [],
  },
  {
    type: "addToQueue",
    label: "Add to Queue",
    description: "Queue a target.",
    color: "var(--socket-vector)",
    category: "action",
    sockets: [],
  },
];

const originalMatchMedia = window.matchMedia;

describe("Sidebar", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.matchMedia = (query: string) => ({
      matches: query === "(min-width: 768px)",
      media: query,
      onchange: null,
      addEventListener() {},
      removeEventListener() {},
      // oxlint-disable-next-line no-deprecated
      addListener() {},
      // oxlint-disable-next-line no-deprecated
      removeListener() {},
      dispatchEvent() {
        return false;
      },
    });
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it("renders the split top-level category headings in deterministic order", () => {
    render(<Sidebar definitions={authorableNodeDefinitions} />);

    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Event Trigger",
      "Static Data",
      "Data Extractor",
      "Logic",
      "Action",
    ]);
  });

  it("expands only the first category on initial load", () => {
    render(<Sidebar definitions={authorableNodeDefinitions} />);

    const toolbox = screen.getByRole("complementary", { name: "Node toolbox" });

    expect(within(toolbox).getByRole("button", { name: /^Event Trigger/ })).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    for (const label of ["Static Data", "Data Extractor", "Logic", "Action"]) {
      expect(within(toolbox).getByRole("button", { name: new RegExp(`^${label}`) })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    }
  });

  it("shows first-category node buttons and hides collapsed-category node buttons on load", () => {
    render(<Sidebar definitions={authorableNodeDefinitions} />);
    const toolbox = screen.getByRole("complementary", { name: "Node toolbox" });

    // event-trigger nodes visible (expanded by default)
    expect(within(toolbox).getByRole("button", { name: /Entered \/ Attacked/ })).toBeInTheDocument();
    expect(within(toolbox).queryByRole("button", { name: /Aggression/ })).not.toBeInTheDocument();
    expect(within(toolbox).queryByRole("button", { name: /Proximity/ })).not.toBeInTheDocument();
    expect(within(toolbox).getByText("Emit priority and target data when a candidate enters range or starts attacking.")).toBeInTheDocument();

    // action node not in DOM (collapsed)
    expect(within(toolbox).queryByRole("button", { name: /Add to Queue/ })).not.toBeInTheDocument();
  });

  it("renders toolbox entries with shared node chrome and no edit or delete controls", () => {
    render(<Sidebar definitions={singleCategoryDefinitions} />);

    const preview = screen.getByRole("button", { name: "Entered / Attacked" });

    expect(preview.querySelector(".ff-node__surface")).not.toBeNull();
    expect(preview.querySelector(".ff-node__edit-button")).toBeNull();
    expect(preview.querySelector(".ff-node__delete-button")).toBeNull();
    expect(preview.querySelector(".react-flow__handle")).toBeNull();
  });

  it("expands a collapsed category when its header is clicked", () => {
    render(<Sidebar definitions={twoCategoryDefinitions} />);

    expect(screen.queryByRole("button", { name: /HP Ratio/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Data Extractor/ }));

    expect(screen.getByRole("button", { name: /HP Ratio/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Data Extractor/ })).toHaveAttribute("aria-expanded", "true");
  });

  it("keeps static data and data extractor adjacent between event trigger and logic", () => {
    render(<Sidebar definitions={splitDataCategoryDefinitions} />);

    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Event Trigger",
      "Static Data",
      "Data Extractor",
      "Logic",
      "Action",
    ]);
  });

  it("collapses an expanded category when its header is clicked", () => {
    render(<Sidebar definitions={twoCategoryDefinitions} />);

    expect(screen.getByRole("button", { name: /Entered \/ Attacked/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Event Trigger/ }));

    expect(screen.queryByRole("button", { name: /Entered \/ Attacked/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Event Trigger/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("shows the empty state when there are no definitions", () => {
    render(<Sidebar definitions={[]} />);

    expect(screen.getByText("No node definitions available.")).toBeVisible();
  });

  it("collapses and reopens the toolbox from the chevron handle", () => {
    render(<Sidebar definitions={authorableNodeDefinitions} />);

    const toggle = screen.getByRole("button", { name: "Close node toolbox" });
    const toolbox = screen.getByRole("complementary", { name: "Node toolbox" });

    expect(within(toggle).getByText("Toolbox")).toBeInTheDocument();
    expect(toggle).toHaveClass("ff-canvas__drawer-handle");

    fireEvent.click(toggle);

    expect(toolbox).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", { name: "Open node toolbox" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Open node toolbox" }));

    expect(toolbox).toHaveAttribute("aria-hidden", "false");
    expect(screen.getByRole("button", { name: "Close node toolbox" })).toBeInTheDocument();
  });

  it("restores the toolbox state from local storage on mount", () => {
    window.localStorage.setItem(
      UI_STATE_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        activeView: "visual",
        isSidebarOpen: false,
        isContractPanelOpen: true,
      }),
    );

    render(<Sidebar definitions={authorableNodeDefinitions} />);

    expect(document.getElementById("node-toolbox")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("button", { name: "Open node toolbox" })).toBeInTheDocument();
  });

  it("persists the toolbox state when toggled", () => {
    render(<Sidebar definitions={authorableNodeDefinitions} />);

    fireEvent.click(screen.getByRole("button", { name: "Close node toolbox" }));

    expect(JSON.parse(window.localStorage.getItem(UI_STATE_STORAGE_KEY) ?? "{}")).toMatchObject({
      isSidebarOpen: false,
      isContractPanelOpen: true,
      activeView: "visual",
    });
  });

  it("writes drag metadata including grab offset when a node drag starts", () => {
    render(<Sidebar definitions={singleCategoryDefinitions} />);

    const setData = vi.fn();
    const button = screen.getByRole("button", { name: /^Entered \/ Attacked$/ });

    fireEvent.dragStart(button, {
      dataTransfer: {
        effectAllowed: "uninitialized",
        setData,
      },
    });

    expect(setData).toHaveBeenCalledWith("application/reactflow", "enteredAttacked");
    expect(setData).toHaveBeenCalledWith("application/label", "Entered / Attacked");
    expect(setData).toHaveBeenCalledWith("application/x-offset", expect.stringMatching(/^\d+,\d+$/));
  });

  it("defaults to Cycle 8 v1 typed-socket nodes with a Legacy v0 toggle when definitions are omitted", () => {
    render(<Sidebar />);

    const v1Tab = screen.getByRole("tab", { name: "Cycle 8 v1" });
    const legacyTab = screen.getByRole("tab", { name: "Legacy v0" });

    expect(v1Tab).toHaveAttribute("aria-selected", "true");
    expect(legacyTab).toHaveAttribute("aria-selected", "false");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toContain("Entity Action / Policy");

    fireEvent.click(legacyTab);

    expect(legacyTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toContain("Event Trigger");
  });
});