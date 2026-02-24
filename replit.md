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
- `src/simulation/` — Core simulation engine, analysis, KPIs, and web worker
- `src/state/` — Zustand store (useSimulatorStore)
- `src/domain/` — TypeScript types and default parameters
- `src/hooks/` — Custom React hooks (useScenarioLibrary, useFps)

## Running
- Dev: `npm run dev` (serves on 0.0.0.0:5000)
- Build: `npm run build` (outputs to `dist/`)
- Test: `npm test`

## Deployment
- Static deployment from `dist/` directory after `npm run build`

## Recent Changes
- Updated from repo: reverted modular canvas extraction back into FlowScene, inlined utilities
- Added scenario import/export functionality (JSON file export/import)
- Added `inSystemStockUnits` metric to simulation engine and KPI panel
- Updated default parameters (arrivalRatePerHour: 20, unloadMinutesPerUnit: 10, etc.)
- Added `parseScenarioImportText` with tests
- UI renamed to "Dock Bottleneck Radar" with subtitle "LeanStorming's Inbound Operations Cockpit"
