# Deploy notes (NextStep)

## What is built
- `server.js` — local server, serves `public/` and POST /api/step on PORT (default 8099).
- `api/step.js` — Vercel-style handler.
- `netlify/functions/step.js` + `netlify.toml` — Netlify handler (same engine).
- `lib/engine.js` — Gemini call, prompts, guard. Model: gemini-3.5-flash (gemini-2.5-flash is retired for this key).
- `lib/taxonomy.js` — factory step graph, store steps, store rules.
- `lib/scan.js` + POST `/api/scan-rx` — reads a prescription slip from a photo into per-field values with a confidence each; a field under 0.6 confidence or not visible comes back empty and named, never guessed. The store form marks scanned values and will not call the engine until the operator taps Confirm prescription.
- `eval/run_eval.py` — `python eval/run_eval.py --manifest data/manifest.json --out eval/results.json`.
- `eval/gen_data.py` — regenerates the scenario sets.

## Env
GEMINI_API_KEY (server side). Never commit it. Local dev: /tmp/gemini.key or GEMINI_API_KEY.

## Hosting status
- Netlify site nextstep-lenskart (id 653ffdb0-f1e7-41e7-a60a-db8afe7b059d) deploys fine, functions work, but this new free Netlify account gates every site behind a login (401) and the plan refuses to make it public (API 422). Not usable for mentors.
- Vercel: blocked on a 6-digit authenticator code for the user's Vercel account at login.
- To deploy to Vercel once a token exists:
    cd /home/sandbox/station
    npx -y vercel@latest deploy --prod --yes --token=$VERCEL_TOKEN
    npx -y vercel@latest env add GEMINI_API_KEY production --token=$VERCEL_TOKEN   # paste key on stdin
    npx -y vercel@latest deploy --prod --yes --token=$VERCEL_TOKEN

## AWS deploy key: hand back to Lenskart

The live build runs in Lenskart's AWS account **519725946807** (us-east-1, instance `i-0b2b20dc0c0168113`, Elastic IP `52.206.87.147`).

To deploy, an IAM access key was created on 19 Dec 2026 in that account:

- Access key ID: `AKIA…(redacted)` (IAM user `lenskart-hackathon`, MFA device `arn:aws:iam::519725946807:mfa/lenskart-hackathon`)
- Created only for this deploy, and used with a short-lived MFA session token.
- The account's `WorkshopForceMFA` policy denies every service call unless the session is MFA-backed, so this key is **inert on its own**: it cannot read, change or delete anything in the account without a fresh authenticator code.
- The secret was never written to this repo, to any doc, or to any chat. It existed only in a temporary file on the deploy machine, which is gone.

**Action for Lenskart when they take the account back:** deactivate and then delete the access key created on 19 Dec 2026 for IAM user `lenskart-hackathon`; it is the only key on that user, so find it under IAM, user, Security credentials, sorted by creation date. Nothing in the deployed app depends on it. The instance, the Caddy certificate and both systemd units run without any AWS credential on the box; the app's only secret is `GEMINI_API_KEY` in `/etc/systemd/system/nextstep.service`.
