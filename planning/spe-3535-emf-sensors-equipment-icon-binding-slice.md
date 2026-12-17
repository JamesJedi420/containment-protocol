# SPE-3535 — EMF Sensors Equipment Icon Binding

| Field      | Value                                                                                                                      |
| ---------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Status** | **In progress**                                                                                                            |
| **Linear** | [SPE-3535](https://linear.app/spectranoir/issue/SPE-3535/runtime-visual-asset-binding-and-deterministic-fallback-contract) |
| **Branch** | `codex/spe-3535-emf-sensors-binding`                                                                                       |
| **Base**   | `2077a38c`                                                                                                                 |

Bind the exact SVG approved in the [SPE-1449 visual sign-off](https://linear.app/spectranoir/issue/SPE-1449/visual-asset-production-pipeline#comment-0dc3df1b-f8df-4199-9cc8-3c7e9bef35ba)
to the equipment definition `emf_sensors` under the icon role. Use the shared resolver from
SPE-3535's private Medical Bag preview without including its artwork or consumer changes.

The tracked Equipment card displays the SVG at 24 CSS px with an 8 CSS px gap and the
approved neutral color `#c4e1e6`. The visible item name supplies the accessible identity
and remains visible if the asset fails to load. The SVG is local and byte-identical to
the approved candidate (SHA-256 `c7d0a0f3d6cf1ced272afc7650924d0e73f9e2da55e900c5190de7820bd5e4c1`).

Verify the live Equipment route at 1,280 px and 390 px with a one-unit campaign fixture,
including the missing-image fallback. This slice does not complete the wider SPE-3535 scope.
