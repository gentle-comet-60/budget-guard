# Budget Guard

Spending limits for purchasing agents, checked without revealing the limits.

A user seals a private budget profile — per-purchase cap, daily cap, blocked
categories, recurring policy. Before buying anything, the agent asks one
question: does this purchase fit? It gets back yes or no, with a plain reason
such as "over daily limit". The numbers themselves never leave the profile.

## Why

Handing an agent a card and a prompt is not a control. Handing it your exact
budget is information it does not need. Budget Guard keeps the profile sealed
(in production, in a Terminal 3 tenant map readable only by its TEE contract)
and answers only the decision.

## Run it

```bash
npm test          # 25 tests
npm start         # http://localhost:8787
```

Open the page, try a purchase, and watch it approve or block. The dashboard
shows total checks, approvals, blocks and unique hashed DIDs. Demo clicks are
counted separately and never as users.

The 25 tests cover the limit boundaries (exactly at a limit approves,
one cent past it blocks), malformed input failing closed (missing
request, non-numeric or non-finite amounts, a profile whose limits are
missing or malformed, invalid spent-today), every applicable reason
accumulating without echoing the sealed limits, blocklist versus
allowlist interaction, recurring policy, hashed-ID format, the local
mirror adapter, and the server end to end (`/api/check` decisions and
`/api/stats` counting hashed DIDs only, never the raw identifier).

## How it works

- `src/guard.js` — the rules. Pure, tested, reasons never echo profile values.
- `src/t3-adapter.js` — the Terminal 3 boundary. Live mode uses
  `@terminal3/t3n-sdk` with `T3N_API_KEY` from the environment; see
  `docs/SETUP-T3.md`. Without a key it runs a labelled local mirror with the
  same rules.
- `src/server.js` — zero-dependency server: `/api/check`, `/api/stats`.
- `index.html` — the public page and traction dashboard.

## Status

Local mirror is live and tested. Live TEE mode needs a Terminal 3 key and
tenant setup (steps in `docs/SETUP-T3.md`); credits during the grant period
are covered by Terminal 3. This is a spending control, not financial advice,
and it never executes a payment.
