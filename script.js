// ===== SETTINGS – the only part you normally need to change =====
// 1) BOOKING_ENDPOINT: the Google Apps Script web app URL (ends in /exec).
//    It emails the owner and customer, adds the booking to Notion and creates
//    a Zammad ticket – 24/7, free. Leave "" to use only FormSubmit below.
const BOOKING_ENDPOINT = "https://script.google.com/macros/s/AKfycbxfSMZdDr1sGWCB4PbcKg8Kv7tav7lPxoAtI0AqcrKT7uUu4shiKJmWBfPoZzby02d8/exec";
// 2) OWNER_EMAIL: backup route via FormSubmit.co if the Apps Script is down.
//    You can paste FormSubmit's random alias string here instead of the email
//    address so the address isn't visible in the code.
const OWNER_EMAIL = "763e1c6c4f10cfd0e00abe4d72f50bb1"; // FormSubmit alias (hides the real address)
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

  // Gentle fade-in of sections as they scroll into view.
  const reveals = document.querySelectorAll(".reveal");
  const revealer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add("in"); revealer.unobserve(e.target); }
    }
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  reveals.forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 80}ms`;
    revealer.observe(el);
  });
  document.documentElement.classList.add("js");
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

  if (!BOOKING_ENDPOINT && (!OWNER_EMAIL || OWNER_EMAIL.startsWith("REPLACE_"))) {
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

  // Plain fields for the Google Apps Script backend (it builds its own emails).
  const raw = {
    ref, name, email,
    phone: data["Contact number"],
    pickup: data.Pickup,
    destination: data.Destination,
    trip_type: f.trip_type.value,
    date: f.date.value,
    time: f.time.value,
    passengers: f.passengers.value,
    requests: f.requests.value.trim(),
    _honey: f._honey.value,
  };

  submitBtn.disabled = true;
  submitBtn.textContent = "Sending…";

  try {
    let sent = false;
    if (BOOKING_ENDPOINT) {
      try {
        sent = await sendToAppsScript(raw);
      } catch (err) {
        if (err.userFacing) throw err; // e.g. "Please check the contact number."
        console.warn("Apps Script failed, using FormSubmit backup:", err);
      }
    }
    if (!sent) await sendToFormSubmit(data);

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
    if (err.userFacing) {
      showError(err.message);
      return;
    }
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

// Main route: Google Apps Script. Sent as text/plain so the browser doesn't
// need a CORS "preflight" (Apps Script can't answer those).
async function sendToAppsScript(raw) {
  const res = await fetch(BOOKING_ENDPOINT, { method: "POST", body: JSON.stringify(raw) });
  const result = await res.json();
  if (result.ok) return true;
  const err = new Error(result.error || "Booking failed");
  // Validation / rate-limit messages are meant for the customer; a "Server
  // error" is not, so that one falls back to FormSubmit instead.
  err.userFacing = Boolean(result.error) && result.error !== "Server error";
  throw err;
}

// Backup route: FormSubmit.co emails the owner (and the customer's auto-reply).
async function sendToFormSubmit(data) {
  if (!OWNER_EMAIL || OWNER_EMAIL.startsWith("REPLACE_")) throw new Error("No backup email set");
  const res = await fetch(`https://formsubmit.co/ajax/${OWNER_EMAIL}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(data),
  });
  const result = await res.json().catch(() => ({}));
  if (!res.ok || String(result.success) !== "true") {
    throw new Error(result.message || `HTTP ${res.status}`);
  }
}

document.getElementById("new-booking").addEventListener("click", () => {
  form.reset();
  success.hidden = true;
  form.hidden = false;
  form.elements.name.focus();
});

// ===== Lost & Found / Feedback form =====
const reportForm = document.getElementById("report-form");
const reportError = document.getElementById("report-error");
const reportBtn = document.getElementById("report-btn");
const reportSuccess = document.getElementById("report-success");
const msgLabel = reportForm.querySelector(".msg-label");

