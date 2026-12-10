import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { setMoveBuilderGitHubAccessTokenProvider } from "./compiler/moveBuilderLite";
import type { CompilationStatus, CompilerDiagnostic, DeploymentStatus, DeploymentTargetId } from "./compiler/types";
import AlphaBanner from "./components/AlphaBanner";
import DeploymentProgressModal from "./components/DeploymentProgressModal";
import Footer from "./components/Footer";
import Header from "./components/Header";
import PrivacyNoticeBanner from "./components/PrivacyNoticeBanner";
import type { PrimaryView } from "./components/Header";
import { seededExampleContracts } from "./data/exampleContracts";
import { subscribeToLocalEnvironmentChanges } from "./data/localEnvironment";
import { createDefaultContractFlow } from "./data/kitchenSinkFlow";
import useGitHubAuth from "./hooks/useGitHubAuth";
import { useDeployment } from "./hooks/useDeployment";
import { useTutorial } from "./hooks/useTutorial";
import type { GraphTransferWalletBridge } from "./hooks/useGraphTransfer";
import { useGraphTransferWalletBridge } from "./hooks/useGraphTransferWalletBridge";
import type { GitHubAccessState, GitHubFailureClassification, PendingGitHubRetryContext } from "./types/githubAuth";
import type { RemediationNotice } from "./types/nodes";
import type { StoredDeploymentState } from "./types/authorization";
import { useHasSharedExtensions } from "./hooks/useSharedExtensions";
import { loadSharedExtensions } from "./utils/sharedExtensionStorage";
import { isOnboardingPath } from "./utils/onboardingLink";
import { classifyGitHubErrorMessage } from "./utils/githubAuthClient";
import { createNamedFlowContract, loadContractLibrary } from "./utils/contractStorage";
import { createCompilationGraphKey } from "./utils/compilationGraphKey";
import { loadCompilationState, saveCompilationState, type PersistedCompilationState } from "./utils/compilationStateStorage";
import { loadActiveContractName, loadDeploymentState, validateDeploymentState } from "./utils/deploymentStateStorage";
import { mergeDeploymentStatus } from "./utils/mergeDeploymentStatus";
import { acknowledgePrivacyNotice, shouldShowPrivacyNotice } from "./utils/privacyNoticeStorage";
import { loadUiState, mergeUiState } from "./utils/uiStateStorage";

const defaultContractFlow = createDefaultContractFlow();
const defaultContractName = "Starter Contract";
const AuthorizeView = lazy(() => import("./components/AuthorizeView"));
const CanvasWorkspace = lazy(() => import("./components/CanvasWorkspace"));
const DeployWorkflowView = lazy(() => import("./components/DeployWorkflowView"));
const KitchenSinkPage = lazy(() => import("./components/KitchenSinkPage"));
const IconPreviewPage = lazy(() => import("./components/IconPreviewPage"));
const ColophonPage = lazy(() => import("./components/ColophonPage"));
const OnboardPage = lazy(() => import("./components/OnboardPage"));
const MoveSourcePanel = lazy(() => import("./components/MoveSourcePanel"));
const Sidebar = lazy(() => import("./components/Sidebar"));
const TutorialOverlay = lazy(() => import("./components/TutorialOverlay"));
const VisualDeploymentTargetSelector = lazy(() => import("./components/VisualDeploymentTargetSelector"));

interface InitialAppState {
  readonly activeView: PrimaryView;
  readonly compilationSnapshot: PersistedCompilationState | null;
  readonly selectedDeploymentTarget: DeploymentTargetId;
}

interface FocusedDiagnosticSelection {
  readonly nodeId: string;
  readonly requestKey: number;
}

interface AppMainContentProps {
  readonly activeView: PrimaryView;
  readonly authorizeDeploymentState: StoredDeploymentState | null;
  readonly deployment: ReturnType<typeof useDeployment>;
  readonly displayStatus: CompilationStatus;
  readonly focusedDiagnosticSelection: FocusedDiagnosticSelection | null;
  readonly graphTransferWalletBridge: GraphTransferWalletBridge;
  readonly moveSourceCode: string | null;
  readonly onMoveRebuild: () => Promise<void>;
  readonly onCompilationStateChange: (
    status: CompilationStatus,
    nextDiagnostics: readonly CompilerDiagnostic[],
    nextSourceCode: string | null,
    artifactMoveSource?: string | null,
  ) => void;
  readonly onRegisterContractPanelVisibility: (setContractPanelOpen: (open: boolean) => void) => void;
  readonly onRegisterInsertDemoNode: (insertDemoNode: () => void) => void;
  readonly onRemediationNoticesChange: (notices: readonly RemediationNotice[]) => void;
  readonly onRegisterRemoveDemoNode: (removeDemoNode: () => void) => void;
  readonly onRegisterSidebarVisibility: (setSidebarOpen: (open: boolean) => void) => void;
  readonly onSelectedDeploymentTargetChange: (target: DeploymentTargetId) => void;
  readonly onViewChange: (view: PrimaryView) => void;
  readonly selectedDeploymentTarget: DeploymentTargetId;
}

interface VisualWorkspaceViewProps {
  readonly focusedDiagnosticSelection: FocusedDiagnosticSelection | null;
  readonly graphTransferWalletBridge: GraphTransferWalletBridge;
  readonly onCompilationStateChange: AppMainContentProps["onCompilationStateChange"];
  readonly onRegisterContractPanelVisibility: (setContractPanelOpen: (open: boolean) => void) => void;
  readonly onRegisterInsertDemoNode: (insertDemoNode: () => void) => void;
  readonly onRemediationNoticesChange: (notices: readonly RemediationNotice[]) => void;
  readonly onRegisterRemoveDemoNode: (removeDemoNode: () => void) => void;
  readonly onRegisterSidebarVisibility: (setSidebarOpen: (open: boolean) => void) => void;
  readonly onSelectedDeploymentTargetChange: (target: DeploymentTargetId) => void;
  readonly selectedDeploymentTarget: DeploymentTargetId;
}

