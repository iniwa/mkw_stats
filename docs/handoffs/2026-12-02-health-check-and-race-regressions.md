# Health check and race regressions

NIWA-502 covers the existing checkout and Raspberry Pi installation. The inventory in NIWA-455 matched the starting revision `644bd18`, both source branches and the three running Pi containers. The checkout also had uncommitted documentation and local metadata. Those files are outside this change.

## Race and Lounge behavior

Cancelling a completed race and undoing the last race now recalculate the Lounge session from its visible completed races. Removing one race from an automatically completed 12-race session clears its completion timestamp and reason. A manually finished session keeps its completion metadata. New drafts follow the highest non-cancelled race number, so removing a middle race cannot make a later draft reuse an occupied number. Undo uses creation time to distinguish older records with the same number.

Lounge MMR matching now uses the same season and player-count mapping the service already tested. Code and test references showed that the mapping helper previously had no production caller. The frontend host guide and styleguide both have live rendering routes. This review did not identify another confirmed removal candidate.

## Dependency review

| Surface | Observed and reviewed versions | Action |
|---|---|---|
| Pi backend | FastAPI 0.115.12, Starlette 0.46.2, pytest 8.4.2, pip 25.0.1 | The runtime package inventory returned 14 distinct package/advisory pairs after deduplication. The application serves JSON and has no form or file upload routes, Starlette file responses, WebSocket routes, or path-based authentication middleware. FastAPI 0.165.0 permits current Starlette, pytest now requires 9.0.3 or later, and the backend build upgrades pip to at least 26.2. The candidate resolved Starlette 1.10.0 and pytest 9.2.0 and returned zero findings in the audited package list, with pip 26.3 and the Pi-specific uvloop version included. |
| Frontend npm lock | Vite, Vitest and six transitive build/test packages | The full lock audit reported eight affected packages. The production dependency audit returned zero findings before the update. The scoped lock update resolved Vite 6.4.6 and Vitest 4.1.12 and reduced the full lock audit to zero. Production serves built assets through nginx. |
| Pi nginx and PostgreSQL | nginx 1.31.10, PostgreSQL 16.16 | These versions meet the corresponding fixed versions in the upstream advisory lists at review time. The review did not inventory every underlying OS package. |

Upstream references: [Starlette advisories](https://github.com/Kludex/starlette/security/advisories), [pytest 9.0.3 release notes](https://docs.pytest.org/en/9.0.x/changelog.html), [pip release notes](https://pip.pypa.io/en/stable/news/), [Vite advisories](https://github.com/vitejs/vite/security/advisories), [Vitest advisories](https://github.com/vitest-dev/vitest/security/advisories), [nginx advisories](https://nginx.org/en/security_advisories.html), [PostgreSQL security releases](https://www.postgresql.org/support/security/).

## Verification

The baseline was 178 backend and 15 frontend tests. The candidate passed 186 backend tests from a fresh installation of `requirements.txt` and all 15 frontend tests. Frontend typechecking and the production build also passed. The added backend cases cover automatic and manual Lounge completion after cancellation or undo, middle-race removal, invalid ranked placement without partial writes, retry with manually entered VR and the selected expansion course, failure of the second Lounge stream, and repeat seeding with calibrated map coordinates. Four new assertions reproduced the race lifecycle issues before the fix. The requirements include the HTTP client used by the current Starlette test client.

The regular API suite uses SQLite with foreign keys enabled. Live PostgreSQL was checked through read-only requests. Migration execution, concurrent write behavior, and production result submission were outside those checks.

## Pi handoff

The pre-release API and served browser bundle both reported `644bd18`. Direct and proxied readiness reported `database: ok`. The catalog, map points and session race list returned HTTP 200. All 30 map points referred to existing courses, and the catalog contained `snes_mario_circuit_2`. Vivaldi displayed `Backend・DB 正常` on the dashboard.

The existing Portainer management route requested sign-in. After the owner restores access, verify both published arm64 image digests, then update the existing Portainer stack with its saved environment and Compose definition. Compare the running images and versions, preserve the PostgreSQL image and persistent mount, and repeat the read-only API and browser checks. Track rollout evidence in NIWA-502.
