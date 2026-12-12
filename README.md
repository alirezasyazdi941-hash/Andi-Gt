# ANDIMESHK: OPEN WORLD  (flat layout — all files in the repo root)

GitHub Pages: create `.github/workflows/deploy.yml` from `deploy.yml`, then Settings → Pages → Source: GitHub Actions.


**yazdi-andimeshk-open-world**  
Author: **Alireza Pourhossein Yazdi (علیرضا پورحسین یزدی)**

Open-world browser driving game set in the real city of **Andimeshk** (Khuzestan, Iran), built with Three.js, TypeScript, React, and Vite. Road network and POIs come from **OpenStreetMap** (ODbL); elevation from **SRTM**. No Google Maps / Earth / 3D Tiles data is used.

## Features (current)

- Real OSM road graph + sector streaming, day/night, weather, A* navigation
- **12-vehicle data-driven catalog** (8 Iranian + 4 foreign) with sourced specs, garage filters, traffic weights
- Custom Pacejka-style tires, 4-corner suspension, multi-gear physics
- AI traffic on arterials (catalog-weighted spawn)
- Pedestrian system with density by quality profile (LOW→ULTRA) and simple vehicle avoidance
- Missions: delivery, time-trial, taxi, patrol, sprints between real landmarks
- Mobile touch controls + desktop; quality profiles LOW / MEDIUM / HIGH / ULTRA
- Credits & asset registry (`ASSETS.json`)

## Scripts

```bash
npm install --legacy-peer-deps
npm run dev
npm run lint
npm run build
```

## Phase status

| Phase | Status | Notes |
|-------|--------|--------|
| 1 Vehicle catalog (12 cars) | **Done** | Sourced numbers, garage filter, physics wired |
| 2 Pedestrians & traffic | **Partial→Done** | Parametric varied peds + density targets; skinned glTF pending CC0 assets |
| 3 Map fidelity | **Partial** | 116 real OSM buildings documented; offline footprint importer stub; coverage report module |
| 4 Visual quality | **Existing foundation** | PBR materials, day/night, rain, bloom (profile-gated) |
| 5 Physics & missions | **Done baseline** | Custom physics retained; 6 missions; localStorage best times |

## License / data

- Code: project author (portfolio / academic use)
- Map data: © OpenStreetMap contributors, ODbL
- See in-game **Credits** and `ASSETS.json`

## Tools

- `import-footprints.mjs` — offline footprint merge (see `IMPORT-FOOTPRINTS.md`, `COVERAGE_NOTE.md`)
- `tools-registry.json` — tool registry
- `DECISION-00x-*.md` — Build-Before-Buy decision log
  <p align="center">
  <strong>Learn. Experiment. Compare. Understand.</strong>
  <br>
  <em>از شناخت الگوریتم‌ها تا درک عمیق رفتار آن‌ها.</em>
</p>


