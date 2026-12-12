# 001 – Data-driven vehicle catalog (Phase 1)

## Capability needed
A single source of truth for ≥12 driveable vehicles with real-world mass, dimensions, powertrain, suspension tuning, traffic spawn weights, and UI metadata so that physics, visuals, garage, and AI traffic all consume the same numbers.

## Existing internal pieces examined
- `src/vehicle/VehicleCatalog.ts` (4 hard-coded Iranian cars)
- `VehiclePhysics.ts` (reads mass, torque, wheelbase, grip, top speed)
- `VehicleModel.ts` (reads bodyStyle + dimensions for procedural mesh)
- `GarageModal.tsx` / `TrafficSystem.ts`

## Can we build it in-house?
Yes. Pure TypeScript data module + thin adapter aliases. No external library required.

## Alternatives compared
| Option | Effort | Maintenance | License | Decision |
|--------|--------|-------------|---------|----------|
| Expand current TS record | Low | Low | N/A | **Chosen** |
| JSON + runtime schema (Zod etc.) | Medium | Medium | MIT | Deferred – adds dependency for no runtime benefit yet |
| External car-data API | High | High + network | Mixed | Rejected (offline-first, Build-Before-Buy) |

## Outcome
- `CarId` / `CarSpec` with origin, category, engine, gearbox, suspension, paints, `specSource`, `specApproximate`, `trafficWeight`.
- 8 Iranian + 4 foreign models.
- Backward-compatible exports (`IranianCarId`, `IRANIAN_CARS`, …).
- All visual models currently parametric (`simpleModel: true`); no third-party glTF ingested yet (license gate).
