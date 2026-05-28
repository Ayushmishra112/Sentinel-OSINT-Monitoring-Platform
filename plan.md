# Sentinel (Hackathon MVP) — plan.md

## 1) Objectives
- Deliver a **cinematic, defense-tech UI** experience (globe + panels + transitions) that feels like an intelligence workflow.
- Implement 3 primary views: **Globe**, **Signal Network**, **Temporal Analysis**.
- Use **local mock JSON only** with believable anomaly signals + static “AI” summaries.
- Keep backend minimal (ideally none), prioritize smoothness, visual impact, and demo reliability.

## 2) Implementation Steps (Phased)

### Phase 1 — Core Flow POC (skip; not required)
- No external APIs/LLM/auth/integrations to validate; core is UI composition + known libs.
- Proceed directly to V1 build; validate by running the app early and often.

### Phase 2 — V1 App Development (COMPLETED ✅)
**2.1 Project setup + theme**
- Install/verify deps: `framer-motion`, `react-globe.gl`, `three`, `react-force-graph-3d`, `recharts`.
- Tailwind theme pass: matte black/deep navy base, cyan glows, muted red/orange hotspot accents.
- Global effects: subtle scanlines/noise overlay, ambient gradients, glass panels.

**2.2 Data layer (mock only)**
- Create local mock modules:
  - Hotspots: Taiwan Strait, South China Sea, Ukraine, Red Sea, Arctic Zone
  - Per-hotspot: attention score, delta%, confidence, sources, timeline events, trend series
  - Network: ~20 nodes + links (region, satellite, naval, aircraft, media, cyber, econ)
  - Temporal: time series + baselines + “spike” windows
  - Static intel summaries (1–3 per hotspot + recent update string)

**2.3 Splash + app shell**
- Cinematic splash (5–7s): “Initializing Global Intelligence Grid…” + animated system checks/metrics.
- App shell layout:
  - Top nav (tabs): **Globe / Signal Network / Temporal Analysis**
  - Left panel: “GLOBAL ATTENTION INDEX” (animated counters)
  - Right panel: “Top Emerging Hotspots” (cards + mini trend)
  - Center: main canvas (globe/graph/charts)

**2.4 Globe view (primary wow factor)**
- Render rotating globe with dark atmosphere.
- Hotspot markers: pulsing rings + glow; click marker selects hotspot.
- Animated arcs between hotspots (periodic) to imply attention flow.
- Camera fly-to on selection + open detail panel.

**2.5 Hotspot detail panel (intelligence workflow)**
- Slide-in panel with Framer Motion.
- Show: attention score, confidence, delta, source breakdown.
- Recharts line chart (last 24–72h attention) + timeline list (events).
- Static “AI” intel summary text block (believable language, time-window references).

**2.6 Signal Network view (3D force graph)**
- Render force graph with glow/particles style.
- Hover: tooltip/halo; click: focus + highlight connected links.
- Side mini-inspector: selected node, type, connected entities count.

**2.7 Temporal Analysis view (recharts)**
- Anomaly score over time (line/area), confidence trend, baseline comparison.
- Optional lightweight heatmap-like grid using simple rectangles (avoid heavy libs).
- Quick filters (24h / 7d / 30d) purely client-side.

**2.8 Performance + polish (demo-first)**
- Lazy-load heavy 3D views; show animated “syncing” placeholder.
- Reduce re-renders; memoize datasets; keep animations GPU-friendly.
- Responsive layout: panels collapse into drawers on small screens.

**Phase 2 user stories (minimum 5)**
1. As a viewer, I see a cinematic splash screen for ~5–7 seconds with “Initializing Global Intelligence Grid…” and animated system metrics.
2. As a user, I land on a fullscreen 3D globe with glowing, pulsing hotspots on the five priority regions.
3. As a user, I can click a hotspot marker/card and the camera flies to the region while a detail panel slides in.
4. As a user, I can read an intelligence-style summary with attention score, confidence, delta, sources, chart, and recent timeline.
5. As a user, I can switch tabs to Signal Network and interact with a 3D graph that highlights relationships on hover/click.
6. As a user, I can switch to Temporal Analysis and view anomaly trends and baseline comparisons with smooth transitions.

### Phase 2 — Testing (1 full pass with testing_agent_v3) ✅ COMPLETED — 100% pass on all 10 user stories
- Validate: startup splash timing, tab switching, hotspot selection, camera fly-to, panel open/close, charts render, force graph interactions.
- Validate responsiveness (mobile/tablet) and no blocking errors in console.
- Fix critical UI/interaction glitches before moving on.

### Phase 3 — Feature refinement (small upgrades only)
- Improve realism: add “system alerts” ticker (mock), anomaly tagging (e.g., “Surveillance Shift”, “Maritime Density Spike”).
- Add “confidence rationale” bullets (static) per hotspot.
- Add micro-interactions: hover glows, focus states, subtle “scan” sweep over panels.
- Optional: add “bookmark hotspot” (local state only) if it improves demo.

