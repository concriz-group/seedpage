'use strict';

const { Readable } = require('stream');

/**
 * Drive adapter contract. The rest of the processor depends on this contract,
 * never on googleapis, so it stays testable without credentials.
 *
 *   listFolder(folderId) -> [{ id, name, mimeType, modifiedTime, md5Checksum }]
 *   getDoc(fileId)       -> documents.get JSON
 *   getSheet(fileId)     -> { tabName: [[row], [row]] }
 *   getFileBytes(fileId) -> Buffer
 *   getFileMeta(fileId)  -> { id, name, mimeType, modifiedTime, md5Checksum? }
 *   startChangeToken()   -> token: where the change list starts now
 *   listChanges(token)   -> { changes: [{ fileId, parents }], next: token }
 *   getImageBytes(url)?  -> Buffer of a Doc's image (its addresses open only for the account that read it)
 *
 * Drives that write (the person's sign-in, the fake) also answer:
 *   updateDoc(id, requests)                      -> Docs API batchUpdate
 *   setSheetTabs(id, { tab: rows }, { replaceFirst }) -> each tab's rows from A1
 *   createFile({ folder, path, name, kind })     -> { id } of a new Doc or Sheet
 *   createFolder({ folder, path, name })         -> { id } of a folder (made once, found after)
 *   uploadFile({ folder, path, name, mimeType, bytes }) -> { id } of a new file
 *   copyFile(id, folder, path, name?)            -> { id } of a copy in a folder of the site (asked again: the same one)
 *   moveFile(id, { folder, path, name })         -> renamed or moved
 *   trashFile(id)
 */

const MIME = {
  FOLDER: 'application/vnd.google-apps.folder',
  DOC: 'application/vnd.google-apps.document',
  SHEET: 'application/vnd.google-apps.spreadsheet',
};

const EXISTS = 'exists';
const RATE_LIMIT_REASONS = ['rateLimitExceeded', 'userRateLimitExceeded'];
// quick at first; then long enough to outlast a per-minute quota (Sheets: 60 reads a minute per person)
const RETRY_WAITS_MS = [500, 1000, 2000, 4000, 10000, 20000, 30000, 60000];

function isRateLimited(err) {
  const status = err.response?.status ?? err.code;
  const reason = err.response?.data?.error?.errors?.[0]?.reason ?? err.errors?.[0]?.reason;
  return status === 429 || (status === 403 && RATE_LIMIT_REASONS.includes(reason));
}

/** Google asks callers to back off and retry when they go too fast. */
async function retrying(call, sleep, onWait) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await call();
    } catch (err) {
      if (attempt >= RETRY_WAITS_MS.length || !isRateLimited(err)) throw err;
      onWait({ ms: RETRY_WAITS_MS[attempt] });
      await sleep(RETRY_WAITS_MS[attempt]);
    }
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Expects already authenticated googleapis clients; `auth`, their client, fetches a Doc's images as the reader.
 * onWait({ ms }) hears each wait Google asked for, so a long quiet pause can be explained.
 */
