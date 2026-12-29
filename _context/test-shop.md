# Test shop per gli amici (2026-12-29)

Un negozio di prova completo, separato da staging, per far provare il sito end to end ad amici stretti. È una "fotocopia" di staging in un momento che **decide Gio**: non si scatta mai senza il suo via. Piano discusso nel thread "Set up test shop for friends".

## Com'è fatto

| Pezzo | Staging | Test |
|---|---|---|
| Sito | Pages `store-front`, branch `main` | Pages `store-test`, branch **`test-shop`** (si muove solo con la fotocopia), `npm run build:test`, output `apps/storefront/dist`, dominio `test.highmuzik.com` |
| Accesso | Cloudflare Access, solo Gio | una password condivisa: `apps/storefront/test-shop/worker.js` → `dist/_worker.js`, secret Pages `TEST_SHOP_PASSWORD`. Senza secret il sito risponde "closed" |
| Database + funzioni | Supabase `store-staging` | Supabase `store-test` (stesse migrazioni, stesse Edge Functions) |
| Indirizzi in `site.json` | quelli di staging | `targets.test`: la build sostituisce l'origine di staging con il proprio `SUPABASE_URL` e si ferma se in `dist/` resta il ref di staging |
| Media | R2 `store-media` | stesso bucket in **sola lettura**: nessun segreto R2 nel progetto test, altrimenti `purge-media` cancellerebbe file di staging |
| Pagamenti | sandbox Stripe attuale | una seconda sandbox, webhook suo |
| Email | Resend | stesso Resend; secret `STORE_NAME` = `HIGHMUZIK TEST` (oggetti "HIGHMUZIK TEST: …") |
| Newsletter, analytics, wantlist | accese | spente in `targets.test` |
| Admin | `admin.highmuzik.com` | Pages `store-test-admin`, solo Gio (il suo utente nel progetto test, riga in `admins`) |

## Comandi (GitHub Actions, Run workflow)

- **Test shop snapshot** (scrivi `SNAPSHOT`): legge staging (`supabase/test-shop/dump.sh`, solo dati, schema public), svuota e ricarica il test (`restore.sh`), aggiunge ordini finti (`fake-orders.sql`), salva la copia come artifact (90 giorni), sposta `test-shop` sul `main` attuale, ricostruisce sito e admin di test. Si ferma se gli schemi dei due progetti sono diversi: prima vanno applicate a `store-test` le migrazioni mancanti.
- **Test shop reset** (scrivi `RESET`): ricarica l'ultima copia salvata. Il codice resta quello.
- Mai copiati: `orders`, `order_items`, `offers`, `back_in_stock`, `checkout_sessions(_items)`, `listing_costs`, `memos`, `video_jobs`, `media_trash`, `listing_status_log`. Mai toccati: `admins`, `site_build` del test (`supabase/test-shop/tables.sh`).

## Setup una tantum (ancora da fare)

1. Gio: progetto Supabase `store-test` nell'org "Gios", Frankfurt. Free = 2 progetti **attivi**: staging + test; "love planner" deve restare in pausa.
2. Gio: sandbox Stripe "test shop".
3. Applicare tutte le migrazioni a `store-test` (SQL editor, in ordine) e deployare le Edge Functions; secret di funzione come staging tranne: chiavi Stripe della nuova sandbox, `STORE_NAME`, `SHOP_URL` = test, `ADMIN_ORIGINS` = admin di test, niente R2 / Buttondown / Discogs OAuth; deploy hook del test nel vault (`pages_deploy_hook`).
4. Pages `store-test` (Git, production branch `test-shop`, build `npm run build:test`, env `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, secret `TEST_SHOP_PASSWORD`) + dominio `test.highmuzik.com`; Pages `store-test-admin`.
5. Secret del repo: `STAGING_DB_URL`, `TEST_DB_URL` (URI **Session pooler**: i runner GitHub non hanno IPv6), `TEST_SUPABASE_URL`, `TEST_SUPABASE_PUBLISHABLE_KEY`, `TEST_PAGES_DEPLOY_HOOK`.
6. Utente admin di Gio nel progetto test + riga in `public.admins`.

## Al lancio

Se staging diventa il negozio vero, i progetti attivi restano 2. Se servono produzione e staging separati, `store-test` va in pausa (i dati restano).
