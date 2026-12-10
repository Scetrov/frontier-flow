import type { SuiGrpcClient } from "@mysten/sui/grpc";
import type { V1EmittedFlowPlan } from "../compiler/v1Emitter";

export type V1AccessCapCustody =
  | { readonly kind: "wallet"; readonly accessCapId: string }
  | {
      readonly kind: "character-parked";
      readonly accessCapId: string;
      readonly accessCapVersion: string;
      readonly accessCapDigest: string;
      readonly characterId: string;
      readonly characterCapId: string;
    }
  | { readonly kind: "missing" };

export interface V1EntityInspectionResult {
  readonly entityId: string;
  readonly custody: V1AccessCapCustody;
  readonly adminActionNames: readonly string[];
  readonly ownerActionNames: readonly string[];
  readonly dockedEntityIds: readonly string[];
  readonly hasMetadataComponent: boolean;
  readonly metadata?: {
    readonly name: string;
    readonly description: string;
    readonly url: string;
  };
}

export interface V1SetupPreconditionResult {
  readonly ok: boolean;
  readonly blockers: readonly string[];
  readonly warnings: readonly string[];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function extractVecMapKeys(value: unknown): string[] {
  const rec = asRecord(value);
  const contents = rec?.contents;
  if (!Array.isArray(contents)) {
    return [];
  }
  const keys: string[] = [];
  for (const entry of contents) {
    const entryRec = asRecord(entry);
    if (typeof entryRec?.key === "string") {
      keys.push(entryRec.key);
    }
  }
  return keys;
}

function extractVecSetContents(value: unknown): string[] {
  const rec = asRecord(value);
  const contents = rec?.contents;
  if (!Array.isArray(contents)) {
    return [];
  }
  return contents.filter((item): item is string => typeof item === "string");
}

/**
 * Inspects a v1 `Entity` via Sui gRPC to detect AccessCap custody (direct wallet
 * vs. parked on a Character entity), existing `AdminActionsKey` entries (which
 * shadow owner actions with the same name), docking relationships, and Metadata.
 */
export async function inspectV1Entity(
  client: Pick<SuiGrpcClient, "core">,
  entityId: string,
  ownerAddress: string,
  knownCharacter?: { readonly characterId: string; readonly characterCapId: string },
): Promise<V1EntityInspectionResult> {
  const { object } = await client.core.getObject({
    objectId: entityId,
    include: { json: true },
  });

  const entityJson = asRecord(object.json);
  const rawAccessCapId = typeof entityJson?.access_cap_id === "string"
    ? entityJson.access_cap_id
    : null;

  let custody: V1AccessCapCustody = { kind: "missing" };
  if (rawAccessCapId !== null) {
    try {
      const { object: capObj } = await client.core.getObject({ objectId: rawAccessCapId });
      const owner = capObj.owner;
      if (owner.$kind === "AddressOwner" && owner.AddressOwner.toLowerCase() === ownerAddress.toLowerCase()) {
        custody = { kind: "wallet", accessCapId: rawAccessCapId };
      } else if (owner.$kind === "ObjectOwner") {
        const parentId = owner.ObjectOwner;
        if (knownCharacter !== undefined && knownCharacter.characterId.toLowerCase() === parentId.toLowerCase()) {
          custody = {
            kind: "character-parked",
            accessCapId: rawAccessCapId,
            accessCapVersion: capObj.version,
            accessCapDigest: capObj.digest,
            characterId: knownCharacter.characterId,
            characterCapId: knownCharacter.characterCapId,
          };
        } else {
          custody = {
            kind: "character-parked",
            accessCapId: rawAccessCapId,
            accessCapVersion: capObj.version,
            accessCapDigest: capObj.digest,
            characterId: parentId,
            characterCapId: knownCharacter?.characterCapId ?? "",
          };
        }
      }
    } catch {
      custody = { kind: "missing" };
    }
  }

  const adminActionNames: string[] = [];
  const ownerActionNames: string[] = [];
  const dockedEntityIds: string[] = [];
  let hasMetadataComponent = false;
  let metadata: V1EntityInspectionResult["metadata"];

  try {
    const dfList = await client.core.listDynamicFields({ parentId: entityId });
    for (const field of dfList.dynamicFields) {
      const nameType = field.name.type;
      const fieldObj = await client.core.getObject({
        objectId: field.fieldId,
        include: { json: true },
      });
      const fieldJson = asRecord(fieldObj.object.json);
      const value = fieldJson?.value;

      if (nameType.endsWith("::entity::AdminActionsKey")) {
        adminActionNames.push(...extractVecMapKeys(value));
      } else if (nameType.endsWith("::entity::OwnerActionsKey")) {
        ownerActionNames.push(...extractVecMapKeys(value));
      } else if (nameType.endsWith("::entity::DockedEntitiesKey")) {
        dockedEntityIds.push(...extractVecSetContents(value));
      } else if (field.valueType.includes("::metadata::Metadata")) {
        hasMetadataComponent = true;
        const inner = asRecord(asRecord(value)?.inner) ?? asRecord(value);
        if (inner !== null) {
          metadata = {
            name: typeof inner.name === "string" ? inner.name : "",
            description: typeof inner.description === "string" ? inner.description : "",
            url: typeof inner.url === "string" ? inner.url : "",
          };
        }
      }
    }
  } catch {
    // Dynamic field listing unavailable; callers still get custody + empty lists.
  }

  return {
    entityId,
    custody,
    adminActionNames,
    ownerActionNames,
    dockedEntityIds,
    hasMetadataComponent,
    metadata,
  };
}

/**
 * Fail-closed pre-flight check before constructing or signing an owner setup PTB.
 */
export function checkV1SetupPreconditions(
  plan: V1EmittedFlowPlan,
  inspection: V1EntityInspectionResult,
): V1SetupPreconditionResult {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!plan.ok || plan.sink === null) {
    blockers.push("Compile the v1 flow graph cleanly before deploying.");
  }

  if (inspection.custody.kind === "missing") {
    blockers.push(`No usable AccessCap found for Creation ${inspection.entityId}.`);
  } else if (inspection.custody.kind === "character-parked" && inspection.custody.characterCapId.trim().length === 0) {
    blockers.push(
      `Creation AccessCap ${inspection.custody.accessCapId} is parked on Character ${inspection.custody.characterId}; select your Character AccessCap so the PTB can borrow and return it.`,
    );
  }

  if (plan.sink?.kind === "expose-action") {
    if (inspection.adminActionNames.includes(plan.sink.actionName)) {
      blockers.push(
        `Action name "${plan.sink.actionName}" is already registered in AdminActionsKey on this Creation and would be shadowed. Rename the action before deploying.`,
      );
    }

    if (inspection.ownerActionNames.includes(plan.sink.actionName)) {
      warnings.push(
        `Owner action "${plan.sink.actionName}" is already enabled on this Creation and must be disabled before re-registering.`,
      );
    }
  }

  return {
    ok: blockers.length === 0,
    blockers,
    warnings,
  };
}
