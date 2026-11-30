# Submission checklist (Round 2)

Each line maps to a rule in `ROUND2_BRIEF.md`. Tick it only after checking it yourself on the final commit.

## Brief requirements

| # | Brief rule | Status (29 Nov) | How to check |
|---|---|---|---|
| 1 | GitHub project is public | **Not done.** `api.github.com/repos/jonathanvineet/vanigakural` returns 404 | GitHub → Settings → General → Danger Zone → Change visibility → Public. Then open the repo URL in a private window |
| 2 | `docker-compose.yml` starts the app with one command | Present. Not run on this machine (no Docker) | `docker compose up --build` on a machine with Docker |
| 3 | App is on the port in `docker-compose.yml` and shows the app, not a default page | `3000:3000`. A clean checkout's standalone server returned 200 for `/` and its CSS | Open http://localhost:3000. It should show the SupplyGuard landing page; **Open the production desk** goes to `/desk` |
| 4 | Main screen starts without secret keys; missing keys show "key not set" | Verified on a clean `git archive` checkout with an empty environment: Wispr `{"configured":false}`, extract `extraction_not_configured`, ERP orders `erp_not_configured` (503) | Start with no `.env`; press **Record update** and see "Wispr Flow key is not set" |
| 5 | `.env.example` with placeholders; app starts without `.env` | Present, lists every variable the code reads (Wispr, Anthropic, ERP) | `ls .env*` shows only `.env.example` |

## Before you press submit

- [ ] Repo made public, and the URL opens while logged out
- [ ] `docker compose up --build` run once from a fresh clone, http://localhost:3000 and http://localhost:3000/desk checked
- [ ] **Run offline demo** completes, and the final card reads "Warned 4 days before production impact"
- [ ] Team members finalised (the team locks after the first submission)
- [ ] Backup demo video recorded (offline demo plus one typed update)
- [ ] `VOICE_BUILD_LOG.md` filled in honestly, or left saying no Wispr dictation was used
- [ ] Submitted with a few hours to spare, not at the cut-off

## Live demo order (key-free)

1. **Run offline demo** (precast workspace): rebar receipt confirmed, cement 3 days late, 5,040 kg short, ORD-241 and ORD-242 at risk, 4-day warning, Option A approved, both orders back on track.
2. Type `Bay Cement Supply cement will arrive three days late` as Owner to show the same path live.
3. Only if a Wispr key is set and the phone check passed: record one update and point at the "Wispr Flow" chip.
