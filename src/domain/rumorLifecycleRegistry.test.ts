import { describe, expect, it } from "vitest";
import {
  applyTransition,
  createHeardRumor,
  isAllowedTransition,
  promoteRumor,
} from "./rumorLifecycleRegistry";

describe("SPE-1551 rumor lifecycle registry", () => {
  it("creates a heard rumor and allows legal multi-state progression", () => {
    const rumor = createHeardRumor({
      id: "r1",
      source: "civilian_report",
      credibility: 0.6,
      urgency: "medium",
      week: 3,
    });
    expect(rumor.currentState).toBe("heard");

    const logged = applyTransition(rumor, "logged", 4);
    expect("error" in logged).toBe(false);
    if ("error" in logged) return;
    expect(logged.currentState).toBe("logged");
    expect(logged.transitionReason).toBe("recorded_by_operator");

    const clustered = applyTransition(logged, "clustered", 5);
    expect("error" in clustered).toBe(false);
  });

  it("rejects illegal transitions", () => {
    const rumor = createHeardRumor({
      id: "r2",
      source: "intercept",
      credibility: 0.4,
      urgency: "low",
      week: 1,
    });
    const bad = applyTransition(rumor, "confirmed", 2);
    expect(bad).toEqual({ error: "illegal_transition" });
    expect(isAllowedTransition("heard", "confirmed")).toBe(false);
  });

  it("supports expiry and contradiction via world-change transitions", () => {
    let rumor = createHeardRumor({
      id: "r3",
      source: "radio",
      credibility: 0.7,
      urgency: "high",
      week: 10,
    });
    rumor = applyTransition(rumor, "logged", 11) as typeof rumor;
    rumor = applyTransition(rumor, "clustered", 12) as typeof rumor;
    rumor = applyTransition(rumor, "confidence_assigned", 13) as typeof rumor;
    rumor = applyTransition(rumor, "investigated", 14) as typeof rumor;

    const expired = applyTransition(rumor, "expired", 20, "site_cleared");
    expect("error" in expired).toBe(false);
    if ("error" in expired) return;
    expect(expired.currentState).toBe("expired");
    expect(expired.transitionReason).toBe("site_cleared");
  });

  it("promotes a confirmed rumor without losing provenance", () => {
    let rumor = createHeardRumor({
      id: "r4",
      source: "witness",
      credibility: 0.8,
      urgency: "medium",
      week: 5,
      locationRef: "site-alpha",
    });
    rumor = applyTransition(rumor, "logged", 6) as typeof rumor;
    rumor = applyTransition(rumor, "clustered", 7) as typeof rumor;
    rumor = applyTransition(rumor, "confidence_assigned", 8) as typeof rumor;
    rumor = applyTransition(rumor, "investigated", 9) as typeof rumor;
    rumor = applyTransition(rumor, "confirmed", 10) as typeof rumor;

    const promoted = promoteRumor(rumor, "candidate_contract", 11);
    expect("error" in promoted).toBe(false);
    if ("error" in promoted) return;
    expect(promoted.currentState).toBe("promoted");
    expect(promoted.promotionPath).toBe("candidate_contract");
    expect(promoted.source).toBe("witness");
    expect(promoted.locationRef).toBe("site-alpha");
    expect(promoted.transitionReason).toContain("promoted_to_candidate_contract");
  });

  it("rejects promotion from non-promotable states", () => {
    const rumor = createHeardRumor({
      id: "r5",
      source: "anonymous",
      credibility: 0.2,
      urgency: "low",
      week: 2,
    });
    const bad = promoteRumor(rumor, "map_claim", 3);
    expect(bad).toEqual({ error: "not_promotable" });
  });
});
