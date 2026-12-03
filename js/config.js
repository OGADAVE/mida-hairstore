// ===== MIDA HAIRSTORE settings: edit here only =====
export const CONFIG = {
  // Paystack dashboard > Settings > API Keys. Use pk_test_... to test, pk_live_... to go live.
  // Never put your SECRET key (sk_...) in this file.
  paystackPublicKey: "pk_live_aa4aed7e579b8b831936c81362e4794c3c3d9342",
  whatsapp: "2347025849100",
  firebase: {
    apiKey: "AIzaSyCOeH-lUEkvO68Tfob__RMa1jROfucKRHA",
    authDomain: "mida-hairstore.firebaseapp.com",
    projectId: "mida-hairstore",
    storageBucket: "mida-hairstore.appspot.com",
    messagingSenderId: "597531926831",
    appId: "1:597531926831:web:70260221221be48b7d01da",
    measurementId: "G-9XD6BZTMLG"
  },
  cloudinary: { cloudName: "dnjwoniyl", uploadPreset: "mida_hairstore" }
};

// Real customer reviews only. The Reviews section stays hidden while this list is empty.
// Example: { name: "Amaka O.", text: "The pixel curls are so soft!", product: "SDD pixel curl" }
export const REVIEWS = [];
