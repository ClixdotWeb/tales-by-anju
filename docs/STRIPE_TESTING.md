# Testing payments (Stripe)

Two ways to test, both with **test keys only** (`sk_test_…`, `pk_test_…`). Never use live keys on your computer.

## 1. Automated: fake Stripe (no account needed)

`scripts/fake-stripe.mjs` imitates the parts of the Stripe API the shop uses. The app only talks to it when
`STRIPE_API_BASE` is set **and** the secret key is a test key (a live key ignores it).

```bash
npm run build
npm run stripe:fake &                                   # fake Stripe on http://localhost:12111
CHECKOUT_ENABLED=true STRIPE_API_BASE=http://localhost:12111 \
STRIPE_SECRET_KEY=sk_test_fake NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_fake STRIPE_WEBHOOK_SECRET=whsec_fake \
CRON_SECRET=a-long-local-cron-secret DATABASE_URL=… ADMIN_EMAIL=… ADMIN_PASSWORD=… npm start &
STRIPE_WEBHOOK_SECRET=whsec_fake CRON_SECRET=a-long-local-cron-secret DATABASE_URL=… ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run test:smoke
```

The smoke test signs webhook events with the same secret, exactly like Stripe does, and checks:

| Case | Expected |
|---|---|
| Webhook without / with a wrong signature | 400, nothing changes |
| `checkout.session.completed` with the right amount | order paid, Confirmed, invoice issued, emails |
| The same event id again | ignored (`stripe_events`) |
| Amount or currency different from the order | NOT paid; order flagged, shop emailed |
| `checkout.session.expired` / `async_payment_failed` | Cancelled, payment failed, stock released |
| Customer clicks "back" on Stripe | session expired, stock released at once |
| Cleanup job (`/api/cron/expire-orders`) | overdue unpaid orders released; a paid session whose webhook was missed is recorded |
| Paid after cancellation | payment recorded, order stays cancelled and flagged |
| Admin partial / full refund, double click | one Stripe refund; status from `charge.refunded`; credit note |
| Admin cancels a paid order | full refund, restock |
| Customer cancels before packing | refund if paid, restock, emails; refused once packed |
| `charge.dispute.created` | order flagged, shop emailed |

CI runs the same thing on every pull request.

## 2. Manual: real Stripe test mode + Stripe CLI

1. Install the Stripe CLI (https://docs.stripe.com/stripe-cli) and run `stripe login`.
2. In the Stripe dashboard (test mode) copy the test keys into `.env.local`:
   `STRIPE_SECRET_KEY=sk_test_…`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_…`, `CHECKOUT_ENABLED=true`, `SHOP_CURRENCY=…`.
   Do **not** set `STRIPE_API_BASE`.
3. Forward webhooks to your local server and copy the `whsec_…` it prints into `STRIPE_WEBHOOK_SECRET`:
   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook \
     --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded,charge.dispute.created
   ```
4. `npm run dev` (or `npm run build && npm start`), add a book to the cart and check out.

### Test cards (any future expiry, any CVC, any postcode)

| Card | What happens |
|---|---|
| `4242 4242 4242 4242` | Payment succeeds |
| `4000 0025 0000 3155` | Asks for 3D Secure authentication (complete it in the pop-up) |
| `4000 0000 0000 3220` | 3D Secure 2 required |
| `4000 0000 0000 0002` | Declined (generic) |
| `4000 0000 0000 9995` | Declined, insufficient funds |
| `4000 0000 0000 0259` | Succeeds, then a dispute (chargeback) is opened |

More: https://docs.stripe.com/testing

### Useful CLI commands

```bash
stripe trigger checkout.session.completed      # a generic event (not tied to an order: the shop ignores it)
stripe events resend evt_…                     # send a real event again (tests idempotency)
stripe refunds create --payment-intent pi_…    # refund from outside the shop (status follows the webhook)
```

To see the cleanup job release an abandoned checkout quickly, start a checkout, close the tab, then in SQL set
`payment_expires_at = now() - interval '20 minutes'` on that order and call
`curl -X POST -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/expire-orders`.
