/** Bind this script to the five-tab wedding tracker, then run setup once. */
const YES_NO = ['yes', 'no'];
const COL = {
  id: 0, first: 1, last: 2, group: 3, approved: 4, attendance: 8,
  starter: 9, main: 10, allergies: 11, dietary: 12, fridayInvite: 13,
  friday: 14, shuttle: 15, firstReply: 16, lastReply: 17, replyEmail: 18,
  phone: 19, message: 20,
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Wedding RSVP')
    .addItem('Sync invitations', 'syncInvitations').addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!['Guests', 'Invitations', 'Menu totals', 'Friday evening', 'Dashboard'].every(name => ss.getSheetByName(name))) {
    throw new Error('Open the five-tab wedding tracker and bind this script there.');
  }
  PropertiesService.getScriptProperties().setProperty('TRACKER_ID', ss.getId());
  syncInvitations();
  onOpen();
}

function tracker_() {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('TRACKER_ID'));
}

function withLock_(action) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    return action();
  } finally {
    try {
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  }
}

function rows_(sheet, width) {
  const count = sheet.getLastRow() - 1;
  return count > 0 ? sheet.getRange(2, 1, count, width).getValues() : [];
}

function approved_(r) {
  return r[COL.approved] === 'Yes' && text_(r[COL.first]) && text_(r[COL.last]) && text_(r[COL.group]);
}

