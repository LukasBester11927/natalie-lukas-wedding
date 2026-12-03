/**
 * Natalie & Lukas: wedding RSVP backend (Google Apps Script)
 * ------------------------------------------------------------
 * Your Google Sheet is the private database. You control who is invited; guests can only
 * say whether the people named on their invitation are attending. These rules are enforced
 * here on the server, not just hidden on the website.
 *
 * SETUP (about 10 minutes)
 * 1. Create a new Google Sheet, e.g. "Wedding RSVPs".
 * 2. Extensions → Apps Script. Delete the sample code and paste this whole file. Save.
 * 3. In the toolbar choose the function "setupSheet" and press Run (approve the permissions).
 *    This creates three tabs: "Dashboard", "Guest list" and "RSVP log".
 * 4. Fill in the Guest list, one row per person:
 *      Invitation     e.g. "Sarah & Michael" or "The Smith Family" (everyone on the same invitation shares this)
 *      Friday drinks  "Yes" if this invitation is invited to The Night Before, otherwise leave blank
 *      First name, Surname
 *    Leave "Invitation code" empty. Put your website address in Dashboard cell B2, then run the
 *    function "generateCodes". Every invitation gets a private code, and the "Personal RSVP link"
 *    column fills in, ready to send by WhatsApp or email.
 * 5. Deploy → New deployment → type "Web app". Execute as: Me. Who has access: Anyone.
 *    Copy the Web app URL (it ends in /exec) and paste it into RSVP_ENDPOINT in index.html.
 * 6. Whenever you change this script: Deploy → Manage deployments → Edit → Version: New version.
 *
 * You only edit Invitation, Invitation code, Friday drinks, First name and Surname yourself.
 * The green columns are filled in by guests' RSVPs.
 */

const NOTIFY_EMAIL = 'lmbester@yahoo.com';   // every RSVP is emailed here ('' to switch off)
const ALLOW_NAME_LOOKUP = true;              // false = guests can only use their code or personal link
const GUESTS = 'Guest list';
const DASH = 'Dashboard';
const LOG = 'RSVP log';

// Guest list columns (1-based)
const C = { invitation: 1, code: 2, friday: 3, first: 4, last: 5, attending: 6, fridayAttending: 7,
            dietary: 8, email: 9, phone: 10, message: 11, responded: 12, link: 13 };
const HEADERS = ['Invitation', 'Invitation code', 'Friday drinks', 'First name', 'Surname',
                 'Attending', 'Friday drinks attending', 'Dietary requirements', 'Email', 'Phone',
                 'Message', 'Responded', 'Personal RSVP link'];

/* ----------------------------- one-off setup ----------------------------- */

function setupSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const g = ss.getSheetByName(GUESTS) || ss.insertSheet(GUESTS);
  if (g.getLastRow() === 0) {
    g.appendRow(HEADERS);
    g.getRange(2, 1, 4, 5).setValues([
      ['James', '', '', 'James', 'Example'],
      ['Sarah & Michael', '', 'Yes', 'Sarah', 'Example'],
      ['Sarah & Michael', '', 'Yes', 'Michael', 'Example'],
      ['The Smith Family', '', '', 'Emma', 'Smith'],
    ]);
  }
  g.setFrozenRows(1);
  g.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  g.getRange(1, C.attending, 1, HEADERS.length - C.attending + 1).setBackground('#eef2ec');
  g.getRange(2, C.link).setFormula(
    `=ARRAYFORMULA(IF(B2:B="","",${DASH}!$B$2&"?invite="&B2:B&"#rsvp"))`);

  const log = ss.getSheetByName(LOG) || ss.insertSheet(LOG);
  if (log.getLastRow() === 0) {
    log.appendRow(['Received', 'Invitation code', 'Guest', 'Attending', 'Friday drinks', 'Dietary',
                   'Email', 'Phone', 'Message']);
    log.setFrozenRows(1);
  }

  const d = ss.getSheetByName(DASH) || ss.insertSheet(DASH, 0);
  d.clear();
  const G = `'${GUESTS}'!`;
  d.getRange('A1').setValue('Wedding dashboard').setFontWeight('bold');
  d.getRange('A2').setValue('Website address (used for personal links)');
  d.getRange('B2').setValue('https://your-wedding-domain.com/');
  d.getRange('A3').setValue('Export: open the "Guest list" tab → File → Download → CSV (for your planner, caterer and seating).')
    .setFontStyle('italic');
  const stats = [
    ['Total invited guests', `=COUNTA(${G}D2:D)`],
    ['Invitations', `=COUNTUNIQUE(${G}A2:A)`],
    ['Confirmed attending', `=COUNTIF(${G}F2:F,"Yes")`],
    ['Declined', `=COUNTIF(${G}F2:F,"No")`],
    ['Outstanding RSVPs (guests)', `=B5-B7-B8`],
    ['Invited to Friday drinks (guests)', `=COUNTIF(${G}C2:C,"Yes")`],
    ['Attending Friday drinks', `=COUNTIF(${G}G2:G,"Yes")`],
  ];
  d.getRange(5, 1, stats.length, 2).setValues(stats);
  d.getRange('A14').setValue('Dietary requirements').setFontWeight('bold');
  d.getRange('A15').setFormula(`=IFERROR(FILTER({${G}D2:D&" "&${G}E2:E,${G}H2:H},${G}H2:H<>"",${G}F2:F="Yes"),"None yet")`);
  d.getRange('D14').setValue('Invitations still to reply').setFontWeight('bold');
  d.getRange('D15').setFormula(`=IFERROR(UNIQUE(FILTER(${G}A2:A,${G}D2:D<>"",${G}F2:F="")),"Everyone has replied")`);
  d.getRange('F14').setValue('Attending Friday drinks').setFontWeight('bold');
  d.getRange('F15').setFormula(`=IFERROR(FILTER(${G}D2:D&" "&${G}E2:E,${G}G2:G="Yes"),"None yet")`);
  d.autoResizeColumns(1, 6);
}

