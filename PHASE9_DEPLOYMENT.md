# WARDSTONE TRADING — PHASE 9 DEPLOYMENT
## Real Account Connection Architecture

---

## What this phase is (and isn't)

**Built and working:**
- Multi-tenant database schema (broker_connections, broker_credentials, broker_sync_log), RLS from day one
- Three Supabase Edge Functions: `broker-connect`, `broker-sync`, `broker-disconnect`
- AES-256-GCM encryption of broker credentials, key held only in Edge Function env — never in the database, never in the browser
- Full Connect Account UI: broker picker, Paper/Real toggle, connection cards with status/last sync/Sync Now/Disconnect
- MT5 provider (via MetaApi.cloud) — the one broker that's actually implemented
- Binance / Bybit / MT4 / Interactive Brokers — registered in the architecture, explicitly marked unsupported, shown as "Coming soon" in the picker. No fake connections possible.
- "Add Review" flow — attach emotion/strategy/notes to any broker-imported trade after it closes

**Needs your verification before going live with real money:**
The MT5 provider (`supabase/functions/_shared/brokerProviders.ts`) is written against MetaApi's published SDK docs and README examples — method names like `createAccount`, `getRPCConnection`, `getDealsByTimeRange`, and field names like `entryType`, `positionId`, `profit`/`commission`/`swap`. I was not able to execute this against a live MetaApi account from my environment, so **the first time you run this, do it against a demo MT5 account, not your real Exness account**, and diff the actual returned deal/position shape against what the code expects (there are `⚠ VERIFY` comments marking the exact spots). SDK surfaces do shift between versions — I pinned `metaapi.cloud-sdk@29.3.3`, matching the latest version at the time this was written.

---

## Deployment steps

### 1. Run the SQL migration
```bash
supabase db push
```
Or paste `supabase/migrations/009_broker_integrations.sql` into the Supabase SQL Editor and run it. It's additive and idempotent (`if not exists` / `drop policy if exists` throughout) — safe to run against your existing database.

### 2. Get a MetaApi account + token
1. Sign up at https://app.metaapi.cloud
2. Generate a token at https://app.metaapi.cloud/token
3. This token is a **platform-level secret** — one token covers every user's MT5 connection, not per-user. Keep it out of git.

### 3. Generate the credentials-encryption key
```bash
openssl rand -base64 32
```

### 4. Set Edge Function secrets
```bash
supabase secrets set METAAPI_TOKEN=your_metaapi_token_here
supabase secrets set BROKER_ENCRYPTION_KEY=your_generated_key_here
```
(`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are auto-provided by the platform — you don't set those yourself.)

### 5. Deploy the Edge Functions
```bash
supabase functions deploy broker-connect
supabase functions deploy broker-sync
supabase functions deploy broker-disconnect
```

### 6. Test against a demo account first
Create an MT5 demo account with any broker (Exness offers free demo accounts), connect it through the app's Connect Account UI using its investor password, and click Sync Now. Check:
- Does the connection reach `status: 'connected'`, or does it error out on `provider.connect()`?
- Do open positions show up correctly in the Positions tab?
- Do closed trades show up correctly in the Journal, with sane entry/exit prices and P&L?

If the deal-pairing logic in `fetchClosedTrades` doesn't match what your account actually returns (e.g. if `entryType` values differ, or partial closes aren't grouping the way you expect), that's the one part of this phase most likely to need a tweak — check the actual JSON MetaApi returns (log it from inside the Edge Function temporarily) against the `Models` section at https://metaapi.cloud/docs/client/.

---

## Multi-tenant notes (for when this isn't just you)

- `broker_connections` and `broker_sync_log` are scoped per-user via RLS — this already works correctly for any number of users, no changes needed.
- `broker_credentials` has zero client-facing RLS policies by design (service_role only) — this is correct for any number of users too.
- **What does scale with users, cost-wise:** MetaApi charges per connected MT5 account beyond a free tier. If you open this up to other traders, that's a real per-user cost worth passing through in pricing.
- **Not yet built:** automatic/scheduled sync. Right now, syncing is user-triggered via "Sync Now." To automate it, the natural next step is a Supabase Cron job (`pg_cron` extension, or a scheduled trigger in the Supabase dashboard) that calls `broker-sync` for every `status = 'connected'` row on an interval — this wasn't built here since I can't test a live cron schedule from this environment, but the `broker-sync` function itself needs zero changes to be called that way; it already takes `connectionId` as its only input.

---

## Files in this phase

| File | Purpose |
|---|---|
| `supabase/migrations/009_broker_integrations.sql` | New tables + RLS policies + additive columns on positions/trading_journal |
| `supabase/functions/_shared/cors.ts` | Shared CORS headers |
| `supabase/functions/_shared/crypto.ts` | AES-256-GCM encrypt/decrypt for credentials at rest |
| `supabase/functions/_shared/supabaseClients.ts` | User-scoped (RLS) vs service-role client factories |
| `supabase/functions/_shared/metaApiClient.ts` | MetaApi SDK singleton |
| `supabase/functions/_shared/brokerProviders.ts` | The `BrokerProvider` interface, the MT5 implementation, and unsupported stubs for future brokers |
| `supabase/functions/broker-connect/index.ts` | Connect a new account |
| `supabase/functions/broker-sync/index.ts` | Pull balance/positions/trades from a connected account |
| `supabase/functions/broker-disconnect/index.ts` | Disconnect + revoke stored credentials |
| `index.html`, `app.js`, `app.css` | Connect Account UI, connection cards, Add Review flow |
