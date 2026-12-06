/**
 * SPE-1551 Rumor lifecycle state machine (slice 1) — pure registry.
 *
 * Deterministic bounded contract for rumor packets and lifecycle states.
 * No persistence, no GameState mutation, no UI.
 */

export type RumorLifecycleState =
  | "heard"
  | "logged"
  | "clustered"
  | "confidence_assigned"
  | "investigated"
  | "confirmed"
  | "contradicted"
  | "expired"
  | "promoted"
  | "dismissed";

export type RumorPromotionPath =
  | "map_claim"
  | "faction_suspicion"
  | "candidate_contract"
  | "active_contract"
  | "resolved_case"
  | "archived_case"
  | "dismissed_noise"
  | "none";

export type RumorTruthState = "unknown" | "true" | "false" | "partial" | "contradicted";

export interface RumorPacket {
  readonly id: string;
  readonly source: string;
  readonly credibility: number; // 0..1
  readonly locationRef?: string;
  readonly relatedFactionRef?: string;
  readonly urgency: "low" | "medium" | "high";
  readonly truthState: RumorTruthState;
  readonly currentState: RumorLifecycleState;
  readonly promotionPath: RumorPromotionPath;
  readonly transitionReason?: string;
  readonly heardAtWeek?: number;
  readonly lastTransitionWeek?: number;
}

export interface RumorTransition {
  readonly from: RumorLifecycleState;
  readonly to: RumorLifecycleState;
  readonly reason: string;
  readonly requiresWorldChange?: boolean;
}

const ALLOWED_TRANSITIONS: ReadonlyArray<RumorTransition> = [
  { from: "heard", to: "logged", reason: "recorded_by_operator" },
  { from: "logged", to: "clustered", reason: "related_rumors_grouped" },
  { from: "clustered", to: "confidence_assigned", reason: "source_weighting_applied" },
  { from: "confidence_assigned", to: "investigated", reason: "active_verification_started" },
  { from: "investigated", to: "confirmed", reason: "evidence_supports" },
  { from: "investigated", to: "contradicted", reason: "evidence_refutes", requiresWorldChange: true },
  { from: "investigated", to: "expired", reason: "time_or_state_invalidated", requiresWorldChange: true },
  { from: "confirmed", to: "promoted", reason: "promoted_to_surface" },
  { from: "contradicted", to: "dismissed", reason: "dismissed_after_contradiction" },
  { from: "expired", to: "dismissed", reason: "expired_and_retired" },
];

export function isAllowedTransition(
  from: RumorLifecycleState,
  to: RumorLifecycleState,
): boolean {
  return ALLOWED_TRANSITIONS.some((t) => t.from === from && t.to === to);
}

export function getTransitionReason(
  from: RumorLifecycleState,
  to: RumorLifecycleState,
): string | undefined {
  return ALLOWED_TRANSITIONS.find((t) => t.from === from && t.to === to)?.reason;
}

export function applyTransition(
  packet: RumorPacket,
  to: RumorLifecycleState,
  week: number,
  explicitReason?: string,
): RumorPacket | { error: string } {
  if (!isAllowedTransition(packet.currentState, to)) {
    return { error: "illegal_transition" };
  }
  const reason = explicitReason ?? getTransitionReason(packet.currentState, to) ?? "unspecified";
  return {
    ...packet,
    currentState: to,
    transitionReason: reason,
    lastTransitionWeek: week,
  };
}

export function promoteRumor(
  packet: RumorPacket,
  path: Exclude<RumorPromotionPath, "none">,
  week: number,
): RumorPacket | { error: string } {
  if (packet.currentState !== "confirmed" && packet.currentState !== "investigated") {
    return { error: "not_promotable" };
  }
  return {
    ...packet,
    currentState: "promoted",
    promotionPath: path,
    transitionReason: `promoted_to_${path}`,
    lastTransitionWeek: week,
  };
}

export function createHeardRumor(input: {
  id: string;
  source: string;
  credibility: number;
  urgency: RumorPacket["urgency"];
  week: number;
  locationRef?: string;
  relatedFactionRef?: string;
}): RumorPacket {
  return {
    id: input.id,
    source: input.source,
    credibility: Math.max(0, Math.min(1, input.credibility)),
    locationRef: input.locationRef,
    relatedFactionRef: input.relatedFactionRef,
    urgency: input.urgency,
    truthState: "unknown",
    currentState: "heard",
    promotionPath: "none",
    heardAtWeek: input.week,
    lastTransitionWeek: input.week,
  };
}
