# Dashboard calendar delivery — release runbook (inactive)
 
Status: branch-only preparation. No secrets, scheduled jobs, migrations or functions are activated by this document.

## Configuration
Set the following **server-side Edge Function secrets** in an authorized target environment only after release approval:
- DASHBOARD_VAPID_PUBLIC_KEY: base64url uncompressed P-256 public key.
- DASHBOARD_VAPID_PRIVATE_KEY: corresponding private key, never exposed to clients.
- DASHBOARD_VAPID_SUBJECT: monitored mailto: contact or HTTPS URL.
- DASHBOARD_PUSH_JOB_SECRET: random secret of at least 32 characters (recommend 32 random bytes encoded as hex).
Use a distinct key pair and job secret for staging and production. Keep VAPID keys stable across deployments; rotation requires a subscription migration/re-subscription plan. Do not log secrets or the calendar feed query string. The public key is returned only by the authenticated push-key action.

## Inactive scheduler specification
- Target: POST https://<approved-project-ref>.supabase.co/functions/v1/dashboard-push-dispatch
- Authorization: Bearer <DASHBOARD_PUSH_JOB_SECRET> (stored in a server-side vault).
- Body: empty JSON object.
- Proposed cadence: once per minute, after measuring staging end-to-end throughput and duration. No cron job is created by this runbook.
- Do not use the service-role key as the scheduler bearer. Keep the existing function-level secret check.
- Treat non-2xx as a failed run. Monitor sent, failed, retry, queued and claimed aggregate counters; never log endpoints, event titles, raw feed tokens or owner IDs.
- The worker discovers 10 subscriptions and claims 12 jobs per invocation, sending at most 3 concurrently. At one invocation/minute, the nominal ceiling is 600 subscriptions scanned/hour and 720 claimed jobs/hour; these are arithmetic upper bounds, not measured provider throughput. A full scan must finish comfortably inside the 24-hour due window. Increase capacity only after staging measurements and a review of database and Edge limits.
- A 429 is retried with bounded backoff; unknown provider outcomes and expired leases terminate rather than risk a second send.

## Approval checklist
1. Confirm all CI checks for the exact release commit, including real PostgreSQL parallel claims, retention and DE/EN responsive browser tests.
2. In isolated staging, apply migrations in timestamp order and verify RLS, RPC execute grants, and the actual dashboard_reminders schema and service-role access. Confirm the Edge bundle can import shared projection modules outside the functions directory.
3. Configure staging-only secrets and test a consenting staging account/device; verify ICS rotation/revocation in real calendar clients and push consent revocation, completion and account switching.
4. Measure full dispatch duration, provider acceptance, backlog age, errors, 429 backoff, scan coverage and cleanup; set alerts for oldest pending job, stalled cursor and failed runs. Database claim throughput alone is not delivery throughput.
5. Confirm access/log retention and privacy notices, especially that imported calendar copies cannot be recalled.
6. Only after explicit release approval: apply production migrations, deploy functions and web assets, then configure production secrets and activate the scheduler last.
7. Rollback: disable scheduler first, disable push registration/dispatch if necessary, retain queue/ledger and consent rows for deduplication; do not drop tables or revert migrations destructively. Revoke exposed feed tokens and rotate leaked secrets as needed.

## Monitoring (inactive until release)
Apply the monitoring migration after the delivery/discovery migrations. The dispatcher records aggregate authenticated run results and queue age; no account IDs, raw cursor, feed tokens or endpoints. Retention: seven days of run history, one cooldown row per alarm kind. Configure a trusted operator-controlled HTTPS webhook using DASHBOARD_MONITOR_WEBHOOK_URL and DASHBOARD_MONITOR_WEBHOOK_SECRET (at least 32 characters). No redirects, 3-second timeout per alert, 15-minute reservation cooldown; cooldown starts only after successful delivery; durable pending alerts retry with capped 15-minute backoff and stable Idempotency-Key (receiver must deduplicate). Monitor three failed runs, pending age >15 min, 15 unsuccessful scan advances with subscriptions, and runtime >=60 s. Deploy the separately authenticated dashboard-monitor-watchdog after the follow-up migration; schedule independently every minute with distinct DASHBOARD_MONITOR_JOB_SECRET in Vault and Edge. It detects no recorded dispatcher run in five minutes and retries pending alerts even when dispatch stops. Enable only when dispatcher expected to run; monitor watchdog itself externally. Infrastructure access-log redaction requires independent confirmation. Imported calendar copies cannot be recalled. No external recipient configured or contacted by this change. Do not enable before acceptance and explicit production approval.