interface StandardAppLayoutProps {
  readonly activeView: PrimaryView;
  readonly authorizeDeploymentState: StoredDeploymentState | null;
  readonly deployment: ReturnType<typeof useDeployment>;
  readonly diagnostics: readonly CompilerDiagnostic[];
  readonly displayStatus: CompilationStatus;
  readonly focusedDiagnosticSelection: FocusedDiagnosticSelection | null;
  readonly gitHubAccessState: GitHubAccessState;
  readonly gitHubIncident: GitHubIncident | null;
  readonly hasGitHubAuth: boolean;
  readonly graphTransferWalletBridge: GraphTransferWalletBridge;
  readonly isPrivacyNoticeVisible: boolean;
  readonly isCompiling: boolean;
  readonly isCompiledWorkflowReady: boolean;
  readonly isKitchenSinkRoute: boolean;
  readonly moveSourceCode: string | null;
  readonly onDismissGitHubIncident: () => void;
  readonly onDismissPrivacyNotice: () => void;
  readonly onGitHubSignIn: () => Promise<boolean>;
  readonly onGitHubSignOut: () => void;
  readonly onMoveRebuild: () => Promise<void>;
  readonly onCompilationStateChange: AppMainContentProps["onCompilationStateChange"];
  readonly onRegisterContractPanelVisibility: (setContractPanelOpen: (open: boolean) => void) => void;
  readonly onRegisterInsertDemoNode: (insertDemoNode: () => void) => void;
  readonly onRemediationNoticesChange: (notices: readonly RemediationNotice[]) => void;
  readonly onRegisterRemoveDemoNode: (removeDemoNode: () => void) => void;
  readonly onRegisterSidebarVisibility: (setSidebarOpen: (open: boolean) => void) => void;
  readonly onSelectDiagnostic: (nodeId: string) => void;
  readonly onStartTutorial: () => void;
  readonly onViewChange: (view: PrimaryView) => void;
  readonly remediationNotices: readonly RemediationNotice[];
  readonly selectedDeploymentTarget: DeploymentTargetId;
  readonly tutorialOverlay: React.ReactNode;
  readonly transientStatusMessage: {
    readonly tone: "error" | "info" | "success";
    readonly text: string;
  } | null;
}

interface TransientStatusMessage {
  readonly tone: "error" | "info" | "success";
  readonly text: string;
}

interface GitHubIncident {
  readonly failure: GitHubFailureClassification;
  readonly rawMessage: string;
  readonly signature: string;
}

interface StandardAppController {
  readonly authorizeDeploymentState: StoredDeploymentState | null;
  readonly deployment: ReturnType<typeof useDeployment>;
  readonly diagnostics: readonly CompilerDiagnostic[];
  readonly displayStatus: CompilationStatus;
  readonly focusedDiagnosticSelection: FocusedDiagnosticSelection | null;
  readonly isCompiling: boolean;
  readonly isCompiledWorkflowReady: boolean;
  readonly moveSourceCode: string | null;
  readonly onCompilationStateChange: AppMainContentProps["onCompilationStateChange"];
  readonly onMoveRebuild: () => Promise<void>;
  readonly onSelectDiagnostic: (nodeId: string) => void;
  readonly remediationNotices: readonly RemediationNotice[];
  readonly resolvedActiveView: PrimaryView;
  readonly selectedDeploymentTarget: DeploymentTargetId;
  readonly setActiveView: (view: PrimaryView) => void;
  readonly setRemediationNotices: (notices: readonly RemediationNotice[]) => void;
  readonly transientStatusMessage: TransientStatusMessage | null;
}

interface EffectiveCompilationState {
  readonly diagnostics: readonly CompilerDiagnostic[];
  readonly moveSourceCode: string | null;
  readonly status: CompilationStatus;
}

interface MoveRebuildStateSetters {
  readonly setCompilationStatus: (status: CompilationStatus) => void;
  readonly setDiagnostics: (diagnostics: readonly CompilerDiagnostic[]) => void;
  readonly setMoveSourceCode: (code: string | null) => void;
  readonly setTransientStatusMessage: (message: TransientStatusMessage) => void;
}

function MainContentFallback(props: { readonly ariaLabel: string }) {
  return <div aria-label={props.ariaLabel} className="flex flex-1 min-h-0 overflow-hidden border-y border-[var(--ui-border-dark)]" />;
}

function getBrowserStorage(): Storage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

function getCurrentContractGraphKey(storage = getBrowserStorage()): string {
  const fallbackContract = createNamedFlowContract(defaultContractName, defaultContractFlow.nodes, defaultContractFlow.edges);
  const contractLibrary = loadContractLibrary(storage, fallbackContract, seededExampleContracts);
  const activeContract = contractLibrary.contracts.find((contract) => contract.name === contractLibrary.activeContractName) ?? fallbackContract;

  return createCompilationGraphKey(activeContract.nodes, activeContract.edges, activeContract.name);
}

function getCurrentActiveContract(storage = getBrowserStorage()) {
  const fallbackContract = createNamedFlowContract(defaultContractName, defaultContractFlow.nodes, defaultContractFlow.edges);
  const contractLibrary = loadContractLibrary(storage, fallbackContract, seededExampleContracts);

  return contractLibrary.contracts.find((contract) => contract.name === contractLibrary.activeContractName) ?? fallbackContract;
}

function getCurrentDraftContractName(storage = getBrowserStorage()): string | null {
  return loadUiState(storage).currentDraftContractName;
}

function getInitialAppState(): InitialAppState {
  const storage = getBrowserStorage();
  const uiState = loadUiState(storage);
  const activeContractName = loadActiveContractName(storage);
  const currentGraphKey = getCurrentContractGraphKey(storage);
  const compilationSnapshot = loadCompilationState(storage);
  const deploymentState = loadDeploymentState(storage);
  const nextDeploymentState = deploymentState !== null && validateDeploymentState(deploymentState, {
    contractName: activeContractName,
    targetId: uiState.selectedDeploymentTarget,
  })
    ? deploymentState
    : null;
  const nextCompilationSnapshot = compilationSnapshot !== null && compilationSnapshot.graphKey === currentGraphKey
    ? compilationSnapshot
    : null;

  return {
    activeView: resolveInitialView(uiState.activeView, nextDeploymentState, loadSharedExtensions(storage).length > 0),
    compilationSnapshot: nextCompilationSnapshot,
    selectedDeploymentTarget: uiState.selectedDeploymentTarget,
  };
}

/**
 * Restore a persisted view only if it is currently exposed. Legacy v0 turret
 * views (`authorize`, `simulate`) are hidden for now while their components
 * remain in the codebase; persisted sessions fall back to `visual`.
 */
function resolveInitialView(
  storedView: PrimaryView,
  _deploymentState: StoredDeploymentState | null,
  _hasSharedExtensions: boolean,
): PrimaryView {
  if (storedView === "authorize" || storedView === "simulate") return "visual";
  return storedView;
}

function getValidatedDeploymentState(targetId: InitialAppState["selectedDeploymentTarget"]): StoredDeploymentState | null {
  const storage = getBrowserStorage();
  const deploymentState = loadDeploymentState(storage);

  if (deploymentState === null) {
    return null;
  }

  return validateDeploymentState(deploymentState, {
    contractName: loadActiveContractName(storage),
    targetId,
  })
    ? deploymentState
    : null;
}

function createPendingGitHubRetryContext(): PendingGitHubRetryContext {
  const capturedAt = Date.now();
  return {
    requestId: `compile:${getCurrentContractGraphKey()}:${String(capturedAt)}`,
    workflow: "compile",
    resource: "upstream Sui framework dependency fetch",
    capturedAt,
    retryCount: 0,
    uiReturnHint: "move",
  };
}

