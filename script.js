// ============================================================
//  app.js  –  Starlink Ltd Bundle Selector + Swift Wallet STK
// ============================================================

// ── CONFIG ──────────────────────────────────────────────────
// ⚠️  In production, NEVER expose your API key in client-side
//     code. Move the STK call to a backend (Node/PHP/Python).
const SWIFT_API_KEY  = "sw_829c701778ee7126aae685650aa9cfb884922040b91437457cdc95fc";
const SWIFT_BASE_URL = "https://backend.swiftwallet.io/api/v1"; // confirm with Swift docs
// ────────────────────────────────────────────────────────────

// DOM refs
const overlay    = document.getElementById("modalOverlay");
const closeBtn   = document.getElementById("modalClose");
const mPlan      = document.getElementById("mPlan");
const mDetail    = document.getElementById("mDetail");
const mPrice     = document.getElementById("mPrice");
const phoneInput = document.getElementById("phoneInput");
const payBtn     = document.getElementById("payBtn");
const statusMsg  = document.getElementById("statusMsg");

// Current selected package
let selectedPackage = null;

// ── OPEN MODAL ──────────────────────────────────────────────
document.querySelectorAll(".card").forEach(card => {
  card.addEventListener("click", () => {
    selectedPackage = {
      plan  : card.dataset.plan,
      gb    : card.dataset.gb,
      price : card.dataset.price
    };

    mPlan.textContent   = selectedPackage.plan;
    mDetail.textContent = `${selectedPackage.gb} GB  •  Ksh ${selectedPackage.price}`;
    mPrice.textContent  = selectedPackage.price;
    phoneInput.value    = "";
    setStatus("", "");

    overlay.classList.add("active");
    setTimeout(() => phoneInput.focus(), 350);
  });
});

// ── CLOSE MODAL ─────────────────────────────────────────────
function closeModal() {
  overlay.classList.remove("active");
}

closeBtn.addEventListener("click", closeModal);

overlay.addEventListener("click", e => {
  if (e.target === overlay) closeModal();
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
});

// ── STATUS HELPER ────────────────────────────────────────────
function setStatus(msg, type = "") {
  statusMsg.textContent  = msg;
  statusMsg.className    = "modal-note " + type;
}

// ── PHONE FORMATTER ──────────────────────────────────────────
// Converts 07XXXXXXXX  →  2547XXXXXXXX  (Safaricom format)
function formatPhone(raw) {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("254") && digits.length === 12) return digits;
  if (digits.startsWith("0")   && digits.length === 10) return "254" + digits.slice(1);
  if (digits.startsWith("7")   && digits.length === 9)  return "254" + digits;
  return null; // invalid
}

// ── PAY BUTTON ───────────────────────────────────────────────
payBtn.addEventListener("click", async () => {
  const phone = formatPhone(phoneInput.value.trim());

  if (!phone) {
    setStatus("❌ Enter a valid Safaricom number (e.g. 0712345678)", "error");
    return;
  }

  if (!selectedPackage) return;

  // Disable button & show loading
  payBtn.disabled = true;
  setStatus("⏳ Sending STK Push to " + phoneInput.value.trim() + " …", "loading");

  try {
    const payload = {
      phone_number : phone,
      amount       : parseInt(selectedPackage.price, 10),
      account_ref  : "StarlinkLtd",
      description  : `Starlink ${selectedPackage.plan} – ${selectedPackage.gb}GB`
    };

    const res = await fetch(`${SWIFT_BASE_URL}/stk-push`, {
      method  : "POST",
      headers : {
        "Content-Type"  : "application/json",
        "Authorization" : `Bearer ${SWIFT_API_KEY}`
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    // ── Adjust this check to match the actual Swift Wallet response shape ──
    if (res.ok && (data.success || data.status === "success" || data.ResponseCode === "0")) {
      setStatus("✅ STK Push sent! Check your phone and enter your M-Pesa PIN.", "success");
      payBtn.textContent = "Waiting for payment…";
    } else {
      const errMsg = data.message || data.errorMessage || "Payment request failed.";
      setStatus("❌ " + errMsg, "error");
      payBtn.disabled  = false;
      payBtn.textContent = `Pay Ksh ${selectedPackage.price} via M-Pesa`;
    }

  } catch (err) {
    console.error("STK Push error:", err);
    setStatus("❌ Network error. Check your connection and try again.", "error");
    payBtn.disabled  = false;
    payBtn.textContent = `Pay Ksh ${selectedPackage.price} via M-Pesa`;
  }
});

// Reset pay button text when modal is closed
overlay.addEventListener("transitionend", () => {
  if (!overlay.classList.contains("active") && selectedPackage) {
    payBtn.disabled    = false;
    payBtn.innerHTML   = `Pay Ksh <span id="mPrice">${selectedPackage.price}</span> via M-Pesa`;
  }
});
