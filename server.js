const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const root = __dirname;
const port = Number(process.env.PORT || 4173);

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const env = {};
  for (const rawLine of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const separator = line.indexOf("=");
    if (separator < 1) continue;
    env[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }
  return env;
}

const env = { ...loadEnv(path.join(root, ".env")), ...process.env };
const supabaseUrl = String(env.SUPABASE_URL || "").replace(/\/+$/, "");
const supabaseKey = String(env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || "");
const supabasePublishableKey = String(env.SUPABASE_PUBLISHABLE_KEY || "");
const stripeSecretKey = String(env.STRIPE_SECRET_KEY || "").trim();
const discordWebhookUrl = String(env.DISCORD_WEBHOOK_URL || "").trim();
const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);
const adminCookieName = "ktable_admin_session";
const sessionSecret = String(env.ADMIN_SESSION_SECRET || env.ADMIN_PASSWORD || "");
const sessionDurationMs = 8 * 60 * 60 * 1000;

function sendJson(response, status, payload, headers = {}) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...headers });
  response.end(JSON.stringify(payload));
}

function readJsonBody(request, maxBytes = 8 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > maxBytes) {
        reject(Object.assign(new Error("Request body is too large."), { status: 413 }));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch {
        reject(Object.assign(new Error("Invalid JSON request."), { status: 400 }));
      }
    });
    request.on("error", reject);
  });
}

class SupabaseError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function supabaseRequest(resource, { method = "GET", query = "", body, prefer } = {}) {
  if (!supabaseConfigured) {
    throw new SupabaseError(503, "Supabase is not configured. Add the server key to .env.");
  }

  const headers = { apikey: supabaseKey, Accept: "application/json" };
  if (supabaseKey.startsWith("eyJ")) headers.Authorization = `Bearer ${supabaseKey}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (prefer) headers.Prefer = prefer;

  const suffix = query ? `?${query}` : "";
  const response = await fetch(`${supabaseUrl}/rest/v1/${resource}${suffix}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) {
    let message = "Supabase database request failed.";
    try {
      const payload = JSON.parse(text);
      if (payload.message === "No tables available for this time window") {
        throw new SupabaseError(409, payload.message);
      }
      if (typeof payload.message === "string" && payload.message.length < 180) {
        message = payload.message;
      }
    } catch (error) {
      if (error instanceof SupabaseError) throw error;
    }
    throw new SupabaseError(response.status >= 400 && response.status < 500 ? response.status : 502, message);
  }
  if (!text) return null;
  return JSON.parse(text);
}

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function stripeRequest(endpoint, { method = "POST", form } = {}) {
  if (!stripeSecretKey) {
    throw httpError(503, "Stripe payments are not configured on the server.");
  }

  const response = await fetch(`https://api.stripe.com/v1/${endpoint}`, {
    method,
    headers: {
      Authorization: `Bearer ${stripeSecretKey}`,
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? form.toString() : undefined,
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw httpError(502, "Stripe returned an invalid response.");
  }
  if (!response.ok) {
    throw httpError(502, payload.error?.message || "Stripe request failed.");
  }
  return payload;
}

function getPublicBaseUrl(request) {
  const configured = String(env.PUBLIC_BASE_URL || "").trim();
  const requestOrigin = String(request.headers.origin || "").trim();
  const candidate = configured || requestOrigin || `http://${request.headers.host || `127.0.0.1:${port}`}`;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw httpError(503, "Set a valid PUBLIC_BASE_URL for Stripe Checkout.");
  }
  if (!["http:", "https:"].includes(parsed.protocol) ||
    parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw httpError(503, "Set PUBLIC_BASE_URL to the site's origin only.");
  }
  const isLocalHost = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if (!configured && (!isLocalHost || parsed.host !== request.headers.host)) {
    throw httpError(503, "Set PUBLIC_BASE_URL to the deployed site's HTTPS origin.");
  }
  if (parsed.protocol === "http:" && !isLocalHost) {
    throw httpError(503, "Use HTTPS for the deployed PUBLIC_BASE_URL.");
  }
  return parsed.origin;
}

function getAucklandDateAndMinutes(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    minutes: Number(values.hour) * 60 + Number(values.minute),
  };
}

