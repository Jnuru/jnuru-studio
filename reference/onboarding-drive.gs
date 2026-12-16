/**
 * Jnuru Studio onboarding -> Google Drive
 *
 * Paste this into a new Apps Script project (script.google.com), then
 * Deploy > New deployment > Web app
 *   Execute as: Me
 *   Who has access: Anyone
 * Copy the web app URL into DRIVE_URL at the top of /onboarding/onboarding.js.
 *
 * What it does:
 *  - Makes "Jnuru Studio Onboarding / <Client>" folders in your Drive
 *  - Saves each uploaded file into a subfolder (Logo, Photos - Your work, ...)
 *  - Saves the answers as a Google Doc in the client folder and emails you a link
 *  - Sends the welcome email when a deposit is paid (called by the Stripe webhook on the site)
 *
 * Welcome emails need a key: Project Settings > Script properties > WELCOME_KEY
 * (same value as the WELCOME_KEY env var on Netlify). Never put the key in this file.
 */

const ROOT_NAME = 'Jnuru Studio Onboarding';
const MAX_BYTES = 40 * 1024 * 1024; // 40 MB per file

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.type === 'welcome') return out_(welcome_(d));
    const f0 = folders_(d.client, d.type === 'file' ? (clean_(d.slot) || 'Files') : '');
    const client = f0.client;

    if (d.type === 'file') {
      const bytes = Utilities.base64Decode(d.data || '');
      if (!bytes.length) return out_({ ok: false, error: 'empty' });
      if (bytes.length > MAX_BYTES) return out_({ ok: false, error: 'too_big' });
      const sub = f0.sub;
      const blob = Utilities.newBlob(bytes, d.mime || 'application/octet-stream', clean_(d.name) || 'file');
      const f = sub.createFile(blob);
      return out_({ ok: true, id: f.getId() });
    }

    if (d.type === 'answers') {
      const stamp = Utilities.formatDate(new Date(), 'America/Chicago', 'yyyy-MM-dd h.mm a');
      const doc = DocumentApp.create(clean_(d.client) + ' answers ' + stamp);
      const body = doc.getBody();
      body.appendParagraph(clean_(d.client)).setHeading(DocumentApp.ParagraphHeading.TITLE);
      String(d.text || '').split('\n').forEach(function (line) {
        if (/^## /.test(line)) body.appendParagraph(line.slice(3)).setHeading(DocumentApp.ParagraphHeading.HEADING2);
        else body.appendParagraph(line);
      });
      doc.saveAndClose();
      DriveApp.getFileById(doc.getId()).moveTo(client);
      const lines = String(d.text || '').split('\n').map(function (l) {
        if (/^## /.test(l)) return '<p style="margin:22px 0 6px;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#56603A">' + escH_(l.slice(3)) + '</p>';
        return l ? '<p style="margin:0 0 4px;font-size:15px">' + escH_(l) + '</p>' : '';
      }).join('');
      MailApp.sendEmail({
        to: Session.getEffectiveUser().getEmail(),
        subject: 'Onboarding done: ' + clean_(d.client),
        body: String(d.text || '') + '\n\nFolder: ' + client.getUrl(),
        htmlBody: shell_('<p style="margin:0 0 6px;font-size:22px">' + escH_(clean_(d.client)) + ' finished onboarding.</p>' +
          '<p style="margin:0 0 22px;color:#6B6A66">Their files and answers are in Drive.</p>' + button_(client.getUrl(), 'Open their folder') + lines),
        name: 'Jnuru Studio Onboarding'
      });
      return out_({ ok: true });
    }

    return out_({ ok: false, error: 'unknown type' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

// Welcome email, sent from this Google account. Each invoice only ever sends once.
function welcome_(d) {
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('WELCOME_KEY');
  if (!key || d.key !== key) return { ok: false, error: 'bad key' };
  if (!d.to || !/^\S+@\S+\.\S+$/.test(d.to)) return { ok: false, error: 'bad email' };
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const seen = 'sent_' + d.invoice;
    if (props.getProperty(seen)) return { ok: true, skipped: true };
    const name = String(d.first || '').trim() || 'there';
    const biz = String(d.business || '').trim() || 'your business';
    const esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    const subject = 'Welcome to Tambran, let\'s get ' + biz + ' started';
    const text = 'Hey ' + name + ',\n\n' +
      'Welcome to the shade. Your deposit came through, and I\'m excited to build this with you.\n\n' +
      'Here\'s your onboarding link. It takes about 15 minutes and saves as you go, so you can come back to it:\n' + d.link + '\n\n' +
      'Two dates to know:\nLogo and photos: ' + d.assetsDue + '\nWords and answers: ' + d.wordsDue + '\n\n' +
      'These dates are firm. If something isn\'t in by then, I keep building with stand-ins so your launch stays on track, and you can swap in your own later.\n\n' +
      'Once you\'re done, you\'ll see a button to book our kickoff call.\n\nTalk soon,\nJnuru\nJnuru Studio · jnuru.studio';
    const html = shell_(
      '<p style="margin:0 0 18px">Hey ' + esc(name) + ',</p>' +
      '<p style="margin:0 0 18px">Welcome to the shade. Your deposit came through, and I\'m excited to build this with you.</p>' +
      '<p style="margin:0 0 26px">Here\'s your onboarding link. It takes about 15 minutes and saves as you go, so you can come back to it.</p>' +
      button_(d.link, 'Start onboarding') +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:30px 0 24px;border-top:1px solid #DDD6C8;border-bottom:1px solid #DDD6C8">' +
        '<tr><td style="padding:14px 0 4px;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#56603A" colspan="2">Two dates to know</td></tr>' +
        '<tr><td style="padding:6px 0;color:#6B6A66;font-size:15px">Logo and photos</td><td align="right" style="padding:6px 0;font-size:16px;color:#2A2A28">' + esc(d.assetsDue) + '</td></tr>' +
        '<tr><td style="padding:6px 0 14px;color:#6B6A66;font-size:15px">Words and answers</td><td align="right" style="padding:6px 0 14px;font-size:16px;color:#2A2A28">' + esc(d.wordsDue) + '</td></tr>' +
      '</table>' +
      '<p style="margin:0 0 18px;color:#4A4945;font-size:15px">These dates are firm. If something isn\'t in by then, I keep building with stand-ins so your launch stays on track, and you can swap in your own later.</p>' +
      '<p style="margin:0 0 28px">Once you\'re done, you\'ll see a button to book our kickoff call.</p>' +
      signoff_());
    MailApp.sendEmail({ to: d.to, subject: subject, body: text, htmlBody: html, name: 'Jnuru Goodwin' });
    props.setProperty(seen, new Date().toISOString());
    return { ok: true };
  } finally { lock.releaseLock(); }
}

// ---- email look: cream page, serif text, wordmark on top, Tambran mark by the sign-off ----
const MARK_URL = 'https://jnuru.studio/assets/email/tambran-mark.png';
let markUrl_ = MARK_URL;
function escH_(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function shell_(inner) {
  return '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#F4F0E6">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F0E6"><tr><td align="center" style="padding:36px 16px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;font-family:Georgia,\'Times New Roman\',serif;color:#2A2A28;font-size:16px;line-height:1.6">' +
    '<tr><td style="padding:0 4px 28px;font-size:19px;letter-spacing:-.2px">jnuru<span style="color:#8A877F">.studio</span></td></tr>' +
    '<tr><td style="background:#FBF9F4;border:1px solid #E6E0D3;border-radius:16px;padding:34px 30px">' + inner + '</td></tr>' +
    '<tr><td style="padding:22px 4px 0;font-family:Helvetica,Arial,sans-serif;font-size:12px;color:#8A877F">Jnuru Studio &middot; Overland, St. Louis, MO &middot; <a href="https://jnuru.studio" style="color:#8A877F">jnuru.studio</a></td></tr>' +
    '</table></td></tr></table></body></html>';
}
function button_(href, label) {
  return '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 6px"><tr><td style="background:#1E1710;border-radius:999px">' +
    '<a href="' + escH_(href) + '" style="display:inline-block;padding:14px 28px;font-family:Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;color:#F4EEE3;text-decoration:none">' + escH_(label) + ' &rarr;</a></td></tr></table>';
}
function signoff_() {
  return '<table role="presentation" cellpadding="0" cellspacing="0"><tr>' +
    '<td style="padding-right:14px;vertical-align:middle"><img src="' + markUrl_ + '" width="40" height="35" alt="" style="display:block;border:0"></td>' +
    '<td style="vertical-align:middle;font-size:16px;line-height:1.4">Talk soon,<br>Jnuru</td></tr></table>';
}

// Run this from the editor to see the welcome email in your own inbox. Sends nothing to clients.
function previewWelcomeEmail() {
  markUrl_ = 'https://deploy-preview-9--jnuru-studio.netlify.app/assets/email/tambran-mark.png';
  const key = PropertiesService.getScriptProperties().getProperty('WELCOME_KEY');
  Logger.log(JSON.stringify(welcome_({ key: key, invoice: 'preview_' + Date.now(), to: Session.getEffectiveUser().getEmail(),
    first: 'Marcus', business: 'Hill Barbers (TEST)', link: 'https://jnuru.studio/onboarding/?b=Hill+Barbers+(TEST)&n=Marcus&s=website',
    assetsDue: 'Wednesday, Dec 23', wordsDue: 'Saturday, Dec 26' })));
}

function doGet() { return out_({ ok: true, ping: true }); }

// Folder lookups run one at a time so parallel uploads don't make duplicate folders
function folders_(name, slot) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const root = folder_(DriveApp.getRootFolder(), ROOT_NAME);
    const client = folder_(root, clean_(name) || 'Unknown client');
    return { client: client, sub: slot ? folder_(client, slot) : null };
  } finally { lock.releaseLock(); }
}

function folder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function clean_(s) { return String(s || '').replace(/[\\/:*?"<>|#]/g, '').trim().slice(0, 90); }

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
