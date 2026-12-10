import type { FlowEdge, FlowNode } from "../types/nodes";
import type { V1WorldManifestBundle, V1WorldTargetId } from "../data/v1WorldManifests";
import { emitV1FlowPlan, type V1EmittedFlowPlan } from "./v1Emitter";
import { compileV1MovePackage, type V1CompilePackageResult, type V1WorldSourceSnapshot } from "./v1MoveCompiler";

export interface CompileV1FlowRequest {
  readonly nodes: readonly FlowNode[];
  readonly edges: readonly FlowEdge[];
  readonly moduleName?: string;
  readonly targetId?: V1WorldTargetId;
  readonly manifestOverride?: V1WorldManifestBundle;
  readonly sourceSnapshot?: V1WorldSourceSnapshot;
  readonly skipWasmBuild?: boolean;
}

export interface CompileV1FlowResult {
  readonly ok: boolean;
  readonly plan: V1EmittedFlowPlan;
  readonly build: V1CompilePackageResult | null;
}

/**
 * End-to-end v1 compilation pipeline: validates the typed-socket graph, emits
 * Move 2024 source (or bypasses Move publishing on the zero-Move fast path),
 * and compiles deployable WASM bytecode linked to the target `world.json`.
 */
export async function compileV1Flow(request: CompileV1FlowRequest): Promise<CompileV1FlowResult> {
  const plan = emitV1FlowPlan({
    nodes: request.nodes,
    edges: request.edges,
    moduleName: request.moduleName,
    targetId: request.targetId,
    manifestOverride: request.manifestOverride,
  });

  if (!plan.ok) {
    return { ok: false, plan, build: null };
  }

  if (!plan.movePublishRequired || request.skipWasmBuild === true) {
    return { ok: true, plan, build: null };
  }

  const build = await compileV1MovePackage({
    packageName: plan.packageName,
    moduleFileName: plan.moduleFileName,
    moveSource: plan.moveSource,
    targetId: plan.targetId,
    dependencies: plan.dependencies,
    manifestOverride: request.manifestOverride,
    sourceSnapshot: request.sourceSnapshot,
  });

  return {
    ok: build.ok,
    plan,
    build,
  };
}