function formatReservationTime(totalMins) {
  const hour = Math.floor(totalMins / 60);
  const minute = String(totalMins % 60).padStart(2, "0");
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
}

function validateCheckoutBooking(payload) {
  payload = payload && typeof payload === "object" ? payload : {};
  const reservationDate = String(payload.date || "");
  const parsedDate = new Date(`${reservationDate}T00:00:00.000Z`);
  const startMins = Number(payload.startMins);
  const guests = Number(payload.guests);
  const guestName = String(payload.guestName || "").trim();
  const guestEmail = String(payload.guestEmail || "").trim();
  const aucklandNow = getAucklandDateAndMinutes();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reservationDate) ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== reservationDate ||
    reservationDate < aucklandNow.date ||
    !Number.isInteger(startMins) || startMins < 660 || startMins > 1170 || startMins % 30 !== 0 ||
    (reservationDate === aucklandNow.date && startMins <= aucklandNow.minutes) ||
    !Number.isInteger(guests) || guests < 1 || guests > 4 ||
    !guestName || guestName.length > 120 || !validEmail(guestEmail)) {
    throw httpError(400, "Reservation details are invalid.");
  }

  return {
    date: reservationDate,
    startMins,
    timeWindow: `${formatReservationTime(startMins)} – ${formatReservationTime(startMins + 90)}`,
    guests,
    guestName,
    guestEmail,
  };
}

async function getReservationById(id) {
  const rows = await supabaseRequest("reservations", {
    query: `select=*&id=eq.${encodeURIComponent(id)}`,
  });
  return rows[0] || null;
}

async function markReservationPaid(id) {
  const rows = await supabaseRequest("reservations", {
    method: "PATCH",
    query: `id=eq.${encodeURIComponent(id)}&select=*`,
    body: { payment_status: "Paid", status: "Confirmed" },
    prefer: "return=representation",
  });
  if (!rows.length) throw httpError(502, "The paid reservation could not be confirmed.");
  return mapReservation(rows[0]);
}

async function refundStripePayment(session) {
  const paymentIntentId = typeof session.payment_intent === "string"
    ? session.payment_intent
    : session.payment_intent?.id;
  if (!paymentIntentId) throw httpError(502, "Stripe did not return a payment reference for the refund.");
  const form = new URLSearchParams({ payment_intent: paymentIntentId });
  return stripeRequest("refunds", { form });
}

async function fulfillStripeCheckout(session) {
  let booking;
  try {
    booking = validateCheckoutBooking({
      date: session.metadata?.reservation_date,
      startMins: session.metadata?.start_mins,
      guests: session.metadata?.guests,
      guestName: session.metadata?.guest_name,
      guestEmail: session.metadata?.guest_email,
    });
  } catch {
    try {
      await refundStripePayment(session);
    } catch (refundError) {
      console.error("Stripe refund failed after reservation details expired:", refundError.message);
      throw httpError(502, "Payment succeeded but the reservation time is no longer valid. Contact K-Table about your refund.");
    }
    throw httpError(409, "The reservation time passed before payment completed. A refund was requested.");
  }
  const reservationId = `stripe-${session.id}`;
  const existing = await getReservationById(reservationId);
  if (existing) return markReservationPaid(reservationId);

  try {
    const [saved] = await supabaseRequest("rpc/create_reservation", {
      method: "POST",
      body: {
        p_id: reservationId,
        p_ref_code: `KT-${crypto.randomInt(100000, 1000000)}`,
        p_reservation_date: booking.date,
        p_start_mins: booking.startMins,
        p_time_window: booking.timeWindow,
        p_guests: booking.guests,
        p_guest_name: booking.guestName,
        p_guest_email: booking.guestEmail,
      },
    });
    if (!saved) throw httpError(502, "The reservation could not be saved.");
  } catch (error) {
    const persisted = await getReservationById(reservationId);
    if (persisted) return markReservationPaid(reservationId);

    try {
      await refundStripePayment(session);
    } catch (refundError) {
      console.error("Stripe refund failed after reservation creation failed:", refundError.message);
      throw httpError(502, "Payment succeeded, but the reservation and refund could not be completed. Contact K-Table before trying again.");
    }
    if (error.status === 409) {
      throw httpError(409, "That time slot just filled. The payment has been refunded; please choose another time.");
    }
    throw httpError(502, "Payment succeeded, but the reservation could not be saved. A refund was requested.");
  }

  return markReservationPaid(reservationId);
}