function getGitHubIncident(diagnostics: readonly CompilerDiagnostic[]): GitHubIncident | null {
  const diagnostic = diagnostics.find((candidate) => candidate.severity === "error" && candidate.stage === "compilation");
  if (diagnostic === undefined) {
    return null;
  }

  const failure = classifyGitHubErrorMessage(`${diagnostic.rawMessage} ${diagnostic.userMessage}`);
  if (failure === null) {
    return null;
  }

  return {
    failure,
    rawMessage: diagnostic.rawMessage,
    signature: `${failure.kind}:${diagnostic.rawMessage}`,
  };
}

function getVisibleGitHubIncident(
  gitHubIncident: GitHubIncident | null,
  dismissedGitHubIncidentSignature: string | null,
): GitHubIncident | null {
  return gitHubIncident !== null && gitHubIncident.signature !== dismissedGitHubIncidentSignature
    ? gitHubIncident
    : null;
}

function shouldRenderGitHubAuthNotice(accessState: GitHubAccessState, incident: GitHubIncident | null): boolean {
  return incident !== null || accessState.mode === "reauth-required" || accessState.lastFailureMessage !== null;
}

function getGitHubAuthNoticeMessage(accessState: GitHubAccessState, incident: GitHubIncident | null): string {
  if (accessState.lastFailureMessage != null) {
    return accessState.lastFailureMessage;
  }

  if (incident?.failure.kind === "rate-limit") {
    return "GitHub rate limited the blocked dependency fetch. Sign in with GitHub to retry this compile without losing your current workspace.";
  }

  if (accessState.mode === "reauth-required") {
    return "Your GitHub session needs to be renewed before the blocked dependency fetch can be retried.";
  }

  return "GitHub dependency access needs attention before the blocked workflow can resume.";
}

