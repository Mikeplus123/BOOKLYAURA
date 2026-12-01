# Premium payments (card transfer + vouchers)

Website only. In the Android app Premium is sold through Google Play; the app only lets people **enter a code**.

## How a purchase works

1. The learner opens **/premium**, picks 1, 3 or 12 months and presses **Davom etish** (signs in with Google first if needed).
2. Bookly creates an order with a check code like **BK-7KQ2M9** and shows the card number and exact amount, each with a copy button.
3. **Telegram’da yuborish** opens the admin chat with a ready message (check code, plan, amount, email). The learner attaches the payment screenshot.
4. The admin opens **/admin → To‘lovlar va vaucherlar**, searches the check code, checks the money arrived, and presses **Tasdiqlash**.
   - Premium switches on for the buyer immediately; their open /premium page celebrates by itself.
   - A single-use voucher is created and attached to the buyer as a receipt.
   - **Telegram javobini nusxalash** copies a reply to paste back to the buyer.
5. **Rad etish** declines an order with a reason the buyer sees.

Buying again while Premium extends it from the current end date.

## Gift / promo codes

**Vaucherlar** tab → choose months, how many codes, how many days they stay valid (default 7), optional note → **kod yaratish**.
Each code (`BOOK-XXXX-XXXX`) works **once**. **Xabar** copies a message with a one-tap link `…/premium?code=BOOK-…`.
The list shows every code’s status: Faol, Ishlatilgan (who and when), Muddati o‘tgan, Bekor qilingan. Active codes can be revoked.

Redeeming is limited to 10 wrong attempts per hour per account.

## Setup

1. Supabase → SQL Editor → run `supabase/migrations/0005_vouchers.sql`.
2. Vercel → Settings → Environment Variables (Production and Preview):

   | Name | Example |
   |---|---|
   | `NEXT_PUBLIC_PAYMENTS_ENABLED` | `true` |
   | `NEXT_PUBLIC_PRICE_1M_UZS` | `29000` |
   | `NEXT_PUBLIC_PRICE_3M_UZS` | `75000` |
   | `NEXT_PUBLIC_PRICE_12M_UZS` | `249000` |
   | `NEXT_PUBLIC_PAYMENT_CARD` | `8600123412341234` |
   | `NEXT_PUBLIC_PAYMENT_CARD_HOLDER` | `M. ISMOILOV` |
   | `NEXT_PUBLIC_PAYMENT_TELEGRAM` | `bookly_admin` |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys → secret key |

3. Redeploy (`NEXT_PUBLIC_` values are built into the site).

Until all of these are set, /premium keeps the old “I’m interested” button.