function makeSessionToken() {
  const payload = Buffer.from(JSON.stringify({ expiresAt: Date.now() + sessionDurationMs })).toString("base64url");
  const signature = crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function hasAdminSession(request) {
  if (!sessionSecret) return false;
  const cookieHeader = request.headers.cookie || "";
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${adminCookieName}=`));
  if (!cookie) return false;

  const token = decodeURIComponent(cookie.slice(adminCookieName.length + 1));
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;

  const expected = crypto.createHmac("sha256", sessionSecret).update(payload).digest();
  let actual;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return false;
  }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number(data.expiresAt) > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(request, response) {
  if (hasAdminSession(request)) return true;
  sendJson(response, 401, { error: "Admin authentication required." });
  return false;
}

function mapMenu(row) {
  return {
    id: row.id,
    category: row.category,
    name: row.name,
    price: row.price,
    spice: row.spice,
    dietary: row.dietary || [],
    image: row.image,
    description: row.description,
    soldOut: Boolean(row.sold_out),
  };
}

function mapReview(row, includeEmail = false) {
  return {
    id: row.id,
    dishId: row.dish_id,
    dishName: row.dish_name,
    userName: row.user_name,
    ...(includeEmail ? { userEmail: row.user_email } : {}),
    rating: row.rating,
    comment: row.comment,
    status: row.status,
    createdAt: String(row.created_at).slice(0, 10),
  };
}

function mapReservation(row) {
  return {
    id: row.id,
    refCode: row.ref_code,
    date: row.reservation_date,
    startMins: row.start_mins,
    timeWindow: row.time_window,
    guests: row.guests,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    tablesOccupied: row.tables_occupied,
    depositAmount: Number(row.deposit_amount),
    currency: row.currency,
    paymentStatus: row.payment_status,
    status: row.status,
    createdAt: row.created_at,
  };
}

function validEmail(value) {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function authenticateSupabaseUser(request) {
  const authorization = String(request.headers.authorization || "");
  const tokenMatch = authorization.match(/^Bearer\s+([^\s]+)$/i);
  if (!tokenMatch) {
    throw new SupabaseError(401, "Please sign in before submitting a review.");
  }
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new SupabaseError(503, "Customer authentication is not configured.");
  }

  const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${tokenMatch[1]}`,
    },
  });
  if (!response.ok) {
    throw new SupabaseError(401, "Your sign-in has expired. Please sign in again.");
  }
  const user = await response.json();
  if (!user || typeof user.email !== "string" || !validEmail(user.email)) {
    throw new SupabaseError(401, "A verified email address is required to submit a review.");
  }
  return user;
}

async function notifyDiscordAboutReview() {
  if (!discordWebhookUrl) return "not_configured";

  let webhook;
  try {
    webhook = new URL(discordWebhookUrl);
  } catch {
    console.error("Discord review notification URL is invalid.");
    return "failed";
  }
  if (webhook.protocol !== "https:" ||
    !["discord.com", "discordapp.com"].includes(webhook.hostname) ||
    !webhook.pathname.startsWith("/api/webhooks/")) {
    console.error("Discord review notification URL is invalid.");
    return "failed";
  }

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: "K-Table: A new review is waiting for admin approval.",
        allowed_mentions: { parse: [] },
      }),
    });
    if (!response.ok) {
      console.error(`Discord review notification returned HTTP ${response.status}.`);
      return "failed";
    }
    return "sent";
  } catch (error) {
    console.error("Discord review notification failed:", error.message);
    return "failed";
  }
}

function validMenuItem(item) {
  return item && typeof item.id === "string" && item.id.length <= 100 &&
    typeof item.name === "string" && item.name.trim().length > 0 &&
    typeof item.category === "string" && item.category.trim().length > 0 &&
    typeof item.price === "string" && typeof item.image === "string" &&
    typeof item.description === "string" && Array.isArray(item.dietary);
}