function GitHubAuthNotice(props: {
  readonly accessState: GitHubAccessState;
  readonly hasGitHubAuth: boolean;
  readonly incident: GitHubIncident | null;
  readonly onDismiss: () => void;
  readonly onSignIn: () => Promise<boolean>;
}) {
  const { accessState, hasGitHubAuth, incident, onDismiss, onSignIn } = props;
  const shouldRender = shouldRenderGitHubAuthNotice(accessState, incident);

  if (!shouldRender) {
    return null;
  }

  const showSignIn = hasGitHubAuth && (accessState.mode === "anonymous" || accessState.mode === "reauth-required");
  const message = getGitHubAuthNoticeMessage(accessState, incident);

  return (
    <div className="border-b border-[var(--ui-border-dark)] bg-[rgba(32,20,13,0.94)] px-4 py-3 text-[var(--cream-white)] sm:px-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <p className="text-sm leading-6 text-[var(--cream-white)]">{message}</p>
        <div className="flex flex-wrap items-center gap-2">
          {showSignIn ? (
            <button className="ff-header__button" onClick={() => { void onSignIn(); }} type="button">
              Sign in with GitHub
            </button>
          ) : null}
          <button className="ff-header__button" onClick={onDismiss} type="button">
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}

function VisualWorkspaceView({
  focusedDiagnosticSelection,
  graphTransferWalletBridge,
  onCompilationStateChange,
  onRegisterContractPanelVisibility,
  onRegisterInsertDemoNode,
  onRemediationNoticesChange,
  onRegisterRemoveDemoNode,
  onRegisterSidebarVisibility,
  onSelectedDeploymentTargetChange,
  selectedDeploymentTarget,
}: VisualWorkspaceViewProps) {
  return (
    <Suspense fallback={<MainContentFallback ariaLabel="Visual workspace loading" />}>
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <section
          aria-label="Node editor canvas"
          className="relative flex-1 overflow-hidden border-y border-[var(--ui-border-dark)]"
        >
          <div className="ff-visual-target-selector__anchor">
            <VisualDeploymentTargetSelector
              onTargetChange={onSelectedDeploymentTargetChange}
              selectedTarget={selectedDeploymentTarget}
            />
          </div>
          <CanvasWorkspace
            focusedDiagnosticNodeId={focusedDiagnosticSelection?.nodeId ?? null}
            focusedDiagnosticRequestKey={focusedDiagnosticSelection?.requestKey ?? 0}
            graphTransferWalletBridge={graphTransferWalletBridge}
            initialContractName={defaultContractName}
            initialEdges={defaultContractFlow.edges}
            initialNodes={defaultContractFlow.nodes}
            onRegisterContractPanelVisibility={onRegisterContractPanelVisibility}
            onCompilationStateChange={onCompilationStateChange}
            onInsertDemoNode={onRegisterInsertDemoNode}
            onRemoveDemoNode={onRegisterRemoveDemoNode}
            onRemediationNoticesChange={onRemediationNoticesChange}
          />
        </section>
        <Sidebar onRegisterSidebarVisibility={onRegisterSidebarVisibility} />
      </div>
    </Suspense>
  );
}

function MoveSourceView({ displayStatus, moveSourceCode, onMoveRebuild }: Pick<AppMainContentProps, "displayStatus" | "moveSourceCode" | "onMoveRebuild">) {
  return (
    <Suspense fallback={<MainContentFallback ariaLabel="Move source loading" />}>
      <div className="flex flex-1 min-h-0 overflow-hidden border-y border-[var(--ui-border-dark)]">
        <MoveSourcePanel onRebuild={onMoveRebuild} sourceCode={moveSourceCode} status={displayStatus} />
      </div>
    </Suspense>
  );
}

function AppMainContent({
  activeView,
  authorizeDeploymentState,
  deployment,
  displayStatus,
  focusedDiagnosticSelection,
  graphTransferWalletBridge,
  moveSourceCode,
  onMoveRebuild,
  onCompilationStateChange,
  onRegisterContractPanelVisibility,
  onRegisterInsertDemoNode,
  onRemediationNoticesChange,
  onRegisterRemoveDemoNode,
  onRegisterSidebarVisibility,
  onSelectedDeploymentTargetChange,
  onViewChange,
  selectedDeploymentTarget,
}: AppMainContentProps) {
  if (activeView === "visual") {
    return (
      <VisualWorkspaceView
        focusedDiagnosticSelection={focusedDiagnosticSelection}
        graphTransferWalletBridge={graphTransferWalletBridge}
        onCompilationStateChange={onCompilationStateChange}
        onRegisterContractPanelVisibility={onRegisterContractPanelVisibility}
        onRegisterInsertDemoNode={onRegisterInsertDemoNode}
        onRemediationNoticesChange={onRemediationNoticesChange}
        onRegisterRemoveDemoNode={onRegisterRemoveDemoNode}
        onRegisterSidebarVisibility={onRegisterSidebarVisibility}
        onSelectedDeploymentTargetChange={onSelectedDeploymentTargetChange}
        selectedDeploymentTarget={selectedDeploymentTarget}
      />
    );
  }

  if (activeView === "deploy") {
    const activeContract = getCurrentActiveContract();
    return (
      <Suspense fallback={<MainContentFallback ariaLabel="Deploy workflow loading" />}>
        <DeployWorkflowView
          activeEdges={activeContract.edges}
          activeNodes={activeContract.nodes}
          deployment={deployment}
          deploymentState={authorizeDeploymentState}
        />
      </Suspense>
    );
  }

  if (activeView === "authorize" || activeView === "simulate") {
    return (
      <Suspense fallback={<MainContentFallback ariaLabel="Authorize workflow loading" />}>
        <AuthorizeView activeView={activeView} deploymentState={authorizeDeploymentState} onViewChange={onViewChange} />
      </Suspense>
    );
  }

  return <MoveSourceView displayStatus={displayStatus} moveSourceCode={moveSourceCode} onMoveRebuild={onMoveRebuild} />;
}

function getLiveDeploymentState(
  deploymentStatus: DeploymentStatus | null,
  latestAttempt: ReturnType<typeof useDeployment>["latestAttempt"],
): StoredDeploymentState | null {
  if (!hasLiveDeploymentSnapshot(deploymentStatus, latestAttempt)) {
    return null;
  }

  if (latestAttempt.moduleName === undefined) {
    return null;
  }

  if (latestAttempt.confirmationReference === undefined) {
    return null;
  }

  return {
    version: 1,
    packageId: latestAttempt.packageId,
    moduleName: latestAttempt.moduleName,
    targetId: latestAttempt.targetId,
    transactionDigest: latestAttempt.confirmationReference,
    deployedAt: new Date(latestAttempt.endedAt ?? latestAttempt.startedAt).toISOString(),
    contractName: loadActiveContractName(getBrowserStorage()) ?? latestAttempt.moduleName,
    sourceVersionTag: latestAttempt.sourceVersionTag,
    builderToolchainVersion: latestAttempt.builderToolchainVersion,
  };
}

function hasLiveDeploymentSnapshot(
  deploymentStatus: DeploymentStatus | null,
  latestAttempt: ReturnType<typeof useDeployment>["latestAttempt"],
): latestAttempt is NonNullable<ReturnType<typeof useDeployment>["latestAttempt"]> & { readonly packageId: string; readonly outcome: "succeeded" } {
  return deploymentStatus?.status === "deployed"
    && latestAttempt?.packageId !== undefined
    && latestAttempt.outcome === "succeeded";
}

function hasCompiledWorkflowAccess(status: CompilationStatus): boolean {
  return status.state === "compiled" || status.state === "error";
}

function resolveActiveView(input: {
  readonly activeView: PrimaryView;
  readonly authorizeDeploymentState: StoredDeploymentState | null;
  readonly canAccessCompiledWorkflow: boolean;
  readonly hasSharedExtensions: boolean;
}): PrimaryView {
  if (input.activeView === "authorize" || input.activeView === "simulate") {
    return "visual";
  }

  if ((input.activeView === "move" || input.activeView === "deploy") && !input.canAccessCompiledWorkflow) {
    return "visual";
  }

  return input.activeView;
}

function StandardAppMainShell(props: Pick<
  StandardAppLayoutProps,
  | "activeView"
  | "authorizeDeploymentState"
  | "deployment"
  | "displayStatus"
  | "focusedDiagnosticSelection"
  | "graphTransferWalletBridge"
  | "isKitchenSinkRoute"
  | "moveSourceCode"
  | "onMoveRebuild"
  | "onCompilationStateChange"
  | "onRegisterContractPanelVisibility"
  | "onRegisterInsertDemoNode"
  | "onRemediationNoticesChange"
  | "onRegisterRemoveDemoNode"
  | "onRegisterSidebarVisibility"
  | "onViewChange"
  | "selectedDeploymentTarget"
>) {
  if (props.isKitchenSinkRoute) {
    return (
      <Suspense fallback={<main className="flex flex-1 min-h-0" aria-label="Application shell"><h1 className="sr-only">Frontier Flow</h1></main>}>
        <KitchenSinkPage />
      </Suspense>
    );
  }

  return (
    <main className="relative flex flex-1 min-h-0 overflow-hidden" aria-label="Application shell">
      <h1 className="sr-only">Frontier Flow</h1>
      <AppMainContent
        activeView={props.activeView}
        authorizeDeploymentState={props.authorizeDeploymentState}
        deployment={props.deployment}
        displayStatus={props.displayStatus}
        focusedDiagnosticSelection={props.focusedDiagnosticSelection}
        graphTransferWalletBridge={props.graphTransferWalletBridge}
        moveSourceCode={props.moveSourceCode}
        onMoveRebuild={props.onMoveRebuild}
        onCompilationStateChange={props.onCompilationStateChange}
        onRegisterContractPanelVisibility={props.onRegisterContractPanelVisibility}
        onRegisterInsertDemoNode={props.onRegisterInsertDemoNode}
        onRemediationNoticesChange={props.onRemediationNoticesChange}
        onRegisterRemoveDemoNode={props.onRegisterRemoveDemoNode}
        onRegisterSidebarVisibility={props.onRegisterSidebarVisibility}
        onSelectedDeploymentTargetChange={props.deployment.setSelectedTarget}
        onViewChange={props.onViewChange}
        selectedDeploymentTarget={props.selectedDeploymentTarget}
      />
    </main>
  );
}

function StandardAppOverlays(props: Pick<
  StandardAppLayoutProps,
  | "deployment"
  | "diagnostics"
  | "isPrivacyNoticeVisible"
  | "onDismissPrivacyNotice"
  | "onSelectDiagnostic"
  | "remediationNotices"
  | "displayStatus"
  | "transientStatusMessage"
  | "tutorialOverlay"
>) {
  return (
    <>
      {props.tutorialOverlay}
      {props.isPrivacyNoticeVisible ? <PrivacyNoticeBanner onDismiss={props.onDismissPrivacyNotice} /> : null}
      <Footer
        deploymentStatus={props.deployment.deploymentStatus}
        diagnostics={props.diagnostics}
        onSelectDiagnostic={props.onSelectDiagnostic}
        remediationNotices={props.remediationNotices}
        status={props.displayStatus}
        transientStatusMessage={props.transientStatusMessage}
      />
      {props.deployment.isProgressModalOpen ? (
        <DeploymentProgressModal
          latestAttempt={props.deployment.latestAttempt}
          onDismiss={props.deployment.dismissProgress}
          progress={props.deployment.progress}
        />
      ) : null}
    </>
  );
}

/**
 * Authorize is self-service: a turret owner may point at a package published by
 * anyone, so it stays reachable without a deployment. Simulate still needs a
 * contract to run against -- either their own or a saved shared one.
 */
function useWorkflowAccess(authorizeDeploymentState: StoredDeploymentState | null): {
  readonly hasAuthorizeAccess: boolean;
  readonly hasSimulateAccess: boolean;
} {
  const hasSharedExtensions = useHasSharedExtensions();
  return {
    hasAuthorizeAccess: true,
    hasSimulateAccess: authorizeDeploymentState !== null || hasSharedExtensions,
  };
}

function StandardAppLayout({
  activeView,
  authorizeDeploymentState,
  deployment,
  diagnostics,
  displayStatus,
  focusedDiagnosticSelection,
  gitHubAccessState,
  gitHubIncident,
  hasGitHubAuth,
  graphTransferWalletBridge,
  isPrivacyNoticeVisible,
  isCompiling,
  isCompiledWorkflowReady,
  isKitchenSinkRoute,
  moveSourceCode,
  onDismissGitHubIncident,
  onDismissPrivacyNotice,
  onGitHubSignIn,
  onGitHubSignOut,
  onMoveRebuild,
  onCompilationStateChange,
  onRegisterContractPanelVisibility,
  onRegisterInsertDemoNode,
  onRemediationNoticesChange,
  onRegisterRemoveDemoNode,
  onRegisterSidebarVisibility,
  onSelectDiagnostic,
  onStartTutorial,
  onViewChange,
  remediationNotices,
  selectedDeploymentTarget,
  tutorialOverlay,
  transientStatusMessage,
}: StandardAppLayoutProps) {
  const { hasAuthorizeAccess, hasSimulateAccess } = useWorkflowAccess(authorizeDeploymentState);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Header
        activeView={activeView}
        canAccessDeploy={isCompiledWorkflowReady}
        canAccessMove={isCompiledWorkflowReady}
        gitHubAccessState={gitHubAccessState}
        hasGitHubAuth={hasGitHubAuth}
        hasAuthorizeAccess={hasAuthorizeAccess}
        hasSimulateAccess={hasSimulateAccess}
        isCompiling={isCompiling}
        onDetectedDeploymentTarget={(targetId) => {
          deployment.setSelectedTarget(targetId);
        }}
        onGitHubSignIn={() => { void onGitHubSignIn(); }}
        onGitHubSignOut={onGitHubSignOut}
        onStartTutorial={isKitchenSinkRoute ? undefined : onStartTutorial}
        onViewChange={isKitchenSinkRoute ? undefined : onViewChange}
        selectedDeploymentTarget={deployment.selectedTarget}
      />
      <AlphaBanner />
      {isKitchenSinkRoute ? null : (
        <GitHubAuthNotice
          accessState={gitHubAccessState}
          hasGitHubAuth={hasGitHubAuth}
          incident={gitHubIncident}
          onDismiss={onDismissGitHubIncident}
          onSignIn={onGitHubSignIn}
        />
      )}
      <StandardAppMainShell
        activeView={activeView}
        authorizeDeploymentState={authorizeDeploymentState}
        deployment={deployment}
        displayStatus={displayStatus}
        focusedDiagnosticSelection={focusedDiagnosticSelection}
        graphTransferWalletBridge={graphTransferWalletBridge}
        isKitchenSinkRoute={isKitchenSinkRoute}
        moveSourceCode={moveSourceCode}
        onMoveRebuild={onMoveRebuild}
        onCompilationStateChange={onCompilationStateChange}
        onRegisterContractPanelVisibility={onRegisterContractPanelVisibility}
        onRegisterInsertDemoNode={onRegisterInsertDemoNode}
        onRemediationNoticesChange={onRemediationNoticesChange}
        onRegisterRemoveDemoNode={onRegisterRemoveDemoNode}
        onRegisterSidebarVisibility={onRegisterSidebarVisibility}
        onViewChange={onViewChange}
        selectedDeploymentTarget={selectedDeploymentTarget}
      />
      <StandardAppOverlays
        deployment={deployment}
        diagnostics={diagnostics}
        displayStatus={displayStatus}
        isPrivacyNoticeVisible={isPrivacyNoticeVisible}
        onDismissPrivacyNotice={onDismissPrivacyNotice}
        onSelectDiagnostic={onSelectDiagnostic}
        remediationNotices={remediationNotices}
        transientStatusMessage={transientStatusMessage}
        tutorialOverlay={tutorialOverlay}
      />
    </div>
  );
}

