# FPMS deployment and recovery

## Supported pilot

Run one Node.js 24 process or one Docker container on a college-managed host with persistent local storage. Configure an HTTPS reverse proxy on the same public origin. Limit initial access to the department test group. Keep the application port inaccessible from other machines.

The server creates one administrator on first start. A fresh database has no departments, students or sample logins. It ignores the old repository data folder and does not import or overwrite it. Use a different data directory for each environment.

## Docker on a Linux host

Build from the directory containing Dockerfile. Replace both example values. Use a dedicated secret manager if available. The example prompts for a bootstrap password without putting the value in shell history. Use at least 12 characters.

```bash
docker build -t fpms:pilot .
docker volume create fpms-data
export FPMS_ORIGIN=https://fpms.example.edu
export FPMS_ADMIN_EMAIL=admin@example.edu
read -r -s -p "Temporary administrator password " FPMS_ADMIN_PASSWORD
echo
export FPMS_ADMIN_PASSWORD

docker run -d --name fpms --restart unless-stopped \
  --publish 127.0.0.1:3000:3000 \
  --volume fpms-data:/var/lib/fpms \
  -e FPMS_ORIGIN -e FPMS_ADMIN_EMAIL -e FPMS_ADMIN_PASSWORD \
  -e FPMS_CHANGE_AT_LOGIN=true fpms:pilot

unset FPMS_ADMIN_PASSWORD FPMS_ADMIN_EMAIL
docker logs fpms
curl --fail http://127.0.0.1:3000/api/health
```

Configure the host reverse proxy to terminate HTTPS with a trusted certificate and forward requests to 127.0.0.1 port 3000. Preserve the original Host header. Set an appropriate upload limit up to 24 MB per JSON request, including base64 overhead. Redirect HTTP to HTTPS. Use the exact HTTPS address in FPMS_ORIGIN with no path or trailing slash. Production cookies require HTTPS.

Sign in through the proxy at /login and change the password. Keep the permanent owner password in the college password manager. Then replace the first container to remove the bootstrap environment variables. This ends all sessions. Confirm the named volume exists before proceeding.

```bash
docker volume inspect fpms-data
docker stop fpms
docker rm fpms
docker run -d --name fpms --restart unless-stopped \
  --publish 127.0.0.1:3000:3000 \
  --volume fpms-data:/var/lib/fpms -e FPMS_ORIGIN fpms:pilot
```

Sign in again and create a synthetic department. Check that the administrator and student counts persist across a restart. Verify that a second department cannot see the first department's roster.

## Direct Node deployment

Run `npm ci`, `npm run check` and optionally `npm prune --omit=dev`. Run `npm start` under a dedicated operating system account and a service manager, with one process and the repository root as its working directory. The startup script uses tsx to load TypeScript. Missing builds, malformed storage and missing configuration stop startup.

| Setting | Value |
| --- | --- |
| FPMS_ORIGIN | Required production HTTPS origin |
| FPMS_DATA_DIR | Absolute private path outside the checkout, writable by the service account |
| FPMS_ADMIN_EMAIL and FPMS_ADMIN_PASSWORD | First start only. Remove after the first successful sign-in |
| FPMS_CHANGE_AT_LOGIN | Set true when provisioning a temporary administrator password |
| PORT and HOST | Defaults are 3000 and 127.0.0.1. The Docker image binds internally to 0.0.0.0 |
| FPMS_TRUST_LOOPBACK | Enable only when the sole proxy is trusted, local and overwrites forwarded client headers |
| FPMS_ALLOW_EXTERNAL_AI | Leave unset. The annual report works locally without sending records to an AI provider |

## Backup, restore and updates

The state file is fpms.json. It contains private records, password hashes and uploaded documents. Use encrypted off-host backups with limited access and a retention schedule agreed with the college. Back up before any upgrade, import, promotion or allocation change. Record the deployed image or commit with each snapshot.

For Docker, stop the service briefly and copy the snapshot to protected storage. Set BACKUP_DIR to a private mounted backup folder outside the repository.

```bash
umask 077
test -d "$BACKUP_DIR" || exit 1
snapshot="$BACKUP_DIR/fpms-$(date +%Y%m%d-%H%M%S).json"
docker stop fpms
docker cp fpms:/var/lib/fpms/fpms.json "$snapshot"
docker start fpms
chmod 600 "$snapshot"
sha256sum "$snapshot" > "$snapshot.sha256"
```

Test a restore into a **new volume**. Verify the checksum first. The following commands use the same snapshot variable and only write to the named rehearsal volume. Use a fresh name on every rehearsal.

```bash
sha256sum -c "$snapshot.sha256" || exit 1
restore_volume="fpms-restore-$(date +%s)"
docker volume create "$restore_volume"
docker run --rm -i -v "$restore_volume:/var/lib/fpms" fpms:pilot \
  sh -c 'umask 077 && cat > /var/lib/fpms/fpms.json' < "$snapshot"
docker run -d --name fpms-restore -p 127.0.0.1:3100:3000 \
  -v "$restore_volume:/var/lib/fpms" -e FPMS_ORIGIN fpms:pilot
```

Verify health on port 3100, then use an isolated HTTPS test origin matching the configuration to verify login, department counts and sample attachments. Never run two writers against the same volume. If an upgrade fails, keep the failed volume intact and switch the proxy back to the previous image with the last verified compatible snapshot. Review changes made since that snapshot before resuming writes.

## Before real records

- Have a college operator confirm account ownership, administrator recovery, least-privilege access, document retention and the process for revoking departing staff.
- Rehearse restore, check disk space, and monitor health, failures and backup completion. Test realistic concurrent users and file sizes with synthetic data.
- The in-process sessions and file-backed store limit scaling. Move records to a transactional database, uploads to private object storage and sessions to shared storage before horizontal scaling.
- Never deploy the repository root as a static site. The Docker build takes only application files and the institution logo. Review any historical repository artifacts separately.
