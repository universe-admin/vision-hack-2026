# Deploy notes (NextStep)

## What is built
- `server.js` — local server, serves `public/` and POST /api/step on PORT (default 8099).
- `api/step.js` — Vercel-style handler.
- `netlify/functions/step.js` + `netlify.toml` — Netlify handler (same engine).
- `lib/engine.js` — Gemini call, prompts, guard. Model: gemini-3.5-flash (gemini-2.5-flash is retired for this key).
- `lib/taxonomy.js` — factory step graph, store steps, store rules.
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
