import type { GeoPoint } from "@roadwatch/shared";
import type { DbClient } from "../config/db.js";
import { unprocessableEntity } from "../utils/errors.js";

interface PilotBoundaryConfig {
  pilot_name?: string;
  boundary_geojson?: Record<string, unknown> | null;
  enforced?: boolean;
}

export async function assertWithinPilotBoundaryIfEnforced(
  db: DbClient,
  point: GeoPoint
): Promise<{ enforced: boolean }> {
  const res = await db.query<{ value: PilotBoundaryConfig }>(
    `SELECT value FROM public.platform_config WHERE key = 'pilot_boundary' LIMIT 1`
  );

  if (res.rowCount === 0) {
    return { enforced: false };
  }

  const config = res.rows[0].value;
  if (!config?.enforced || !config?.boundary_geojson) {
    // Boundary not yet approved/enforced; explicitly allow without inventing coordinates.
    return { enforced: false };
  }

  const checkRes = await db.query<{ inside: boolean }>(
    `SELECT extensions.ST_Covers(
       extensions.ST_SetSRID(extensions.ST_GeomFromGeoJSON($1), 4326),
       extensions.ST_SetSRID(extensions.ST_MakePoint($2, $3), 4326)
     ) AS inside`,
    [JSON.stringify(config.boundary_geojson), point.longitude, point.latitude]
  );

  if (!checkRes.rows[0]?.inside) {
    throw unprocessableEntity(
      `Reported location is outside the active ${config.pilot_name ?? "Ogbomoso"} pilot boundary.`,
      undefined,
      "OUTSIDE_PILOT_BOUNDARY"
    );
  }

  return { enforced: true };
}