async function handleApi(request, response, url) {
  if (url.pathname === "/api/admin-login" && request.method === "POST") {
    const payload = await readJsonBody(request, 10_000);
    const expectedEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
    const expectedPassword = String(env.ADMIN_PASSWORD || "");
    const email = String(payload.email || "").trim().toLowerCase();
    const password = String(payload.password || "");
    if (!expectedEmail || !expectedPassword || !sessionSecret) {
      sendJson(response, 503, { success: false, error: "Admin login is not configured." });
      return;
    }
    if (email !== expectedEmail || password !== expectedPassword) {
      sendJson(response, 401, { success: false, error: "Invalid admin email or password." });
      return;
    }
    const secure = request.socket.encrypted ? "; Secure" : "";
    sendJson(response, 200, { success: true }, {
      "Set-Cookie": `${adminCookieName}=${encodeURIComponent(makeSessionToken())}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${sessionDurationMs / 1000}${secure}`,
    });
    return;
  }

  if (url.pathname === "/api/admin-logout" && request.method === "POST") {
    sendJson(response, 200, { success: true }, {
      "Set-Cookie": `${adminCookieName}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`,
    });
    return;
  }

  if (url.pathname === "/api/site-data" && request.method === "GET") {
    const [menuRows, reviewRows] = await Promise.all([
      supabaseRequest("menu_items", { query: "select=id,position,category,name,price,spice,dietary,image,description,sold_out&order=position.asc" }),
      supabaseRequest("reviews", { query: "select=id,dish_id,dish_name,user_name,rating,comment,status,created_at&status=eq.approved&order=created_at.desc" }),
    ]);
    sendJson(response, 200, {
      menu: menuRows.map(mapMenu),
      reviews: reviewRows.map((row) => mapReview(row)),
    });
    return;
  }

  if (url.pathname === "/api/availability" && request.method === "GET") {
    const date = url.searchParams.get("date") || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      sendJson(response, 400, { error: "A valid reservation date is required." });
      return;
    }
    const rows = await supabaseRequest("reservations", {
      query: `select=reservation_date,start_mins,status&reservation_date=eq.${date}&status=neq.Cancelled`,
    });
    sendJson(response, 200, rows.map((row) => ({
      date: row.reservation_date,
      startMins: row.start_mins,
      status: row.status,
    })));
    return;
  }

  if (url.pathname === "/api/reviews" && request.method === "POST") {
    const authenticatedUser = await authenticateSupabaseUser(request);
    const payload = await readJsonBody(request);
    const rating = Number(payload.rating);
    const dishId = String(payload.dishId || "").trim();
    const dishName = String(payload.dishName || "").trim();
    const metadata = authenticatedUser.user_metadata || {};
    const userName = String(metadata.full_name || metadata.name || payload.userName || authenticatedUser.email.split("@")[0]).trim();
    const userEmail = authenticatedUser.email.trim();
    const comment = String(payload.comment || "").trim();
    if (!dishId || dishId.length > 100 || !dishName || dishName.length > 200 ||
      !userName || userName.length > 100 || !validEmail(userEmail) ||
      !Number.isInteger(rating) || rating < 1 || rating > 5 ||
      !comment || comment.length > 2000) {
      sendJson(response, 400, { error: "Review details are invalid." });
      return;
    }

    const row = {
      id: `rev-${crypto.randomUUID()}`,
      dish_id: dishId,
      dish_name: dishName,
      user_name: userName,
      user_email: userEmail,
      rating,
      comment,
      status: "pending",
    };
    const [saved] = await supabaseRequest("reviews", {
      method: "POST",
      query: "select=id,dish_id,dish_name,user_name,rating,comment,status,created_at",
      body: row,
      prefer: "return=representation",
    });
    const notificationStatus = await notifyDiscordAboutReview();
    sendJson(response, 201, {
      ...mapReview(saved, true),
      notificationStatus,
    });
    return;
  }

  if (url.pathname === "/api/stripe/checkout-session" && request.method === "POST") {
    if (!stripeSecretKey) {
      throw httpError(503, "Stripe payments are not configured on the server.");
    }
    if (!supabaseConfigured) {
      throw httpError(503, "Reservations require a configured Supabase database.");
    }
    const booking = validateCheckoutBooking(await readJsonBody(request, 10_000));
    const existingRows = await supabaseRequest("reservations", {
      query: `select=start_mins,status&reservation_date=eq.${booking.date}&status=neq.Cancelled`,
    });
    const overlappingCount = existingRows.filter((row) =>
      Number(row.start_mins) < booking.startMins + 90 &&
      Number(row.start_mins) + 90 > booking.startMins
    ).length;
    if (overlappingCount >= 15) {
      throw httpError(409, "All tables are occupied for that 90-minute window.");
    }

    const origin = getPublicBaseUrl(request);
    const form = new URLSearchParams({
      mode: "payment",
      success_url: `${origin}/index.html?stripe_session_id={CHECKOUT_SESSION_ID}#booking`,
      cancel_url: `${origin}/index.html?payment=cancelled#booking`,
      customer_email: booking.guestEmail,
      client_reference_id: `KT-${crypto.randomUUID()}`,
      "line_items[0][price_data][currency]": "nzd",
      "line_items[0][price_data][unit_amount]": "1000",
      "line_items[0][price_data][product_data][name]": "K-Table Reservation Deposit",
      "line_items[0][price_data][product_data][description]": "NZ$10 deposit for one table, up to 4 guests, for a 90-minute session.",
      "line_items[0][quantity]": "1",
      "metadata[reservation_date]": booking.date,
      "metadata[start_mins]": String(booking.startMins),
      "metadata[guests]": String(booking.guests),
      "metadata[guest_name]": booking.guestName,
      "metadata[guest_email]": booking.guestEmail,
    });
    const session = await stripeRequest("checkout/sessions", { form });
    if (typeof session.url !== "string" || !session.url.startsWith("https://checkout.stripe.com/")) {
      throw httpError(502, "Stripe did not return a valid Checkout URL.");
    }
    sendJson(response, 200, { url: session.url });
    return;
  }

  if (url.pathname === "/api/stripe/confirm" && request.method === "POST") {
    if (!stripeSecretKey || !supabaseConfigured) {
      throw httpError(503, "Stripe and Supabase must be configured to confirm a reservation.");
    }
    const payload = await readJsonBody(request, 10_000);
    const sessionId = String(payload.sessionId || "");
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
      throw httpError(400, "A valid Stripe Checkout session is required.");
    }
    const session = await stripeRequest(`checkout/sessions/${encodeURIComponent(sessionId)}`, { method: "GET" });
    if (session.id !== sessionId || session.mode !== "payment" ||
      session.payment_status !== "paid" || session.amount_total !== 1000 ||
      session.currency !== "nzd") {
      throw httpError(409, "Stripe has not confirmed the NZ$10 reservation payment.");
    }
    const reservation = await fulfillStripeCheckout(session);
    sendJson(response, 200, reservation);
    return;
  }

  if (url.pathname === "/api/reservations" && request.method === "POST") {
    throw httpError(410, "Reservation requests now require Stripe Checkout.");
  }

  if (url.pathname === "/api/admin/import-local" && request.method === "POST") {
    if (!requireAdmin(request, response)) return;
    const payload = await readJsonBody(request);
    const menu = Array.isArray(payload.menu) ? payload.menu.filter(validMenuItem).slice(0, 100) : [];
    const reviews = Array.isArray(payload.reviews) ? payload.reviews.slice(0, 500) : [];
    const bookings = Array.isArray(payload.bookings) ? payload.bookings.slice(0, 500) : [];

    if (menu.length) {
      await supabaseRequest("menu_items", {
        method: "POST",
        query: "on_conflict=id",
        body: menu.map((item, position) => ({
          id: item.id,
          position,
          category: item.category.trim(),
          name: item.name.trim(),
          price: item.price.trim(),
          spice: String(item.spice || "Mild"),
          dietary: item.dietary.map((tag) => String(tag).slice(0, 20)),
          image: item.image,
          description: item.description,
          sold_out: Boolean(item.soldOut),
        })),
        prefer: "resolution=ignore-duplicates,return=minimal",
      });
    }

    const reviewRows = reviews
      .filter((review) =>
        review && typeof review.id === "string" && review.id.length <= 120 &&
        typeof review.dishId === "string" && typeof review.dishName === "string" &&
        typeof review.userName === "string" && validEmail(review.userEmail) &&
        Number.isInteger(Number(review.rating)) && Number(review.rating) >= 1 && Number(review.rating) <= 5 &&
        typeof review.comment === "string" && review.comment.length <= 2000 &&
        ["pending", "approved", "rejected"].includes(review.status)
      )
      .map((review) => ({
        id: review.id,
        dish_id: review.dishId,
        dish_name: review.dishName,
        user_name: review.userName,
        user_email: review.userEmail,
        rating: Number(review.rating),
        comment: review.comment,
        status: review.status,
        ...(review.createdAt && !Number.isNaN(Date.parse(review.createdAt))
          ? { created_at: new Date(review.createdAt).toISOString() }
          : {}),
      }));
    if (reviewRows.length) {
      await supabaseRequest("reviews", {
        method: "POST",
        query: "on_conflict=id",
        body: reviewRows,
        prefer: "resolution=ignore-duplicates,return=minimal",
      });
    }

    const reservationRows = bookings
      .filter((booking) =>
        booking && typeof booking.id === "string" &&
        typeof booking.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(booking.date) &&
        Number.isInteger(Number(booking.startMins)) && Number(booking.startMins) >= 0 &&
        Number.isInteger(Number(booking.guests)) && Number(booking.guests) >= 1 && Number(booking.guests) <= 4 &&
        typeof booking.guestName === "string" && validEmail(booking.guestEmail)
      )
      .map((booking) => ({
        id: booking.id,
        ref_code: String(booking.refCode || booking.id),
        reservation_date: booking.date,
        start_mins: Number(booking.startMins),
        time_window: String(booking.timeWindow || ""),
        guests: Number(booking.guests),
        guest_name: booking.guestName,
        guest_email: booking.guestEmail,
        tables_occupied: 1,
        deposit_amount: 10,
        currency: "NZD",
        payment_status: "Payment not captured",
        status: booking.status === "Cancelled" ? "Cancelled" : "Pending Payment",
        ...(booking.createdAt && !Number.isNaN(Date.parse(booking.createdAt))
          ? { created_at: new Date(booking.createdAt).toISOString() }
          : {}),
      }));
    if (reservationRows.length) {
      await supabaseRequest("reservations", {
        method: "POST",
        query: "on_conflict=id",
        body: reservationRows,
        prefer: "resolution=ignore-duplicates,return=minimal",
      });
    }

    sendJson(response, 200, {
      imported: {
        menu: menu.length,
        reviews: reviewRows.length,
        bookings: reservationRows.length,
      },
    });
    return;
  }

  if (url.pathname === "/api/admin/data" && request.method === "GET") {
    if (!requireAdmin(request, response)) return;
    const [menuRows, reviewRows, reservationRows] = await Promise.all([
      supabaseRequest("menu_items", { query: "select=id,position,category,name,price,spice,dietary,image,description,sold_out&order=position.asc" }),
      supabaseRequest("reviews", { query: "select=*&order=created_at.desc" }),
      supabaseRequest("reservations", { query: "select=*&order=created_at.desc" }),
    ]);
    sendJson(response, 200, {
      menu: menuRows.map(mapMenu),
      reviews: reviewRows.map((row) => mapReview(row, true)),
      bookings: reservationRows.map(mapReservation),
    });
    return;
  }

  if (url.pathname === "/api/admin/menu" && request.method === "PUT") {
    if (!requireAdmin(request, response)) return;
    const items = await readJsonBody(request);
    if (!Array.isArray(items) || items.length > 100 || !items.every(validMenuItem)) {
      sendJson(response, 400, { error: "Menu data is invalid." });
      return;
    }
    const existing = await supabaseRequest("menu_items", { query: "select=id" });
    const rows = items.map((item, position) => ({
      id: item.id,
      position,
      category: item.category.trim(),
      name: item.name.trim(),
      price: item.price.trim(),
      spice: String(item.spice || "Mild"),
      dietary: item.dietary.map((tag) => String(tag).slice(0, 20)),
      image: item.image,
      description: item.description,
      sold_out: Boolean(item.soldOut),
      updated_at: new Date().toISOString(),
    }));
    if (rows.length) {
      await supabaseRequest("menu_items", {
        method: "POST",
        query: "on_conflict=id",
        body: rows,
        prefer: "resolution=merge-duplicates,return=minimal",
      });
    }
    const desiredIds = new Set(rows.map((item) => item.id));
    for (const row of existing) {
      if (!desiredIds.has(row.id)) {
        await supabaseRequest("menu_items", {
          method: "DELETE",
          query: `id=eq.${encodeURIComponent(row.id)}`,
          prefer: "return=minimal",
        });
      }
    }
    const saved = await supabaseRequest("menu_items", {
      query: "select=id,position,category,name,price,spice,dietary,image,description,sold_out&order=position.asc",
    });
    sendJson(response, 200, saved.map(mapMenu));
    return;
  }

  const reviewMatch = url.pathname.match(/^\/api\/admin\/reviews\/([^/]+)$/);
  if (reviewMatch && request.method === "PATCH") {
    if (!requireAdmin(request, response)) return;
    const payload = await readJsonBody(request, 10_000);
    if (!["approved", "rejected"].includes(payload.status)) {
      sendJson(response, 400, { error: "Review status is invalid." });
      return;
    }
    const rows = await supabaseRequest("reviews", {
      method: "PATCH",
      query: `id=eq.${encodeURIComponent(reviewMatch[1])}&select=*`,
      body: { status: payload.status },
      prefer: "return=representation",
    });
    if (!rows.length) {
      sendJson(response, 404, { error: "Review not found." });
      return;
    }
    sendJson(response, 200, mapReview(rows[0], true));
    return;
  }

  if (reviewMatch && request.method === "DELETE") {
    if (!requireAdmin(request, response)) return;
    await supabaseRequest("reviews", {
      method: "DELETE",
      query: `id=eq.${encodeURIComponent(reviewMatch[1])}`,
      prefer: "return=minimal",
    });
    sendJson(response, 200, { success: true });
    return;
  }

  const reservationMatch = url.pathname.match(/^\/api\/admin\/reservations\/([^/]+)$/);
  if (reservationMatch && request.method === "PATCH") {
    if (!requireAdmin(request, response)) return;
    const rows = await supabaseRequest("reservations", {
      method: "PATCH",
      query: `id=eq.${encodeURIComponent(reservationMatch[1])}&select=*`,
      body: { status: "Cancelled" },
      prefer: "return=representation",
    });
    if (!rows.length) {
      sendJson(response, 404, { error: "Reservation not found." });
      return;
    }
    sendJson(response, 200, mapReservation(rows[0]));
    return;
  }

  sendJson(response, 404, { error: "API endpoint not found." });
}