function createCompilationStateChangeHandler(
  setPersistedCompilationSnapshot: (snapshot: PersistedCompilationState) => void,
  setCompilationStatus: (status: CompilationStatus) => void,
  setDiagnostics: (diagnostics: readonly CompilerDiagnostic[]) => void,
  setMoveSourceCode: (code: string | null) => void,
) {
  return (
    status: CompilationStatus,
    nextDiagnostics: readonly CompilerDiagnostic[],
    nextSourceCode: string | null,
    artifactMoveSource?: string | null,
  ) => {
    const nextMoveSourceCode = artifactMoveSource ?? nextSourceCode;

    if (hasCompiledWorkflowAccess(status)) {
      const nextSnapshot: PersistedCompilationState = {
        version: 1,
        graphKey: getCurrentContractGraphKey(),
        status,
        diagnostics: nextDiagnostics,
        moveSourceCode: nextMoveSourceCode,
      };

      setPersistedCompilationSnapshot(nextSnapshot);
      saveCompilationState(getBrowserStorage(), nextSnapshot);
    }

    setCompilationStatus(status);
    setDiagnostics(nextDiagnostics);
    setMoveSourceCode(nextMoveSourceCode);
  };
}

function createFallbackDiagnostics(error: unknown): readonly CompilerDiagnostic[] {
  const rawMessage = error instanceof Error ? error.message : String(error);

  return [
    {
      severity: "error",
      rawMessage,
      line: null,
      reactFlowNodeId: null,
      socketId: null,
      userMessage: rawMessage,
    },
  ];
}

function useTransientStatusMessageTimeout(
  transientStatusMessage: TransientStatusMessage | null,
  setTransientStatusMessage: (message: TransientStatusMessage | null | ((current: TransientStatusMessage | null) => TransientStatusMessage | null)) => void,
): void {
  useEffect(() => {
    if (transientStatusMessage === null || transientStatusMessage.tone === "info") {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setTransientStatusMessage((currentMessage) => currentMessage === transientStatusMessage ? null : currentMessage);
    }, 2_500);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [setTransientStatusMessage, transientStatusMessage]);
}

function useMoveRebuildHandler(
  handleCompilationStateChange: AppMainContentProps["onCompilationStateChange"],
  stateSetters: MoveRebuildStateSetters,
): () => Promise<void> {
  return useCallback(async () => {
    const activeContract = getCurrentActiveContract();
    const moduleName = getCurrentDraftContractName() ?? activeContract.name;
    const { setCompilationStatus, setDiagnostics, setMoveSourceCode, setTransientStatusMessage } = stateSetters;

    setTransientStatusMessage({ tone: "info", text: "Rebuilding..." });
    setCompilationStatus({ state: "compiling" });
    setDiagnostics([]);
    setMoveSourceCode(null);

    try {
      const { compilePipeline } = await import("./compiler/pipeline");
      const result = await compilePipeline({
        nodes: activeContract.nodes,
        edges: activeContract.edges,
        moduleName,
      });

      handleCompilationStateChange(result.status, result.diagnostics, result.code, result.artifact?.moveSource ?? null);
      setTransientStatusMessage({
        tone: result.status.state === "compiled" ? "success" : "error",
        text: result.status.state === "compiled" ? "Rebuild success" : "Rebuild failed",
      });
    } catch (error: unknown) {
      const fallbackDiagnostics = createFallbackDiagnostics(error);
      handleCompilationStateChange({ state: "error", diagnostics: fallbackDiagnostics }, fallbackDiagnostics, null, null);
      setTransientStatusMessage({ tone: "error", text: "Rebuild failed" });
    }
  }, [handleCompilationStateChange, stateSetters]);
}

