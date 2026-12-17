# Mustafa Collection website: setup guide

Your website has two parts:

- **Shop** (`index.html`): what customers see. Jewellery, categories, search, and "Order on WhatsApp".
- **Dashboard** (`admin.html`): only you can sign in here. Add, edit, delete, mark sold out or featured.

Both are free to run: **Supabase** stores your items and photos, and **GitHub Pages** hosts the site.
It takes about 20 minutes, once.

---

## Step 1: Create the database (Supabase)

1. Go to **supabase.com** and sign up (you can use your Gmail).
2. Click **New project**. Name: `mustafa-collection`. Choose a strong database password and keep it safe. Region: pick the one closest to Pakistan (for example Mumbai or Singapore). Click **Create**, then wait a minute or two.
3. In the left menu open **SQL Editor**, then **New query**.
4. Open the file `setup.sql`, copy **everything**, paste it in, then press **Run**. You should see "Success".
   - The file allows only `Mustafacollection7264@gmail.com` to post items. If you will sign in with a different email, change it everywhere in the file before you run it.

## Step 2: Create your owner login

1. Left menu: **Authentication**, then **Users**, then **Add user**, then **Create new user**.
2. Email: `Mustafacollection7264@gmail.com`. Password: choose one. Tick **Auto Confirm User**, then **Create user**.
3. Then switch off public sign-ups so nobody else can make an account: **Authentication**, then **Sign In / Providers**, then turn off **Allow new users to sign up**, then **Save**.

## Step 3: Connect the website to your database

1. Left menu: **Project Settings**, then **API** (or **Data API**).
2. Copy the **Project URL** and the **anon public** key.
3. Open `config.js` and paste them:
   ```js
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJhbGciOi...",
   ```
   The anon key is safe to put on a website. Your `setup.sql` rules stop anyone but you from changing items.
   **Never** paste the `service_role` key anywhere.
4. In the same file you can change your categories. Numbers, links and delivery are changed later from the dashboard's **Settings** tab.

## Step 4: Put the website online (GitHub Pages)