Scan progress requires at least one successfully processed subscription, no discovery failures and a successful cursor compare-and-swap; an empty scan is not progress. Alert delivery is at-least-once, not exactly-once. Disable watchdog and dispatcher schedules before rollback. No schedule is installed by these migrations.

## Independent watchdog supervision (release gate, not activated)
Use an independent operator-managed HTTPS heartbeat receiver outside the Supabase project and its scheduler failure domain. Configure a separate monitor for a successful watchdog invocation every minute, with a five-minute missing-heartbeat threshold and independent notification destination. Report only service name, timestamp and success state; no request URLs, tokens, account identifiers or calendar data. The external checker must alert even if Supabase, pg_cron, the watchdog or the primary alarm receiver is unavailable. Authenticate with a dedicated secret stored only in the approved environment; do not reuse dispatcher or webhook credentials. Verify successful delivery, deliberate missing-heartbeat detection, recovery and deduplication in isolated acceptance before activation. A monitored endpoint that only responds to a health probe is insufficient to prove that the scheduler is running. The dispatcher now optionally sends a POST heartbeat after HTTP 200 and successful atomic monitoring persistence. Configure DASHBOARD_HEARTBEAT_URL and a distinct DASHBOARD_HEARTBEAT_SECRET (minimum 32 characters). The receiver must accept a Bearer-authenticated JSON service identifier, with no redirects or query-string credentials. Failed heartbeat delivery emits only a generic warning and does not change dispatch status. This sender does not supervise the watchdog itself; independent watchdog supervision remains required. No external receiver, paid account or schedule has been provisioned. Verify receiver authentication, missing-heartbeat notification, recovery and deduplication before release.

## Acceptance migration history
Compare exact SQL and live catalog definitions before reconciling migration records. The connector generated different version timestamps for the first four delivery migrations; the two monitoring migrations were applied via SQL. Do not blindly replay DDL against existing tables. Prefer the supported Supabase CLI migration repair workflow after a verified schema comparison, keeping the Acceptance-only baseline and probe history intact. Never modify production migration history during acceptance.

## Optional Brevo alarm channel (inactive)
Reuse the existing estate transactional mail provider contract: BREVO_API_KEY, ESTATE_MAIL_FROM (or DASHBOARD_MONITOR_EMAIL_FROM override), DASHBOARD_MONITOR_EMAIL_TO. Explicitly select DASHBOARD_MONITOR_CHANNEL=brevo only after approval. Default remains webhook; no cross-provider fallback. Fixed HTTPS Brevo endpoint, three-second timeout, no redirects, static alarm text and UUID only, no provider response logging. Mark delivered only for HTTP 201 with nonempty messageId. Stable UUID in JSON headers.idempotencyKey; provider deduplication is time-limited, so delivery is at-least-once. Incomplete configuration does not claim alerts. Use a dedicated approved Acceptance credential and verified sender for any real email; never copy production credentials. Mock tests do not establish mailbox delivery or current quota. External watchdog heartbeat remains a separate release requirement.

## Atomic monitoring persistence
The follow-up atomic migration replaces the existing record RPC without changing its signature or grants. Observation and alarm enqueue commit together; a failed enqueue rolls back the observation, allowing the missing-dispatch watchdog to detect prolonged failure. Deploy the migration before updating the dispatcher. The SQL regression deliberately rejects an alarm insert in an isolated rollback-only fixture. No scheduler is installed.
