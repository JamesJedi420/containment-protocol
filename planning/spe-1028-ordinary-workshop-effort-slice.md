# Ordinary workshop effort

[SPE-1028](https://linear.app/spectranoir/issue/SPE-1028#comment-79b4aa75-58fc-4677-b461-66a432a7cc67) owns the pilot effort lookup on branch `codex/spe-1028-ordinary-workshop-effort`, based on `e93429c7`.

An open, unassigned instance of `combat_vampire_nest` requires two units when mission intake routes it to Records and Analysis for `research_case`. The lookup uses the live case and current department resolution. The existing work order carries the accepted total through save and load.

The routing contract tests use starting case-001 and exercise missing, differently routed, unsupported, assigned and resolved cases. SPE-1096 owns issuer and mandate checks. SPE-3457 owns player submission and prioritization.

The [SPE-3457 consumer handoff](spe-3457-workshop-command-slice.md) records how the workshop page uses this lookup with the SPE-1096 mandate and verifies queue position after reload.
