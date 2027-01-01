/**
 * Bookings, emails and the automatic follow-up email. Free, runs in your Google account.
 * How to install it: see README.md. Texts come from texts.txt of your website.
 */
const WEBSITE = "https://cebacoco.github.io/isekai-tours/";   // your website, with / at the end
const TEXTS = WEBSITE + "texts.txt";                        // or your raw GitHub link
const ZONE = "America/Panama";
const MAX_PER_DAY = 30;                                     // stops spam from using up your emails

const B_HEAD = ["Created", "Id", "Tour", "Arrival", "Last day", "Adults", "Kids", "Name", "Email", "WhatsApp", "Notes", "Language", "Follow-up", "Sent", "Code", "Price", "Extras"];
const F_HEAD = ["Created", "Id", "Tour", "Arrival", "Name"];

/** Run this one time. It makes the sheets and the daily timer. */
function setup() {
  sheet("Bookings", B_HEAD); sheet("Feedback", F_HEAD); texts();
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === "followUps").forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("followUps").timeBased().everyDays(1).atHour(9).inTimezone(ZONE).create();
}

/** The website sends bookings and answers here. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const d = JSON.parse(e.postData.contents);
    if (d._honey) return answer({ ok: true });
    if (d.kind === "feedback") feedback(d); else booking(d);
    return answer({ ok: true });
  } catch (err) {
    console.error(err); return answer({ ok: false, error: "not saved" });
  } finally { lock.releaseLock(); }
}

function booking(d) {
  const T = texts(), lang = d.lang === "es" ? "es" : "en", tour = "tour." + d.tour, t = (b, k) => say(T, b, k, lang);
  const adults = Math.floor(+d.adults), kids = Math.floor(+d.kids), max = +t("booking", "max_people") || 10;
  if (!T[tour] || !/^\d{4}-\d\d-\d\d$/.test(d.date) || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(d.email) || !String(d.name || "").trim()) throw new Error("bad data");
  if (!(adults >= 1) || !(kids >= 0) || adults + kids > max || d.date < today()) throw new Error("bad data");
  const s = sheet("Bookings", B_HEAD), rows = s.getDataRange().getDisplayValues();
  if (rows.filter(r => r[0].slice(0, 10) === today()).length >= MAX_PER_DAY) throw new Error("too many today");
  const id = Utilities.getUuid(), last = addDays(d.date, (+t(tour, "days") || 1) - 1);
  const clean = (x, n) => String(x || "").replace(/[\r\n]+/g, " ").trim().slice(0, n);
  const b = { id, tour: t(tour, "title"), date: d.date, last, adults, kids, name: clean(d.name, 80).replace(/[^\p{L}\p{M} .'-]/gu, "") || "Guest", email: clean(d.email, 120), phone: clean(d.phone, 30), notes: clean(d.notes, 600), code: clean(d.code, 45), price: clean(d.price, 120), extras: clean(d.extras, 400), lang };
  add(s, [now(), b.id, b.tour, b.date, b.last, b.adults, b.kids, b.name, b.email, b.phone, b.notes, b.lang, "yes", "", b.code, b.price, b.extras]);
  const list = [["Tour", b.tour], ["Arrival", b.date], ["Last day", b.last], ["Adults", b.adults], ["Kids", b.kids], ["Name", b.name], ["Email", b.email], ["WhatsApp", b.phone], ["Discount code", b.code || "-"], ["Extras", b.extras || "-"], ["Price on the website", b.price || "-"], ["Notes", b.notes]].map(x => x.join(": ")).join("\n");
  const own = { to: t("booking", "email"), replyTo: b.email, subject: `${t("booking", "subject")}: ${b.tour}, ${b.date}, ${b.name}`, body: list };
  if (t("booking", "copy_to")) own.cc = t("booking", "copy_to");
  MailApp.sendEmail(own);
  MailApp.sendEmail({ to: b.email, replyTo: t("booking", "email"), name: t("site", "title"), subject: `${t("booking", "thanks_title")} ${b.tour}`, body: fill(t("booking", "autoreply"), b) });
}

function feedback(d) {
  const rows = sheet("Bookings", B_HEAD).getDataRange().getDisplayValues(), b = rows.find((r, i) => i && r[1] === String(d.id));
  if (!b) throw new Error("unknown booking");
  const T = texts(), keys = Object.keys(T).filter(k => /^feedback\.\d+$/.test(k)).sort((x, y) => x.split(".")[1] - y.split(".")[1]);
  const s = sheet("Feedback", F_HEAD);
  if (s.getDataRange().getDisplayValues().some((r, i) => i && r[1] === b[1])) return;   // one answer per booking
  const titles = keys.map(k => say(T, k, "title", "en")), vals = keys.map(k => String((d.answers || {})[k] || "").slice(0, 1000));
  s.getRange(1, F_HEAD.length + 1, 1, titles.length).setValues([titles]);
  add(s, [now(), b[1], b[2], b[3], b[7], ...vals]);
  MailApp.sendEmail({ to: say(T, "booking", "email", "en"), replyTo: b[8], subject: `Feedback: ${b[7]}, ${b[2]}, ${b[3]}`, body: titles.map((x, i) => `${x}\n${vals[i] || "-"}`).join("\n\n") });
}

/** Runs every morning by itself. Write "no" in the column Follow-up if somebody did not travel. */
function followUps() {
  const T = texts(), s = sheet("Bookings", B_HEAD), rows = s.getDataRange().getDisplayValues(), after = +say(T, "followup", "days_after", "en") || 1;
  rows.forEach((r, i) => {
    if (!i || r[13] || r[12].trim().toLowerCase() !== "yes" || !/^\d{4}-\d\d-\d\d$/.test(r[4])) return;
    const due = addDays(r[4], after);
    if (today() < due || today() > addDays(due, 14)) return;
    const lang = r[11], link = `${WEBSITE}?feedback=${r[1]}&lang=${lang}`;
    MailApp.sendEmail({ to: r[8], replyTo: say(T, "booking", "email", lang), name: say(T, "site", "title", lang), subject: say(T, "followup", "subject", lang), body: fill(say(T, "followup", "text", lang), { name: r[7], tour: r[2], link }) });
    s.getRange(i + 1, 14).setValue(now());
  });
}

