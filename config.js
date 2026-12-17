// Mustafa Collection — settings
// After you create your free Supabase project, paste its URL and anon (public) key below.
// NOTE: numbers, payment details, social links and delivery are edited from the dashboard (Settings tab).
// The values below are only used until the database has loaded, or in demo mode.
// While these still say YOUR-..., the site runs in DEMO MODE: items are saved only in this browser.
window.MC_CONFIG = {
  SUPABASE_URL: "https://pgkahardvgtkhwihrfid.supabase.co",          // e.g. https://abcdxyz.supabase.co
  SUPABASE_ANON_KEY: "sb_publishable_MSvGOEsXJx0OPnr9CY2XIQ_eX6kA8fh", // Settings > API > anon public key

  SHOP_NAME: "Mustafa Collection",
  WHATSAPP: "923205297002",                  // orders go here: country code + number, no + or spaces
  PHONES: ["0320 5297002", "0311 5581362"],
  EMAIL: "Mustafacollection7264@gmail.com",
  EASYPAISA: "0311 5581362",                 // shown at checkout for advance payment
  EASYPAISA_TITLE: "",                       // account holder name shown with the number (optional)
  CURRENCY: "Rs",

  // Delivery
  COURIER: "TCS",       // courier for cities other than FREE_CITY
  FREE_CITY: "Rawalpindi",                   // delivery is free here
  DELIVERY_FEE_OTHER: null,                  // e.g. 250 for Rs 250. null = "confirmed on WhatsApp"

  // Social media: full links. Leave "" to hide that button.
  INSTAGRAM: "https://www.instagram.com/mustafa744936/",
  FACEBOOK: "https://www.facebook.com/share/1JWK4YaxwC/",
  TIKTOK: "https://www.tiktok.com/@mustafa.collectio45",

  // Categories shown in the shop and the dashboard. Add, remove or rename freely.
  ANNOUNCE: "",          // top bar text, e.g. "Eid sale: 15% off all sets" (edit in Settings)
  POLICY: "",            // exchange policy text (edit in Settings)
  CATEGORIES: ["Necklaces", "Pendants & lockets", "Earrings", "Bangles & bracelets", "Rings", "Everyday wear", "Gift boxes & deals"]
};
