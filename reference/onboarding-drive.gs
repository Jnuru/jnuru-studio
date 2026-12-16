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
      MailApp.sendEmail({
        to: Session.getEffectiveUser().getEmail(),
        subject: 'Onboarding done: ' + clean_(d.client),
        body: String(d.text || '') + '\n\nFolder: ' + client.getUrl()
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
    const html = '<div style="font-family:Georgia,serif;color:#2A2A28;max-width:520px;line-height:1.6;font-size:16px">' +
      '<p>Hey ' + esc(name) + ',</p>' +
      '<p>Welcome to the shade. Your deposit came through, and I\'m excited to build this with you.</p>' +
      '<p>Here\'s your onboarding link. It takes about 15 minutes and saves as you go, so you can come back to it.</p>' +
      '<p style="margin:28px 0"><a href="' + esc(d.link) + '" style="background:#1E1710;color:#F4EEE3;text-decoration:none;padding:14px 26px;border-radius:999px;font-family:Helvetica,Arial,sans-serif;font-size:15px">Start onboarding &rarr;</a></p>' +
      '<p style="margin-bottom:4px"><b>Two dates to know</b></p>' +
      '<p style="margin-top:0">Logo and photos: ' + esc(d.assetsDue) + '<br>Words and answers: ' + esc(d.wordsDue) + '</p>' +
      '<p>These dates are firm. If something isn\'t in by then, I keep building with stand-ins so your launch stays on track, and you can swap in your own later.</p>' +
      '<p>Once you\'re done, you\'ll see a button to book our kickoff call.</p>' +
      '<p>Talk soon,<br>Jnuru<br><span style="color:#6B6A66">Jnuru Studio · <a href="https://jnuru.studio" style="color:#6B6A66">jnuru.studio</a></span></p></div>';
    MailApp.sendEmail({ to: d.to, subject: subject, body: text, htmlBody: html, name: 'Jnuru Goodwin' });
    props.setProperty(seen, new Date().toISOString());
    return { ok: true };
  } finally { lock.releaseLock(); }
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
