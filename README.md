# Mustafa Collection

Online fashion jewellery shop for **Mustafa Collection**: *Your Style. Our Jewellery.*

- `index.html`: the shop (showcase, new arrivals, grid/feed, wishlist, cart, WhatsApp ordering, order tracking, care guide, FAQ, About, Contact)
- `admin.html`: the owner dashboard (orders, Easypaisa payment check, products with up to 4 photos, settings)
- `config.js`: Supabase keys and default shop details
- `data.js`: the data layer (Supabase when connected, otherwise demo mode in the browser)
- `setup.sql`: run once in the Supabase SQL Editor to create the database
- `SETUP-GUIDE.md`: step-by-step guide to go live

## Go live in short

1. Create a Supabase project and run `setup.sql` in its SQL Editor.
2. Create the owner login (Mustafacollection7264@gmail.com) under Authentication, then turn off new sign-ups.
3. Put the Project URL and the **anon public** key in `config.js`. Never put the `service_role` key anywhere.
4. Push this repo to GitHub, then go to **Settings → Pages → Branch: main / (root)** and press **Save**.

The shop opens at `https://<your-github-name>.github.io/<repo-name>/` and the dashboard is at `.../admin.html`.

Until step 3 is done the site runs in demo mode: everything works, but it is saved only in that browser.
