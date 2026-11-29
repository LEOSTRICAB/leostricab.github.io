// ===== SETTINGS – the only part you normally need to change =====
// Where booking emails go. FormSubmit.co sends every booking to this address
// (free, no account). After the first booking, FormSubmit emails you an
// "Activate Form" link – click it once, then bookings start arriving.
// Tip: after activating, FormSubmit gives you a random string you can paste
// here instead of the email address, so the address isn't visible in the code.
const OWNER_EMAIL = "joannaleeuy@gmail.com";
const BUSINESS_PHONE = "0991 961 4644";
// ================================================================

const form = document.getElementById("booking-form");
const errorBox = document.getElementById("form-error");
const submitBtn = document.getElementById("submit-btn");
const success = document.getElementById("success");

document.getElementById("year").textContent = new Date().getFullYear();

// Don't allow booking dates in the past (uses the visitor's local date).
const dateInput = form.elements.date;
const today = new Date();
const pad = (n) => String(n).padStart(2, "0");
dateInput.min = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;

// Hide the floating "Book Now" button while the booking form is on screen.
const bookSection = document.getElementById("book");
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([entry]) => {
    document.body.classList.toggle("at-booking", entry.isIntersecting);
  }, { threshold: 0.15 }).observe(bookSection);
}

function bookingRef() {
  const d = new Date();
  return `LT-${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`;
}

// "2026-12-03" -> "Thu, Dec 3, 2026"; "22:30" -> "10:30 PM"
function niceDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}
function niceTime(hhmm) {
  let [h, min] = hhmm.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${pad(min)} ${ampm}`;
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
  errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
}

function validate() {
  let firstBad = null;
  for (const el of form.querySelectorAll("input:not(.honey), textarea")) {
    const bad = !el.checkValidity() || (el.required && el.type !== "radio" && !el.value.trim());
    if (el.type !== "radio") el.classList.toggle("invalid", bad);
    if (bad && !firstBad) firstBad = el;
  }
  if (firstBad) {
    const label = firstBad.closest("label");
    const name = label ? label.childNodes[0].textContent.replace("*", "").trim() : "this field";
    firstBad.focus();
    return `Please check "${name}".`;
  }
  return "";
}

form.addEventListener("input", (e) => {
  if (e.target.classList.contains("invalid") && e.target.checkValidity()) {
    e.target.classList.remove("invalid");
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorBox.hidden = true;

  const problem = validate();
  if (problem) return showError(problem);

  if (OWNER_EMAIL.startsWith("REPLACE_")) {
    return showError("Online booking isn't set up yet. Please call or text Leo at " + BUSINESS_PHONE + ".");
  }

  const f = form.elements;
  const ref = bookingRef();
  const name = f.name.value.trim();
  const firstName = name.split(/\s+/)[0];
  const email = f.email.value.trim();
  const when = `${niceDate(f.date.value)} at ${niceTime(f.time.value)}`;

  const data = {
    "Booking ref": ref,
    "Name": name,
    "Contact number": f.phone.value.trim(),
    "Email": email || "(not given)",
    "Pickup": f.pickup.value.trim(),
    "Destination": f.destination.value.trim(),
    "Trip type": f.trip_type.value,
    "Date and time": when,
    "Passengers": f.passengers.value,
    "Additional requests": f.requests.value.trim() || "(none)",
    // FormSubmit settings (fields starting with _ are not shown in the email)
    _subject: `New tricab booking ${ref} – ${name}, ${when}`,
    _template: "table",
    _captcha: "false",
    _honey: f._honey.value,
  };

  // Acknowledgment email to the customer (only if they gave an email).
  if (email) {
    data.email = email; // FormSubmit sends the auto-reply to this field
    data._autoresponse =
      `Hi ${firstName}! Thank you for booking with Leo's Tricab 😊\n\n` +
      `We received your request ${ref}:\n` +
      `${f.trip_type.value} from ${data.Pickup} to ${data.Destination}\n` +
      `${when}, ${f.passengers.value} passenger(s)\n\n` +
      `Your booking is subject to driver confirmation. Leo will check his schedule and ` +
      `contact you at ${data["Contact number"]} to confirm. For urgent rides, call or text ` +
      `${BUSINESS_PHONE} (7:00 AM – 9:00 PM).\n\n– Leo, Leo's Tricab`;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Sending…";

  try {
    const res = await fetch(`https://formsubmit.co/ajax/${OWNER_EMAIL}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok || String(result.success) !== "true") {
      throw new Error(result.message || `HTTP ${res.status}`);
    }

    document.getElementById("s-name").textContent = firstName;
    document.getElementById("s-ref").textContent = ref;
    document.getElementById("s-phone").textContent = data["Contact number"];
    document.getElementById("s-email").hidden = !email;
    form.hidden = true;
    success.hidden = false;
    success.focus();
    success.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (err) {
    console.error("Booking failed:", err);
    if (/activat/i.test(err.message)) {
      // FormSubmit hasn't been activated yet: the owner must click the link in
      // the "Activate Form" email that FormSubmit just sent to OWNER_EMAIL.
      showError("Online booking is almost ready – it just needs to be activated by the owner. For now, please call or text Leo at " + BUSINESS_PHONE + ".");
      return;
    }
    showError("Sorry, we couldn't send your booking right now. Please try again, or call or text Leo at " + BUSINESS_PHONE + ".");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Send Booking Request";
  }
});

document.getElementById("new-booking").addEventListener("click", () => {
  form.reset();
  success.hidden = true;
  form.hidden = false;
  form.elements.name.focus();
});
