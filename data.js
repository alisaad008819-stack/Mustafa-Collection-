// data.js — one data layer for the shop and the dashboard.
// Live mode: Supabase (database + photo storage + login + order functions).
// Demo mode: everything is kept in this browser so you can try the full flow before going live.
(function () {
  const C = window.MC_CONFIG;
  const live = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY && !C.SUPABASE_URL.startsWith("YOUR-") && window.supabase);
  const sb = live ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
  if (live) { try { const l = document.createElement("link"); l.rel = "preconnect"; l.href = new URL(C.SUPABASE_URL).origin; l.crossOrigin = ""; document.head.appendChild(l); } catch (e) {} }
  const STATUSES = ["new", "confirmed", "dispatched", "delivered", "cancelled"];

  // ---------- demo storage (falls back to memory when the browser blocks storage) ----------
  const mem = {};
  function lsGet(k) { if (k in mem) return mem[k].slice(); try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch (e) { mem[k] = []; return []; } }
  function lsSet(k, a) { if (k in mem) { mem[k] = a.slice(); return; } try { localStorage.setItem(k, JSON.stringify(a)); } catch (e) { mem[k] = a.slice(); } }
  const PK = "mc_demo_products", OK = "mc_demo_orders";
  if (!live && Array.isArray(window.MC_SEED) && !lsGet(PK).length) lsSet(PK, window.MC_SEED); // preview-only sample items
  if (!live && Array.isArray(window.MC_SEED_ORDERS) && !lsGet(OK).length) lsSet(OK, window.MC_SEED_ORDERS); // preview-only sample orders

  // ---------- helpers ----------
  async function compress(file, max, q) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("That file is not a picture we can read.")); i.src = url; });
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(r, "image/jpeg", q));
    } finally { URL.revokeObjectURL(url); }
  }
  const toDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));
  const digits = s => String(s || "").replace(/\D/g, "");
  const friendly = e => { const m = (e && (e.message || e.error_description)) || ""; const err = new Error(m && !/JWT|fetch|PGRST|violates|permission/i.test(m) ? m : (/fetch/i.test(m) ? "No internet connection. Please try again." : "Something went wrong. Please try again.")); err.detail = [m, e && e.code, e && (e.statusCode || e.status)].filter(Boolean).join(" · "); return err; };

  // Normalise a product row: always has images[] and image_url = first photo.
  function norm(p) {
    const images = (Array.isArray(p.images) && p.images.length) ? p.images.slice() : (p.image_url ? [p.image_url] : []);
    const paths = Array.isArray(p.image_paths) && p.image_paths.length ? p.image_paths.slice() : (p.image_path ? [p.image_path] : []);
    return { ...p, images, image_paths: paths, image_url: images[0] || null,
      sale_price: p.sale_price ?? null, stock: (p.stock === undefined ? null : p.stock),
      material: p.material || "", size: p.size || "", includes: p.includes || "" };
  }
  const priceOf = p => (p.sale_price != null ? p.sale_price : p.price);
  function sortRows(a) { return a.slice().sort((x, y) => (y.featured - x.featured) || String(y.created_at).localeCompare(String(x.created_at))); }

  function orderNo() {
    const d = new Date(Date.now() + (5 * 60 + new Date().getTimezoneOffset()) * 60000); // Pakistan time
    const p = n => String(n).padStart(2, "0");
    return "MC-" + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + "-" + (1000 + Math.floor(Math.random() * 9000));
  }

  window.MC = {
    live, config: C, STATUSES,

    // ================= PRODUCTS =================
    async list() {
      if (!live) return sortRows(lsGet(PK)).map(norm);
      const { data, error } = await sb.from("products").select("*")
        .order("featured", { ascending: false }).order("created_at", { ascending: false });
      if (error) throw friendly(error);
      return data.map(norm);
    },

    // photos: [{url, path}] kept in order (existing) + [{file}] new, in the order the owner arranged
    async save(p, photos) {
      const images = [], paths = [];
      for (const ph of photos || []) {
        if (ph.file) {
          if (live) {
            const blob = await compress(ph.file, 1400, 0.82);
            const path = uuid() + ".jpg";
            const up = await sb.storage.from("products").upload(path, blob, { contentType: "image/jpeg" });
            if (up.error) throw friendly(up.error);
            images.push(sb.storage.from("products").getPublicUrl(path).data.publicUrl); paths.push(path);
          } else { images.push(await toDataURL(await compress(ph.file, 700, 0.72))); paths.push(null); }
        } else if (ph.url) { images.push(ph.url); paths.push(ph.path || null); }
      }
      const row = {
        name: p.name, category: p.category, price: p.price, sale_price: p.sale_price ?? null, stock: p.stock ?? null,
        description: p.description || "", in_stock: !!p.in_stock, featured: !!p.featured,
        material: String(p.material || "").trim().slice(0, 120), size: String(p.size || "").trim().slice(0, 120), includes: String(p.includes || "").trim().slice(0, 160),
        images, image_paths: paths.map(x => x || ""),
        image_url: images[0] || null, image_path: paths[0] || null
      };
      if (row.stock === 0) row.in_stock = false;
      const removed = (p.image_paths || []).filter(x => x && !paths.includes(x));
      if (live) {
        const r = p.id ? await sb.from("products").update(row).eq("id", p.id) : await sb.from("products").insert(row);
        if (r.error) throw friendly(r.error);
        if (removed.length) await sb.storage.from("products").remove(removed);
      } else {
        const a = lsGet(PK);
        if (p.id) { const i = a.findIndex(x => x.id === p.id); if (i >= 0) a[i] = { ...a[i], ...row }; }
        else a.push({ ...row, id: uuid(), created_at: new Date().toISOString() });
        lsSet(PK, a);
      }
    },

    async update(id, fields) {
      if (live) { const { error } = await sb.from("products").update(fields).eq("id", id); if (error) throw friendly(error); return; }
      const a = lsGet(PK); const i = a.findIndex(x => x.id === id); if (i >= 0) { a[i] = { ...a[i], ...fields }; lsSet(PK, a); }
    },

    async remove(p) {
      if (live) {
        const { error } = await sb.from("products").delete().eq("id", p.id); if (error) throw friendly(error);
        const paths = (p.image_paths || []).filter(Boolean); if (paths.length) await sb.storage.from("products").remove(paths);
        return;
      }
      lsSet(PK, lsGet(PK).filter(x => x.id !== p.id));
    },

    // ================= ORDERS (customer side) =================
    // o: {name, phone, city, address, note, items:[{id,qty}], payment:'cod'|'easypaisa', txn, proofFile}
    async placeOrder(o) {
      let proof = null;
      if (o.payment === "easypaisa" && o.proofFile) {
        const blob = await compress(o.proofFile, 1600, 0.8);
        if (live) {
          proof = uuid() + ".jpg";
          const up = await sb.storage.from("proofs").upload(proof, blob, { contentType: "image/jpeg" });
          if (up.error) throw new Error("Could not upload the screenshot. Please try again, or send it on WhatsApp.");
        } else proof = await toDataURL(blob);
      }
      if (live) {
        const { data, error } = await sb.rpc("place_order", {
          p_name: o.name, p_phone: o.phone, p_city: o.city, p_address: o.address, p_note: o.note || "",
          p_items: o.items, p_payment: o.payment, p_txn: o.txn || "", p_proof: proof
        });
        if (error) throw friendly(error);
        return data;
      }
      // ---- demo: same rules as the database function ----
      const t = s => String(s || "").trim();
      if (t(o.name).length < 2) throw new Error("Please enter your name.");
      const d = digits(o.phone); if (d.length < 10 || d.length > 13) throw new Error("Please enter a valid phone number.");
      if (t(o.city).length < 2) throw new Error("Please write your city.");
      if (t(o.address).length < 8) throw new Error("Please write your full address.");
      if (o.payment === "easypaisa" && t(o.txn).length < 4 && !proof) throw new Error("Please add the Easypaisa transaction ID or a screenshot.");
      if (!o.items || !o.items.length) throw new Error("Your cart is empty.");
      const prods = lsGet(PK).map(norm); let sub = 0, unpriced = false; const items = [];
      for (const l of o.items) {
        const p = prods.find(x => x.id === l.id);
        if (!p) throw new Error("An item in your cart is no longer available. Please remove it.");
        if (!p.in_stock) throw new Error(p.name + " is sold out. Please remove it from your cart.");
        if (p.stock != null && l.qty > p.stock) throw new Error("Only " + p.stock + " left of " + p.name + ". Please lower the quantity.");
        const pr = priceOf(p); if (pr == null) unpriced = true; else sub += pr * l.qty;
        items.push({ id: p.id, name: p.name, qty: l.qty, price: pr, image: p.images[0] || null });
      }
      const fee = t(o.city).toLowerCase() === C.FREE_CITY.toLowerCase() ? 0 : C.DELIVERY_FEE_OTHER;
      const row = { id: uuid(), order_no: orderNo(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        customer_name: t(o.name), phone: t(o.phone), city: t(o.city), address: t(o.address), note: t(o.note), items,
        subtotal: sub, has_unpriced: unpriced, delivery_fee: fee, total: sub + (fee || 0), payment_method: o.payment,
        payment_status: o.payment === "easypaisa" ? "pending" : "na", txn_id: t(o.txn), proof_path: proof, status: "new",
        stock_applied: false, admin_note: "" };
      const all = lsGet(OK); all.unshift(row); lsSet(OK, all);
      return { order_no: row.order_no, items, subtotal: sub, has_unpriced: unpriced, delivery_fee: fee, total: row.total };
    },

    async trackOrder(no, phone) {
      if (live) {
        const { data, error } = await sb.rpc("track_order", { p_no: no, p_phone: phone });
        if (error) throw friendly(error);
        return data && data[0] || null;
      }
      const d = digits(phone); if (d.length < 10) return null;
      const o = lsGet(OK).find(x => x.order_no.toUpperCase() === String(no).trim().toUpperCase() && digits(x.phone).slice(-10) === d.slice(-10));
      return o ? { ...o, item_count: o.items.reduce((s, i) => s + i.qty, 0) } : null;
    },

    // ================= ORDERS (owner side) =================
    async listOrders() {
      if (!live) return lsGet(OK);
      const { data, error } = await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw friendly(error);
      return data;
    },
    async setOrderStatus(id, status) {
      if (live) { const { error } = await sb.rpc("set_order_status", { p_id: id, p_status: status }); if (error) throw friendly(error); return; }
      const all = lsGet(OK); const o = all.find(x => x.id === id); if (!o) return;
      const prods = lsGet(PK);
      const apply = sign => { for (const it of o.items) { const p = prods.find(x => x.id === it.id); if (p && p.stock != null) { p.stock = Math.max(0, p.stock + sign * it.qty); p.in_stock = sign > 0 ? true : (p.stock === 0 ? false : p.in_stock); } } };
      if (["confirmed", "dispatched", "delivered"].includes(status) && !o.stock_applied) { apply(-1); o.stock_applied = true; }
      else if (["new", "cancelled"].includes(status) && o.stock_applied) { apply(1); o.stock_applied = false; }
      o.status = status; o.updated_at = new Date().toISOString();
      lsSet(PK, prods); lsSet(OK, all);
    },
    async updateOrder(id, fields) {
      if (live) { const { error } = await sb.from("orders").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id); if (error) throw friendly(error); return; }
      const all = lsGet(OK); const o = all.find(x => x.id === id); if (o) { Object.assign(o, fields, { updated_at: new Date().toISOString() }); lsSet(OK, all); }
    },
    async proofUrl(o) {
      if (!o.proof_path) return "";
      if (!live) return o.proof_path;
      const { data, error } = await sb.storage.from("proofs").createSignedUrl(o.proof_path, 600);
      return error ? "" : data.signedUrl;
    },


    // ================= SETTINGS (contact, payment, social, delivery) =================
    defaults() {
      return { whatsapp1: C.PHONES[0] || "", whatsapp2: C.PHONES[1] || "", phone1: C.PHONES[0] || "", phone2: C.PHONES[1] || "",
        email: C.EMAIL || "", easypaisa_number: C.EASYPAISA || "", easypaisa_title: C.EASYPAISA_TITLE || "",
        instagram: C.INSTAGRAM || "", facebook: C.FACEBOOK || "", tiktok: C.TIKTOK || "",
        free_city: C.FREE_CITY || "Rawalpindi", delivery_fee_other: C.DELIVERY_FEE_OTHER ?? null,
        announcement: C.ANNOUNCE || "", exchange_policy: C.POLICY || "" };
    },
    async getSettings() {
      let s = null;
      if (live) { const { data, error } = await sb.from("settings").select("*").eq("id", 1).maybeSingle(); if (!error) s = data; }
      else { try { s = JSON.parse(localStorage.getItem("mc_demo_settings") || "null"); } catch (e) { s = mem.__settings || null; } }
      return { ...this.defaults(), ...(s || {}) };
    },
    async saveSettings(v) {
      const row = { whatsapp1: v.whatsapp1, whatsapp2: v.whatsapp2, phone1: v.phone1, phone2: v.phone2, email: v.email,
        easypaisa_number: v.easypaisa_number, easypaisa_title: v.easypaisa_title, instagram: v.instagram, facebook: v.facebook,
        tiktok: v.tiktok, free_city: v.free_city, delivery_fee_other: v.delivery_fee_other,
        announcement: v.announcement || "", exchange_policy: v.exchange_policy || "", updated_at: new Date().toISOString() };
      if (live) { const { error } = await sb.from("settings").update(row).eq("id", 1); if (error) throw friendly(error); }
      else { try { localStorage.setItem("mc_demo_settings", JSON.stringify(row)); } catch (e) { mem.__settings = row; } }
      this.applySettings(row);
    },
    // Copy settings into the running config so every link and message uses them.
    applySettings(s) {
      C.WHATSAPP = this.waTo(s.whatsapp1) || C.WHATSAPP;
      C.WHATSAPP_NUMBERS = [s.whatsapp1, s.whatsapp2].filter(Boolean);
      C.PHONES = [s.phone1, s.phone2].filter(Boolean);
      C.EMAIL = s.email; C.EASYPAISA = s.easypaisa_number; C.EASYPAISA_TITLE = s.easypaisa_title;
      C.INSTAGRAM = s.instagram; C.FACEBOOK = s.facebook; C.TIKTOK = s.tiktok;
      C.FREE_CITY = s.free_city || "Rawalpindi"; C.DELIVERY_FEE_OTHER = s.delivery_fee_other ?? null;
      C.ANNOUNCE = s.announcement || ""; C.POLICY = s.exchange_policy || "";
    },

    // ================= LOGIN =================
    auth: {
      async session() { if (!live) return { demo: true }; const { data } = await sb.auth.getSession(); return data.session; },
      async signIn(email, password) {
        if (!live) return;
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error("Wrong email or password.");
      },
      async signOut() { if (live) await sb.auth.signOut(); }
    },

    // ================= shared helpers =================
    priceOf,
    esc: s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
    safeImg: u => (typeof u === "string" && (u.startsWith("https://") || u.startsWith("data:image/"))) ? u : "",
    money: v => C.CURRENCY + " " + Number(v).toLocaleString("en-PK"),
    price: v => (v === null || v === undefined || v === "") ? "Price on request" : C.CURRENCY + " " + Number(v).toLocaleString("en-PK"),
    wa: (msg, to) => "https://wa.me/" + (to || C.WHATSAPP) + "?text=" + encodeURIComponent(msg),
    waTo: phone => { let d = digits(phone); if (d.startsWith("0")) d = "92" + d.slice(1); else if (d.length === 10) d = "92" + d; return d; }
  };
})();
