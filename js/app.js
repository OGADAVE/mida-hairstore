import { CONFIG, REVIEWS } from "./config.js";
import { PRODUCTS } from "./products.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const naira = n => "₦" + Number(n).toLocaleString("en-NG");
const toNum = v => typeof v === "number" ? v : Number(String(v).replace(/[^\d.]/g, "")) || 0;
const img = u => /^(https:\/\/|images\/)/.test(u || "") ? u : "images/mida-logo2.png";
const wa = t => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(t)}`;

let items = [...PRODUCTS], cat = "All", cur = null, fb;
const grid = $("#productGrid"), dlg = $("#orderModal"), form = $("#orderForm");

// ---------- Firebase (loaded lazily so first paint stays fast) ----------
function firebase() {
  fb ??= (async () => {
    const base = "https://www.gstatic.com/firebasejs/10.12.2/";
    const [a, f] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-firestore.js")]);
    return { db: f.getFirestore(a.initializeApp(CONFIG.firebase)), f };
  })();
  return fb;
}
async function loadRemote() {
  try {
    const { db, f } = await firebase();
    const snap = await f.getDocs(f.collection(db, "products"));
    snap.forEach(d => {
      const p = d.data();
      items.push({ id: d.id, name: p.name, price: toNum(p.price), cat: p.category || "More", desc: p.description || "", img: p.imageURL });
    });
    render();
  } catch (e) { console.warn("Could not load extra products:", e); }
}
async function saveOrder(o) {
  try {
    const { db, f } = await firebase();
    await f.addDoc(f.collection(db, "orders"), { ...o, createdAt: f.serverTimestamp() });
  } catch (e) { console.warn("Order not saved:", e); }
}

// ---------- Products ----------
function render() {
  const cats = ["All", ...new Set(items.map(p => p.cat))];
  $("#filters").innerHTML = cats.map(c => `<button class="chip${c === cat ? " on" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
  grid.innerHTML = items.filter(p => cat === "All" || p.cat === cat).map(p => `
    <article class="card">
      <img src="${esc(img(p.img))}" alt="${esc(p.name)}" width="400" height="400" loading="lazy">
      <div class="card-b">
        <span class="tag">${esc(p.cat)}</span>
        <h3>${esc(p.name)}</h3>
        <p class="desc">${esc(p.desc)}</p>
        <p class="price">${naira(p.price)}</p>
        <button class="btn gold" data-id="${esc(p.id)}">Order now</button>
        <p class="note"><i class="fa-solid fa-lock"></i> Pay online with Paystack or order on WhatsApp</p>
      </div>
    </article>`).join("");
  schema();
}
function schema() {
  $("#ld-products")?.remove();
  const s = document.createElement("script"); s.type = "application/ld+json"; s.id = "ld-products";
  s.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", itemListElement: items.map((p, i) => ({
    "@type": "ListItem", position: i + 1, item: { "@type": "Product", name: p.name, description: p.desc, image: new URL(img(p.img), location.href).href,
      brand: { "@type": "Brand", name: "MIDA HAIRSTORE" }, offers: { "@type": "Offer", priceCurrency: "NGN", price: p.price, availability: "https://schema.org/InStock" } } })) });
  document.head.appendChild(s);
}
$("#filters").addEventListener("click", e => { const b = e.target.closest("[data-cat]"); if (b) { cat = b.dataset.cat; render(); } });
grid.addEventListener("click", e => { const b = e.target.closest("[data-id]"); if (b) openOrder(items.find(p => p.id === b.dataset.id)); });

// ---------- Order modal ----------
function openOrder(p) {
  cur = p; form.hidden = false; $("#done").hidden = true; form.reset();
  $("#mImg").src = img(p.img); $("#mName").textContent = p.name; $("#mDesc").textContent = p.desc;
  total(); dlg.showModal();
}
const qty = () => Math.min(10, Math.max(1, toNum($("#qty").value)));
const total = () => { $("#total").textContent = naira(cur.price * qty()); };
$("#qty").addEventListener("input", total);
$("#closeModal").addEventListener("click", () => dlg.close());
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

const order = () => {
  const d = new FormData(form), q = qty();
  return { product: cur.name, productId: cur.id, qty: q, unitPrice: cur.price, total: cur.price * q,
    name: d.get("name").trim(), phone: d.get("phone").trim(), email: d.get("email").trim(), address: d.get("address").trim() };
};
const msg = o => `Hi MIDA HAIRSTORE! I'd like to order:\n${o.qty} x ${o.product} (${naira(o.total)})\nName: ${o.name}\nPhone: ${o.phone}\nDelivery address: ${o.address}`;

// Pay online with Paystack
form.addEventListener("submit", e => {
  e.preventDefault();
  const o = order();
  if (CONFIG.paystackPublicKey.includes("REPLACE")) return alert("Online payment is being set up. Please use 'Order on WhatsApp' for now.");
  if (!window.PaystackPop) return alert("The payment window could not load. Check your connection or order on WhatsApp.");
  const ref = "MIDA-" + Date.now() + "-" + Math.floor(Math.random() * 1e5);
  window.PaystackPop.setup({
    key: CONFIG.paystackPublicKey, email: o.email, amount: o.total * 100, currency: "NGN", ref,
    metadata: { custom_fields: [
      { display_name: "Product", variable_name: "product", value: `${o.qty} x ${o.product}` },
      { display_name: "Phone", variable_name: "phone", value: o.phone },
      { display_name: "Delivery address", variable_name: "address", value: o.address }] },
    callback: r => { saveOrder({ ...o, ref: r.reference, method: "paystack", status: "paid-awaiting-verification" }); success(o, r.reference); },
    onClose: () => {}
  }).openIframe();
});
// Order on WhatsApp
$("#waBtn").addEventListener("click", () => {
  if (!form.reportValidity()) return;
  const o = order(); saveOrder({ ...o, method: "whatsapp", status: "new" });
  window.open(wa(msg(o)), "_blank", "noopener"); dlg.close();
});
function success(o, ref) {
  form.hidden = true; $("#done").hidden = false; $("#ref").textContent = ref;
  $("#waConfirm").href = wa(`Hi MIDA HAIRSTORE! I just paid online for ${o.qty} x ${o.product} (${naira(o.total)}). Payment reference: ${ref}. Name: ${o.name}. Delivery address: ${o.address}`);
}

// ---------- Reviews, contact form, nav ----------
if (REVIEWS.length) {
  $("#reviews").hidden = false; $("#navReviews").hidden = false;
  $("#reviewList").innerHTML = REVIEWS.map(r => `<figure class="review"><blockquote>${esc(r.text)}</blockquote><figcaption>${esc(r.name)}${r.product ? ", " + esc(r.product) : ""}</figcaption></figure>`).join("");
}
$("#msgForm").addEventListener("submit", e => {
  e.preventDefault(); const d = new FormData(e.target);
  window.open(wa(`Hi MIDA HAIRSTORE! I'm ${d.get("name")}. ${d.get("message")}`), "_blank", "noopener"); e.target.reset();
});
const nav = $("#nav");
$("#menuBtn").addEventListener("click", () => { const o = nav.classList.toggle("open"); $("#menuBtn").setAttribute("aria-expanded", o); });
nav.addEventListener("click", e => { if (e.target.tagName === "A") nav.classList.remove("open"); });
$("#year").textContent = new Date().getFullYear();

render();
(window.requestIdleCallback || setTimeout)(loadRemote);