**Phase 3 user stories (minimum 5)**
1. As a user, I see a live-feeling alert ticker that updates with mock intelligence bulletins.
2. As a user, I can view anomaly tags per hotspot to quickly understand why it’s flagged.
3. As a user, I can expand a confidence rationale section to see concise reasons behind the score.
4. As a user, I experience consistent hover/focus feedback across globe markers, cards, and tabs.
5. As a user, I can bookmark a hotspot for quick recall during a demo run.

### Phase 3 — Testing (1 full pass with testing_agent_v3)
- Regression-test all Phase 2 flows plus new alert/tags/expanders.
- Ensure added polish doesn’t degrade FPS or break responsiveness.

## 3) Next Actions (immediate)
1. Add/verify required dependencies in CRA project.
2. Implement the app shell (splash + top tabs + left/right panels).
3. Build Globe view with markers + click-to-select + camera animation.
4. Implement Hotspot Detail Panel with charts + timeline + static intel summaries.
5. Add Signal Network view + Temporal Analysis view.
6. Run testing_agent_v3, fix issues, then proceed to Phase 3 refinements.

### Phase 6 — Signal Network "Knowledge Map" Rebuild (COMPLETED ✅)
User request: replicate the dense, force-directed knowledge-map style from a reference image.
User choices: muted multi-hue clusters (1B), 2D+3D toggle (2C), ~1500 nodes (3C), threat-domain clusters (4A), centroid labels + hover-only node names (5 yes).

**6.1 Data layer**
- Created `/app/frontend/src/data/networkGraphDense.js`: deterministic procedural generator producing 1,500 nodes across 12 threat domains (Cyber Operations, Military Posture, Economic Pressure, Political Instability, Energy Security, Biosecurity & Health, Climate & Environment, Information Warfare, Maritime Activity, Space & ISR, Diplomatic Channels, Critical Infrastructure) with ~3,559 links (intra-cluster + sparse inter-cluster bridges).
- Each domain has a desaturated palette tuned to fit the cool/graphite aesthetic (slate, sage, mauve, dusty-rose, indigo, cool teal — no neon, no warm amber).

**6.2 Component rewrite**
- Rewrote `/app/frontend/src/components/SignalNetwork.jsx`:
  - 2D mode (`react-force-graph-2d`, canvas-rendered) is the new default — produces the dense map-of-knowledge look.
  - 3D mode (`react-force-graph-3d`) retained as "Explorer" toggle for spatial exploration.
  - Custom clustering force pulls each node toward its domain anchor positioned on a circle of radius 950 around origin.
  - Cluster centroids computed every 6 simulation ticks; centroid labels painted directly on canvas with a halo background.
  - Tuned forces: charge -40 distanceMax 180, link distance 16 strength 0.7, no center force.
  - Periodic `zoomToFit` calls at ticks 30/90/180 to keep clusters framed while spreading out.
- Node painter renders anchors (~6-10 per cluster) as larger circles with a subtle white outline; regular nodes are smaller and slightly translucent.
- Hover: clean bottom-left tooltip showing node name + domain. Click: lock focus, highlight connected nodes + intra-domain links, dim everything else.
- Inspector sidebar redesigned: shows selected node weight/degree, scrollable connected-signals sample (up to 24), threat-domain legend with per-domain node counts.
- Mode toggle button group in top-right (`data-testid="signal-mode-2d"` / `signal-mode-3d`).

**Phase 6 user stories**
1. As a user, I land on Signal Network and see ~1,500 nodes organized into 12 clearly labeled threat-domain clusters in a circular knowledge-map layout.
2. As a user, hovering any node reveals a tooltip with the node's name and its threat domain.
3. As a user, clicking a node locks focus — its connected signals are highlighted and the inspector populates with weight, degree, and a list of related nodes.
4. As a user, I can toggle between "Map · 2D" and "Explorer · 3D" views; state and inspector selection persist across modes.
5. As a user, I see a legend listing all 12 threat domains with their colors and node counts.

### Phase 5 — Cool Palette UI Pass (COMPLETED ✅)
- Purged warm/amber/brown tones across all components.
- Established locked cool palette: graphite blacks, slate/steel blues, cool stone, cool sage, cool indigo.

## 4) Success Criteria
- App boots reliably with cinematic splash and lands into an interactive globe.
- Hotspot selection works from both globe markers and list cards, with smooth fly-to + detail panel.
- All 3 views render without errors: globe, force graph, temporal charts.
- UI feels premium: glass panels, cyan glow accents, smooth Framer Motion transitions, scanline/ambient effects.
- Fully mock-data driven, no auth, no external integrations, and responsive enough for live demo.