async function handleRequest(request, response) {
  const url = new URL(request.url || "/", `http://${request.headers.host || "127.0.0.1"}`);

  if (url.pathname.startsWith("/api/")) {
    try {
      await handleApi(request, response, url);
    } catch (error) {
      const status = error.status || 500;
      if (status >= 500) console.error("API request failed:", error.message);
      sendJson(response, status, { error: error.message || "Request failed." });
    }
    return;
  }

  if (url.pathname === "/config.js") {
    const config = {
      STRIPE_PUBLISHABLE_KEY: env.STRIPE_PUBLISHABLE_KEY || "",
      SUPABASE_CONFIGURED: supabaseConfigured,
      SUPABASE_URL: supabaseUrl,
      SUPABASE_PUBLISHABLE_KEY: supabasePublishableKey,
    };
    response.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" });
    response.end(`window.APP_CONFIG = ${JSON.stringify(config)};`);
    return;
  }

  let requestPath;
  try {
    requestPath = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400);
    response.end("Invalid path");
    return;
  }
  const relativePath = requestPath === "/" ? "index.html" : requestPath.replace(/^\/+/, "");
  if (path.basename(relativePath).startsWith(".env")) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  const filePath = path.resolve(root, relativePath);
  if (filePath !== root && !filePath.startsWith(root + path.sep)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }

  const contentTypes = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
  };
  response.setHeader("Content-Type", contentTypes[path.extname(filePath)] || "application/octet-stream");
  fs.createReadStream(filePath).pipe(response);
}

const server = http.createServer((request, response) => {
  handleRequest(request, response).catch((error) => {
    console.error("Unhandled server error:", error.message);
    if (!response.headersSent) sendJson(response, 500, { error: "Internal server error." });
    else response.destroy();
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`K-Table running at http://127.0.0.1:${port}`);
});
