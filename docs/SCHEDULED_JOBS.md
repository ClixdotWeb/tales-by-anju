# Scheduled jobs (Coolify)

The shop has four background jobs. Each is an HTTP endpoint that only runs with the secret in `CRON_SECRET`
(16+ characters), sent as `Authorization: Bearer <CRON_SECRET>`. Without the secret every job answers 401 and does nothing.
All jobs are safe to run more often than planned or twice at the same time: each order, cart or email is claimed once.

| Job | Endpoint | Schedule (cron) | What it does |
|---|---|---|---|
| Release unpaid orders | `POST /api/cron/expire-orders` | `*/15 * * * *` (every 15 min) | Unpaid orders 15 min past their 30-min payment window: asks Stripe first (records a payment whose webhook was missed), otherwise ends the payment page, cancels the order and puts the stock back. |
| Review requests | `POST /api/cron/review-requests` | `0 10 * * *` (daily 10:00) | One "how did you like your books?" email per order, `REVIEW_REQUEST_DAYS` (default 5) after delivery. |
| Abandoned carts | `POST /api/cron/abandoned-carts` | `0 * * * *` (hourly) | One reminder per cart change, 24 h after the last change, only to signed-in customers on the newsletter list. |
| Low stock | `POST /api/cron/low-stock` | `0 8 * * *` (daily 08:00) | Emails the shop the books at or below `LOW_STOCK_THRESHOLD` (default 10). |

Times are the server's time zone (Coolify servers usually run UTC).

## Setting them up in Coolify

1. App → **Environment Variables**: add `CRON_SECRET` (a long random string, e.g. `openssl rand -hex 32`). Redeploy or restart.
2. App → **Scheduled Tasks** → **Add**, once per job:
   - **Name**: e.g. `expire-orders`
   - **Command** (runs inside the app container, so `localhost:3000` is the app itself):
     ```sh
     curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/expire-orders
     ```
     If `curl` isn't available in the container, use Node instead:
     ```sh
     node -e "fetch('http://localhost:3000/api/cron/expire-orders',{method:'POST',headers:{authorization:'Bearer '+process.env.CRON_SECRET}}).then(async r=>{console.log(r.status,await r.text());process.exit(r.ok?0:1)})"
     ```
   - **Frequency**: the cron expression from the table.
   - **Container**: the app container (not the database).
3. Run each task once with **Execute now** and check its log: a JSON summary such as `{"checked":0,"released":0,"paid":0,"failed":0}`
   means it works; `401` means `CRON_SECRET` differs between the task and the app.

The app also logs every run as `[cron] <job> {...}` in its own logs.

## Running a job by hand

```sh
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://talesbyanju.com/api/cron/low-stock
```
