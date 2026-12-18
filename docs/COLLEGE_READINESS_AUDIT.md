# FPMS engineering review

**18 December 2026 · Fresh installation · MIT Mysore**

**Decision** — Proceed to a supervised single-server pilot using synthetic records. College-wide use still needs operator acceptance, a recovery rehearsal, capacity testing and a privacy review. A passing automated run does not establish those conditions.

## Findings and corrections

| Area | Limitation observed in the original project | Change in this branch |
| --- | --- | --- |
| Installation | Dependency resolution stopped the build before tests started | Resolved the conflicting dependency, standardized on Node 24 and npm, committed a lockfile and verified a clean install |
| Fresh setup | Startup depended on sample accounts and seed records | One initial administrator, no seeded student or staff records, setup command for local use |
| Sign-in | Demo credentials and inconsistent session handling | Salted password hashes, time-limited server sessions, HTTP-only cookies, failed-login throttling and first-login password changes |
| Access | Role detection and department selection were inconsistent between screens and API | Roles come from the signed-in account. Department records are partitioned per request. Staff and HOD permissions have separate tests |
| Account recovery | The reset form and API used different fields. Existing passwords were displayed repeatedly | Generated temporary passwords appear once. Staff and department resets revoke previous sessions |
| Persistence | Unreadable data could be replaced on startup. Changes could leak into later requests after failures | Existing files are validated. Successful changes use a request snapshot and temporary-file rename. Invalid storage stops startup |
| Student records | A test-only bulk clear action sat next to routine tasks | Removed that action and API. Added year and semester checks plus department deletion safeguards |
| Academic operations | Invalid roster entries, a saved draft or a timetable clash could affect published work | Section publishing checks identities and capacity. Mentor drafts preserve live assignments. Timetables retain published versions and reject tested conflicts |
| Privacy and notices | Public feed fallback and broad distribution made the audience unclear | Staff posts stay within their department. Administrators and HODs must explicitly enable public display. College-wide circulars require the master account |
| Portfolios | Default category names and reporting categories disagreed, and new contributions were described as verified | Reports group the actual categories, use the selected year and distinguish entries from verified evidence. The printable report runs locally |
| Interface | Small screens lost working space to a fixed sidebar. Sign-in included demo shortcuts and some controls opened the wrong screen | Mobile selector, clearer login and first-run screens, corrected profile and report links, keyboard focus and better errors |
| Performance | The initial production JavaScript included the entire portal | Pages load on demand. The measured entry bundle fell from about 2,086 KB to 272 KB before compression. Additional pages still download their own scripts |
| Deployment | Static assets and application state were mixed. The production server could fall back to development mode | Production requires a build and HTTPS origin, uses a separate state directory and health endpoint, and serves the logo separately. The Docker image excludes the repository data and sample document directories |

## Evidence

The [verification matrix](FEATURE_TEST_MATRIX.md) separates unit tests, server transactions, browser actions and operational checks. The [deployment guide](DEPLOYMENT.md) covers first start, persistence, backups and rollback. GitHub Actions runs the checks against the review branch.

## Remaining limitations by priority

1. **Before using real records** — Assign an operator, test master-account recovery, agree access and retention for phone numbers, CVs, student files and portfolio evidence, and review any old repository artifacts independently of the runtime. Keep credentials and real data out of the repository. The pilot has no college SSO, MFA or automated email recovery.
2. **Before expanding usage** — The service holds JSON state in memory, copies it for each authenticated request and rewrites the file on changes. Uploaded files increase that cost. Sessions and throttling are process-local. Do not run multiple writers. Measure latency, memory, disk growth and simultaneous use with realistic synthetic files before setting a user limit.
3. **Before relying on it as the official record** — Test backup restoration, academic-year rollover, promotions, complete timetable policies, real report formats, large workbooks and handover to another administrator. Review destructive operations and audit retention. There is no independent approval workflow for portfolio entries.
4. **Before broad browser support claims** — The automated UI run used Chromium phone and desktop viewports. Physical Android, Edge, Firefox, Safari, screen readers and college network conditions still need acceptance checks.
5. **Optional integrations** — External AI is disabled by default and untested. The supported report uses recorded activities without a provider. Review consent and the information sent externally before enabling any external integration.

No live college system was modified. The review does not guarantee every button, permission combination, file format or concurrency scenario.
