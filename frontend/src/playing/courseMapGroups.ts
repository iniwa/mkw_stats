// Map locations for the standalone courses in Nintendo's Ver. 1.8.0 and 1.9.0 updates.
// These groups are for display only. Routes and calibrated markers keep their original IDs.
export const addedCoursesByLocation: Readonly<Partial<Record<string, readonly string[]>>> = {
  mario_circuit: ['snes_mario_circuit_1', 'snes_mario_circuit_2', 'snes_mario_circuit_3'],
  boo_cinema: ['snes_ghost_valley_1', 'snes_ghost_valley_2', 'snes_ghost_valley_3'],
  choco_mountain: ['snes_choco_island_1', 'snes_choco_island_2'],
  sky_high_sundae: ['snes_vanilla_lake_1'],
  koopa_troopa_beach: ['snes_koopa_beach_1', 'koopa_troopa_beach_2'],
  airship_fortress: ['airship_fortress_2'],
  desert_hills: ['desert_hills_2'],
  salty_salty_speedway: ['salty_salty_speedway_2'],
  dk_pass: ['dk_pass_2'],
  shy_guy_bazaar: ['shy_guy_bazaar_2'],
  mario_bros_circuit: ['mario_bros_circuit_2'],
  wario_stadium: ['wario_stadium_2'],
}

export const addedCourseIds: ReadonlySet<string> = new Set(
  Object.values(addedCoursesByLocation).flatMap(ids => ids ?? []),
)
