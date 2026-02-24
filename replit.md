# Warehouse Incoming Simulator

## Overview
FDNV (Flexibility Density Node Visualizer) — a warehouse receiving simulation tool built with React, TypeScript, Vite, and Canvas 2D. Also known as "Dock Bottleneck Radar" — designed for receiving flow stress testing and what-if planning. It lets users adjust capacity variables and visualize incoming flow, bottlenecks, and KPIs in real time.

## Project Architecture
- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite 5
- **Rendering**: Canvas 2D (custom rendering pipeline)
- **State Management**: Zustand
- **Testing**: Vitest
- **Styling**: CSS with design tokens (custom properties), Inter font

### Structure
- `src/components/` — React UI components (ControlPanel, FlowScene, KpiPanel, ComparisonPanel, ScenarioPanel, InfoTip)
- `src/canvas/` — Modular canvas rendering pipeline
  - `geometry.ts` — Math helpers, color utilities, rounded rect primitives, camera
  - `layout.ts` — Node layout definitions, segment config, coordinate resolution
  - `particles.ts` — Particle spawning and animation
  - `draw.ts` — All canvas drawing functions (nodes, segments, particles, backlog, ghost overlay)
- `src/simulation/` — Core simulation engine, analysis, KPIs, and web worker
- `src/state/` — Zustand store (useSimulatorStore)
- `src/domain/` — TypeScript types and default parameters
- `src/hooks/` — Custom React hooks (useSimulationController, useScenarioLibrary, useFps)
- `src/utils/` — Shared utilities (formatters, CSV export)
- `src/config/` — Configuration (simulator parameter definitions)

## Running
- Dev: `npm run dev` (serves on 0.0.0.0:5000)
- Build: `npm run build` (outputs to `dist/`)
- Test: `npm test`

## Deployment
- Static deployment from `dist/` directory after `npm run build`

## Recent Changes
- Refactored FlowScene.tsx (1024 → 224 lines): canvas rendering extracted into src/canvas/ modules
- Refactored App.tsx (338 → 136 lines): logic extracted into useSimulationController hook
- Refactored ControlPanel.tsx (266 → 125 lines): params config moved to src/config/
- Consolidated shared formatters into src/utils/format.ts
- Extracted CSV download utility to src/utils/csv.ts
- Added scenario import/export functionality (JSON file export/import)
- Added `inSystemStockUnits` metric to simulation engine and KPI panel
- UI renamed to "Dock Bottleneck Radar" with subtitle "LeanStorming's Inbound Operations Cockpit"
