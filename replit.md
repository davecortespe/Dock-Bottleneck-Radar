# Warehouse Incoming Simulator

## Overview
FDNV (Flexibility Density Node Visualizer) — a warehouse receiving simulation tool built with React, TypeScript, Vite, and PixiJS. It lets users adjust capacity variables and visualize incoming flow, bottlenecks, and KPIs in real time.

## Project Architecture
- **Framework**: React 18 + TypeScript
- **Build Tool**: Vite 5
- **Rendering**: PixiJS 8 (for simulation visualization)
- **State Management**: Zustand
- **Testing**: Vitest

### Structure
- `src/components/` — React UI components (ControlPanel, FlowScene, KpiPanel, etc.)
- `src/simulation/` — Core simulation engine, analysis, KPIs, and web worker
- `src/state/` — Zustand store
- `src/domain/` — TypeScript types
- `src/hooks/` — Custom React hooks

## Running
- Dev: `npm run dev` (serves on 0.0.0.0:5000)
- Build: `npm run build` (outputs to `dist/`)
- Test: `npm test`

## Deployment
- Static deployment from `dist/` directory after `npm run build`
