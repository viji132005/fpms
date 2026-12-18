# Faculty Portfolio Management System

FPMS is a single-college portal for Maharaja Institute of Technology, Mysore. Administrators set up departments. Staff use the portal for academic portfolios, students, mentor assignments, timetables and circulars.

**Release status** — Candidate for a supervised pilot on one server. Use synthetic data first. Read the [engineering review](docs/COLLEGE_READINESS_AUDIT.md) and [verification matrix](docs/FEATURE_TEST_MATRIX.md) before approving live use.

## Start on a laptop

Use Node.js 24 with npm. Open PowerShell in the project folder. Replace the example address with the institutional email you want to use as the first administrator.

```powershell
npm ci
npm run setup -- admin@example.edu
npm run dev
```

Setup prints a **temporary password once**. Keep it private. Open [the local sign-in page](http://127.0.0.1:3000/login), sign in and choose a password of 12 to 128 characters. No shared credentials are supplied. Setup creates a local .env containing only the data directory and a private database under your home folder in .fpms. It refuses to overwrite an existing installation.

Stop with Ctrl+C. To run the portal again, open the same project directory and run only `npm run dev`. This local server listens on the laptop itself. Do not expose development mode to the college network.

## First department

1. Open **Department Portals → Add Department**. Enter the department name, code, administrator name and a unique email address. Use ISE for Information Science and Engineering.
2. Check the email and give the generated password privately to that administrator. Use **Reset admin access** to issue a replacement.
3. Sign out and use the department account. Complete the first password change.
4. Open **Staff Management** to add teaching staff, technical staff and the HOD. Staff passwords appear once. The reset action immediately signs out the affected account.
5. In **Student Management**, try one synthetic student first. Check the year and semester before importing a workbook. Test the section and mentor previews before publishing.
6. Create a subject, assign staff, enter class periods and review the timetable for clashes before publishing.
7. Faculty complete their profiles, open **Academic Portfolio → Open My Dossier Folder** and add contributions. **Generate report** creates a year-specific summary with a print or PDF option. Staff entries require separate institutional verification.

On narrow screens, use the page selector below the header. The portal uses the signed-in account to select the department.

## Deployment and validation

- Follow the [deployment and recovery guide](docs/DEPLOYMENT.md) for a private pilot. Production serves both the web interface and API. Static hosting alone cannot run FPMS.
- Run `npm run check` for TypeScript, unit tests, the production build and the isolated server scenarios.
- Run `npm run browser` after the build on Linux with OpenSSL and Chrome installed. Set CHROME_PATH to the Chrome or Chromium executable if it is outside /usr/bin/google-chrome. The test creates a disposable database and a local HTTPS proxy.
- The GitHub workflow repeats these checks and replaces a Docker container using the same data volume. It never deploys to a college host.

Use npm and the committed package-lock.json. Keep passwords, database snapshots, student spreadsheets, CVs and real evidence files out of Git.
