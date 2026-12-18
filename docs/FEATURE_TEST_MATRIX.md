# FPMS verification matrix

Tests ran with synthetic accounts on isolated storage. Reproduce from the project root on Node 24 after `npm ci`. Browser checks require Chrome or Chromium and OpenSSL. See the [deployment guide](DEPLOYMENT.md) for production conditions.

## Automated checks

| Command | Observed result | Coverage |
| --- | --- | --- |
| npm run lint | Passed | TypeScript compilation without emitting files |
| npm test | 64 unit tests passed | Allocation, promotion planning, cohorts, task transitions, timetable rules, profile checks, notification logic, export helpers, spreadsheet round trips and CSV escaping |
| npm run build | Passed | Vite production assets with page-level loading |
| npm run integration | 14 scenarios passed | A real production server using disposable accounts and files. Node also counts the parent suite as a fifteenth passing test |
| npm run browser | 24 checkpoints passed | Chromium at 390 × 844 and 1366 × 820 through a local HTTPS proxy. Some checkpoints verify page loading only |
| npm audit --omit=dev | No reported production advisories in the local run | A registry check at test time. It cannot establish complete security or coverage of direct tarball dependencies |

The original suite contained 62 checks. One test for the old demo authorization model was removed and replaced by real HTTP access checks. Three spreadsheet and CSV tests were added.

## Server scenarios

| Scenario | Verified behavior |
| --- | --- |
| Health and exposure | Health works, missing API and private file paths return 404, logo is served |
| Session and origin | Protected requests require a real session, invalid credentials and wrong origins are rejected, master scope survives refresh |
| Two departments | Provisioning produces one-time credentials, first sign-in requires rotation, old passwords stop working |
| Teaching and technical accounts | Correct role, limited permissions, duplicate email rejected without partial changes |
| Student records | Valid creation, invalid year and duplicate rejection, department isolation, nonempty department removal blocked |
| Subjects and section allocation | Create a subject, preview sections, reject duplicate assignment, publish a valid run and check the student row |
| Mentoring | Reject duplicates, publish, save a separate draft, check faculty and technical views |
| Timetables | Reject empty sections and double-booked faculty, retain live data while editing a draft, republish and check other departments |
| Portfolio and notices | Recorded contribution, self and administrator reports, private pinned post, public opt-in, department and college circulars |
| Staff recovery | Other departments cannot reset an account. Reset revokes the old session and requires rotation |
| HOD and department status | Sign in as HOD, deny staff creation and cross-department changes, invalidate suspended department sessions |
| Department administrator recovery | Change the administrator email, reset the password, reject old access and sign out |
| Rate limit | Repeated failed logins on a disposable test identity trigger throttling |
| Restart and damaged storage | Restart without bootstrap credentials, verify records survive and sessions end, refuse to replace a malformed test file |

## Browser and deployment checks

The browser entered a department and changed its administrator, refreshed, navigated settings, switched roles, created staff and a student, read the exported Excel workbook back and checked the student PDF signature. It opened department modules, previewed a report, registered a faculty profile, added a contribution and produced printable report output. It checked for uncaught page errors, unexpected failing responses and page-level horizontal overflow at checkpoints. It did not check every table cell, design detail or PDF page.

Local checks also covered the setup command, a first password change in development, production-only dependencies and port 8080. The GitHub workflow builds the Docker image, starts it with a synthetic administrator, waits for health, replaces the container and verifies startup from the same persistent volume without bootstrap credentials.

## College acceptance checklist

- [ ] Two real devices can sign in through the college HTTPS address, sign out and switch accounts safely.
- [ ] A department administrator and HOD agree on the staff list, category names, permissions and academic year.
- [ ] A faculty member can correct a contribution and review report content, print layout and local-language names.
- [ ] Imported synthetic workbooks match source totals. Reconcile duplicates, missing fields and withdrawn or detained students.
- [ ] Rehearse promotions, graduation, reassignment, timetable changes and rollback with a complete dummy semester.
- [ ] Staff agree on what may appear on the public page and who reviews attachments.
- [ ] Restore a protected backup to a separate volume and verify the contents. Rehearse recovery of the owner account.
- [ ] Measure response time, disk use and memory with the expected simultaneous users and upload sizes.
