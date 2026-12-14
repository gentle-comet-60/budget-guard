# Live Terminal 3 setup

1. Claim a key and test credits at https://www.terminal3.io/claim-page (work email, create an organisation).
2. `npm install @terminal3/t3n-sdk` and set `T3N_API_KEY` in the environment. Never commit it.
3. Authenticate with the SDK quickstart until it prints your `did:t3n:...`, build the TEE contract (Rust to wasm32-wasip2) with `store` / `check` / `forget`, register it under your tenant, and create the profile map readable only by that contract.
4. Point `src/t3-adapter.js` live branch at your tenant contract id. Credits consumed during the grant period are covered by Terminal 3 per the grant page.

Until step 4 is done the app runs the labelled local mirror with identical rules, so the flow can be evaluated without a key.
