const fs = require('fs');
const path = require('path');

const ARRAY_TABLES = [
  'users',
  'professions',
  'knowledge_points',
  'files',
  'favorites',
  'library_documents',
  'audit_logs',
];

const OBJECT_TABLES = [
  'sessions',
  'private_knowledge',
  'partner_state',
  'section_categories',
];

function jsonClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function safeParse(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function getString(value, fallback = '') {
  return String(value || fallback);
}

function getNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeDb(createDefaultDb, loaded = {}) {
  const defaults = createDefaultDb();
  const source = loaded && typeof loaded === 'object' ? loaded : {};
  return {
    ...defaults,
    ...source,
    users: Array.isArray(source.users) ? source.users : defaults.users,
    sessions: source.sessions && typeof source.sessions === 'object' && !Array.isArray(source.sessions) ? source.sessions : {},
    professions: Array.isArray(source.professions) ? source.professions : defaults.professions,
    knowledgePoints: Array.isArray(source.knowledgePoints) ? source.knowledgePoints : defaults.knowledgePoints,
    files: Array.isArray(source.files) ? source.files : defaults.files,
    sectionCategories: source.sectionCategories && typeof source.sectionCategories === 'object' && !Array.isArray(source.sectionCategories) ? source.sectionCategories : {},
    favorites: Array.isArray(source.favorites) ? source.favorites : [],
    libraryDocuments: Array.isArray(source.libraryDocuments) ? source.libraryDocuments : [],
    auditLogs: Array.isArray(source.auditLogs) ? source.auditLogs : [],
    privateKnowledge: source.privateKnowledge && typeof source.privateKnowledge === 'object' && !Array.isArray(source.privateKnowledge) ? source.privateKnowledge : {},
    partnerState: source.partnerState && typeof source.partnerState === 'object' && !Array.isArray(source.partnerState) ? source.partnerState : {},
  };
}

function createJsonStore({ dataDir, dbFile, createDefaultDb }) {
  function ensureDataDir() {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  return {
    info: {
      driver: 'json-file',
      label: path.relative(process.cwd(), dbFile) || dbFile,
      path: dbFile,
    },
    load() {
      ensureDataDir();
      if (!fs.existsSync(dbFile)) {
        const db = createDefaultDb();
        fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
        return db;
      }
      try {
        return normalizeDb(createDefaultDb, JSON.parse(fs.readFileSync(dbFile, 'utf8')));
      } catch {
        const backup = `${dbFile}.${Date.now()}.broken`;
        fs.copyFileSync(dbFile, backup);
        const db = createDefaultDb();
        fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
        return db;
      }
    },
    save(db) {
      ensureDataDir();
      fs.writeFileSync(dbFile, JSON.stringify(normalizeDb(createDefaultDb, db), null, 2));
    },
  };
}

function loadSqliteBinding() {
  try {
    return require('node:sqlite');
  } catch {
    return null;
  }
}

function createSqliteStore({ dataDir, dbFile, sqliteFile, createDefaultDb }) {
  const sqliteBinding = loadSqliteBinding();
  if (!sqliteBinding?.DatabaseSync) {
    console.warn('[state-store] node:sqlite is unavailable; falling back to JSON storage.');
    return createJsonStore({ dataDir, dbFile, createDefaultDb });
  }

  fs.mkdirSync(dataDir, { recursive: true });
  const { DatabaseSync } = sqliteBinding;
  const sqlite = new DatabaseSync(sqliteFile);

  sqlite.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = OFF;

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      name TEXT,
      department TEXT,
      section TEXT,
      is_admin INTEGER,
      created_at TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT,
      created_at TEXT,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS professions (
      id TEXT PRIMARY KEY,
      name TEXT,
      sections_json TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS knowledge_points (
      id TEXT PRIMARY KEY,
      name TEXT,
      profession TEXT,
      department TEXT,
      section TEXT,
      category TEXT,
      created_at TEXT,
      updated_at TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      knowledge_point_id TEXT,
      name TEXT,
      mime_type TEXT,
      extension TEXT,
      size INTEGER,
      path TEXT,
      created_at TEXT,
      updated_at TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      type TEXT,
      item_id TEXT,
      created_at TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS library_documents (
      id TEXT PRIMARY KEY,
      title TEXT,
      owner TEXT,
      created_at TEXT,
      updated_at TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      action TEXT,
      entity_type TEXT,
      entity_id TEXT,
      entity_name TEXT,
      user_id TEXT,
      user_name TEXT,
      department TEXT,
      section TEXT,
      created_at TEXT,
      position INTEGER NOT NULL DEFAULT 0,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS private_knowledge (
      user_id TEXT PRIMARY KEY,
      updated_at TEXT,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS partner_state (
      user_id TEXT PRIMARY KEY,
      updated_at TEXT,
      payload_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS section_categories (
      id TEXT PRIMARY KEY,
      profession TEXT,
      section TEXT,
      updated_at TEXT,
      payload_json TEXT NOT NULL
    );
  `);

  const getMeta = sqlite.prepare('SELECT value FROM app_meta WHERE key = ?');
  const setMeta = sqlite.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)');

  function readArray(tableName) {
    return sqlite
      .prepare(`SELECT payload_json FROM ${tableName} ORDER BY position ASC`)
      .all()
      .map((row) => safeParse(row.payload_json, null))
      .filter(Boolean);
  }

  function readObject(tableName, keyColumn, fallbackFactory) {
    const record = {};
    sqlite.prepare(`SELECT ${keyColumn} AS record_key, payload_json FROM ${tableName}`).all().forEach((row) => {
      record[row.record_key] = safeParse(row.payload_json, fallbackFactory(row.record_key));
    });
    return record;
  }

  function loadFromSqlite() {
    return normalizeDb(createDefaultDb, {
      users: readArray('users'),
      sessions: readObject('sessions', 'token', (token) => ({ userId: '', token })),
      professions: readArray('professions'),
      knowledgePoints: readArray('knowledge_points'),
      files: readArray('files'),
      favorites: readArray('favorites'),
      libraryDocuments: readArray('library_documents'),
      auditLogs: readArray('audit_logs'),
      privateKnowledge: readObject('private_knowledge', 'user_id', () => ({})),
      partnerState: readObject('partner_state', 'user_id', () => ({})),
      sectionCategories: readObject('section_categories', 'id', () => ({})),
    });
  }

  function runInTransaction(callback) {
    sqlite.exec('BEGIN IMMEDIATE TRANSACTION');
    try {
      callback();
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  function saveToSqlite(db) {
    const normalized = normalizeDb(createDefaultDb, db);
    const insertUser = sqlite.prepare(`
      INSERT INTO users (id, email, name, department, section, is_admin, created_at, position, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSession = sqlite.prepare(`
      INSERT INTO sessions (token, user_id, created_at, payload_json)
      VALUES (?, ?, ?, ?)
    `);
    const insertProfession = sqlite.prepare(`
      INSERT INTO professions (id, name, sections_json, position, payload_json)
      VALUES (?, ?, ?, ?, ?)
    `);
    const insertPoint = sqlite.prepare(`
      INSERT INTO knowledge_points (id, name, profession, department, section, category, created_at, updated_at, position, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertFile = sqlite.prepare(`
      INSERT INTO files (id, knowledge_point_id, name, mime_type, extension, size, path, created_at, updated_at, position, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertFavorite = sqlite.prepare(`
      INSERT INTO favorites (id, user_id, type, item_id, created_at, position, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertLibraryDocument = sqlite.prepare(`
      INSERT INTO library_documents (id, title, owner, created_at, updated_at, position, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertAuditLog = sqlite.prepare(`
      INSERT INTO audit_logs (id, action, entity_type, entity_id, entity_name, user_id, user_name, department, section, created_at, position, payload_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertPrivateKnowledge = sqlite.prepare(`
      INSERT INTO private_knowledge (user_id, updated_at, payload_json)
      VALUES (?, ?, ?)
    `);
    const insertPartnerState = sqlite.prepare(`
      INSERT INTO partner_state (user_id, updated_at, payload_json)
      VALUES (?, ?, ?)
    `);
    const insertSectionCategory = sqlite.prepare(`
      INSERT INTO section_categories (id, profession, section, updated_at, payload_json)
      VALUES (?, ?, ?, ?, ?)
    `);

    runInTransaction(() => {
      [...ARRAY_TABLES, ...OBJECT_TABLES].forEach((tableName) => sqlite.exec(`DELETE FROM ${tableName}`));

      normalized.users.forEach((user, index) => {
        insertUser.run(
          getString(user.id, `user_${index}`),
          user.email || null,
          user.name || null,
          user.department || null,
          user.section || null,
          user.isAdmin ? 1 : 0,
          user.createdAt || null,
          index,
          JSON.stringify(user),
        );
      });

      Object.entries(normalized.sessions).forEach(([token, session]) => {
        insertSession.run(
          token,
          session?.userId || null,
          session?.createdAt || null,
          JSON.stringify(session || {}),
        );
      });

      normalized.professions.forEach((profession, index) => {
        insertProfession.run(
          getString(profession.id || profession.name, `profession_${index}`),
          profession.name || null,
          JSON.stringify(profession.sections || []),
          index,
          JSON.stringify(profession),
        );
      });

      normalized.knowledgePoints.forEach((point, index) => {
        insertPoint.run(
          getString(point.id, `kp_${index}`),
          point.name || null,
          point.profession || null,
          point.department || null,
          point.section || null,
          point.category || null,
          point.createdAt || null,
          point.updatedAt || null,
          index,
          JSON.stringify(point),
        );
      });

      normalized.files.forEach((file, index) => {
        insertFile.run(
          getString(file.id, `file_${index}`),
          file.knowledgePointId || null,
          file.name || file.originalName || null,
          file.mimeType || null,
          file.extension || null,
          getNumber(file.size),
          file.path || file.uri || null,
          file.createdAt || null,
          file.updatedAt || null,
          index,
          JSON.stringify(file),
        );
      });

      normalized.favorites.forEach((favorite, index) => {
        const id = favorite.id || `${favorite.userId || 'user'}:${favorite.type || 'item'}:${favorite.itemId || index}`;
        insertFavorite.run(
          id,
          favorite.userId || null,
          favorite.type || null,
          favorite.itemId || null,
          favorite.createdAt || null,
          index,
          JSON.stringify({ ...favorite, id }),
        );
      });

      normalized.libraryDocuments.forEach((document, index) => {
        insertLibraryDocument.run(
          getString(document.id, `doc_${index}`),
          document.title || document.name || null,
          document.owner || document.ownerName || document.source || null,
          document.createdAt || null,
          document.updatedAt || null,
          index,
          JSON.stringify(document),
        );
      });

      normalized.auditLogs.forEach((log, index) => {
        insertAuditLog.run(
          getString(log.id, `audit_${index}`),
          log.action || null,
          log.entityType || null,
          log.entityId || null,
          log.entityName || null,
          log.userId || null,
          log.userName || null,
          log.department || null,
          log.section || null,
          log.createdAt || null,
          index,
          JSON.stringify(log),
        );
      });

      Object.entries(normalized.privateKnowledge).forEach(([userId, record]) => {
        insertPrivateKnowledge.run(userId, record?.updatedAt || null, JSON.stringify(record || {}));
      });

      Object.entries(normalized.partnerState).forEach(([userId, record]) => {
        insertPartnerState.run(userId, record?.updatedAt || null, JSON.stringify(record || {}));
      });

      Object.entries(normalized.sectionCategories).forEach(([id, record]) => {
        insertSectionCategory.run(id, record?.profession || null, record?.section || null, record?.updatedAt || null, JSON.stringify(record || {}));
      });

      setMeta.run('schema_version', '1');
      setMeta.run('initialized', new Date().toISOString());
    });
  }

  return {
    info: {
      driver: 'sqlite',
      label: path.relative(process.cwd(), sqliteFile) || sqliteFile,
      path: sqliteFile,
    },
    load() {
      if (!getMeta.get('initialized')) {
        const fromJson = fs.existsSync(dbFile) ? safeParse(fs.readFileSync(dbFile, 'utf8'), null) : null;
        const initialDb = normalizeDb(createDefaultDb, fromJson || createDefaultDb());
        saveToSqlite(initialDb);
        return initialDb;
      }
      return loadFromSqlite();
    },
    save(db) {
      saveToSqlite(db);
    },
  };
}

function createStateStore(options) {
  const requestedStore = String(process.env.API_STORE || process.env.API_DATABASE || 'json').toLowerCase();
  if (requestedStore === 'sqlite') return createSqliteStore(options);
  return createJsonStore(options);
}

module.exports = {
  createStateStore,
};
