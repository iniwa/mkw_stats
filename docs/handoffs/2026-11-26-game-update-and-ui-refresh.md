# Game update and UI refresh

NIWA-256 tracks the game compatibility update and integration. NIWA-259 assigns the frontend redesign and operation checks to GUI-Gemini-4-neon. The project uses in-place execution, so the GUI run can acquire the checkout after the leader releases it.

## Resume conditions

- The GUI run stopped at the provider's monthly spending limit. Its partial changes are in `frontend/src/App.css`. The leader observed the failed run and preserved the working-tree diff for the same GUI assignee. Resume NIWA-259 from that diff after the existing provider is available. The parent has a wakeup for the child reaching `in_review`.
- With the partial stylesheet present, `npm run typecheck`, `npm test` (15 tests), and `npm run build` passed. The redesign and interactive operation checks are still pending.
- The owner approved adding the 18 courses to `backend/app/seed/initial_data.py` and testing in memory. The source now seeds 48 courses. SQLite verification passed all 178 backend tests, including separate Time Attack times for the original Koopa Troopa Beach and the variants from both releases after reseeding. Frontend typecheck and build passed. Running the seed against a persistent database requires separate authorization.

## Game compatibility

- [Ver. 1.8.0](https://support.nintendo.com/jp/switch2/software_support/aaaaa/180/index.html) added 10 courses to VS Race, Time Trials, and online and wireless races. [Ver. 1.9.0](https://support.nintendo.com/jp/switch2/software_support/aaaaa/190/index.html) added another eight. All 18 have distinct IDs, and the original 30 catalog entries keep their IDs and order.
- Course search and Time Attack read the registered course catalog from the API. Playing currently resolves selections through map points. The official updates group the additions under existing map locations. For Playing, provide a direct course selection that passes the chosen course ID to the existing draft API. Preserve map-point ownership and calibration and keep existing route selection available.
- Both game versions adjusted item drops. The bundled charts are community observations for v1.7.0. The [original community source](https://japan-mk.blog.jp/mkworld.item-1) documents v1.8.0 observations. Keep the bundled charts available as historical reference and label their version visibly. Only label replacement charts as v1.9.0 once the source establishes that version.
- Ver. 1.9.0 changed the playable path on five existing approaches to Cheep Cheep Falls and the entry curve on the approach from Moo Moo Meadows to Mario Circuit. Refer to the [official changes](https://support.nintendo.com/jp/switch2/software_support/aaaaa/190/index.html) when checking related route guidance. Preserve the existing route identities and user annotations.
- [Nintendo's English update history](https://en-americas-support.nintendo.com/app/answers/detail/a_id/68580/~/how-to-update-mario-kart-world) documents that Ver. 1.8.0 made rating changes vary by course length and allowed up to 26 people in a room while allowing up to 24 to race. Keep ranked VR manually entered and use actual racers as the participant count. Lounge rules and MKCentral synchronization have separate contracts.

## Integration checks

Check Dashboard, Playing, VR, Lounge, Host, Analytics, Items, Courses, TA, Records, Settings, and OBS overlay routes. Exercise ranked and Lounge entry, 12-race completion, map selection, records correction, Time Attack entry, and display settings wherever the authorized environment supports them. Record unverified operations and rerun frontend typecheck, tests, and build against the integrated source. Run backend tests for backend or API changes. Follow `AGENTS.md` for protected operations.

## First UI review

The GUI assignee resumed and submitted the desktop rail, mobile navigation, dashboard, Playing flow, and related view updates. The leader reproduced the reported build from the working tree. Frontend typecheck, 15 frontend tests, the production build, 178 in-memory backend tests, and `git diff --check` passed. The source review identified two acceptance blockers for the GUI assignee:

- Time Attack calls a new `useMemo` after its loading and error returns. Keep the hook order fixed so transitioning from loading to results renders successfully.
- Direct selection sends `course_id` for base courses that currently resolve to a same-point `route_id` on the map. Resolve existing mapped courses through the single-point map path so the route identity, notes, and Lounge repick warnings match across both selectors. Send `course_id` for courses without a map point. Prevent a pending map resolution from overriding a direct selection.

Interactive browser verification is pending authorization to start an isolated loopback frontend and an in-memory backend. The approved backend test suite uses its existing in-memory SQLite fixture.

## Second UI review

The GUI assignee moved the Time Attack filter hook above both early returns and sent mapped courses through the existing same-point resolver. Unmapped courses still use `course_id`, and pending resolutions block switching selectors or confirming again. The leader confirmed both changes in the working tree, reran frontend typecheck, all 15 frontend tests, and the production build, and reproduced the submitted build. The source review of NIWA-259 is complete. NIWA-256 still awaits authorization for the interactive browser checks described above.

## Browser acceptance

After the owner approved loopback verification, the leader ran the production frontend bundle with the real FastAPI routes and the repository's in-memory SQLite fixture. Chromium verified desktop navigation and readiness, the 48-course catalog, Time Attack filtering and PB persistence, direct selection and manual ranked VR entry, map calibration, the Lounge repick warning across selectors, automatic completion at 12 races, Records correction, item table filtering, the 375px mobile menu and bottom tabs, and OBS preview and compact VR output.

The SQLite fixture shares one connection. The initial browser checks exposed contention on that connection. The final check serialized API requests in the temporary runner and finished with zero uncaught JavaScript exceptions or API 5xx responses. The watcher confirmed the loopback listener closed and the memory database was disposed. The test did not exercise production database concurrency, live MKCentral synchronization, deployment, or the composition inside OBS itself.