/** Gives every invitation without a code a private, hard-to-guess code. Safe to run again. */
function generateCodes() {
  const g = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUESTS);
  const last = g.getLastRow(); if (last < 2) return;
  const vals = g.getRange(2, 1, last - 1, 2).getValues();
  const byInvite = {};
  vals.forEach(r => { if (r[0] && r[1]) byInvite[r[0]] = r[1]; });
  const used = new Set(Object.values(byInvite));
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, to avoid typos
  const make = () => {
    let c;
    do { c = 'NL-' + Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join(''); }
    while (used.has(c));
    used.add(c); return c;
  };
  vals.forEach(r => { if (r[0] && !r[1]) { byInvite[r[0]] = byInvite[r[0]] || make(); r[1] = byInvite[r[0]]; } });
  g.getRange(2, 1, vals.length, 2).setValues(vals);
}

/* ------------------------------- helpers -------------------------------- */

function norm_(v) {
  return String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function guestRows_() {
  const g = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(GUESTS);
  const last = g.getLastRow();
  if (last < 2) return { g, rows: [] };
  const vals = g.getRange(2, 1, last - 1, HEADERS.length).getValues();
  const rows = vals.map((r, i) => ({
    row: i + 2, invitation: String(r[0]).trim(), code: String(r[1]).trim(),
    fridayInvited: norm_(r[2]) === 'yes', first: String(r[3]).trim(), last: String(r[4]).trim(),
    attending: r[5], fridayAttending: r[6], dietary: r[7],
  })).filter(r => r.code && r.first);
  return { g, rows };
}
const clean_ = (v, n) => String(v || '').slice(0, n || 1000).replace(/^[=+\-@]/, "'$&");
const yn_ = v => (v === 'Yes' ? 'yes' : v === 'No' ? 'no' : '');

/* --------------------- GET: find an invitation (lookup) -------------------- */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.action !== 'lookup') return json_({ found: false });
  const q = norm_(p.q);
  if (q.length < 3) return json_({ found: false });
  const { rows } = guestRows_();
  // Exact matches only, so nobody can browse the guest list.
  const hit = rows.find(r => norm_(r.code) === q) ||
              (ALLOW_NAME_LOOKUP ? rows.find(r => norm_(r.first + ' ' + r.last) === q) : null);
  if (!hit) return json_({ found: false });
  const party = rows.filter(r => r.code === hit.code);
  return json_({
    found: true,
    code: hit.code,
    invitation: hit.invitation,
    fridayInvited: party.some(r => r.fridayInvited),
    guests: party.map(r => ({
      firstName: r.first, surname: r.last,
      attending: yn_(r.attending), friday: yn_(r.fridayAttending), dietary: String(r.dietary || ''),
    })),
  });
}

/* ------------------------- POST: save an RSVP ---------------------------- */

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse(e.postData.contents);
    const { g, rows } = guestRows_();
    const party = rows.filter(r => r.code === String(data.code || '').trim());
    if (!party.length) return json_({ ok: false, error: 'unknown invitation' });

    const fridayInvited = party.some(r => r.fridayInvited);
    const now = new Date();
    const log = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(LOG);
    const lines = [];

    // Only people named on this invitation are accepted. Anyone else in the request is ignored,
    // so nobody can add a plus-one, change a name or increase the number of guests.
    (data.guests || []).forEach(sub => {
      const r = party.find(x => norm_(x.first) === norm_(sub.firstName) && norm_(x.last) === norm_(sub.surname));
      if (!r) return;
      const att = sub.attending === 'yes' ? 'Yes' : sub.attending === 'no' ? 'No' : '';
      if (!att) return;
      const fri = fridayInvited ? (sub.friday === 'yes' ? 'Yes' : sub.friday === 'no' ? 'No' : '') : '';
      const diet = att === 'Yes' || fri === 'Yes' ? clean_(sub.dietary, 1000) : '';
      g.getRange(r.row, C.attending, 1, 7).setValues([[att, fri, diet, clean_(data.email, 200),
        clean_(data.phone, 50), clean_(data.message, 2000), now]]);
      if (log) log.appendRow([now, r.code, r.first + ' ' + r.last, att, fri, diet,
        clean_(data.email, 200), clean_(data.phone, 50), clean_(data.message, 2000)]);
      lines.push(`• ${r.first} ${r.last}: wedding ${att === 'Yes' ? 'attending' : 'declining'}` +
                 (fri ? ` · Friday: ${fri}` : '') + (diet ? ` · dietary: ${diet}` : ''));
    });

    if (NOTIFY_EMAIL && lines.length) {
      MailApp.sendEmail(NOTIFY_EMAIL, `RSVP: ${party[0].invitation || party[0].code}`,
        lines.join('\n') + `\n\nEmail: ${data.email || '–'}\nPhone: ${data.phone || '–'}\n` +
        `Message: ${data.message || '–'}\nInvitation code: ${party[0].code}`);
    }
    return json_({ ok: true, saved: lines.length });
  } finally {
    lock.releaseLock();
  }
}
