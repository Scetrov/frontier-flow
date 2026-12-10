import { isV1Graph } from "../data/v1NodeDefinitions";
import { buildIrGraph } from "./irBuilder";
import { emitMove } from "./emitter";
import { compileMove } from "./moveCompiler";
import { optimiseGraph } from "./optimiser";
import { collectSanitizationDiagnostics, sanitizeGraph } from "./sanitizer";
import type { CompilerDiagnostic, GeneratedContractArtifact, PipelineInput, PipelineResult } from "./types";
import { validateGraph } from "./validator";
import { buildV1RootMoveToml } from "./v1MoveCompiler";
import { compileV1Flow } from "./v1Pipeline";

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) {
    throw new DOMException("Compilation aborted", "AbortError");
  }
}

/**
 * Execute the full graph-to-WASM compilation pipeline.
 */
export async function compilePipeline({ nodes, edges, moduleName, signal }: PipelineInput): Promise<PipelineResult> {
  throwIfAborted(signal);

  if (isV1Graph(nodes)) {
    const v1Result = await compileV1Flow({ nodes, edges, moduleName });
    throwIfAborted(signal);

    const diagnostics: CompilerDiagnostic[] = v1Result.plan.diagnostics.map((d) => ({
      severity: d.severity,
      rawMessage: d.message,
      userMessage: d.message,
      line: null,
      reactFlowNodeId: d.nodeId,
      socketId: null,
      stage: "validation",
    }));

    if (!v1Result.ok) {
      if (v1Result.build && !v1Result.build.ok) {
        diagnostics.push({
          severity: "error",
          rawMessage: v1Result.build.error,
          userMessage: v1Result.build.error,
          line: null,
          reactFlowNodeId: null,
          socketId: null,
          stage: "compilation",
        });
      }
      return {
        status: { state: "error", diagnostics },
        diagnostics,
        code: v1Result.plan.moveSource || null,
        sourceMap: [],
        optimizationReport: null,
        artifact: null,
      };
    }

    const code = v1Result.plan.movePublishRequired
      ? v1Result.plan.moveSource
      : `// Zero-Move Cycle 8 v1 recipe (${v1Result.plan.flowKind})\n// Ready for direct owner setup PTB (${String(v1Result.plan.requirements.length)} built-in requirements).`;
    const bytecode = v1Result.build && v1Result.build.ok ? [...v1Result.build.modules] : [];
    const dependencies = v1Result.build && v1Result.build.ok ? [...v1Result.build.dependencies] : [];
    const artifact: GeneratedContractArtifact = {
      moduleName: v1Result.plan.moduleName,
      sourceFilePath: `sources/${v1Result.plan.moduleFileName}`,
      moveToml: buildV1RootMoveToml(v1Result.plan.packageName, v1Result.plan.dependencies),
      moveSource: code,
      sourceMap: [],
      dependencies,
      bytecodeModules: bytecode,
    };

    return {
      status: { state: "compiled", bytecode, artifact },
      diagnostics,
      code,
      sourceMap: [],
      optimizationReport: null,
      artifact,
    };
  }

  const irGraph = buildIrGraph(nodes, edges, moduleName);

  throwIfAborted(signal);
  const validation = validateGraph(irGraph);
  if (!validation.valid) {
    return {
      status: { state: "error", diagnostics: validation.diagnostics },
      diagnostics: validation.diagnostics,
      code: null,
      sourceMap: null,
      optimizationReport: null,
      artifact: null,
    };
  }

  throwIfAborted(signal);
  const sanitizationDiagnostics = collectSanitizationDiagnostics(irGraph);
  if (sanitizationDiagnostics.some((diagnostic) => diagnostic.severity === "error")) {
    return {
      status: { state: "error", diagnostics: sanitizationDiagnostics },
      diagnostics: sanitizationDiagnostics,
      code: null,
      sourceMap: null,
      optimizationReport: null,
      artifact: null,
    };
  }

  const sanitizedGraph = sanitizeGraph(irGraph);
  const { graph: optimisedGraph, report } = optimiseGraph(sanitizedGraph);
  const emitted = emitMove(optimisedGraph);

  throwIfAborted(signal);
  const compileResult = await compileMove(emitted.artifact);
  throwIfAborted(signal);

  if (!compileResult.success || compileResult.modules === null) {
    const diagnostics = compileResult.errors ?? [];
    return {
      status: { state: "error", diagnostics, artifact: compileResult.artifact ?? emitted.artifact },
      diagnostics,
      code: emitted.code,
      sourceMap: emitted.sourceMap,
      optimizationReport: report,
      artifact: compileResult.artifact ?? emitted.artifact,
    };
  }

  return {
    status: {
      state: "compiled",
      bytecode: compileResult.modules,
      artifact: compileResult.artifact ?? emitted.artifact,
    },
    diagnostics: compileResult.warnings,
    code: emitted.code,
    sourceMap: emitted.sourceMap,
    optimizationReport: report,
    artifact: compileResult.artifact ?? emitted.artifact,
  };
}