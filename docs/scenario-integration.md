# Scenario integration (Containment Protocol)

Canonical agent bridge for **Scenario.com** visual production (concept art, environments, characters, props, UI studies). **Install** the Scenario MCP server (human). Agents **use** the tools; they do not marketplace-install plugins.

Client-only SPA rule: **never** add a Scenario SDK, OAuth client, or required Scenario secrets to `src/`, the game store, or CI unless a Linear slice explicitly requires it (this integration does not).

## Configuration (chosen for this repo)

| Decision | Choice |
| --- | --- |
| Shipped code / engineering SoT | Git repo + Linear |
| Scenario role | Visual production assets + reference library |
| Canonical project | Containment Protocol (`proj_iR6KzLRfxuLTmdur1kR8z8da`) |
| MCP URL | `https://mcp.scenario.com/mcp?toolsets=full` — exposes the full catalog as listed tools (~90+; ~64 were catalog-only on the lean URL) |
| Lean URL (fallback) | `https://mcp.scenario.com/mcp` — ~33 core tools; use `scenario_tools_list` / `scenario_tool_execute_read|write|delete` for the rest |
| Cost | Plan + estimate before expensive batches / video / training |
| Runtime | No Scenario dependency in the app |

## Registry

| File | Purpose |
| --- | --- |
| [`docs/scenario/project-registry.json`](./scenario/project-registry.json) | Exact `teamId`, `projectId`, seeded collection ids |

## Auth

1. Add Scenario MCP in Cursor Settings → Tools & MCP using the **full** URL above (or lean URL if preferred).
2. Complete OAuth (`mcp_auth` when `needsAuth`).
3. Read `docs/scenario/project-registry.json` before calls that need `team_id` / `project_id`.
4. Load skill `cp-scenario-bridge` (and optional `npx skills add scenario-labs/skills`).

### Auth blocker (mandatory)

When the **active task needs** Scenario (generate/edit/list project assets, collections, workflows) and MCP auth or account access blocks that capability:

1. **Stop** that path.
2. **Prompt the human** to install/connect Scenario MCP or re-auth.
3. Do **not** silently skip or substitute without telling them.

Do **not** prompt when the slice does not need Scenario (domain/sim, or UI from React/CSS/Figma alone).

## Full tool catalog (~64 catalog + core)

With `?toolsets=full`, Cursor lists the full Scenario catalog directly. With the lean URL, ~64 tools stay catalog-only (`listed: false`) and must run via:

1. `scenario_tools_search` → schema  
2. `scenario_tool_execute_read` / `_write` / `_delete` matching the tool’s lane  

Families include Discovery, Generation, Analysis, Display, Assets, Collections, Models, Workflows, Jobs, Projects, Members, API Keys, Memory, Operations.

## Agent workflows

### Poly Haven inputs for game art