function useEffectiveCompilationState(
  compilationStatus: CompilationStatus,
  diagnostics: readonly CompilerDiagnostic[],
  moveSourceCode: string | null,
  persistedCompilationSnapshot: PersistedCompilationState | null,
): EffectiveCompilationState {
  const currentContractGraphKey = getCurrentContractGraphKey();
  const restoredCompilationSnapshot = persistedCompilationSnapshot !== null
    && persistedCompilationSnapshot.graphKey === currentContractGraphKey
    ? persistedCompilationSnapshot
    : null;

  return useMemo(() => {
    if (compilationStatus.state === "compiling" || hasCompiledWorkflowAccess(compilationStatus)) {
      return { diagnostics, moveSourceCode, status: compilationStatus };
    }

    if (restoredCompilationSnapshot !== null) {
      return {
        diagnostics: restoredCompilationSnapshot.diagnostics,
        moveSourceCode: restoredCompilationSnapshot.moveSourceCode,
        status: restoredCompilationSnapshot.status,
      };
    }

    return { diagnostics, moveSourceCode, status: compilationStatus };
  }, [compilationStatus, diagnostics, moveSourceCode, restoredCompilationSnapshot]);
}

function useStandardAppController(initialAppState: InitialAppState): StandardAppController {
  const [compilationStatus, setCompilationStatus] = useState<CompilationStatus>(initialAppState.compilationSnapshot?.status ?? { state: "idle" });
  const [diagnostics, setDiagnostics] = useState<readonly CompilerDiagnostic[]>(initialAppState.compilationSnapshot?.diagnostics ?? []);
  const [remediationNotices, setRemediationNotices] = useState<readonly RemediationNotice[]>([]);
  const [focusedDiagnosticSelection, setFocusedDiagnosticSelection] = useState<FocusedDiagnosticSelection | null>(null);
  const [activeView, setActiveView] = useState<PrimaryView>(initialAppState.activeView);
  const [moveSourceCode, setMoveSourceCode] = useState<string | null>(initialAppState.compilationSnapshot?.moveSourceCode ?? null);
  const [persistedCompilationSnapshot, setPersistedCompilationSnapshot] = useState<PersistedCompilationState | null>(initialAppState.compilationSnapshot);
  const [transientStatusMessage, setTransientStatusMessage] = useState<TransientStatusMessage | null>(null);
  const effectiveCompilationState = useEffectiveCompilationState(
    compilationStatus,
    diagnostics,
    moveSourceCode,
    persistedCompilationSnapshot,
  );
  const deployment = useDeployment({
    initialTarget: initialAppState.selectedDeploymentTarget,
    status: effectiveCompilationState.status,
  });
  const persistedDeploymentState = getValidatedDeploymentState(deployment.selectedTarget);
  const displayStatus = useMemo(
    () => mergeDeploymentStatus(effectiveCompilationState.status, deployment.deploymentStatus),
    [deployment.deploymentStatus, effectiveCompilationState.status],
  );
  const authorizeDeploymentState = useMemo(
    () => persistedDeploymentState ?? getLiveDeploymentState(deployment.deploymentStatus, deployment.latestAttempt),
    [deployment.deploymentStatus, deployment.latestAttempt, persistedDeploymentState],
  );
  const isCompiledWorkflowReady = hasCompiledWorkflowAccess(effectiveCompilationState.status);
  const hasSharedExtensions = useHasSharedExtensions();
  const resolvedActiveView = useMemo(
    () => resolveActiveView({ activeView, authorizeDeploymentState, canAccessCompiledWorkflow: isCompiledWorkflowReady, hasSharedExtensions }),
    [activeView, authorizeDeploymentState, hasSharedExtensions, isCompiledWorkflowReady],
  );

  useEffect(() => {
    mergeUiState(typeof window === "undefined" ? undefined : window.localStorage, { activeView: resolvedActiveView });
  }, [resolvedActiveView]);

  useEffect(() => {
    mergeUiState(typeof window === "undefined" ? undefined : window.localStorage, {
      selectedDeploymentTarget: deployment.selectedTarget,
    });
  }, [deployment.selectedTarget]);

  useTransientStatusMessageTimeout(transientStatusMessage, setTransientStatusMessage);

  const handleCompilationStateChange = useMemo(
    () => createCompilationStateChangeHandler(setPersistedCompilationSnapshot, setCompilationStatus, setDiagnostics, setMoveSourceCode),
    [],
  );
  const handleSelectDiagnostic = useCallback((nodeId: string) => {
    setFocusedDiagnosticSelection((currentSelection) => ({
      nodeId,
      requestKey: (currentSelection?.requestKey ?? 0) + 1,
    }));
  }, []);
  const handleMoveRebuild = useMoveRebuildHandler(
    handleCompilationStateChange,
    {
      setCompilationStatus,
      setDiagnostics,
      setMoveSourceCode,
      setTransientStatusMessage,
    },
  );

  return {
    authorizeDeploymentState,
    deployment,
    diagnostics: effectiveCompilationState.diagnostics,
    displayStatus,
    focusedDiagnosticSelection,
    isCompiling: compilationStatus.state === "compiling",
    isCompiledWorkflowReady,
    moveSourceCode: effectiveCompilationState.moveSourceCode,
    onCompilationStateChange: handleCompilationStateChange,
    onMoveRebuild: handleMoveRebuild,
    onSelectDiagnostic: handleSelectDiagnostic,
    remediationNotices,
    resolvedActiveView,
    selectedDeploymentTarget: deployment.selectedTarget,
    setActiveView,
    setRemediationNotices,
    transientStatusMessage,
  };
}

function useTutorialBridge(resolvedActiveView: PrimaryView) {
  const setSidebarOpenRef = useRef<(open: boolean) => void>(() => undefined);
  const setContractPanelOpenRef = useRef<(open: boolean) => void>(() => undefined);
  const insertDemoNodeRef = useRef<() => void>(() => undefined);
  const removeDemoNodeRef = useRef<() => void>(() => undefined);
  const handleSetTutorialDrawerVisibility = useCallback((drawer: "sidebar" | "contract-panel", open: boolean) => {
    if (drawer === "sidebar") {
      setSidebarOpenRef.current(open);
      return;
    }

    setContractPanelOpenRef.current(open);
  }, []);
  const tutorial = useTutorial({
    activeView: resolvedActiveView,
    isCanvasReady: resolvedActiveView === "visual",
    onSetDrawerVisibility: handleSetTutorialDrawerVisibility,
    onInsertDemoNode: useCallback(() => { insertDemoNodeRef.current(); }, []),
    onRemoveDemoNode: useCallback(() => { removeDemoNodeRef.current(); }, []),
  });

  return { tutorial, setSidebarOpenRef, setContractPanelOpenRef, insertDemoNodeRef, removeDemoNodeRef };
}

