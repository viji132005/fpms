# FPMS manual acceptance test matrix

Use only synthetic users and student data in staging.

| Module | Positive flow | Failure/edge flow | Status |
|---|---|---|---|
| Sign in | Each role can log in and log out | Wrong password, logout reuse, revoked sessions, expired session | NOT TESTED |
| Master admin | Department provisioning | Duplicate code/email, unauthorized access | NOT TESTED |
| Department admin | Faculty creation and updates | Cross-department update, missing fields | NOT TESTED |
| Students | Add/import, search, edit | Duplicate USN, invalid CSV, large upload | NOT TESTED |
| Sections | Allocate and publish | Conflicts, invalid cohort, rollback | NOT TESTED |
| Timetable | Assign slots, validate, publish, export | Faculty clashes, labs, invalid times, changes after publish | NOT TESTED |
| Mentors | Balance and publish allocation | Zero mentors, excess students, repeat publish | NOT TESTED |
| Portfolio | Add/edit evidence, export | Invalid file, oversized file, access denied | NOT TESTED |
| Tasks | Assign, submit, review, resubmit | Invalid transitions, missing evidence | NOT TESTED |
| Feed/notifications | Publish, mark read, expiration | Unauthorized/expired post access | NOT TESTED |
| Reports | Generate and download | Missing AI key, network failure, no data | NOT TESTED |
| Responsive UI | Desktop, tablet, mobile | Keyboard tab order, focus states, small-screen overflow | NOT TESTED |
| Recovery | Backup and restore | Concurrent requests, corrupted data, restart | NOT TESTED |

For each test capture role, date, expected result, actual result, screenshot and defect issue link.