/* ---- helpers ---- */
function answer(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function now() { return Utilities.formatDate(new Date(), ZONE, "yyyy-MM-dd HH:mm"); }
function today() { return now().slice(0, 10); }
function addDays(iso, n) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function fill(text, o) { return text.replace(/\{(\w+)\}/g, (m, k) => (o[k] === undefined ? m : o[k])).split("|").map(x => x.trim()).join("\n"); }
function say(T, block, key, lang) { const b = T[block] || {}; return b[key + "." + lang] || b[key] || b[key + ".en"] || ""; }
function texts() {
  const out = {}; let b = null;
  UrlFetchApp.fetch(TEXTS + "?v=" + Date.now()).getContentText("UTF-8").split(/\r?\n/).forEach(l => {
    l = l.trim(); if (!l || l[0] === ";" || l[0] === "#") return;
    const s = l.match(/^\[(.+)\]$/); if (s) { b = out[s[1].trim()] = {}; return; }
    const i = l.indexOf("="); if (b && i > 0) b[l.slice(0, i).trim()] = l.slice(i + 1).trim();
  });
  if (!out.booking) throw new Error("texts.txt not found: check WEBSITE"); return out;
}
function sheet(name, head) {
  const f = SpreadsheetApp.getActive(); let s = f.getSheetByName(name);
  if (!s) { s = f.insertSheet(name); s.getRange("A:Z").setNumberFormat("@"); s.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight("bold"); s.setFrozenRows(1); }
  return s;
}
// plain text only, so nobody can put a formula in your sheet
function add(s, row) { s.getRange(s.getLastRow() + 1, 1, 1, row.length).setNumberFormat("@").setValues([row.map(x => String(x))]); }
