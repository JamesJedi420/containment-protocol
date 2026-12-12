# Finished equipment weight and recorded material profiles

[SPE-1074](https://linear.app/spectranoir/issue/SPE-1074) builds on SPE-3404 at `35347b17`. Equipment follows the tracked copy's fabrication origin to read its immutable batch inputs. A material density profile applies only when its authored material ID and form both match the historical input. Bulk Occult Reagents use the existing ultralight profile. Bulk Electronic Parts use the existing light profile. The simulation's earlier singular reagent ID remains supported.

In Equipment, the copy shows verified input density classes and identifies an uncharacterized form as unknown. Finished item weight stays unknown because this slice has no authored weight for one completed item. Batch quantities remain historical costs. No new mass state, carry penalty, save migration or per-copy allocation is introduced.

The Fabrication browser check completes a two-copy Ritual Components batch with a pellet binder, tracks one copy, reloads Equipment and checks its identity, the known bulk reagent profile, the unknown pellet profile and the unknown finished weight.