For an approved visual task, consider a [Poly Haven asset](https://polyhaven.com/assets) when the scene needs a physical surface, environment lighting or a stock prop. A concrete material can ground a facility environment plate. An HDRI can light equipment consistently across dossier renders. A stock model can establish scale for a storyboard. Prefer existing approved project art when it already serves the brief.

1. Use the asset page or the [public API](https://polyhaven.com/our-api) to select a suitable resolution and format. For scripted retrieval, identify the tool with a unique User-Agent. Read the variant under `GET /files/{id}`, preserve the relative paths of any included files, and check file sizes and hashes.
2. Import the files in the production tool and inspect the rendered result at the target size. Carry the asset page, author, selected variant and any edits into the existing reference or review record. Downloaded textures, HDRIs and models are CC0. Website example renders have separate rights. Tools displaying live API content must visibly credit Poly Haven. [Asset license](https://polyhaven.com/license) · [API terms](https://github.com/Poly-Haven/Public-API/blob/master/ToS.md)
3. Route a reference or draft to Scenario when the task calls for it. Pass reviewed derivatives to Figma for layouts, or to the designated storyboard or video editor for production. Preserve the Recraft and canon review routes where applicable. For an approved game surface, ship the reviewed local export through its existing consumer and verify it there. Sourcing a reference alone establishes neither approval nor gameplay use.

### FFmpeg review copies

Use FFmpeg on the production workstation when a reviewer or video editor needs a playable copy of a render. Keep the original frames as the master. Stage the derivative outside the game tree and carry its source revision, frame range and frame rate into the existing asset review. If the brief needs transparency, keep the alpha-bearing source for compositing.

For example, to review 24 opaque, display-ready PNGs numbered `shot-0001.png` through `shot-0024.png` at 24 fps, run the following from their directory in PowerShell. Set `-framerate`, `-start_number` and `-frames:v` to your shot’s render rate, first frame and intended frame count. The example expects even image dimensions. If the commands are unavailable on PATH, invoke the two executables from the installed FFmpeg `bin` directory.

```powershell
ffmpeg -v error -n -framerate 24 -start_number 1 -start_number_range 1 -i 'shot-%04d.png' -frames:v 24 -c:v libx264 -pix_fmt yuv420p 'shot-review.mp4'
if ($LASTEXITCODE -ne 0) { throw 'Review encode failed. Check the input and output paths.' }
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,pix_fmt,width,height,avg_frame_rate,nb_read_frames,duration -of json 'shot-review.mp4'
```

Compare the decoded frame count with the intended range. A gap in a numbered sequence can produce a short movie even when the encoder succeeds. For this example, expect 24 frames, 24/1 fps, one second, the source dimensions, H.264 and yuv420p. The `-n` option protects an existing review copy. Play the result in the intended viewer or editor and check framing, timing and color against the master.

When Figma or a Scenario brief needs a single reference frame, prefer the corresponding original PNG. If the source is a video, extract from the approved local master at the chosen timestamp. For example, `ffmpeg -v error -n -i 'shot-master.mp4' -ss 0.5 -frames:v 1 -update 1 'shot-reference.png'` takes a still half a second into the clip. Open the PNG and record the source revision and timestamp with the reference.

Route the checked copy through the brief’s existing art or editorial review. An approved game export follows its existing local consumer and format contract. FFmpeg and ffprobe are offline production tools. [FFmpeg image sequence documentation](https://ffmpeg.org/ffmpeg-formats.html#image2-1) · [ffprobe documentation](https://ffmpeg.org/ffprobe.html)

### Still-image review with ImageMagick

When an approved brief needs dimensions, a smaller reference, or a different raster format, use the shared workstation skill `cp-imagemagick-offline`. Start from a rights-cleared, display-ready PNG, JPEG or WebP staged locally. This might be a Blender render, a still extracted with FFmpeg, an approved Scenario export, or a reference for Figma or a video editor.

On a configured workstation, open `~/.agents/skills/cp-imagemagick-offline/SKILL.md` and check the ImageMagick section of the LT-1.0 toolchain profile for current device status. Use its pinned helper on a verified device for inspection, aspect-preserving resize or conversion. A white-matte JPEG requires an explicit choice to flatten transparency. The helper accepts a single source image. Multi-image contact sheets and direct `magick` commands fall outside this route. If the skill or a qualified workstation is unavailable, report the hold.

Keep the master intact. Record the source and output hashes, operation and device in the existing asset record. Check transparency, edges, color and readability at the intended size in the receiving layout or viewer. Scenario, Figma and editorial owners retain their existing approval decisions.

### Always pass context

OAuth callers: pass `team_id` + `project_id` from the registry (or ask if multiple workspaces appear).

### Generate (costful)

1. `memory_recall` for project visual instructions.  
2. `recommend` / `model_schema_get` before `model_run`.  
3. Confirm plan/cost for batches/video/training.  
4. `asset_display` to show results; file approved assets into the right collection (`07 — Approved` vs `06 — Drafts`).

### Organize

Seeded collections: References, Environments, Characters & Personnel, Props & Equipment, UI & Interfaces, Drafts, Approved (ids in registry).

## When not to use Scenario

- Domain / sim / persistence slices with no visual deliverable  
- Shipping art through the Vite SPA as a CDN  
- Replacing Figma CSS token SoT or Drive story drafts  
- Parallel Recraft-quality asks when the keep-list requires prompting the human for Recraft (Scenario may still be used when the slice explicitly chooses Scenario)

## Related

- Plugin keep-list: `docs/agent-cursor-plugins.md`  
- Cursor skill: `.cursor/skills/cp-scenario-bridge/SKILL.md`  
- Owner issue: [SPE-3494](https://linear.app/spectranoir/issue/SPE-3494)
