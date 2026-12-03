import { CONFIG } from "../js/config.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, deleteDoc, doc, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp(CONFIG.firebase), auth = getAuth(app), db = getFirestore(app);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const naira = n => "₦" + Number(n || 0).toLocaleString("en-NG");
const onDash = location.pathname.includes("admin-dashboard");

$("loginForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  try { await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value); location.href = "admin-dashboard.html"; }
  catch (err) { $("loginError").textContent = "Wrong email or password."; }
});
$("logoutBtn")?.addEventListener("click", async () => { await signOut(auth); location.href = "admin-login.html"; });
onAuthStateChanged(auth, user => {
  if (!onDash) return;
  if (!user) location.href = "admin-login.html"; else { loadProducts(); loadOrders(); }
});

async function upload(file) {
  const { cloudName, uploadPreset } = CONFIG.cloudinary, fd = new FormData();
  fd.append("file", file); fd.append("upload_preset", uploadPreset);
  const r = await (await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/upload`, { method: "POST", body: fd })).json();
  if (r.error) throw new Error(r.error.message);
  return r.secure_url;
}

$("addProductForm")?.addEventListener("submit", async e => {
  e.preventDefault(); const m = $("formMessage"), file = $("productImage").files[0];
  const price = Number($("productPrice").value.replace(/[^\d.]/g, ""));
  if (!price) return (m.textContent = "Enter the price as a number, e.g. 125000.");
  try {
    m.textContent = "Uploading image...";
    const imageURL = await upload(file);
    m.textContent = "Saving product...";
    await addDoc(collection(db, "products"), { name: $("productName").value.trim(), price, category: $("productCat").value.trim(),
      description: $("productDesc").value.trim(), imageURL, createdAt: new Date() });
    m.textContent = "Product added. It now shows on the website."; e.target.reset(); loadProducts();
  } catch (err) { m.textContent = "Could not add product: " + err.message; }
});

async function loadProducts() {
  const g = $("productGrid"); g.innerHTML = "<p>Loading...</p>";
  try {
    const snap = await getDocs(collection(db, "products")); g.innerHTML = "";
    if (snap.empty) return (g.innerHTML = "<p>No products added here yet.</p>");
    snap.forEach(d => {
      const p = d.data(), c = document.createElement("div"); c.className = "product-card";
      c.innerHTML = `<img src="${esc(p.imageURL)}" alt=""><h3>${esc(p.name)}</h3><p>${esc(p.category || "")}</p><p>${naira(String(p.price).replace(/[^\d.]/g, ""))}</p><button>Delete</button>`;
      c.querySelector("button").onclick = async () => {
        if (!confirm("Delete this product?")) return;
        try { await deleteDoc(doc(db, "products", d.id)); loadProducts(); } catch (err) { alert("Could not delete: " + err.message); }
      };
      g.appendChild(c);
    });
  } catch (err) { g.innerHTML = `<p class="error">Could not load products: ${esc(err.message)}</p>`; }
}

async function loadOrders() {
  const box = $("orders");
  try {
    const snap = await getDocs(query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(50)));
    if (snap.empty) return (box.innerHTML = "<p>No orders yet.</p>");
    box.innerHTML = `<table><tr><th>Date</th><th>Customer</th><th>Order</th><th>Total</th><th>Method</th><th>Reference</th></tr>${snap.docs.map(d => {
      const o = d.data(), t = o.createdAt?.toDate?.().toLocaleString("en-NG") || "";
      return `<tr><td>${esc(t)}</td><td>${esc(o.name)}<br>${esc(o.phone)}<br>${esc(o.email)}<br>${esc(o.address)}</td><td>${esc(o.qty)} x ${esc(o.product)}</td><td>${naira(o.total)}</td><td class="${o.method === "paystack" ? "paid" : ""}">${esc(o.method)}</td><td>${esc(o.ref || "")}</td></tr>`;
    }).join("")}</table>`;
  } catch (err) { box.innerHTML = `<p class="error">Could not load orders: ${esc(err.message)}</p>`; }
}
