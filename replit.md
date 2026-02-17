# Warehouse Incoming Simulator

## Overview
FDNV (Flexibility Density Node Visualizer) — a warehouse receiving simulation tool built with React, TypeScript, Vite, and Canvas 2D. It lets users adjust capacity variables and visualize incoming flow, bottlenecks, and KPIs in real time.

## Project Architecture
- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite 5
- **Rendering**: Canvas 2D (custom rendering pipeline)
- **State Management**: Zustand
- **Testing**: Vitest
- **Styling**: CSS with design tokens (custom properties), Inter font

### Structure
- `src/components/` — React UI components (ControlPanel, FlowScene, KpiPanel, ComparisonPanel, ScenarioPanel, InfoTip)
- `src/canvas/` — Modular canvas rendering (layout, helpers, particles, renderers)
- `src/simulation/` — Core simulation engine, analysis, KPIs, and web worker
- `src/state/` — Zustand store (useSimulatorStore)
- `src/domain/` — TypeScript types and default parameters
- `src/hooks/` — Custom React hooks (useSimulationController, useFps, useScenarioLibrary)
- `src/utils/` — Shared utilities (formatters, CSV export)
- `src/config/` — Configuration (simulator parameter definitions)

## Running
- Dev: `npm run dev` (serves on 0.0.0.0:5000)
- Build: `npm run build` (outputs to `dist/`)
- Test: `npm test`

## Deployment
- Static deployment from `dist/` directory after `npm run build`

## Recent Changes
- Refactored App.tsx: extracted logic into useSimulationController hook
- Decomposed FlowScene canvas rendering into modular modules (canvas/)
- Extracted shared formatters and CSV export into utils/
- Moved parameter configs to config/simulatorParams.ts
- CSS overhaul: design tokens, glassmorphism, custom sliders, Inter font, transitions, animations