const REPORT_TEXT = {
  "Lost item": {
    label: "Describe the item *",
    placeholder: "Color, brand, what's inside, where you sat…",
    thanks: "Leo will check the tricab and get back to you as soon as he can. To make sure it's yours, he may ask you to describe the item.",
  },
  "Feedback": {
    label: "Your feedback *",
    placeholder: "Tell us what went well or what we can do better 😊",
    thanks: "Thank you for helping us improve! Leo reads every message and may contact you if he has questions.",
  },
};

function reportType() { return reportForm.elements.report_type.value; }

function updateReportLabels() {
  const t = REPORT_TEXT[reportType()];
  msgLabel.textContent = t.label;
  reportForm.elements.message.placeholder = t.placeholder;
}
reportForm.addEventListener("change", (e) => {
  if (e.target.name === "report_type") updateReportLabels();
});
reportForm.elements.ride_date.max = dateInput.min; // ride already happened: today or earlier

function showReportError(message) {
  reportError.textContent = message;
  reportError.hidden = false;
  reportError.scrollIntoView({ behavior: "smooth", block: "center" });
}

reportForm.addEventListener("input", (e) => {
  if (e.target.classList.contains("invalid") && e.target.checkValidity()) e.target.classList.remove("invalid");
});

reportForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  reportError.hidden = true;

  let firstBad = null;
  for (const el of reportForm.querySelectorAll("input:not(.honey):not([type=radio]), textarea")) {
    const bad = !el.checkValidity() || (el.required && !el.value.trim());
    el.classList.toggle("invalid", bad);
    if (bad && !firstBad) firstBad = el;
  }
  if (firstBad) {
    firstBad.focus();
    const label = firstBad.closest("label");
    const name = label ? label.textContent.split("*")[0].split("(")[0].trim() : "this field";
    return showReportError(`Please check "${name}".`);
  }

  const f = reportForm.elements;
  const type = reportType();
  const name = f.name.value.trim();
  const email = f.email.value.trim();
  const raw = {
    kind: "report",
    report_type: type,
    name,
    phone: f.phone.value.trim(),
    email,
    ride_date: f.ride_date.value,
    route: f.route.value.trim(),
    message: f.message.value.trim(),
    _honey: f._honey.value,
  };
  // Backup (FormSubmit) version of the same message
  const data = {
    "Type": type,
    "Name": name,
    "Contact number": raw.phone,
    "Email": email || "(not given)",
    "Ride date": raw.ride_date ? niceDate(raw.ride_date) : "(not given)",
    "Pickup → destination": raw.route || "(not given)",
    "Message": raw.message,
    _subject: `${type === "Lost item" ? "🎒 Lost item report" : "💬 Feedback"} – ${name}`,
    _template: "table",
    _captcha: "false",
    _honey: raw._honey,
  };
  if (email) data.email = email;

  reportBtn.disabled = true;
  reportBtn.textContent = "Sending…";
  try {
    let sent = false;
    if (BOOKING_ENDPOINT) {
      try {
        sent = await sendToAppsScript(raw);
      } catch (err) {
        if (err.userFacing) throw err;
        console.warn("Apps Script failed, using FormSubmit backup:", err);
      }
    }
    if (!sent) await sendToFormSubmit(data);

    document.getElementById("r-name").textContent = name.split(/\s+/)[0];
    document.getElementById("r-text").textContent = REPORT_TEXT[type].thanks;
    document.getElementById("r-email").hidden = !email || !BOOKING_ENDPOINT;
    reportForm.hidden = true;
    reportSuccess.hidden = false;
    reportSuccess.focus();
  } catch (err) {
    console.error("Report failed:", err);
    showReportError(err.userFacing ? err.message
      : "Sorry, we couldn't send this right now. Please call or text Leo at " + BUSINESS_PHONE + ".");
  } finally {
    reportBtn.disabled = false;
    reportBtn.textContent = "Send to Leo";
  }
});

document.getElementById("report-again").addEventListener("click", () => {
  reportForm.reset();
  updateReportLabels();
  reportSuccess.hidden = true;
  reportForm.hidden = false;
  reportForm.elements.name.focus();
});