function useMoveBuilderAccessTokenProvider(gitHubAccessToken: string | null): void {
  useEffect(() => {
    setMoveBuilderGitHubAccessTokenProvider(() => gitHubAccessToken);

    return () => {
      setMoveBuilderGitHubAccessTokenProvider(null);
    };
  }, [gitHubAccessToken]);
}

function useInitialAppState(): InitialAppState {
  return useMemo(() => getInitialAppState(), []);
}

function useLocalEnvironmentSubscription(setLocalEnvironmentRevision: React.Dispatch<React.SetStateAction<number>>): void {
  useEffect(() => subscribeToLocalEnvironmentChanges(() => {
    setLocalEnvironmentRevision((currentValue) => currentValue + 1);
  }), [setLocalEnvironmentRevision]);
}

function createTutorialOverlay(tutorial: ReturnType<typeof useTutorialBridge>["tutorial"]) {
  return tutorial.isActive || tutorial.currentStep !== null ? (
    <Suspense fallback={null}>
      <TutorialOverlay
        currentStep={tutorial.currentStep}
        currentStepIndex={tutorial.currentStepIndex}
        isActive={tutorial.isActive}
        onDismiss={tutorial.dismiss}
        onNext={tutorial.next}
        targetRect={tutorial.targetRect}
        totalSteps={tutorial.totalSteps}
      />
    </Suspense>
  ) : null;
}

interface VisibilitySetterRef {
  current: (open: boolean) => void;
}

interface DemoNodeSetterRef {
  current: () => void;
}

function useStandardAppLayoutBindings(input: {
  readonly beginGitHubSignIn: () => Promise<boolean>;
  readonly clearGitHubFailure: () => void;
  readonly gitHubIncident: GitHubIncident | null;
  readonly insertDemoNodeRef: DemoNodeSetterRef;
  readonly removeDemoNodeRef: DemoNodeSetterRef;
  readonly setContractPanelOpenRef: VisibilitySetterRef;
  readonly setDismissedGitHubIncidentSignature: (signature: string | null) => void;
  readonly setIsPrivacyNoticeVisible: (visible: boolean) => void;
  readonly setSidebarOpenRef: VisibilitySetterRef;
  readonly signOutFromGitHub: () => void;
  readonly tutorial: ReturnType<typeof useTutorialBridge>["tutorial"];
}) {
  const {
    beginGitHubSignIn,
    clearGitHubFailure,
    gitHubIncident,
    insertDemoNodeRef,
    removeDemoNodeRef,
    setContractPanelOpenRef,
    setDismissedGitHubIncidentSignature,
    setIsPrivacyNoticeVisible,
    setSidebarOpenRef,
    signOutFromGitHub,
    tutorial,
  } = input;

  const handleDismissPrivacyNotice = useCallback(() => {
    acknowledgePrivacyNotice(getBrowserStorage());
    setIsPrivacyNoticeVisible(false);
  }, [setIsPrivacyNoticeVisible]);

  const handleGitHubSignIn = useCallback(async () => {
    setDismissedGitHubIncidentSignature(null);
    return beginGitHubSignIn();
  }, [beginGitHubSignIn, setDismissedGitHubIncidentSignature]);

  const handleGitHubSignOut = useCallback(() => {
    setDismissedGitHubIncidentSignature(null);
    signOutFromGitHub();
  }, [setDismissedGitHubIncidentSignature, signOutFromGitHub]);

  const handleDismissGitHubIncident = useCallback(() => {
    setDismissedGitHubIncidentSignature(gitHubIncident?.signature ?? null);
    clearGitHubFailure();
  }, [clearGitHubFailure, gitHubIncident?.signature, setDismissedGitHubIncidentSignature]);

  const tutorialOverlay = useMemo(() => createTutorialOverlay(tutorial), [tutorial]);
  const registerContractPanelVisibility = useCallback((setContractPanelOpen: (open: boolean) => void) => {
    setContractPanelOpenRef.current = setContractPanelOpen;
  }, [setContractPanelOpenRef]);
  const registerInsertDemoNode = useCallback((insertDemoNode: () => void) => {
    insertDemoNodeRef.current = insertDemoNode;
  }, [insertDemoNodeRef]);
  const registerRemoveDemoNode = useCallback((removeDemoNode: () => void) => {
    removeDemoNodeRef.current = removeDemoNode;
  }, [removeDemoNodeRef]);
  const registerSidebarVisibility = useCallback((setSidebarOpen: (open: boolean) => void) => {
    setSidebarOpenRef.current = setSidebarOpen;
  }, [setSidebarOpenRef]);

  return {
    handleDismissGitHubIncident,
    handleDismissPrivacyNotice,
    handleGitHubSignIn,
    handleGitHubSignOut,
    registerContractPanelVisibility,
    registerInsertDemoNode,
    registerRemoveDemoNode,
    registerSidebarVisibility,
    tutorialOverlay,
  };
}

function useGitHubIncidentRecovery(input: {
  readonly gitHubAccessStateMode: GitHubAccessState["mode"];
  readonly gitHubIncident: GitHubIncident | null;
  readonly pendingRetryContext: PendingGitHubRetryContext | null;
  readonly reportGitHubFailure: (failure: GitHubFailureClassification) => void;
  readonly setPendingRetryContext: (context: PendingGitHubRetryContext | null) => void;
  readonly onMoveRebuild: () => Promise<void>;
  readonly displayStatusState: CompilationStatus["state"] | DeploymentStatus["status"];
  readonly clearGitHubFailure: () => void;
}): void {
  const activeGitHubRetryRequestIdRef = useRef<string | null>(null);
  const lastHandledGitHubIncidentSignatureRef = useRef<string | null>(null);
  const {
    clearGitHubFailure,
    displayStatusState,
    gitHubAccessStateMode,
    gitHubIncident,
    onMoveRebuild,
    pendingRetryContext,
    reportGitHubFailure,
    setPendingRetryContext,
  } = input;

  useEffect(() => {
    if (gitHubIncident === null) {
      lastHandledGitHubIncidentSignatureRef.current = null;
      return;
    }

    if (gitHubIncident.signature === lastHandledGitHubIncidentSignatureRef.current) {
      return;
    }

    lastHandledGitHubIncidentSignatureRef.current = gitHubIncident.signature;

    if (gitHubIncident.failure.kind === "rate-limit" && pendingRetryContext === null) {
      setPendingRetryContext(createPendingGitHubRetryContext());
    }

    if (gitHubIncident.failure.kind === "bad-credentials" || gitHubIncident.failure.kind === "insufficient-permission") {
      reportGitHubFailure(gitHubIncident.failure);
    }
  }, [gitHubIncident, pendingRetryContext, reportGitHubFailure, setPendingRetryContext]);

  useEffect(() => {
    if (
      gitHubAccessStateMode !== "authenticated"
      || pendingRetryContext === null
      || pendingRetryContext.retryCount > 0
      || activeGitHubRetryRequestIdRef.current !== null
    ) {
      return;
    }

    activeGitHubRetryRequestIdRef.current = pendingRetryContext.requestId;
    setPendingRetryContext({
      ...pendingRetryContext,
      retryCount: 1,
    });
    void onMoveRebuild();
  }, [gitHubAccessStateMode, onMoveRebuild, pendingRetryContext, setPendingRetryContext]);

  useEffect(() => {
    if (activeGitHubRetryRequestIdRef.current === null || displayStatusState === "compiling") {
      return;
    }

    setPendingRetryContext(null);
    if (displayStatusState === "compiled") {
      clearGitHubFailure();
    }

    activeGitHubRetryRequestIdRef.current = null;
  }, [clearGitHubFailure, displayStatusState, setPendingRetryContext]);
}

