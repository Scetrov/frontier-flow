import { seededSmartTurretExtensionFixtures } from "../__fixtures__/graphs/smartTurretExtensionFixtures";
import { createNamedFlowContract, type NamedFlowContract } from "../utils/contractStorage";

import { createFlowFromGraphFixture } from "./kitchenSinkFlow";
import { V1_EXAMPLE_FLOWS } from "./v1ExampleFlows";

/**
 * Curated Cycle 8 World Contracts v1 starter flows (all 7 player-writable flows).
 */
export const seededV1ExampleContracts: readonly NamedFlowContract[] = V1_EXAMPLE_FLOWS.map((flow) =>
  createNamedFlowContract(flow.name, flow.nodes, flow.edges, {
    id: `seed:${flow.id}`,
    description: flow.description,
    updatedAt: new Date(0).toISOString(),
    isSeeded: true,
  }),
);

/**
 * Curated seeded example contracts shown in the Load panel on a clean workspace.
 */
export const seededExampleContracts: readonly NamedFlowContract[] = [
  ...seededV1ExampleContracts,
  ...seededSmartTurretExtensionFixtures.flatMap((fixture) => {
    try {
      const flow = createFlowFromGraphFixture(fixture.fixture);

      return [
        createNamedFlowContract(fixture.name, flow.nodes, flow.edges, {
          id: `seed:${fixture.id}`,
          description: fixture.description,
          updatedAt: new Date(0).toISOString(),
          isSeeded: true,
          legacyReadOnly: true,
        }),
      ];
    } catch {
      return [];
    }
  }),
];