function text_(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function literal_(value, length) {
  return text_(value).slice(0, length).replace(/^[=+\-@']/, "'$&");
}

function token_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function syncInvitations() {
  withLock_(() => {
    const ss = tracker_();
    const guests = ss.getSheetByName('Guests');
    const invites = ss.getSheetByName('Invitations');
    const website = ss.getSheetByName('Dashboard').getRange('B2').getDisplayValue().trim();
    if (!/^https:\/\/[^?#\s]+$/.test(website)) throw new Error('Dashboard B2 must contain an HTTPS website address.');
    const groups = new Map();
    const seenIds = new Set();
    const guestRows = rows_(guests, COL.message + 1);
    const ids = guestRows.map(r => {
      let id = text_(r[COL.id]);
      if (text_(r[COL.first]) && text_(r[COL.last]) && (!id || seenIds.has(id))) id = Utilities.getUuid();
      if (id) seenIds.add(id);
      if (approved_(r)) {
        const group = text_(r[COL.group]);
        const counts = groups.get(group) || [0, 0];
        counts[0]++;
        if (r[COL.firstReply]) counts[1]++;
        groups.set(group, counts);
      }
      return [id];
    });
    const oldInvites = rows_(invites, 2);
    const existing = new Map(oldInvites);
    const values = [...groups].map(([group, counts]) => {
      const old = existing.get(group);
      const token = /^[a-f0-9]{64}$/.test(old) ? old : token_();
      return [literal_(group, 500), token, website + '?invite=' + token + '#rsvp', ...counts];
    });
    if (ids.length) guests.getRange(2, 1, ids.length, 1).setValues(ids);
    if (values.length > invites.getMaxRows() - 1) {
      invites.insertRowsAfter(invites.getMaxRows(), values.length - invites.getMaxRows() + 1);
    }
    if (values.length) {
      invites.getRange(2, 1, values.length, 5).setValues(values);
      invites.getRange(2, 5, values.length, 1).setFormulas(values.map((_, i) => [
        '=SUMPRODUCT(--(Guests!D$2:D=A' + (i + 2) + '),--(Guests!E$2:E="Yes"),--((Guests!I$2:I="Attending")+(Guests!I$2:I="Declined")>0))',
      ]));
    }
    if (oldInvites.length > values.length) {
      invites.getRange(values.length + 2, 1, oldInvites.length - values.length, 5).clearContent();
    }
  });
}

function party_(ss, token) {
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return [];
  const hits = rows_(ss.getSheetByName('Invitations'), 2).filter(r => r[1] === token);
  if (hits.length !== 1) return [];
  const group = hits[0][0];
  const party = rows_(ss.getSheetByName('Guests'), COL.message + 1)
    .map((r, i) => ({ r, row: i + 2 }))
    .filter(({ r }) => approved_(r) && text_(r[COL.group]) === group);
  const ids = party.map(({ r }) => r[COL.id]);
  if (ids.some(id => !id) || new Set(ids).size !== ids.length) return [];
  return party;
}

function closed_(ss) {
  const deadline = ss.getSheetByName('Dashboard').getRange('B3').getValue();
  if (!deadline) return false;
  const today = Utilities.formatDate(new Date(), 'Africa/Johannesburg', 'yyyy-MM-dd');
  return !(deadline instanceof Date) ||
    today > Utilities.formatDate(deadline, ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function attendance_(answer) {
  return answer === 'yes' ? 'Attending' : 'Declined';
}

function reply_(value) {
  return value === 'Attending' ? 'yes' : value === 'Declined' ? 'no' : '';
}

function doGet(e) {
  try {
    return withLock_(() => {
      if (!e || e.parameter.action !== 'lookup') return json_({ found: false });
      const ss = tracker_();
      const party = party_(ss, e.parameter.q);
      if (!party.length) return json_({ found: false });
      return json_({
        found: true,
        closed: closed_(ss),
        guests: party.map(({ r }) => ({
          id: r[COL.id], firstName: r[COL.first], surname: r[COL.last],
          attending: reply_(r[COL.attendance]), starter: r[COL.starter], main: r[COL.main],
          allergies: r[COL.allergies], dietary: r[COL.dietary],
          fridayInvited: r[COL.fridayInvite] === 'Yes', friday: reply_(r[COL.friday]),
          shuttle: text_(r[COL.shuttle]).toLowerCase(),
        })),
      });
    });
  } catch (error) {
    console.error(error);
    return json_({ error: 'unavailable' });
  }
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    return withLock_(() => {
      const ss = tracker_();
      const party = party_(ss, data.code);
      if (!party.length) return json_({ ok: false, error: 'invitation' });
      if (closed_(ss)) return json_({ ok: false, error: 'closed' });
      if (!Array.isArray(data.guests) || data.guests.length !== party.length ||
          !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(text_(data.email)) || text_(data.email).length > 254) {
        return json_({ ok: false, error: 'invalid' });
      }
      const answers = new Map(data.guests.map(guest => [guest.id, guest]));
      const menu = rows_(ss.getSheetByName('Menu totals'), 2);
      const starters = new Set(menu.filter(([course]) => course === 'Starter').map(([, dish]) => dish));
      const mains = new Set(menu.filter(([course]) => course === 'Main').map(([, dish]) => dish));
      const now = new Date();
      const updates = [];
      for (const { r, row } of party) {
        const answer = answers.get(r[COL.id]);
        const fridayInvited = r[COL.fridayInvite] === 'Yes';
        if (!answer || !YES_NO.includes(answer.attending) ||
            (answer.friday !== undefined && (fridayInvited ? !YES_NO.includes(answer.friday) : Boolean(answer.friday)))) {
          return json_({ ok: false, error: 'invalid' });
        }
        const attending = answer.attending === 'yes';
        const menuAnswered = answer.starter !== undefined || answer.main !== undefined;
        const shuttleAnswered = answer.shuttle !== undefined;
        if (attending && ((menuAnswered && (!starters.has(answer.starter) || !mains.has(answer.main))) ||
            (shuttleAnswered && !YES_NO.includes(answer.shuttle)))) {
          return json_({ ok: false, error: 'invalid' });
        }
        const friday = answer.friday === undefined ? r[COL.friday] : fridayInvited ? attendance_(answer.friday) : '';
        const eating = attending || (fridayInvited && friday === 'Attending');
        updates.push({ row, wedding: [
          attendance_(answer.attending),
          menuAnswered ? (attending ? answer.starter : '') : r[COL.starter],
          menuAnswered ? (attending ? answer.main : '') : r[COL.main],
          eating ? literal_(answer.allergies, 1000) : '', eating ? literal_(answer.dietary, 1000) : '',
        ], reply: [
          friday,
          shuttleAnswered ? (attending ? (answer.shuttle === 'yes' ? 'Yes' : 'No') : '') : r[COL.shuttle],
          r[COL.firstReply] || now, now, literal_(data.email, 254), literal_(data.phone, 50), literal_(data.message, 2000),
        ] });
      }
      const sheet = ss.getSheetByName('Guests');
      for (const { row, wedding, reply } of updates) {
        sheet.getRange(row, COL.attendance + 1, 1, wedding.length).setValues([wedding]);
        sheet.getRange(row, COL.friday + 1, 1, reply.length).setValues([reply]);
      }
      return json_({ ok: true, saved: updates.length });
    });
  } catch (error) {
    console.error(error);
    return json_({ ok: false, error: 'unavailable' });
  }
}
