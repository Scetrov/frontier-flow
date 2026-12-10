import { V1_EXAMPLE_FLOWS } from "../src/data/v1ExampleFlows";
import { compileV1Flow } from "../src/compiler/v1Pipeline";
import { loadBundledV1WorldSourceSnapshot } from "../src/compiler/v1MoveCompiler";
import { getV1WorldManifest } from "../src/data/v1WorldManifests";
import { getV1NodeDefinition } from "../src/data/v1NodeDefinitions";
import type { FlowEdge, FlowNode } from "../src/types/nodes";

async function main(): Promise<void> {
  const snapshot = await loadBundledV1WorldSourceSnapshot();
  const devManifest = getV1WorldManifest("testnet:dev");
  const testManifest = getV1WorldManifest("testnet:test");

  for (const template of V1_EXAMPLE_FLOWS) {
    const result = await compileV1Flow({
      nodes: template.nodes,
      edges: template.edges,
      moduleName: template.id.replace(/-/g, "_"),
      targetId: "testnet:dev",
      sourceSnapshot: snapshot,
    });

    if (!result.ok) {
      const msg = result.build && !result.build.ok
        ? result.build.error
        : result.plan.diagnostics.map((d) => d.message).join("; ");
      throw new Error(`Failed to compile ${template.id} on testnet:dev: ${msg}`);
    }

    if (result.plan.movePublishRequired) {
      if (result.build === null || !result.build.ok || result.build.modules.length !== 1) {
        throw new Error(`Expected 1 compiled Move module for ${template.id}`);
      }
      if (!result.build.dependencies.includes(devManifest.packages.core!.publishedAt)) {
        throw new Error(`Compiled dependencies for ${template.id} missing dev core address`);
      }
      console.log(`✔ ${template.id} (testnet:dev): 1 Move module (${result.build.modules[0].length} bytes), ${result.build.dependencies.length} deps`);
    } else {
      console.log(`✔ ${template.id} (testnet:dev): Zero-Move fast path (${result.plan.requirements.length} built-in requirements)`);
    }
  }

  // Also compile Flow #5 WITH optional Check Variant Purity custom Move node + Flow #6 on testnet:test (SUI fallback)!
  const kitTemplate = V1_EXAMPLE_FLOWS.find((f) => f.flowKind === "kit-bundler")!;
  const numDef = getV1NodeDefinition("numberConstant")!;
  const purityDef = getV1NodeDefinition("checkVariantPurity")!;
  const kitNodes: FlowNode[] = [
    ...kitTemplate.nodes,
    { id: "min_purity", type: "numberConstant", position: { x: 30, y: 1050 }, data: { ...numDef, fields: { label: "Min Purity", value: 80 } } },
    { id: "req_purity", type: "checkVariantPurity", position: { x: 360, y: 980 }, data: { ...purityDef, fields: { propertyId: 4 } } },
  ];
  const kitEdges: FlowEdge[] = [
    ...kitTemplate.edges,
    { id: "e_pur_val", source: "min_purity", sourceHandle: "value", target: "req_purity", targetHandle: "min_purity" },
    { id: "e_pur_sink", source: "req_purity", sourceHandle: "req", target: "sink_action", targetHandle: "req_5" },
  ];
  const purityResult = await compileV1Flow({
    nodes: kitNodes,
    edges: kitEdges,
    moduleName: "v1_kit_purity",
    targetId: "testnet:test",
    sourceSnapshot: snapshot,
  });
  if (!purityResult.ok || purityResult.build === null || !purityResult.build.ok) {
    throw new Error(`Failed Flow #5 purity compile on testnet:test: ${purityResult.build && !purityResult.build.ok ? purityResult.build.error : "unknown"}`);
  }
  if (!purityResult.build.dependencies.includes(testManifest.packages.core!.publishedAt)) {
    throw new Error("Flow #5 purity compile missing testnet:test core address");
  }
  console.log(`✔ v1-kit-bundler+purity (testnet:test): 1 Move module (${purityResult.build.modules[0].length} bytes)`);

  // Also compile Flow #6 on testnet:test (SUI fallback)
  const billboard = V1_EXAMPLE_FLOWS.find((f) => f.flowKind === "rentable-billboard")!;
  const testBillboard = await compileV1Flow({
    nodes: billboard.nodes,
    edges: billboard.edges,
    moduleName: "v1_billboard_test",
    targetId: "testnet:test",
    sourceSnapshot: snapshot,
  });
  if (!testBillboard.ok || testBillboard.build === null || !testBillboard.build.ok) {
    throw new Error(`Failed Flow #6 on testnet:test: ${testBillboard.build && !testBillboard.build.ok ? testBillboard.build.error : "unknown"}`);
  }
  console.log(`✔ v1-rentable-billboard (testnet:test · SUI): 1 Move module (${testBillboard.build.modules[0].length} bytes)`);
}

await main();