function createGoogleDrive({ drive, docs, sheets, auth = null, sleep = wait, onWait = () => {} }) {
  let slowdowns = 0;
  const call = (fn) => retrying(fn, sleep, (w) => {
    slowdowns += 1;
    onWait(w);
  });
  const quote = (name) => String(name).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  // a file or folder of that name in a folder, or null
  const named = async (parent, name, folderOnly = false) => {
    const q = `'${parent}' in parents and name = '${quote(name)}' and trashed = false${folderOnly ? ` and mimeType = '${MIME.FOLDER}'` : ''}`;
    const res = await call(() => drive.files.list({ q, fields: 'files(id, name)', pageSize: 1, supportsAllDrives: true, includeItemsFromAllDrives: true }));
    return (res.data.files || [])[0] || null;
  };
  // the folder at a path under another, its missing folders made
  const folderAt = async (folder, path = []) => {
    let current = folder;
    for (const name of path) {
      const found = await named(current, name, true);
      current = found ? found.id : (await call(() => drive.files.create({ requestBody: { name, mimeType: MIME.FOLDER, parents: [current] }, fields: 'id', supportsAllDrives: true }))).data.id;
    }
    return current;
  };
  return {
    slowdowns: () => slowdowns,
    async listFolder(folderId) {
      const files = [];
      let pageToken = null;
      do {
        const res = await call(() => drive.files.list({
          q: `'${folderId}' in parents and trashed = false`,
          fields: 'nextPageToken, files(id, name, mimeType, modifiedTime, md5Checksum)',
          pageSize: 200,
          pageToken,
          supportsAllDrives: true,
          includeItemsFromAllDrives: true,
        }));
        files.push(...(res.data.files || []));
        pageToken = res.data.nextPageToken || null;
      } while (pageToken);
      return files;
    },

    async getDoc(fileId) {
      // every tab: a page may keep its metadata in a "metadata" tab
      const res = await call(() => docs.documents.get({ documentId: fileId, includeTabsContent: true }));
      return res.data;
    },

    async getFileBytes(fileId) {
      const res = await call(() =>
        drive.files.get({ fileId, alt: 'media', supportsAllDrives: true }, { responseType: 'arraybuffer' })
      );
      return Buffer.from(res.data);
    },

    // a Doc's image addresses open only for whoever reads the Doc
    ...(auth ? { getImageBytes: async (url) => Buffer.from((await call(() => auth.request({ url, responseType: 'arraybuffer' }))).data) } : {}),

    async getFileMeta(fileId) {
      const res = await call(() =>
        drive.files.get({
          fileId,
          fields: 'id, name, mimeType, modifiedTime, md5Checksum',
          supportsAllDrives: true,
        })
      );
      return res.data;
    },

    async startChangeToken() {
      const res = await call(() => drive.changes.getStartPageToken({ supportsAllDrives: true }));
      return res.data.startPageToken;
    },

    async listChanges(token) {
      const changes = [];
      let pageToken = token;
      for (;;) {
        const res = await call(() =>
          drive.changes.list({
            pageToken,
            fields: 'nextPageToken, newStartPageToken, changes(fileId, file(parents))',
            pageSize: 1000,
            supportsAllDrives: true,
            includeItemsFromAllDrives: true,
          })
        );
        changes.push(...(res.data.changes || []).map((c) => ({ fileId: c.fileId, parents: c.file?.parents || [] })));
        if (!res.data.nextPageToken) return { changes, next: res.data.newStartPageToken };
        pageToken = res.data.nextPageToken;
      }
    },

    // writes, as the person signed in: what Drive lets them change
    async updateDoc(id, requests) {
      if (!requests.length) return {};
      return (await call(() => docs.documents.batchUpdate({ documentId: id, requestBody: { requests } }))).data;
    },

    async createFile({ folder, path = [], name, kind }) {
      const parent = await folderAt(folder, path);
      if (await named(parent, name)) throw Object.assign(new Error(`${name} exists`), { code: EXISTS });
      const res = await call(() => drive.files.create({ requestBody: { name, mimeType: kind === 'sheet' ? MIME.SHEET : MIME.DOC, parents: [parent] }, fields: 'id', supportsAllDrives: true }));
      return { id: res.data.id };
    },

    // a copy asked again (a retry, a second click) is the one already made
    async copyFile(fileId, folder, path = [], name = null) {
      const parent = await folderAt(folder, path);
      const copyName = name || (await call(() => drive.files.get({ fileId, fields: 'name', supportsAllDrives: true }))).data.name;
      const made = await named(parent, copyName);
      if (made) return { id: made.id };
      const res = await call(() => drive.files.copy({ fileId, requestBody: { name: copyName, parents: [parent] }, fields: 'id', supportsAllDrives: true }));
      return { id: res.data.id };
    },

    async moveFile(fileId, { folder = null, path = [], name = null } = {}) {
      const requestBody = name ? { name } : {};
      if (!folder) return call(() => drive.files.update({ fileId, requestBody, supportsAllDrives: true }));
      const parent = await folderAt(folder, path);
      const { parents = [] } = (await call(() => drive.files.get({ fileId, fields: 'parents', supportsAllDrives: true }))).data;
      return call(() => drive.files.update({ fileId, addParents: parent, removeParents: parents.join(',') || undefined, requestBody, supportsAllDrives: true }));
    },

    // to the trash, where its owner can still bring it back
    async trashFile(fileId) {
      return call(() => drive.files.update({ fileId, requestBody: { trashed: true }, supportsAllDrives: true }));
    },

    // out of the trash, where it was
    async untrashFile(fileId) {
      return call(() => drive.files.update({ fileId, requestBody: { trashed: false }, supportsAllDrives: true }));
    },

    // gone for good, with all it holds: no trash to bring it back from
    async deleteFile(fileId) {
      return call(() => drive.files.delete({ fileId, supportsAllDrives: true }));
    },

    async createFolder({ folder, path = [], name }) {
      return { id: await folderAt(folder, [...path, name]) };
    },

    async uploadFile({ folder, path = [], name, mimeType, bytes }) {
      const parent = await folderAt(folder, path);
      if (await named(parent, name)) throw Object.assign(new Error(`${name} exists`), { code: EXISTS });
      const res = await call(() => drive.files.create({ requestBody: { name, parents: [parent] }, media: { mimeType, body: Readable.from([Buffer.from(bytes)]) }, fields: 'id', supportsAllDrives: true }));
      return { id: res.data.id };
    },

    async setText(fileId, text) {
      return call(() => drive.files.update({ fileId, media: { mimeType: 'application/json', body: Readable.from([Buffer.from(String(text))]) }, supportsAllDrives: true }));
    },

    // each tab's rows from A1: missing tabs added, a new Sheet's own first tab dropped, values cleared then written
    async setSheetTabs(id, tabs, { replaceFirst = false } = {}) {
      const present = (await call(() => sheets.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties' }))).data.sheets || [];
      const titles = present.map((sh) => sh.properties.title);
      const wanted = Object.keys(tabs);
      const requests = wanted.filter((t) => !titles.includes(t)).map((t) => ({ addSheet: { properties: { title: t } } }));
      if (replaceFirst && present.length === 1 && !wanted.includes(titles[0])) requests.push({ deleteSheet: { sheetId: present[0].properties.sheetId } });
      if (requests.length) await call(() => sheets.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests } }));
      await call(() => sheets.spreadsheets.values.batchClear({ spreadsheetId: id, requestBody: { ranges: wanted.map((t) => `'${t}'`) } }));
      await call(() => sheets.spreadsheets.values.batchUpdate({ spreadsheetId: id, requestBody: { valueInputOption: 'RAW', data: wanted.map((t) => ({ range: `'${t}'!A1`, values: tabs[t] })) } }));
      return {};
    },

    async setSheetValues(id, values, tab = null) {
      const title = tab || (await call(() => sheets.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties.title' }))).data.sheets[0].properties.title;
      return call(() => sheets.spreadsheets.values.update({ spreadsheetId: id, range: `'${title}'!A1`, valueInputOption: 'RAW', requestBody: { values } }));
    },

    // a key of the site tab (`key | value`): its row updated, or a row added
    async setSiteValue(id, key, value) {
      const rows = (await call(() => sheets.spreadsheets.values.get({ spreadsheetId: id, range: "'site'!A:B" }))).data.values || [];
      const at = rows.map((row) => String(row[0] || '').trim().toLowerCase()).indexOf(key);
      if (at >= 0) return call(() => sheets.spreadsheets.values.update({ spreadsheetId: id, range: `'site'!B${at + 1}`, valueInputOption: 'RAW', requestBody: { values: [[value]] } }));
      return call(() => sheets.spreadsheets.values.append({ spreadsheetId: id, range: "'site'!A1", valueInputOption: 'RAW', requestBody: { values: [[key, value]] } }));
    },

    async getSheet(fileId) {
      const meta = await call(() => sheets.spreadsheets.get({ spreadsheetId: fileId }));
      const titles = (meta.data.sheets || []).map((s) => s.properties.title);
      const res = await call(() => sheets.spreadsheets.values.batchGet({ spreadsheetId: fileId, ranges: titles }));
      const out = {};
      (res.data.valueRanges || []).forEach((vr, i) => {
        out[titles[i]] = vr.values || [];
      });
      return out;
    },
  };
}

/**
 * In-memory Drive for tests, built from a literal tree:
 *
 *   createFakeDrive({
 *     root: 'ROOT',
 *     files: {
 *       ROOT: [{ id: 'PAGES', name: 'pages', mimeType: MIME.FOLDER }],
 *       PAGES: [{ id: 'P1', name: 'index', mimeType: MIME.DOC }],
 *     },
 *     docs: { P1: <json> },
 *     sheets: { CFG: { site: [[...]] } },
 *   })
 */
function withDriveFields(f) {
  const native = String(f.mimeType || '').startsWith('application/vnd.google-apps');
  return {
    modifiedTime: '2026-09-14T10:00:00.000Z',
    // Native Docs/Sheets have no md5Checksum in the Drive API; only binaries do.
    // The fake must mirror that, or change detection passes here and fails in production.
    ...(native ? {} : { md5Checksum: `md5-${f.id}` }),
    ...f,
  };
}

// documents.get with includeTabsContent: the content of each tab, none at the top
function asTabs(doc) {
  if (doc.tabs) return doc;
  const { body, inlineObjects, namedRanges, ...rest } = doc;
  return { ...rest, tabs: [{ tabProperties: { tabId: 't.0', index: 0 }, documentTab: { body, inlineObjects, namedRanges } }] };
}

// a Doc as documents.get answered it (in tabs), kept as its first tab, the way batchUpdate edits it
function fromTabs(doc) {
  if (!doc.tabs) return doc;
  const { tabs, ...rest } = doc;
  return { ...rest, ...(tabs[0]?.documentTab || {}) };
}

function createFakeDrive({ files = {}, docs: given = {}, sheets = {}, bytes = {}, changes = [] } = {}) {
  const docs = Object.fromEntries(Object.entries(given).map(([id, doc]) => [id, fromTabs(doc)]));
  const calls = { listFolder: 0, getDoc: 0, getSheet: 0 };
  // what is in the trash, and the folder it came from
  const trashed = new Map();
  let made = 0;
  const now = () => new Date(Date.parse('2026-10-01T00:00:00.000Z') + (made += 1) * 1000).toISOString();
  const entryOf = (id) => Object.values(files).flat().find((f) => f.id === id);
  // an edit is reported by Drive as a newer modifiedTime and a change
  const touch = (id) => {
    const entry = entryOf(id);
    if (entry) entry.modifiedTime = now();
    changes.push({ fileId: id, parents: [] });
  };
  const folderAt = (folder, path = []) => {
    let current = folder;
    for (const name of path) {
      const found = (files[current] || []).find((f) => f.name === name && f.mimeType === MIME.FOLDER);
      const id = found ? found.id : `FAKE_FOLDER_${(made += 1)}`;
      if (!found) {
        files[current] = [...(files[current] || []), { id, name, mimeType: MIME.FOLDER }];
        files[id] = [];
      }
      current = id;
    }
    return current;
  };

  return {
    calls,
    async listFolder(folderId) {
      calls.listFolder += 1;
      return (files[folderId] || []).map(withDriveFields);
    },
    async getFileMeta(fileId) {
      const file = Object.values(files).flat().find((f) => f.id === fileId);
      if (!file) throw new Error(`file not found: ${fileId}`);
      return withDriveFields(file);
    },
    async getDoc(fileId) {
      calls.getDoc += 1;
      if (!docs[fileId]) throw new Error(`doc not found: ${fileId}`);
      return asTabs(structuredClone(docs[fileId]));
    },
    async getFileBytes(fileId) {
      calls.getFileBytes = (calls.getFileBytes || 0) + 1;
      if (!bytes[fileId]) throw new Error(`binary not found: ${fileId}`);
      return bytes[fileId];
    },

    // Drive's change list as a log: the token is a position in it.
    async startChangeToken() {
      return String(changes.length);
    },
    async listChanges(token) {
      return { changes: changes.slice(Number(token)), next: String(changes.length) };
    },

    async getSheet(fileId) {
      calls.getSheet += 1;
      if (!sheets[fileId]) throw new Error(`sheet not found: ${fileId}`);
      return sheets[fileId];
    },

    async updateDoc(fileId, requests) {
      if (!docs[fileId]) throw new Error(`doc not found: ${fileId}`);
      docs[fileId] = require('./docs-fake').batchUpdate(docs[fileId], requests);
      touch(fileId);
      return { replies: [] };
    },
    // a JSON file's content replaced, as Drive's files.update does
    async setText(fileId, text) {
      if (!bytes[fileId]) throw new Error(`binary not found: ${fileId}`);
      bytes[fileId] = Buffer.from(String(text));
      touch(fileId);
    },
    async setSheetTabs(fileId, tabs, { replaceFirst = false } = {}) {
      if (!sheets[fileId]) throw new Error(`sheet not found: ${fileId}`);
      const keep = replaceFirst && Object.keys(sheets[fileId]).length === 1 && !(Object.keys(sheets[fileId])[0] in tabs) ? {} : sheets[fileId];
      sheets[fileId] = { ...keep, ...JSON.parse(JSON.stringify(tabs)) };
      touch(fileId);
    },
    async createFile({ folder, path = [], name, kind }) {
      const parent = folderAt(folder, path);
      // as Drive writes answer: a file of that name is already there
      if ((files[parent] || []).some((f) => f.name === name)) throw Object.assign(new Error(EXISTS), { code: EXISTS });
      const id = `FAKE_${kind.toUpperCase()}_${(made += 1)}`;
      files[parent].push({ id, name, mimeType: kind === 'sheet' ? MIME.SHEET : MIME.DOC, modifiedTime: now() });
      if (kind === 'sheet') sheets[id] = { Sheet1: [] };
      else docs[id] = require('./docs-fake').batchUpdate({ documentId: id, title: name, body: { content: [{ paragraph: { elements: [{ textRun: { content: '\n', textStyle: {} } }], paragraphStyle: { namedStyleType: 'NORMAL_TEXT' } } }] } }, []);
      changes.push({ fileId: id, parents: [parent] });
      return { id };
    },
    async copyFile(fileId, folder, path = [], name = null) {
      const source = entryOf(fileId);
      if (!source) throw new Error(`file not found: ${fileId}`);
      const parent = folderAt(folder, path);
      const named = name || source.name;
      const already = files[parent].find((f) => f.name === named);
      if (already) return { id: already.id };
      const id = `FAKE_COPY_${(made += 1)}`;
      files[parent].push({ ...source, id, name: named, modifiedTime: now() });
      if (docs[fileId]) docs[id] = { ...structuredClone(docs[fileId]), documentId: id };
      if (sheets[fileId]) sheets[id] = structuredClone(sheets[fileId]);
      if (bytes[fileId]) bytes[id] = bytes[fileId];
      changes.push({ fileId: id, parents: [parent] });
      return { id };
    },
    async moveFile(fileId, { folder = null, path = [], name = null } = {}) {
      const parent = Object.keys(files).find((k) => files[k].some((f) => f.id === fileId));
      if (!parent) throw new Error(`file not found: ${fileId}`);
      const entry = files[parent].find((f) => f.id === fileId);
      if (folder) {
        files[parent] = files[parent].filter((f) => f.id !== fileId);
        files[folderAt(folder, path)].push(entry);
      }
      if (name) entry.name = name;
      touch(fileId);
    },
    async createFolder({ folder, path = [], name }) {
      const id = folderAt(folder, [...path, name]);
      changes.push({ fileId: id, parents: [folderAt(folder, path)] });
      return { id };
    },
    async uploadFile({ folder, path = [], name, mimeType, bytes: data }) {
      const parent = folderAt(folder, path);
      if (files[parent].some((f) => f.name === name)) throw Object.assign(new Error(`${name} exists`), { code: EXISTS });
      const id = `FAKE_UPLOAD_${(made += 1)}`;
      files[parent].push({ id, name, mimeType, md5Checksum: `md5-${id}`, modifiedTime: now() });
      bytes[id] = Buffer.from(data);
      changes.push({ fileId: id, parents: [parent] });
      return { id };
    },
    async trashFile(fileId) {
      for (const k of Object.keys(files)) {
        const found = files[k].find((f) => f.id === fileId);
        if (found) trashed.set(fileId, { folder: k, file: found });
        files[k] = files[k].filter((f) => f.id !== fileId);
      }
      changes.push({ fileId, parents: [] });
    },
    async untrashFile(fileId) {
      const kept = trashed.get(fileId);
      if (!kept) throw new Error(`not in the trash: ${fileId}`);
      files[kept.folder] = [...(files[kept.folder] || []), kept.file];
      trashed.delete(fileId);
      changes.push({ fileId, parents: [kept.folder] });
    },
    async deleteFile(fileId) {
      trashed.delete(fileId);
      for (const k of Object.keys(files)) files[k] = files[k].filter((f) => f.id !== fileId);
      delete files[fileId];
      changes.push({ fileId, parents: [] });
    },
  };
}

module.exports = { MIME, createGoogleDrive, createFakeDrive };
