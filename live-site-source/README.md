# K-Table

Website for K-Table, a Korean restaurant in Highland Park, Auckland.
Built with TanStack Start, React and Tailwind CSS. Firebase (Auth + Firestore) is the backend, and it deploys to Vercel.

The original Lovable/Supabase files are kept in `_lovable-backup/` for reference only; nothing imports them.

## Run on localhost

Requires Node.js 22 or newer.

```sh
npm install
npm run dev        # http://localhost:3000
```

Without Firebase settings, the site still runs and shows the built-in menu; sign-in stays disabled.

## Set up Firebase

1. Create a project at https://console.firebase.google.com.
2. **Authentication** → Get started → enable **Email/Password** and **Google**.
3. **Firestore Database** → Create database (production mode).
4. **Firestore → Rules**: paste the contents of `firestore.rules` and publish.
5. **Project settings → General → Your apps** → add a Web app, then copy its config values.
6. Copy `.env.example` to `.env.local` and fill in those values. Restart `npm run dev`.
7. Optional, to load the menu into Firestore: Project settings → Service accounts → Generate new private key.
   Save the JSON outside this folder, then:

   ```powershell
   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\keys\k-table.json"; npm run seed:menu
   ```

## Server secrets (bookings, reviews, Discord)

Booking, cancelling and submitting reviews run on the server and need these, in `.env.local` and in Vercel's
Environment Variables. They are secret: never prefix them with `VITE_`.

| Variable | Where to get it |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | Firebase → Project settings → Service accounts → Generate new private key; paste the whole JSON on one line |
| `STRIPE_SECRET_KEY` | Stripe Dashboard → Developers → API keys |
| `STRIPE_WEBHOOK_SECRET` | Stripe Dashboard → Webhooks → endpoint `https://<site>/api/stripe-webhook` |
| `DISCORD_WEBHOOK_URL` | Discord → channel → Edit channel → Integrations → Webhooks → New webhook → Copy URL |
| `SITE_URL` | Optional: the public address, e.g. `https://k-table.vercel.app` |

With `DISCORD_WEBHOOK_URL` set, the channel gets a message for every new booking (once the deposit is paid),
every cancellation, and every new review (dish or restaurant) waiting for approval in **Admin → Reviews**.

Admin access is the email list in `src/lib/auth.ts` (`ADMIN_EMAILS`) and in `firestore.rules`; keep the two in sync.

### Moving table orders

In **Admin → Live orders → Kitchen**, choose a destination under an order card and select
**Change table**. The control appears once per table, below its cooking/served action. Open bills
also retain the move control. All non-cancelled orders move together, including completed orders.
Already-paid orders remain paid; unpaid orders join the destination table's existing or future
bill so they can be paid together. Online checkout blocks a move involving either table until the
payment finishes or expires. Ask the guest to scan the new table's QR code for further orders.

Online checkout blocks moves involving either table until payment completes or the checkout
expires (31 minutes). Configure the Stripe webhook for `checkout.session.completed`,
`checkout.session.async_payment_succeeded`, and `checkout.session.expired`. If a checkout
cannot be verified, the move is blocked and the site administrator must investigate the
`table_payment_locks` document and Stripe session before clearing the lock.

Admins can also enter a guest's spoken order on a tablet in **Admin → Live orders → Take a table
order**. Select the table, add menu items and quantities, then send it to the kitchen. The order
uses the saved menu prices and is added to that table's unpaid bill.

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. On https://vercel.com → Add New → Project → import the repository. Vercel detects the build settings itself.
3. Under **Environment Variables**, add every `VITE_FIREBASE_*` value from `.env.local`, plus the server-only settings listed under **Server secrets** above. In particular, table availability and reservations require `FIREBASE_SERVICE_ACCOUNT`: generate a private key for the same Firebase project, and paste the complete JSON as the value. Booking payments also require `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Never put these secrets in source control or prefix them with `VITE_`.
4. Deploy or redeploy after changing environment variables. Then add the `*.vercel.app` domain in Firebase → Authentication → Settings → **Authorized domains**, so sign-in works there.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server on port 3000 |
| `npm run build` | Production build (Vercel output on Vercel, Node server locally) |
| `npm run start` | Run the local production build |
| `npm test` | Run tests |
| `npm run seed:menu` | Copy the built-in menu into Firestore |