function StandardApp({ isKitchenSinkRoute }: { readonly isKitchenSinkRoute: boolean }) {
  const [, setLocalEnvironmentRevision] = useState(0);
  const [isPrivacyNoticeVisible, setIsPrivacyNoticeVisible] = useState(() => shouldShowPrivacyNotice(getBrowserStorage()));
  const [dismissedGitHubIncidentSignature, setDismissedGitHubIncidentSignature] = useState<string | null>(null);
  const initialAppState = useInitialAppState();
  const {
    authorizeDeploymentState,
    deployment,
    diagnostics,
    displayStatus,
    focusedDiagnosticSelection,
    isCompiling,
    isCompiledWorkflowReady,
    moveSourceCode,
    onCompilationStateChange,
    onMoveRebuild,
    onSelectDiagnostic,
    remediationNotices,
    resolvedActiveView,
    selectedDeploymentTarget,
    setActiveView,
    setRemediationNotices,
    transientStatusMessage,
  } = useStandardAppController(initialAppState);
  const {
    accessState: gitHubAccessState,
    accessToken: gitHubAccessToken,
    beginSignIn: beginGitHubSignIn,
    clearFailure: clearGitHubFailure,
    hasClientConfiguration: hasGitHubAuth,
    pendingRetryContext,
    reportFailure: reportGitHubFailure,
    setPendingRetryContext,
    signOut: signOutFromGitHub,
  } = useGitHubAuth();
  const gitHubIncident = useMemo(() => getGitHubIncident(diagnostics), [diagnostics]);
  const visibleGitHubIncident = getVisibleGitHubIncident(gitHubIncident, dismissedGitHubIncidentSignature);
  const graphTransferWalletBridge = useGraphTransferWalletBridge();
  const { tutorial, setSidebarOpenRef, setContractPanelOpenRef, insertDemoNodeRef, removeDemoNodeRef } = useTutorialBridge(resolvedActiveView);
  const layoutBindings = useStandardAppLayoutBindings({ beginGitHubSignIn, clearGitHubFailure, gitHubIncident, insertDemoNodeRef, removeDemoNodeRef, setContractPanelOpenRef, setDismissedGitHubIncidentSignature, setIsPrivacyNoticeVisible, setSidebarOpenRef, signOutFromGitHub, tutorial });

  useMoveBuilderAccessTokenProvider(gitHubAccessToken);
  useGitHubIncidentRecovery({
    gitHubAccessStateMode: gitHubAccessState.mode,
    gitHubIncident,
    pendingRetryContext,
    reportGitHubFailure,
    setPendingRetryContext,
    onMoveRebuild,
    displayStatusState: displayStatus.state,
    clearGitHubFailure,
  });

  useLocalEnvironmentSubscription(setLocalEnvironmentRevision);

  return (
    <StandardAppLayout
      activeView={resolvedActiveView}
      authorizeDeploymentState={authorizeDeploymentState}
      deployment={deployment}
      diagnostics={diagnostics}
      displayStatus={displayStatus}
      focusedDiagnosticSelection={focusedDiagnosticSelection}
      gitHubAccessState={gitHubAccessState}
      gitHubIncident={visibleGitHubIncident}
      hasGitHubAuth={hasGitHubAuth}
      graphTransferWalletBridge={graphTransferWalletBridge}
      isPrivacyNoticeVisible={isPrivacyNoticeVisible}
      isCompiling={isCompiling}
      isCompiledWorkflowReady={isCompiledWorkflowReady}
      isKitchenSinkRoute={isKitchenSinkRoute}
      moveSourceCode={moveSourceCode}
      onDismissGitHubIncident={layoutBindings.handleDismissGitHubIncident}
      onDismissPrivacyNotice={layoutBindings.handleDismissPrivacyNotice}
      onGitHubSignIn={layoutBindings.handleGitHubSignIn}
      onGitHubSignOut={layoutBindings.handleGitHubSignOut}
      onMoveRebuild={onMoveRebuild}
      onCompilationStateChange={onCompilationStateChange}
      onRegisterContractPanelVisibility={layoutBindings.registerContractPanelVisibility}
      onRegisterInsertDemoNode={layoutBindings.registerInsertDemoNode}
      onRemediationNoticesChange={setRemediationNotices}
      onRegisterRemoveDemoNode={layoutBindings.registerRemoveDemoNode}
      onRegisterSidebarVisibility={layoutBindings.registerSidebarVisibility}
      onSelectDiagnostic={onSelectDiagnostic}
      onStartTutorial={tutorial.start}
      onViewChange={setActiveView}
      remediationNotices={remediationNotices}
      selectedDeploymentTarget={selectedDeploymentTarget}
      tutorialOverlay={layoutBindings.tutorialOverlay}
      transientStatusMessage={transientStatusMessage}
    />
  );
}

function App() {
  const pathname = typeof window === "undefined" ? "/" : window.location.pathname;
  const isIconPreviewRoute = pathname === "/icon-preview" || pathname.startsWith("/icon-preview/");
  const isColophonRoute = pathname === "/colophon";

  if (isIconPreviewRoute) {
    return (
      <Suspense fallback={<main className="flex min-h-[100dvh]" aria-label="Icon preview loading" />}>
        <IconPreviewPage />
      </Suspense>
    );
  }

  if (isColophonRoute) {
    return (
      <Suspense fallback={<main className="flex min-h-[100dvh]" aria-label="Colophon loading" />}>
        <ColophonPage />
      </Suspense>
    );
  }

  if (isOnboardingPath(pathname)) {
    return (
      <Suspense fallback={<main className="flex min-h-[100dvh]" aria-label="Onboarding loading" />}>
        <OnboardPage />
      </Suspense>
    );
  }

  return <StandardApp isKitchenSinkRoute={pathname === "/kitchen-sink"} />;
}

export default App;
