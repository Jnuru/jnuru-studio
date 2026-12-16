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
 */

const ROOT_NAME = 'Jnuru Studio Onboarding';
const MAX_BYTES = 40 * 1024 * 1024; // 40 MB per file

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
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
