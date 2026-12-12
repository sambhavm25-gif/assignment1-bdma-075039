// lib.js - shared constants + helpers for the mongosh scripts (loaded with load("lib.js")).
// Run the scripts from the scripts/ folder so that load("lib.js") resolves.

const DB_NAME = process.env.DB_NAME || "bdma_a1";
const OUT_DIR = process.env.OUT_DIR || "../outputs";
const fs = require("fs");

// ---- controlled vocabularies -------------------------------------------------------------
const CITIES = ["Delhi", "Mumbai", "Bengaluru", "Chennai", "Hyderabad", "Kolkata", "Pune", "Ahmedabad", "Jaipur", "Lucknow"];
const CITY_ALIASES = {            // lower-cased, trimmed spelling -> canonical city
  "delhi": "Delhi", "new delhi": "Delhi",
  "mumbai": "Mumbai", "bombay": "Mumbai",
  "bengaluru": "Bengaluru", "bangalore": "Bengaluru",
  "chennai": "Chennai", "madras": "Chennai",
  "hyderabad": "Hyderabad",
  "kolkata": "Kolkata", "calcutta": "Kolkata",
  "pune": "Pune", "ahmedabad": "Ahmedabad", "jaipur": "Jaipur", "lucknow": "Lucknow"
};
const SEGMENTS = ["Regular", "Premium"];
const CATEGORIES = ["Fiction", "Non-Fiction", "Academic", "Children", "Self-Help"];
const CATEGORY_ALIASES = {
  "fiction": "Fiction", "fictoin": "Fiction",                       // 'fictoin' = typo
  "non-fiction": "Non-Fiction", "non fiction": "Non-Fiction", "nonfiction": "Non-Fiction",
  "academic": "Academic", "academics": "Academic",
  "children": "Children", "children's": "Children", "kids": "Children",
  "self-help": "Self-Help", "self help": "Self-Help", "selfhelp": "Self-Help"
};
const STATUSES = ["Placed", "Shipped", "Delivered", "Cancelled", "Returned"];
const STATUS_ALIASES = {
  "placed": "Placed", "shipped": "Shipped", "delivered": "Delivered",
  "cancelled": "Cancelled", "canceled": "Cancelled", "returned": "Returned"
};
const METHODS = ["UPI", "Credit Card", "Debit Card", "Net Banking", "COD"];
const METHOD_ALIASES = {
  "upi": "UPI", "credit card": "Credit Card", "cc": "Credit Card", "debit card": "Debit Card",
  "net banking": "Net Banking", "netbanking": "Net Banking", "internet banking": "Net Banking",
  "cod": "COD", "cash on delivery": "COD"
};
const UNKNOWN = "Unknown";        // legal placeholder for a missing city / payment method
const DATE_MIN = new Date(Date.UTC(2025, 0, 1));    // first possible order date
const DATE_MAX = new Date(Date.UTC(2026, 10, 30));  // extract date

// ---- helpers ------------------------------------------------------------------------------
function blank(v) { return v === null || v === undefined || (typeof v === "string" && v.trim() === ""); }
function canon(map, v) { if (blank(v)) return null; const k = String(v).trim().toLowerCase(); return map[k] === undefined ? null : map[k]; }

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
// Accepts a Date, 'YYYY-MM-DD', 'DD/MM/YYYY' or 'DD-Mon-YYYY'. Returns a UTC-midnight Date or null.
function parseDate(v) {
  if (v instanceof Date) return v;
  if (typeof v !== "string") return null;
  let y, m, d, x;
  const s = v.trim();
  if ((x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) { y = +x[1]; m = +x[2] - 1; d = +x[3]; }
  else if ((x = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s))) { d = +x[1]; m = +x[2] - 1; y = +x[3]; }
  else if ((x = /^(\d{2})-([A-Za-z]{3})-(\d{4})$/.exec(s))) { d = +x[1]; m = MONTHS[x[2].toLowerCase()]; y = +x[3]; }
  else return null;
  if (m === undefined) return null;
  const dt = new Date(Date.UTC(y, m, d));
  return (dt.getUTCFullYear() === y && dt.getUTCMonth() === m && dt.getUTCDate() === d) ? dt : null;
}
// Fix a transposed-digit year (2062 -> 2026) if that lands the date inside the valid window.
function fixYearTypo(dt) {
  const y = String(dt.getUTCFullYear());
  const alt = Number(y.slice(0, 2) + y.slice(2).split("").reverse().join(""));
  const c = new Date(Date.UTC(alt, dt.getUTCMonth(), dt.getUTCDate()));
  return (c >= DATE_MIN && c <= DATE_MAX) ? c : null;
}
// Numbers pass through; text such as "₹499", "1,299.00" or "12" is parsed; anything else -> null.
function toNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") { const n = parseFloat(v.replace(/[₹,\s]/g, "")); return isNaN(n) ? null : n; }
  const n = Number(v); return isNaN(n) ? null : n;
}
function normEmail(v) { return blank(v) ? null : String(v).trim().toLowerCase(); }
function isInt(v) { return v !== null && v !== undefined && typeof v !== "string" && Number.isInteger(Number(v)); }
function writeJSON(name, obj) {
  if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_DIR + "/" + name, JSON.stringify(obj, null, 1));
}
function T(v) {            // BSON type name of a JS value as stored (for the 'type' checks)
  if (v === null) return "null"; if (v === undefined) return "missing";
  if (v instanceof Date) return "date"; if (Array.isArray(v)) return "array";
  if (typeof v === "string") return "string"; if (typeof v === "object") return v._bsontype ? v._bsontype.toLowerCase() : "object";
  return typeof v;
}