1. Go to **github.com**, sign up, then click **New repository**. Name: `mustafa-collection`. Public. Create.
2. Click **uploading an existing file** and drag in all the website files: `index.html`, `admin.html`, `styles.css`, `config.js`, `data.js`, `hero.jpg`, `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.ico`, `favicon-16.png`, `favicon-32.png`, `favicon-48.png` (you don't need to upload `setup.sql` or this guide). Click **Commit changes**.
3. Open **Settings**, then **Pages**. Under "Branch" choose `main` and `/ (root)`, then **Save**.
4. After about a minute your shop is live at:
   `https://YOUR-GITHUB-NAME.github.io/mustafa-collection/`
   Your dashboard is at:
   `https://YOUR-GITHUB-NAME.github.io/mustafa-collection/admin.html`

## What the database script sets up

`setup.sql` creates everything in one go, and it is safe to run again after updates:

- **Products**: up to 4 photos each, sale price, stock quantity.
- **Orders**: every order from the shop, with status (New, Confirmed, Dispatched, Delivered, Cancelled). Customers cannot see or change other people's orders.
- **Prices are checked by the database**, not the customer's browser, so nobody can change a price before ordering.
- **Payment screenshots** go to a private folder that only you can open.
- **Order tracking**: a customer needs both the order number and their phone number to see a status.
- **Stock**: goes down when you confirm an order and comes back if you cancel it. At 0 the item shows "Sold out" by itself.

- **Settings**: WhatsApp numbers, call numbers, email, Easypaisa number and account title, Instagram / Facebook / TikTok links, the free-delivery city and the delivery fee for other cities are stored in the database. Change them any time from the dashboard's **Settings** tab and the shop updates straight away. No code needed.

**Owner email** is the only thing written in code: inside `is_owner` in `setup.sql`. It must match your Supabase login.

## Daily use

- **Showcase slider (top of the shop)**: in the dashboard, turn on **Showcase** for up to 6 pieces with photos. They appear as the big sliding display at the top. New pieces you post also appear in **New Arrivals**, and customers can switch between **Grid** and **Feed** (Instagram-style) views.

- **New orders**: open the dashboard. The **Orders** tab shows new orders with a red count. Tap an order to see the customer, items, total and payment.
- **Easypaisa**: open the screenshot, check it in your Easypaisa app, then tap **Verify** (or **Reject** and ask for proof).
- **Move the order along**: tap Confirmed, then Dispatched, then Delivered. Use the ready-made **Message the customer** buttons to tell them on WhatsApp. They can also check it themselves with **Track order** on the shop.
- **Install as an app**: once the site is live on https (GitHub Pages is), customers on Android see **Install app** at the top. iPhone users use Safari's Share menu, then "Add to Home Screen".

- **Orders:** customers add pieces to the cart, fill their name, phone, city and address, choose Cash on Delivery or Easypaisa, and the full order (with an order number like MC-261215-1443) arrives on your WhatsApp **0320 5297002**. Reply to confirm.
- **Sale or news bar:** dashboard, then **Settings**, then **Announcement bar** (e.g. "Eid sale: 15% off all sets"). Leave it empty to hide it.
- **Exchange policy:** dashboard, then **Settings**, then **Exchange / return policy**. It appears in the Questions section. Leave it empty to hide it.
- **Product details:** when adding an item, fill **Material**, **Size / length** and **In the set**. They show as a neat table on the item page and customers can search by them.
- **Customers' extras (automatic):** a ♡ button to save pieces for later, "You may also like" on every item, a "Recently viewed" row and a "Keep it shining" care guide. Nothing to set up.
- **Delivery fee:** dashboard, then **Settings**, then **Delivery fee, other cities**. Leave it empty and checkout says it is confirmed on WhatsApp.
- **Share a piece:** in the dashboard, tap **Copy link** on any item and paste it on Instagram, TikTok or WhatsApp. The link opens that piece directly.
- **Facebook / Instagram / TikTok:** dashboard, then **Settings**, then paste the link from the app (Share, then Copy link). Use **Open** to test it. An empty link hides that button.

- Open the dashboard, sign in, tap **Add new item**, choose a photo, type the name and price, then **Save**. It appears in the shop immediately.
- Use the **In stock** switch when a piece sells out (it stays visible with a "Sold out" badge), or **Delete** to remove it.
- Turn on **Featured** to show a piece first.
- Leave the price empty to show "Price on request".
- Photos are resized automatically, so they load fast on mobile data.

## Owner app on your phone (MC Owner)

Open `https://<your-site>/owner.html` on your phone and sign in with the owner email and password.

- **Android (Chrome):** tap ⋮ then **Install app** (or **Add to Home screen**).
- **iPhone (Safari):** tap Share then **Add to Home Screen**.

It appears as **MC Owner** with its own icon. From there you can:
- post a new item with the camera in a few taps (up to 4 photos),
- see today's and this month's sales, a 7-day chart and best sellers,
- see stock alerts and add stock with one tap,
- confirm, dispatch, deliver or cancel orders and check Easypaisa screenshots,
- message customers on WhatsApp with ready-made texts.

Shop settings (numbers, links, announcement, policy) are still in the full dashboard, `admin.html`.

## Updating from an older version

If your database was set up with an earlier version of this website, run the new `setup.sql` once more in the Supabase SQL Editor. It is safe to run again: it only adds the new columns (product details, announcement bar, exchange policy) and keeps all your products, orders and settings.

## Good to know

- **Free plan pause:** Supabase may pause a free project after about a week with no visits at all. If the shop ever says "Could not load the jewellery", sign in to supabase.com and press **Restore project**.
- **Link previews:** when you have your own domain, open `index.html` and change `content="hero.jpg"` in the `og:image` line to the full link, e.g. `https://mustafacollection.pk/hero.jpg`, so WhatsApp and Facebook show the picture when someone shares your site.
- **Your own domain (optional):** buy a domain (e.g. mustafacollection.pk), then in GitHub **Settings**, then **Pages**, then **Custom domain**, follow the steps shown there.
- **Updating text or contact numbers:** edit `config.js` on GitHub (pencil icon), then **Commit**.
