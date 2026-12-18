# FPMS College Readiness Audit

Review date: 2026-12-18. Scope: static inspection of the main branch in viji132005/fpms. This is a **preliminary code review**, NOT acceptance testing or approval for college deployment.

## Release decision: BLOCKED

### Critical blockers observed
1. **Authentication bypass**: `src/server/routes.ts` accepts a known user ID or email as a bearer/session token. Replace with cryptographically unpredictable, revocable sessions and authorization checks on every protected API.
2. **Master admin impersonation**: `POST /api/auth/master-admin/request-otp` returns the OTP itself in JSON; the verifier provisions a master account after checking that value. Disable this route for production until an email delivery provider, per-account throttling, attempt limits and audited identity verification exist.
3. **Passwords**: `src/server/routes.ts` compares passwords as plain text. `src/server/db.ts` seeds predictable passwords and resets privileged passwords at boot. Use Argon2id/scrypt/bcrypt with appropriate parameters, no default production accounts, mandatory reset and a migration strategy.
4. **Credential exposure**: department `savedCredentials` includes the temporary password and public `GET /api/departments` returns full department objects. Redact credentials from all outputs, and never persist recoverable plaintext passwords.
5. **Repository-stored data**: `data/fpms_db.json` is committed; `public/assets/aistudio` includes PDFs that may contain student/faculty information. Audit consent and sensitive fields, remove any real personal data and secrets from Git history (not only latest commit), and use protected storage.
6. **Unprotected internal details**: `GET /api/departments` returns department objects and metadata to unauthenticated visitors. Separate truly public metadata from administration APIs.

### High priority
- Data is kept in a JSON file under `data/` and rewritten synchronously. Plan persistent managed database, backups, concurrent writes, migrations and restore drills.
- Review department-based authorization on every write operation and ensure a department admin cannot edit another department.
- Introduce CSRF protection or same-site session design; rate-limit login and OTP endpoints.
- Require environment variables on production startup, configure secret rotation, security headers, HTTPS and request/body size limits.
- There are existing `*.test.ts` files but no `test` script or observed CI runs on the audited main branch.
- Deployment script `start: node server.ts` is environment-dependent; verify Node runtime support and build/start in a clean production image before release.
- Replace the AI Studio generic README with operational setup, accepted hosting, backup policy, user onboarding and support instructions.

### Product acceptance (must verify with actual role accounts)
- Master Admin: create department, provision scoped admin, configure academic year.
- Department Admin/HOD: create staff, import students, assign sections, publish timetables, publish mentor allocation; test invalid conflicts and duplicate uploads.
- Faculty: complete profile, view assigned timetable, submit tasks, edit portfolio, receive notifications.
- Cross-role: permissions, empty/error/loading states, mobile layout, accessible forms and button labels, exports and PDF downloads.
- Data lifecycle: repeated imports, promotion across years, archived timetables, deletion, lost connectivity and restart.

### Suggested release gate
- All critical issues fixed, migrated and verified using *synthetic* demo accounts.
- TypeScript, unit tests, builds and security test suite pass in CI; browser end-to-end workflow tests pass for each role.
- Dedicated staging deployment, backup-restore rehearsal and written college administrator approval.
- Do not upload actual student records until these conditions are met.

## Review limitations
No live college deployment, live user accounts or browser end-to-end tests were available during this first review. This file must not be interpreted as a completed functional validation. The CI workflow is newly added and its results must be checked separately.
