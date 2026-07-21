const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createStateStore } = require('./stateStore');

const PORT = Number(process.env.PORT || 3001);
const DATA_DIR = path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SQLITE_FILE = path.join(DATA_DIR, 'app.sqlite');

const nowIso = () => new Date().toISOString();
const jsonClone = (value) => JSON.parse(JSON.stringify(value));
const makeId = (prefix) => `${prefix}_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
const normalizeName = (value, fallback = '') => String(value || fallback).trim() || fallback;

const ALL_PERMISSIONS = [
  'folder:read',
  'folder:create',
  'folder:update',
  'folder:delete',
  'file:read',
  'file:create',
  'file:update',
  'file:delete',
];

const READONLY_PERMISSIONS = ['folder:read', 'file:read'];

const PROFESSIONS = [
  { id: 'profession-production', name: '生产技术', sections: ['采煤管理室', '开掘管理室', '洗选技术室', '技术管理室'] },
  { id: 'profession-safety', name: '安全监管', sections: ['通风管理室', '安全监察室', '应急管理室'] },
  { id: 'profession-geology', name: '地测防治水', sections: ['地质测量室', '防治水管理室'] },
  { id: 'profession-mechanical', name: '机电运输', sections: ['机电管理室', '运输管理室'] },
];

const seedFiles = [
  {
    id: 'file_seed_1',
    knowledgePointId: 'kp_seed_1',
    name: '工艺流程说明.pdf',
    originalName: '工艺流程说明.pdf',
    mimeType: 'application/pdf',
    extension: 'pdf',
    size: 3584000,
    content: Buffer.from('工艺流程说明 - 开发模拟文件').toString('base64'),
    createdAt: '2026-03-09T08:00:00.000Z',
    updatedAt: '2026-03-09T08:00:00.000Z',
    tags: ['工艺', '流程'],
    versions: [],
  },
  {
    id: 'file_seed_2',
    knowledgePointId: 'kp_seed_1',
    name: '流程优化建议.md',
    originalName: '流程优化建议.md',
    mimeType: 'text/markdown',
    extension: 'md',
    size: 900000,
    content: Buffer.from('# 流程优化建议\n\n开发模拟文件。').toString('base64'),
    createdAt: '2026-03-09T09:00:00.000Z',
    updatedAt: '2026-03-09T09:00:00.000Z',
    tags: ['优化', '建议'],
    versions: [],
  },
  {
    id: 'file_seed_3',
    knowledgePointId: 'kp_seed_2',
    name: '设备维护手册.pdf',
    originalName: '设备维护手册.pdf',
    mimeType: 'application/pdf',
    extension: 'pdf',
    size: 4200000,
    content: Buffer.from('设备维护手册 - 开发模拟文件').toString('base64'),
    createdAt: '2026-03-08T09:00:00.000Z',
    updatedAt: '2026-03-08T09:00:00.000Z',
    tags: ['设备', '维护'],
    versions: [],
  },
];

const seedKnowledgePoints = [
  {
    id: 'kp_seed_1',
    name: '工艺流程',
    description: '采煤管理室常用工艺流程资料。',
    category: '工艺',
    tags: ['流程', '操作标准'],
    icon: 'sitemap',
    color: '#2F855A',
    profession: '生产技术',
    department: '采煤管理室',
    section: '采煤管理室',
    fileIds: ['file_seed_1', 'file_seed_2'],
    createdAt: '2026-03-09T08:00:00.000Z',
    updatedAt: '2026-03-09T08:00:00.000Z',
  },
  {
    id: 'kp_seed_2',
    name: '设备维护',
    description: '设备日常维护和故障处理资料。',
    category: '设备',
    tags: ['维护', '故障'],
    icon: 'wrench',
    color: '#D97706',
    profession: '生产技术',
    department: '采煤管理室',
    section: '采煤管理室',
    fileIds: ['file_seed_3'],
    createdAt: '2026-03-08T09:00:00.000Z',
    updatedAt: '2026-03-08T09:00:00.000Z',
  },
  {
    id: 'kp_seed_3',
    name: '应急处理',
    description: '应急处理方案与现场处置资料。',
    category: '应急',
    tags: ['应急', '安全'],
    icon: 'alert-circle',
    color: '#DC2626',
    profession: '生产技术',
    department: '采煤管理室',
    section: '采煤管理室',
    fileIds: [],
    createdAt: '2026-03-07T09:00:00.000Z',
    updatedAt: '2026-03-07T09:00:00.000Z',
  },
];

const createDefaultDb = () => ({
  version: 2,
  createdAt: nowIso(),
  users: [
    {
      id: 'user_admin',
      name: '管理员',
      email: 'admin@example.com',
      password: 'admin123',
      department: '生产技术',
      section: '采煤管理室',
      isAdmin: true,
      permissionNames: ALL_PERMISSIONS,
      createdAt: nowIso(),
    },
    {
      id: 'user_readonly',
      name: '只读账号',
      email: 'readonly@example.com',
      password: 'readonly123',
      department: '生产技术',
      section: '采煤管理室',
      isAdmin: false,
      permissionNames: READONLY_PERMISSIONS,
      createdAt: nowIso(),
    },
  ],
  sessions: {},
  professions: PROFESSIONS,
  knowledgePoints: seedKnowledgePoints,
  files: seedFiles,
  sectionCategories: {},
  favorites: [],
  libraryDocuments: [],
  auditLogs: [],
  privateKnowledge: {},
  partnerState: {},
});

function ensureRuntimeDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

ensureRuntimeDirs();
const stateStore = createStateStore({
  dataDir: DATA_DIR,
  dbFile: DB_FILE,
  sqliteFile: SQLITE_FILE,
  createDefaultDb,
});
let db = stateStore.load();

function saveDb() {
  stateStore.save(db);
}

function publicUser(user) {
  if (!user) return null;
  const { password, ...safe } = user;
  return {
    ...safe,
    roles: safe.isAdmin
      ? [{ id: 'role_admin', name: '管理员', permissions: ALL_PERMISSIONS.map((name) => ({ name })) }]
      : [{ id: 'role_user', name: '科室用户', permissions: (safe.permissionNames || []).map((name) => ({ name })) }],
  };
}

const USER_PERMISSION_LABELS = {
  'folder:read': '查看文件夹',
  'folder:create': '新建文件夹',
  'folder:update': '编辑文件夹',
  'folder:delete': '删除文件夹',
  'file:read': '查看文件',
  'file:create': '上传文件',
  'file:update': '编辑文件',
  'file:delete': '删除文件',
};

function normalizePermissionNames(names = READONLY_PERMISSIONS) {
  const allowed = new Set(ALL_PERMISSIONS);
  return Array.from(new Set((Array.isArray(names) ? names : [])
    .filter((name) => allowed.has(name))));
}

function getActiveAdminCount() {
  return db.users.filter((user) => user.isAdmin && !user.disabledAt).length;
}

function issueToken(userId) {
  const token = crypto.randomBytes(24).toString('base64url');
  db.sessions[token] = { userId, createdAt: nowIso() };
  saveDb();
  return token;
}

function getUserFromRequest(req) {
  const header = req.headers.authorization || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  if (!token || !db.sessions[token]) return { user: null, token: null };
  const user = db.users.find((item) => item.id === db.sessions[token].userId);
  return { user, token };
}

function hasPermission(user, permission) {
  if (!user) return false;
  if (user.isAdmin) return true;
  return (user.permissionNames || []).includes(permission);
}

function requireAuth(req, res) {
  const { user, token } = getUserFromRequest(req);
  if (!user) {
    sendJson(res, 401, { message: '请先登录' });
    return null;
  }
  return { user, token };
}

function requirePermission(req, res, permission) {
  const session = requireAuth(req, res);
  if (!session) return null;
  if (!hasPermission(session.user, permission)) {
    sendJson(res, 403, { message: '当前账号没有该操作权限' });
    return null;
  }
  return session;
}

function requireAdmin(req, res) {
  const session = requireAuth(req, res);
  if (!session) return null;
  if (!session.user.isAdmin) {
    sendJson(res, 403, { message: '当前账号没有管理员权限' });
    return null;
  }
  return session;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  });
  res.end(JSON.stringify(data));
}

function sendEmpty(res, status = 204) {
  res.writeHead(status, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
  });
  res.end();
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJson(req) {
  const buffer = await readBody(req);
  if (!buffer.length) return {};
  return JSON.parse(buffer.toString('utf8'));
}

function parseQuery(url) {
  return Object.fromEntries(url.searchParams.entries());
}

function parseCsv(value) {
  if (Array.isArray(value)) return value;
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function fileExtension(fileName = '') {
  return String(fileName).toLowerCase().split('.').pop() || 'file';
}

function getFileBuffer(file) {
  if (file.path) {
    const absolutePath = path.join(UPLOAD_DIR, file.path);
    if (fs.existsSync(absolutePath)) return fs.readFileSync(absolutePath);
  }
  if (file.content) return Buffer.from(file.content, 'base64');
  return Buffer.from('');
}

function normalizeFile(file) {
  const { content, path: storedPath, versions, ...publicFile } = file;
  return {
    ...publicFile,
    id: String(file.id),
    name: file.name || file.originalName || '未命名文件',
    type: file.mimeType || file.extension || file.type || 'file',
    mimeType: file.mimeType || 'application/octet-stream',
    size: Number(file.size || 0),
    uploadDate: file.createdAt || file.updatedAt,
    date: file.createdAt || file.updatedAt,
    remote: true,
    isFavorited: false,
    versionCount: Array.isArray(versions) ? versions.length : 0,
  };
}

function normalizeKnowledgePoint(point, user) {
  const files = db.files
    .filter((file) => file.knowledgePointId === point.id)
    .map(normalizeFile)
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  return {
    ...point,
    id: String(point.id),
    profession: point.profession,
    department: point.department || point.section,
    section: point.section || point.department,
    fileCount: files.length,
    files,
    remote: true,
    isFavorited: Boolean(db.favorites.some((favorite) => (
      favorite.userId === user?.id &&
      favorite.type === 'knowledge_point' &&
      String(favorite.itemId) === String(point.id)
    ))),
  };
}

function sortItems(items, sortBy = 'updatedAt', sortOrder = 'desc') {
  const direction = sortOrder === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const av = a[sortBy] || '';
    const bv = b[sortBy] || '';
    if (sortBy === 'name' || sortBy === 'title') return String(av).localeCompare(String(bv), 'zh-Hans-CN') * direction;
    return (new Date(av).getTime() - new Date(bv).getTime()) * direction;
  });
}

function matchesSearch(item, query, extra = []) {
  if (!query) return true;
  const text = [
    item.name,
    item.title,
    item.description,
    item.summary,
    item.category,
    item.profession,
    item.department,
    item.section,
    item.originalName,
    ...(item.tags || []),
    ...extra,
  ].filter(Boolean).join(' ').toLowerCase();
  return text.includes(String(query).toLowerCase());
}

function contentDispositionName(name) {
  return encodeURIComponent(name || 'download').replace(/['()]/g, escape);
}

function parseMultipart(buffer, contentType = '') {
  const boundaryMatch = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!boundaryMatch) return { fields: {}, files: [] };
  const boundary = Buffer.from(`--${boundaryMatch[1] || boundaryMatch[2]}`);
  const parts = [];
  let cursor = buffer.indexOf(boundary);
  while (cursor >= 0) {
    cursor += boundary.length;
    if (buffer[cursor] === 45 && buffer[cursor + 1] === 45) break;
    if (buffer[cursor] === 13 && buffer[cursor + 1] === 10) cursor += 2;
    const next = buffer.indexOf(boundary, cursor);
    if (next < 0) break;
    let part = buffer.slice(cursor, next);
    if (part.length >= 2 && part[part.length - 2] === 13 && part[part.length - 1] === 10) {
      part = part.slice(0, -2);
    }
    parts.push(part);
    cursor = next;
  }

  const fields = {};
  const files = [];
  parts.forEach((part) => {
    const separator = Buffer.from('\r\n\r\n');
    const headerEnd = part.indexOf(separator);
    if (headerEnd < 0) return;
    const rawHeaders = part.slice(0, headerEnd).toString('utf8');
    const body = part.slice(headerEnd + separator.length);
    const disposition = rawHeaders.match(/content-disposition:\s*([^\r\n]+)/i)?.[1] || '';
    const name = disposition.match(/name="([^"]+)"/i)?.[1];
    if (!name) return;
    const filename = disposition.match(/filename="([^"]*)"/i)?.[1];
    const mimeType = rawHeaders.match(/content-type:\s*([^\r\n]+)/i)?.[1]?.trim() || 'application/octet-stream';
    if (filename) {
      files.push({ fieldName: name, filename, mimeType, buffer: body });
    } else {
      fields[name] = body.toString('utf8');
    }
  });
  return { fields, files };
}

function getPrivateRecord(userId) {
  if (!db.privateKnowledge[userId]) {
    db.privateKnowledge[userId] = {
      workspace: null,
      readingHistory: [],
      learningProgress: [],
      downloadHistory: [],
      activityHistory: [],
      agentInteractions: [],
      shareRequests: [],
      updatedAt: nowIso(),
    };
  }
  return db.privateKnowledge[userId];
}

function addActivity(userId, activity) {
  const record = getPrivateRecord(userId);
  record.activityHistory = [
    { id: makeId('activity'), createdAt: nowIso(), ...activity },
    ...(record.activityHistory || []),
  ].slice(0, 80);
}

function publicAuditLog(log) {
  return {
    ...log,
    metadata: log.metadata || {},
  };
}

function recordAudit(session, action, entityType, entity = {}, options = {}) {
  if (!session?.user) return null;
  const entityId = String(options.entityId ?? entity.id ?? '');
  const entityName = normalizeName(options.entityName ?? entity.name ?? entity.title ?? entity.originalName, entityId || '未命名对象');
  const log = {
    id: makeId('audit'),
    action,
    entityType,
    entityId,
    entityName,
    userId: session.user.id,
    userName: session.user.name,
    userEmail: session.user.email,
    department: entity.department || entity.profession || session.user.department || '',
    section: entity.section || entity.department || session.user.section || '',
    summary: options.summary || `${session.user.name || '用户'} ${action} ${entityName}`,
    metadata: options.metadata || {},
    createdAt: nowIso(),
  };
  db.auditLogs = [log, ...(db.auditLogs || [])].slice(0, 2000);
  return log;
}

function addFavorite(userId, type, itemId) {
  const existing = db.favorites.find((favorite) => (
    favorite.userId === userId &&
    favorite.type === type &&
    String(favorite.itemId) === String(itemId)
  ));
  if (existing) return existing;
  const favorite = { id: makeId('favorite'), userId, type, itemId: String(itemId), createdAt: nowIso() };
  db.favorites.unshift(favorite);
  return favorite;
}

function removeFavorite(userId, type, itemId) {
  const before = db.favorites.length;
  db.favorites = db.favorites.filter((favorite) => !(
    favorite.userId === userId &&
    favorite.type === type &&
    String(favorite.itemId) === String(itemId)
  ));
  return before !== db.favorites.length;
}

const emptyPartnerState = () => ({
  version: 6,
  selfPresence: 'available',
  users: [],
  conversations: [],
  messages: [],
  tasks: [],
  notifications: [],
});

function normalizePartnerState(state = {}) {
  return {
    ...emptyPartnerState(),
    ...(state || {}),
    users: Array.isArray(state?.users) ? state.users : [],
    conversations: Array.isArray(state?.conversations) ? state.conversations : [],
    messages: Array.isArray(state?.messages) ? state.messages : [],
    tasks: Array.isArray(state?.tasks) ? state.tasks : [],
    notifications: Array.isArray(state?.notifications) ? state.notifications : [],
  };
}

function getPartnerRecord(userId) {
  if (!db.partnerState[userId]) {
    db.partnerState[userId] = { state: null, updatedAt: null };
  }
  return db.partnerState[userId];
}

function getWritablePartnerState(userId) {
  const record = getPartnerRecord(userId);
  record.state = normalizePartnerState(record.state);
  return record.state;
}

function touchPartnerRecord(userId) {
  const record = getPartnerRecord(userId);
  record.updatedAt = nowIso();
  if (record.state) record.state.updatedAt = record.updatedAt;
  saveDb();
  return record;
}

function upsertById(items = [], item) {
  if (!item?.id) return items;
  const index = items.findIndex((current) => String(current.id) === String(item.id));
  if (index < 0) return [item, ...items];
  const next = [...items];
  next[index] = { ...next[index], ...item };
  return next;
}

function mergeMessages(existingMessages = [], incomingMessages = []) {
  return (Array.isArray(incomingMessages) ? incomingMessages : []).reduce((messages, message) => (
    message?.id ? upsertById(messages, message) : messages
  ), existingMessages);
}

function getPartnerResponse(record) {
  return {
    state: record.state || null,
    exists: Boolean(record.state),
    updatedAt: record.updatedAt || null,
    clientUpdatedAt: record.state?.clientUpdatedAt || record.state?.updatedAt || null,
  };
}

function favoriteToResponse(favorite) {
  if (favorite.type === 'knowledge_point') {
    const point = db.knowledgePoints.find((item) => String(item.id) === String(favorite.itemId));
    return point ? { ...favorite, knowledgePoint: normalizeKnowledgePoint(point) } : favorite;
  }
  if (favorite.type === 'file') {
    const file = db.files.find((item) => String(item.id) === String(favorite.itemId));
    if (!file) return favorite;
    const point = db.knowledgePoints.find((item) => String(item.id) === String(file.knowledgePointId));
    return {
      ...favorite,
      file: {
        ...normalizeFile(file),
        profession: point?.profession,
        department: point?.department || point?.section,
        section: point?.section || point?.department,
        category: point?.category,
        knowledgePoint: point ? normalizeKnowledgePoint(point) : undefined,
      },
    };
  }
  return favorite;
}

function updateKnowledgePointFileIds() {
  db.knowledgePoints = db.knowledgePoints.map((point) => ({
    ...point,
    fileIds: db.files
      .filter((file) => file.knowledgePointId === point.id)
      .map((file) => file.id),
  }));
}

function getSectionCategoryKey(profession, section) {
  return `${normalizeName(profession, '未分专业')}::${normalizeName(section, '未分科室')}`;
}

function normalizeSectionCategory(category, index = 0) {
  const name = normalizeName(category?.name || category?.category || category?.label, '未分类');
  return {
    name,
    label: normalizeName(category?.label || category?.displayName || category?.title || name, name),
    icon: category?.icon || 'folder-outline',
    color: category?.color || '#1F6F8B',
    system: Boolean(category?.system || name === '未分类'),
    order: Number.isFinite(Number(category?.order)) ? Number(category.order) : index,
  };
}

async function handleSectionCategories(req, res, url) {
  const session = requireAuth(req, res);
  if (!session) return undefined;

  if (req.method === 'GET') {
    const query = parseQuery(url);
    const profession = normalizeName(query.profession || query.professionId, session.user.department || '生产技术');
    const section = normalizeName(query.section || query.department || query.departmentId, session.user.section || '采煤管理室');
    const key = getSectionCategoryKey(profession, section);
    const record = db.sectionCategories[key] || {};
    return sendJson(res, 200, {
      profession,
      section,
      categories: Array.isArray(record.categories) ? record.categories : [],
      updatedAt: record.updatedAt || null,
    });
  }

  if (req.method === 'PUT' || req.method === 'PATCH') {
    if (!hasPermission(session.user, 'folder:update')) return sendJson(res, 403, { message: '当前账号没有管理分类权限' });
    const body = await readJson(req);
    const profession = normalizeName(body.profession || body.professionId, session.user.department || '生产技术');
    const section = normalizeName(body.section || body.department || body.departmentId, session.user.section || '采煤管理室');
    const categories = (Array.isArray(body.categories) ? body.categories : [])
      .map(normalizeSectionCategory)
      .filter((category) => category.name);
    if (!categories.some((category) => category.name === '未分类')) {
      categories.push(normalizeSectionCategory({ name: '未分类', label: '未分类', system: true }, categories.length));
    }
    const key = getSectionCategoryKey(profession, section);
    db.sectionCategories[key] = {
      profession,
      section,
      categories,
      updatedAt: nowIso(),
      updatedBy: session.user.id,
    };
    recordAudit(session, 'section_categories_updated', 'section_categories', db.sectionCategories[key], {
      entityId: key,
      entityName: `${profession} / ${section}`,
      summary: `更新「${profession} / ${section}」分类配置`,
      metadata: { categoryCount: categories.length },
    });
    saveDb();
    return sendJson(res, 200, db.sectionCategories[key]);
  }

  return sendJson(res, 404, { message: '分类配置接口不存在' });
}

async function handleAuth(req, res, url, parts) {
  if (req.method === 'POST' && parts[1] === 'login') {
    const body = await readJson(req);
    const user = db.users.find((item) => item.email === body.email && item.password === body.password);
    if (!user) return sendJson(res, 401, { message: '邮箱或密码错误' });
    if (user.disabledAt) return sendJson(res, 403, { message: '该账号已停用，请联系管理员' });
    return sendJson(res, 200, { token: issueToken(user.id), user: publicUser(user) });
  }

  if (req.method === 'POST' && parts[1] === 'register') {
    const body = await readJson(req);
    const email = normalizeName(body.email).toLowerCase();
    if (!email || !body.password) return sendJson(res, 400, { message: '邮箱和密码不能为空' });
    if (db.users.some((item) => item.email === email)) return sendJson(res, 409, { message: '该邮箱已注册' });
    const user = {
      id: makeId('user'),
      name: normalizeName(body.name, email.split('@')[0]),
      email,
      password: body.password,
      department: normalizeName(body.department, '生产技术'),
      section: normalizeName(body.section, '采煤管理室'),
      isAdmin: false,
      permissionNames: ALL_PERMISSIONS,
      createdAt: nowIso(),
    };
    db.users.push(user);
    saveDb();
    return sendJson(res, 201, { token: issueToken(user.id), user: publicUser(user) });
  }

  if (req.method === 'GET' && parts[1] === 'me') {
    const session = requireAuth(req, res);
    if (!session) return undefined;
    return sendJson(res, 200, { user: publicUser(session.user) });
  }

  if (req.method === 'POST' && parts[1] === 'logout') {
    const { token } = getUserFromRequest(req);
    if (token) {
      delete db.sessions[token];
      saveDb();
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { message: '认证接口不存在' });
}

async function handleUsers(req, res, url, parts) {
  const session = requireAdmin(req, res);
  if (!session) return undefined;

  if (req.method === 'GET' && parts[1] === 'permissions') {
    return sendJson(res, 200, {
      permissions: ALL_PERMISSIONS.map((name) => ({ name, label: USER_PERMISSION_LABELS[name] || name })),
      readonlyPermissions: READONLY_PERMISSIONS,
      allPermissions: ALL_PERMISSIONS,
    });
  }

  if (req.method === 'GET' && !parts[1]) {
    const query = parseQuery(url);
    const search = String(query.search || '').trim().toLowerCase();
    const limit = Math.min(Math.max(Number(query.limit || 100), 1), 300);
    let users = [...db.users];
    if (query.department) users = users.filter((user) => String(user.department) === String(query.department));
    if (query.section) users = users.filter((user) => String(user.section) === String(query.section));
    if (query.role === 'admin') users = users.filter((user) => user.isAdmin);
    if (query.role === 'member') users = users.filter((user) => !user.isAdmin);
    if (query.status === 'disabled') users = users.filter((user) => user.disabledAt);
    if (query.status === 'active') users = users.filter((user) => !user.disabledAt);
    if (search) {
      users = users.filter((user) => [
        user.name,
        user.email,
        user.department,
        user.section,
      ].filter(Boolean).join(' ').toLowerCase().includes(search));
    }
    users = sortItems(users, 'createdAt', 'desc').slice(0, limit);
    return sendJson(res, 200, { users: users.map(publicUser), total: users.length });
  }

  if (req.method === 'POST' && !parts[1]) {
    const body = await readJson(req);
    const email = normalizeName(body.email).toLowerCase();
    const password = String(body.password || '').trim();
    if (!email || !password) return sendJson(res, 400, { message: '邮箱和初始密码不能为空' });
    if (db.users.some((item) => String(item.email).toLowerCase() === email)) {
      return sendJson(res, 409, { message: '该邮箱已存在' });
    }
    const isAdmin = Boolean(body.isAdmin);
    const user = {
      id: makeId('user'),
      name: normalizeName(body.name, email.split('@')[0]),
      email,
      password,
      department: normalizeName(body.department, session.user.department || '生产技术'),
      section: normalizeName(body.section, session.user.section || '采煤管理室'),
      isAdmin,
      permissionNames: isAdmin ? ALL_PERMISSIONS : normalizePermissionNames(body.permissionNames || READONLY_PERMISSIONS),
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    db.users.push(user);
    recordAudit(session, 'user_created', 'user', user, {
      summary: `创建用户「${user.name}」`,
      metadata: { email: user.email, isAdmin: user.isAdmin, permissionNames: user.permissionNames },
    });
    saveDb();
    return sendJson(res, 201, { user: publicUser(user) });
  }

  const id = parts[1] ? decodeURIComponent(parts[1]) : null;
  const user = id ? db.users.find((item) => String(item.id) === String(id)) : null;
  if (!user) return sendJson(res, 404, { message: '用户不存在' });

  if (req.method === 'GET') return sendJson(res, 200, { user: publicUser(user) });

  if (req.method === 'PATCH' || req.method === 'PUT') {
    const body = await readJson(req);
    const nextEmail = body.email != null ? normalizeName(body.email).toLowerCase() : user.email;
    if (!nextEmail) return sendJson(res, 400, { message: '邮箱不能为空' });
    if (db.users.some((item) => item.id !== user.id && String(item.email).toLowerCase() === nextEmail)) {
      return sendJson(res, 409, { message: '该邮箱已存在' });
    }
    const nextIsAdmin = body.isAdmin != null ? Boolean(body.isAdmin) : Boolean(user.isAdmin);
    const nextDisabled = body.disabled === true ? true : body.disabled === false ? false : Boolean(user.disabledAt);
    if (user.id === session.user.id && nextDisabled) {
      return sendJson(res, 400, { message: '不能停用当前登录账号' });
    }
    if (user.isAdmin && !user.disabledAt && getActiveAdminCount() <= 1 && (!nextIsAdmin || nextDisabled)) {
      return sendJson(res, 400, { message: '至少需要保留一个可用管理员' });
    }
    Object.assign(user, {
      name: body.name != null ? normalizeName(body.name, user.name) : user.name,
      email: nextEmail,
      department: body.department != null ? normalizeName(body.department, user.department) : user.department,
      section: body.section != null ? normalizeName(body.section, user.section) : user.section,
      isAdmin: nextIsAdmin,
      permissionNames: nextIsAdmin ? ALL_PERMISSIONS : normalizePermissionNames(body.permissionNames || user.permissionNames || READONLY_PERMISSIONS),
      disabledAt: nextDisabled ? (user.disabledAt || nowIso()) : null,
      updatedAt: nowIso(),
    });
    if (body.password) user.password = String(body.password);
    if (user.disabledAt) {
      Object.entries(db.sessions).forEach(([token, record]) => {
        if (record?.userId === user.id) delete db.sessions[token];
      });
    }
    recordAudit(session, 'user_updated', 'user', user, {
      summary: `更新用户「${user.name}」`,
      metadata: { email: user.email, isAdmin: user.isAdmin, disabled: Boolean(user.disabledAt), fields: Object.keys(body || {}).filter((key) => key !== 'password') },
    });
    saveDb();
    return sendJson(res, 200, { user: publicUser(user) });
  }

  if (req.method === 'DELETE') {
    if (user.id === session.user.id) return sendJson(res, 400, { message: '不能删除当前登录账号' });
    if (user.isAdmin && !user.disabledAt && getActiveAdminCount() <= 1) {
      return sendJson(res, 400, { message: '至少需要保留一个可用管理员' });
    }
    db.users = db.users.filter((item) => item.id !== user.id);
    Object.entries(db.sessions).forEach(([token, record]) => {
      if (record?.userId === user.id) delete db.sessions[token];
    });
    recordAudit(session, 'user_deleted', 'user', user, {
      summary: `删除用户「${user.name}」`,
      metadata: { email: user.email },
    });
    saveDb();
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { message: '用户接口不存在' });
}

function handleDepartments(req, res, url, parts) {
  const session = requireAuth(req, res);
  if (!session) return undefined;
  if (req.method === 'GET' && parts[1] === 'professions') {
    return sendJson(res, 200, {
      professions: db.professions.map((profession) => ({
        id: profession.id,
        name: profession.name,
        subcategories: profession.sections,
      })),
    });
  }

  if (req.method === 'GET' && parts[1] === 'sections') {
    const query = parseQuery(url);
    const professionName = query.professionId || query.profession || '';
    const profession = db.professions.find((item) => item.id === professionName || item.name === professionName);
    const sections = (profession ? profession.sections : db.professions.flatMap((item) => item.sections))
      .map((name) => ({ id: name, name, department: name }));
    return sendJson(res, 200, { sections });
  }

  if (req.method === 'GET' && parts[1] === 'check-permission') {
    const actionMap = {
      createGroup: 'folder:create',
      editGroup: 'folder:update',
      deleteGroup: 'folder:delete',
      upload: 'file:create',
      editFile: 'file:update',
      deleteFile: 'file:delete',
      uploadVersion: 'file:update',
      view: 'file:read',
    };
    const action = url.searchParams.get('action');
    return sendJson(res, 200, { allowed: hasPermission(session.user, actionMap[action] || action) });
  }

  if (req.method === 'GET') {
    return sendJson(res, 200, { departments: db.professions });
  }

  return sendJson(res, 404, { message: '部门接口不存在' });
}

async function handleKnowledgePoints(req, res, url, parts) {
  const session = requireAuth(req, res);
  if (!session) return undefined;
  const id = parts[1] ? decodeURIComponent(parts[1]) : null;

  if (req.method === 'GET' && !id) {
    const query = parseQuery(url);
    let points = db.knowledgePoints;
    if (query.professionId) {
      points = points.filter((point) => point.profession === query.professionId || point.professionId === query.professionId);
    }
    if (query.departmentId || query.section) {
      const section = query.departmentId || query.section;
      points = points.filter((point) => point.department === section || point.section === section);
    }
    if (query.category) points = points.filter((point) => point.category === query.category);
    points = points.filter((point) => matchesSearch(point, query.search));
    points = sortItems(points, query.sortBy || 'updatedAt', query.sortOrder || 'desc');
    const limit = Number(query.limit || 100);
    return sendJson(res, 200, {
      knowledgePoints: points.slice(0, limit).map((point) => normalizeKnowledgePoint(point, session.user)),
    });
  }

  const point = id ? db.knowledgePoints.find((item) => String(item.id) === id) : null;

  if (req.method === 'GET' && point) {
    return sendJson(res, 200, { knowledgePoint: normalizeKnowledgePoint(point, session.user) });
  }

  if (req.method === 'POST' && !id) {
    if (!hasPermission(session.user, 'folder:create')) return sendJson(res, 403, { message: '当前账号没有创建文件夹权限' });
    const body = await readJson(req);
    const created = {
      id: makeId('kp'),
      name: normalizeName(body.name, '未命名文件夹'),
      description: body.description || '',
      category: normalizeName(body.category, '未分类'),
      tags: parseCsv(body.tags),
      icon: body.icon || 'folder-outline',
      color: body.color || '#1F6F8B',
      profession: normalizeName(body.profession, session.user.department || '生产技术'),
      department: normalizeName(body.section || body.department, session.user.section || '采煤管理室'),
      section: normalizeName(body.section || body.department, session.user.section || '采煤管理室'),
      visibility: body.visibility || 'department',
      fileIds: [],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    db.knowledgePoints.unshift(created);
    addActivity(session.user.id, { type: 'knowledge_point_created', title: created.name });
    recordAudit(session, 'knowledge_point_created', 'knowledge_point', created, {
      summary: `新建资料组「${created.name}」`,
      metadata: { profession: created.profession, section: created.section, category: created.category },
    });
    saveDb();
    return sendJson(res, 201, { knowledgePoint: normalizeKnowledgePoint(created, session.user) });
  }

  if (req.method === 'PUT' && point) {
    if (!hasPermission(session.user, 'folder:update')) return sendJson(res, 403, { message: '当前账号没有编辑文件夹权限' });
    const body = await readJson(req);
    Object.assign(point, {
      name: body.name ?? point.name,
      description: body.description ?? point.description,
      category: body.category ?? point.category,
      tags: Array.isArray(body.tags) ? body.tags : parseCsv(body.tags || point.tags),
      icon: body.icon ?? point.icon,
      color: body.color ?? point.color,
      visibility: body.visibility ?? point.visibility,
      updatedAt: nowIso(),
    });
    recordAudit(session, 'knowledge_point_updated', 'knowledge_point', point, {
      summary: `编辑资料组「${point.name}」`,
      metadata: { fields: Object.keys(body || {}).filter((key) => key !== 'password') },
    });
    saveDb();
    return sendJson(res, 200, { knowledgePoint: normalizeKnowledgePoint(point, session.user) });
  }

  if (req.method === 'DELETE' && point) {
    if (!hasPermission(session.user, 'folder:delete')) return sendJson(res, 403, { message: '当前账号没有删除文件夹权限' });
    db.knowledgePoints = db.knowledgePoints.filter((item) => item.id !== point.id);
    db.files = db.files.filter((file) => file.knowledgePointId !== point.id);
    db.favorites = db.favorites.filter((favorite) => !(favorite.type === 'knowledge_point' && favorite.itemId === point.id));
    recordAudit(session, 'knowledge_point_deleted', 'knowledge_point', point, {
      summary: `删除资料组「${point.name}」`,
      metadata: { removedFileCount: (point.fileIds || []).length },
    });
    saveDb();
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && point && parts[2] === 'favorite') {
    const existing = db.favorites.find((favorite) => favorite.userId === session.user.id && favorite.type === 'knowledge_point' && favorite.itemId === point.id);
    if (existing) removeFavorite(session.user.id, 'knowledge_point', point.id);
    else addFavorite(session.user.id, 'knowledge_point', point.id);
    saveDb();
    return sendJson(res, 200, { favorited: !existing });
  }

  return sendJson(res, 404, { message: '文件夹不存在' });
}

async function handleFiles(req, res, url, parts) {
  const session = requireAuth(req, res);
  if (!session) return undefined;
  const id = parts[1] ? decodeURIComponent(parts[1]) : null;
  const file = id ? db.files.find((item) => String(item.id) === id) : null;

  if (req.method === 'GET' && !id) {
    const query = parseQuery(url);
    let files = db.files;
    if (query.knowledgePoint || query.knowledgePointId) {
      const pointId = query.knowledgePoint || query.knowledgePointId;
      files = files.filter((item) => String(item.knowledgePointId) === String(pointId));
    }
    files = files.filter((item) => {
      const point = db.knowledgePoints.find((kp) => kp.id === item.knowledgePointId);
      return matchesSearch(item, query.search, [point?.name, point?.category, point?.profession, point?.department]);
    });
    files = sortItems(files, query.sortBy || 'updatedAt', query.sortOrder || 'desc');
    return sendJson(res, 200, { files: files.slice(0, Number(query.limit || 100)).map(normalizeFile) });
  }

  if (req.method === 'GET' && file && parts[2] === 'download') {
    const buffer = getFileBuffer(file);
    const fileName = file.name || file.originalName || 'download';
    const record = getPrivateRecord(session.user.id);
    record.downloadHistory = [
      { id: makeId('download'), fileId: file.id, fileName, createdAt: nowIso() },
      ...(record.downloadHistory || []),
    ].slice(0, 50);
    saveDb();
    return sendJson(res, 200, {
      downloadUrl: `/api/files/${encodeURIComponent(file.id)}/raw`,
      file: normalizeFile(file),
      fileName,
      size: buffer.length,
    });
  }

  if (req.method === 'GET' && file && parts[2] === 'raw') {
    const buffer = getFileBuffer(file);
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': file.mimeType || 'application/octet-stream',
      'Content-Length': buffer.length,
      'Content-Disposition': `attachment; filename*=UTF-8''${contentDispositionName(file.name)}`,
    });
    return res.end(buffer);
  }

  if (req.method === 'GET' && file && parts[2] === 'versions') {
    return sendJson(res, 200, file.versions || []);
  }

  if (req.method === 'GET' && file) {
    return sendJson(res, 200, { file: normalizeFile(file) });
  }

  if (req.method === 'POST' && !id) {
    if (!hasPermission(session.user, 'file:create')) return sendJson(res, 403, { message: '当前账号没有上传文件权限' });
    const { fields, files } = parseMultipart(await readBody(req), req.headers['content-type'] || '');
    const upload = files[0];
    if (!upload) return sendJson(res, 400, { message: '没有收到文件' });
    const point = db.knowledgePoints.find((item) => String(item.id) === String(fields.knowledgePointId));
    if (!point) return sendJson(res, 404, { message: '目标文件夹不存在' });
    const fileId = makeId('file');
    const safeName = normalizeName(upload.filename, 'document');
    const storedName = `${fileId}-${safeName.replace(/[^\w.\-\u4e00-\u9fa5]+/g, '_')}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, storedName), upload.buffer);
    const created = {
      id: fileId,
      knowledgePointId: point.id,
      name: normalizeName(fields.name, safeName),
      originalName: safeName,
      mimeType: upload.mimeType,
      extension: fileExtension(safeName),
      size: upload.buffer.length,
      path: storedName,
      description: fields.description || '',
      tags: parseCsv(fields.tags),
      visibility: fields.visibility || 'department',
      createdAt: nowIso(),
      updatedAt: nowIso(),
      versions: [],
    };
    db.files.unshift(created);
    point.updatedAt = nowIso();
    updateKnowledgePointFileIds();
    addActivity(session.user.id, { type: 'file_uploaded', title: created.name });
    recordAudit(session, 'file_uploaded', 'file', created, {
      summary: `上传文件「${created.name}」到「${point.name}」`,
      metadata: { knowledgePointId: point.id, knowledgePointName: point.name, size: created.size, mimeType: created.mimeType },
    });
    saveDb();
    return sendJson(res, 201, { file: normalizeFile(created) });
  }

  if (req.method === 'POST' && file && parts[2] === 'versions') {
    if (!hasPermission(session.user, 'file:update')) return sendJson(res, 403, { message: '当前账号没有上传新版本权限' });
    const { fields, files } = parseMultipart(await readBody(req), req.headers['content-type'] || '');
    const upload = files[0];
    if (!upload) return sendJson(res, 400, { message: '没有收到文件' });
    const previousVersion = {
      id: makeId('version'),
      name: file.name,
      originalName: file.originalName,
      mimeType: file.mimeType,
      size: file.size,
      path: file.path,
      content: file.content,
      version: file.version || 'V1',
      createdAt: file.updatedAt || file.createdAt,
      changeLog: file.changeLog || '',
    };
    const storedName = `${file.id}-v${Date.now()}-${upload.filename.replace(/[^\w.\-\u4e00-\u9fa5]+/g, '_')}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, storedName), upload.buffer);
    file.versions = [previousVersion, ...(file.versions || [])];
    file.name = upload.filename || file.name;
    file.originalName = upload.filename || file.originalName;
    file.mimeType = upload.mimeType;
    file.extension = fileExtension(upload.filename);
    file.size = upload.buffer.length;
    file.path = storedName;
    file.updatedAt = nowIso();
    file.version = `V${(file.versions || []).length + 1}`;
    file.changeLog = fields.changeLog || '';
    recordAudit(session, 'file_version_uploaded', 'file', file, {
      summary: `上传文件新版本「${file.name}」`,
      metadata: { fileId: file.id, version: file.version, previousVersionId: previousVersion.id },
    });
    saveDb();
    return sendJson(res, 200, { file: normalizeFile(file), version: { version: file.version } });
  }

  if ((req.method === 'PATCH' || req.method === 'POST') && file && parts[2] === 'move') {
    if (!hasPermission(session.user, 'file:update')) return sendJson(res, 403, { message: '当前账号没有移动文件权限' });
    const body = await readJson(req);
    const target = db.knowledgePoints.find((item) => String(item.id) === String(body.knowledgePointId || body.targetKnowledgePointId));
    if (!target) return sendJson(res, 404, { message: '目标文件夹不存在' });
    const previousPoint = db.knowledgePoints.find((item) => String(item.id) === String(file.knowledgePointId));
    file.knowledgePointId = target.id;
    file.updatedAt = nowIso();
    updateKnowledgePointFileIds();
    recordAudit(session, 'file_moved', 'file', file, {
      summary: `移动文件「${file.name}」到「${target.name}」`,
      metadata: {
        fromKnowledgePointId: previousPoint?.id || null,
        fromKnowledgePointName: previousPoint?.name || null,
        toKnowledgePointId: target.id,
        toKnowledgePointName: target.name,
      },
    });
    saveDb();
    return sendJson(res, 200, { file: normalizeFile(file), knowledgePoint: normalizeKnowledgePoint(target, session.user) });
  }

  if (req.method === 'PUT' && file) {
    if (!hasPermission(session.user, 'file:update')) return sendJson(res, 403, { message: '当前账号没有编辑文件权限' });
    const body = await readJson(req);
    Object.assign(file, {
      name: body.name ?? file.name,
      description: body.description ?? file.description,
      tags: Array.isArray(body.tags) ? body.tags : parseCsv(body.tags || file.tags),
      visibility: body.visibility ?? file.visibility,
      updatedAt: nowIso(),
    });
    recordAudit(session, 'file_updated', 'file', file, {
      summary: `编辑文件「${file.name}」`,
      metadata: { fields: Object.keys(body || {}).filter((key) => key !== 'password') },
    });
    saveDb();
    return sendJson(res, 200, { file: normalizeFile(file) });
  }

  if (req.method === 'DELETE' && file) {
    if (!hasPermission(session.user, 'file:delete')) return sendJson(res, 403, { message: '当前账号没有删除文件权限' });
    db.files = db.files.filter((item) => item.id !== file.id);
    db.favorites = db.favorites.filter((favorite) => !(favorite.type === 'file' && favorite.itemId === file.id));
    updateKnowledgePointFileIds();
    recordAudit(session, 'file_deleted', 'file', file, {
      summary: `删除文件「${file.name}」`,
      metadata: { knowledgePointId: file.knowledgePointId },
    });
    saveDb();
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && file && parts[2] === 'favorite') {
    const existing = db.favorites.find((favorite) => favorite.userId === session.user.id && favorite.type === 'file' && favorite.itemId === file.id);
    if (existing) removeFavorite(session.user.id, 'file', file.id);
    else addFavorite(session.user.id, 'file', file.id);
    saveDb();
    return sendJson(res, 200, { favorited: !existing });
  }

  return sendJson(res, 404, { message: '文件不存在' });
}

async function handlePrivateKnowledge(req, res, url, parts) {
  const session = requireAuth(req, res);
  if (!session) return undefined;
  const record = getPrivateRecord(session.user.id);
  const resource = parts[1];

  if (!resource && req.method === 'GET') {
    return sendJson(res, 200, { workspace: record.workspace, exists: Boolean(record.workspace), updatedAt: record.updatedAt || null });
  }

  if (!resource && req.method === 'PUT') {
    const body = await readJson(req);
    record.workspace = body.workspace || null;
    record.updatedAt = nowIso();
    saveDb();
    return sendJson(res, 200, { exists: Boolean(record.workspace), workspace: record.workspace, updatedAt: record.updatedAt });
  }

  if (!resource && req.method === 'DELETE') {
    delete db.privateKnowledge[session.user.id];
    saveDb();
    return sendJson(res, 200, { ok: true });
  }

  if (resource === 'reading-history') {
    if (req.method === 'GET') return sendJson(res, 200, { readingHistory: record.readingHistory || [] });
    if (req.method === 'PUT') {
      const body = await readJson(req);
      record.readingHistory = body.readingHistory || [];
      saveDb();
      return sendJson(res, 200, { readingHistory: record.readingHistory });
    }
  }

  if (resource === 'download-history') {
    return sendJson(res, 200, { downloads: (record.downloadHistory || []).slice(0, Number(url.searchParams.get('limit') || 20)) });
  }

  if (resource === 'activity-history') {
    return sendJson(res, 200, { activities: (record.activityHistory || []).slice(0, Number(url.searchParams.get('limit') || 30)) });
  }

  if (resource === 'learning-progress') {
    const docId = parts[2] ? decodeURIComponent(parts[2]) : null;
    if (req.method === 'GET') return sendJson(res, 200, { progress: record.learningProgress || [] });
    if (req.method === 'PUT') {
      const body = await readJson(req);
      record.learningProgress = body.progress || [];
      saveDb();
      return sendJson(res, 200, { progress: record.learningProgress });
    }
    if (req.method === 'PATCH' && docId) {
      const body = await readJson(req);
      const existing = (record.learningProgress || []).find((item) => String(item.documentId || item.id) === docId);
      if (existing) Object.assign(existing, body, { updatedAt: nowIso() });
      else record.learningProgress = [{ id: docId, documentId: docId, ...body, updatedAt: nowIso() }, ...(record.learningProgress || [])];
      saveDb();
      return sendJson(res, 200, { progress: record.learningProgress });
    }
  }

  if (resource === 'agent-interactions') {
    const interactionId = parts[2] ? decodeURIComponent(parts[2]) : null;
    if (req.method === 'GET') return sendJson(res, 200, { interactions: record.agentInteractions || [] });
    if (req.method === 'POST') {
      const body = await readJson(req);
      const interaction = { id: makeId('agent'), createdAt: nowIso(), ...(body.interaction || {}) };
      record.agentInteractions = [interaction, ...(record.agentInteractions || [])].slice(0, 100);
      saveDb();
      return sendJson(res, 201, { interaction });
    }
    if (req.method === 'DELETE') {
      record.agentInteractions = interactionId
        ? (record.agentInteractions || []).filter((item) => item.id !== interactionId)
        : [];
      saveDb();
      return sendJson(res, 200, { ok: true });
    }
  }

  if (resource === 'share-requests') {
    const requestId = parts[2] ? decodeURIComponent(parts[2]) : null;
    if (req.method === 'GET') return sendJson(res, 200, { shareRequests: record.shareRequests || [], canReview: session.user.isAdmin });
    if (req.method === 'POST') {
      const body = await readJson(req);
      const shareRequest = { id: makeId('share'), status: 'pending', createdAt: nowIso(), ...(body.request || {}) };
      record.shareRequests = [shareRequest, ...(record.shareRequests || [])];
      saveDb();
      return sendJson(res, 201, { shareRequest });
    }
    if (req.method === 'PATCH' && requestId) {
      const body = await readJson(req);
      const target = (record.shareRequests || []).find((item) => item.id === requestId);
      if (!target) return sendJson(res, 404, { message: '共享申请不存在' });
      Object.assign(target, body, { reviewedAt: nowIso() });
      saveDb();
      return sendJson(res, 200, { shareRequest: target });
    }
  }

  return sendJson(res, 404, { message: '个人知识库接口不存在' });
}

function handleFavorites(req, res, url, parts) {
  const session = requireAuth(req, res);
  if (!session) return undefined;

  if (req.method === 'GET' && !parts[1]) {
    return sendJson(res, 200, { favorites: db.favorites.filter((item) => item.userId === session.user.id).map(favoriteToResponse) });
  }

  if (req.method === 'POST' && !parts[1]) {
    readJson(req).then((body) => {
      if (!body.type || !body.id) return sendJson(res, 400, { message: '收藏缺少类型或 ID' });
      const favorite = addFavorite(session.user.id, body.type, body.id);
      saveDb();
      return sendJson(res, 201, { favorite: favoriteToResponse(favorite) });
    }).catch((error) => sendJson(res, 400, { message: error.message }));
    return undefined;
  }

  if (req.method === 'DELETE' && parts[1] && parts[2]) {
    removeFavorite(session.user.id, decodeURIComponent(parts[1]), decodeURIComponent(parts[2]));
    saveDb();
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { message: '收藏接口不存在' });
}

function handleAuditLogs(req, res, url) {
  const session = requireAuth(req, res);
  if (!session) return undefined;
  if (req.method !== 'GET') return sendJson(res, 404, { message: '审计日志接口不存在' });

  const query = parseQuery(url);
  const limit = Math.min(Math.max(Number(query.limit || 50), 1), 200);
  const search = String(query.search || '').trim().toLowerCase();
  let logs = Array.isArray(db.auditLogs) ? db.auditLogs : [];

  if (!session.user.isAdmin) logs = logs.filter((log) => log.userId === session.user.id);
  if (query.userId && session.user.isAdmin) logs = logs.filter((log) => String(log.userId) === String(query.userId));
  if (query.action) logs = logs.filter((log) => String(log.action) === String(query.action));
  if (query.entityType) logs = logs.filter((log) => String(log.entityType) === String(query.entityType));
  if (query.entityId) logs = logs.filter((log) => String(log.entityId) === String(query.entityId));
  if (query.section) logs = logs.filter((log) => String(log.section) === String(query.section));
  if (query.from) logs = logs.filter((log) => new Date(log.createdAt || 0) >= new Date(query.from));
  if (query.to) logs = logs.filter((log) => new Date(log.createdAt || 0) <= new Date(query.to));
  if (search) {
    logs = logs.filter((log) => [
      log.action,
      log.entityType,
      log.entityId,
      log.entityName,
      log.userName,
      log.userEmail,
      log.department,
      log.section,
      log.summary,
    ].filter(Boolean).join(' ').toLowerCase().includes(search));
  }

  logs = sortItems(logs, 'createdAt', 'desc');
  return sendJson(res, 200, {
    auditLogs: logs.slice(0, limit).map(publicAuditLog),
    total: logs.length,
    limit,
  });
}

async function handlePartnerState(req, res, url, parts) {
  const session = requireAuth(req, res);
  if (!session) return undefined;
  const userId = session.user.id;
  const record = getPartnerRecord(userId);
  const resource = parts[1];
  const id = parts[2] ? decodeURIComponent(parts[2]) : null;

  if (req.method === 'GET' && !resource) return sendJson(res, 200, getPartnerResponse(record));

  if (req.method === 'PUT' && !parts[1]) {
    const body = await readJson(req);
    record.state = body.state ? normalizePartnerState(body.state) : null;
    record.updatedAt = nowIso();
    saveDb();
    return sendJson(res, 200, getPartnerResponse(record));
  }

  if (req.method === 'DELETE' && !resource) {
    delete db.partnerState[userId];
    saveDb();
    return sendJson(res, 200, { ok: true });
  }

  if (resource === 'domain') {
    const state = record.state ? normalizePartnerState(record.state) : emptyPartnerState();
    return sendJson(res, 200, {
      state: {
        users: state.users,
        conversations: state.conversations,
        messages: state.messages,
        tasks: state.tasks,
        notifications: state.notifications,
      },
      updatedAt: record.updatedAt || null,
    });
  }

  if (resource === 'members') {
    const state = record.state ? normalizePartnerState(record.state) : emptyPartnerState();
    if (req.method === 'GET' && !id) {
      return sendJson(res, 200, { users: state.users, updatedAt: record.updatedAt || null });
    }

    if ((req.method === 'PATCH' || req.method === 'PUT') && id && parts[3] === 'presence') {
      const body = await readJson(req);
      const now = nowIso();
      const current = state.users.find((user) => String(user.id) === String(id));
      const nextUser = {
        ...(current || { id, name: id }),
        ...body,
        id,
        presenceUpdatedAt: body.presenceUpdatedAt || now,
      };
      const writable = getWritablePartnerState(userId);
      writable.users = upsertById(writable.users, nextUser);
      if (body.self) writable.selfPresence = body.presence || writable.selfPresence;
      const nextRecord = touchPartnerRecord(userId);
      return sendJson(res, 200, { user: nextUser, ...getPartnerResponse(nextRecord) });
    }

    return sendJson(res, 404, { message: '成员接口不存在' });
  }

  if (resource === 'conversations') {
    const state = record.state ? normalizePartnerState(record.state) : emptyPartnerState();

    if (req.method === 'GET' && !id) {
      return sendJson(res, 200, {
        conversations: state.conversations,
        messages: state.messages,
        updatedAt: record.updatedAt || null,
      });
    }

    if (req.method === 'POST' && !id) {
      const body = await readJson(req);
      if (!body.conversation?.id) return sendJson(res, 400, { message: '会话缺少 ID' });
      const writable = getWritablePartnerState(userId);
      const conversation = { ...body.conversation, updatedAt: body.conversation.updatedAt || nowIso() };
      writable.conversations = upsertById(writable.conversations, conversation);
      writable.messages = mergeMessages(writable.messages, body.messages || []);
      const nextRecord = touchPartnerRecord(userId);
      return sendJson(res, 201, { conversation, messages: body.messages || [], ...getPartnerResponse(nextRecord) });
    }

    const conversation = id ? state.conversations.find((item) => String(item.id) === String(id)) : null;

    if (req.method === 'GET' && id && parts[3] === 'messages') {
      return sendJson(res, 200, {
        messages: state.messages.filter((message) => String(message.conversationId) === String(id)),
      });
    }

    if (req.method === 'POST' && id && parts[3] === 'messages') {
      const body = await readJson(req);
      const message = body.message || body;
      if (!message?.id) return sendJson(res, 400, { message: '消息缺少 ID' });
      const writable = getWritablePartnerState(userId);
      const nextMessage = { ...message, conversationId: id, createdAt: message.createdAt || nowIso() };
      writable.messages = upsertById(writable.messages, nextMessage);
      writable.conversations = writable.conversations.map((item) => (
        String(item.id) === String(id)
          ? { ...item, updatedAt: nextMessage.createdAt, draft: message.senderId === 'user-zhang' ? '' : item.draft }
          : item
      ));
      const nextRecord = touchPartnerRecord(userId);
      return sendJson(res, 201, { message: nextMessage, ...getPartnerResponse(nextRecord) });
    }

    if ((req.method === 'PATCH' || req.method === 'PUT') && id) {
      const body = await readJson(req);
      const changes = body.changes || body;
      const writable = getWritablePartnerState(userId);
      let nextConversation = null;
      writable.conversations = writable.conversations.map((item) => {
        if (String(item.id) !== String(id)) return item;
        nextConversation = { ...item, ...changes, updatedAt: changes.updatedAt || item.updatedAt || nowIso() };
        return nextConversation;
      });
      if (!nextConversation) {
        nextConversation = { id, ...changes, updatedAt: changes.updatedAt || nowIso() };
        writable.conversations.unshift(nextConversation);
      }
      const nextRecord = touchPartnerRecord(userId);
      return sendJson(res, 200, { conversation: nextConversation, ...getPartnerResponse(nextRecord) });
    }

    if (req.method === 'POST' && id && parts[3] === 'read') {
      const body = await readJson(req);
      const readerId = body.readerId || session.user.id;
      const readAt = body.readAt || nowIso();
      const writable = getWritablePartnerState(userId);
      writable.messages = writable.messages.map((message) => {
        if (String(message.conversationId) !== String(id)) return message;
        const readBy = new Set(message.readBy || []);
        readBy.add(readerId);
        return { ...message, readBy: [...readBy] };
      });
      writable.conversations = writable.conversations.map((item) => (
        String(item.id) === String(id)
          ? { ...item, unreadCount: 0, mentioned: false, lastReadAt: readAt }
          : item
      ));
      const nextRecord = touchPartnerRecord(userId);
      return sendJson(res, 200, { ok: true, conversationId: id, readAt, ...getPartnerResponse(nextRecord) });
    }

    if (req.method === 'GET' && conversation) return sendJson(res, 200, { conversation });
    return sendJson(res, 404, { message: '会话不存在' });
  }

  if (resource === 'tasks') {
    const state = record.state ? normalizePartnerState(record.state) : emptyPartnerState();
    if (req.method === 'GET' && !id) {
      return sendJson(res, 200, { tasks: state.tasks, updatedAt: record.updatedAt || null });
    }

    if ((req.method === 'PATCH' || req.method === 'PUT') && id) {
      const body = await readJson(req);
      const writable = getWritablePartnerState(userId);
      const taskPayload = body.task || body;
      if (!taskPayload?.id) taskPayload.id = id;
      const nextTask = { ...taskPayload, id, updatedAt: taskPayload.updatedAt || nowIso() };
      writable.tasks = upsertById(writable.tasks, nextTask);
      if (body.conversation?.id) writable.conversations = upsertById(writable.conversations, body.conversation);
      if (Array.isArray(body.messages)) writable.messages = mergeMessages(writable.messages, body.messages);
      const nextRecord = touchPartnerRecord(userId);
      return sendJson(res, 200, { task: nextTask, ...getPartnerResponse(nextRecord) });
    }

    const task = id ? state.tasks.find((item) => String(item.id) === String(id)) : null;
    if (req.method === 'GET' && task) return sendJson(res, 200, { task });
    return sendJson(res, 404, { message: '任务不存在' });
  }

  if (resource === 'notifications') {
    const state = record.state ? normalizePartnerState(record.state) : emptyPartnerState();
    if (req.method === 'GET' && !id) {
      return sendJson(res, 200, { notifications: state.notifications, updatedAt: record.updatedAt || null });
    }

    if (req.method === 'POST' && !id) {
      const body = await readJson(req);
      const notifications = Array.isArray(body.notifications) ? body.notifications : [];
      const writable = getWritablePartnerState(userId);
      writable.notifications = notifications.reduce((items, notification) => (
        notification?.id ? upsertById(items, notification) : items
      ), writable.notifications);
      const nextRecord = touchPartnerRecord(userId);
      return sendJson(res, 201, { notifications, ...getPartnerResponse(nextRecord) });
    }

    if ((req.method === 'PATCH' || req.method === 'PUT') && id) {
      const body = await readJson(req);
      const changes = body.changes || body;
      const writable = getWritablePartnerState(userId);
      let nextNotification = null;
      writable.notifications = writable.notifications.map((item) => {
        if (String(item.id) !== String(id)) return item;
        nextNotification = { ...item, ...changes };
        return nextNotification;
      });
      if (!nextNotification) {
        nextNotification = { id, ...changes, createdAt: nowIso() };
        writable.notifications.unshift(nextNotification);
      }
      const nextRecord = touchPartnerRecord(userId);
      return sendJson(res, 200, { notification: nextNotification, ...getPartnerResponse(nextRecord) });
    }

    const notification = id ? state.notifications.find((item) => String(item.id) === String(id)) : null;
    if (req.method === 'GET' && notification) return sendJson(res, 200, { notification });
    return sendJson(res, 404, { message: '提醒不存在' });
  }

  return sendJson(res, 404, { message: '搭子接口不存在' });
}

function handleLibraryDocuments(req, res, url, parts) {
  const session = requireAuth(req, res);
  if (!session) return undefined;
  if (req.method === 'GET' && parts[1] === 'access' && parts[2] === 'me') {
    return sendJson(res, 200, { canCreate: hasPermission(session.user, 'file:create'), canManage: session.user.isAdmin });
  }
  if (req.method === 'GET' && parts[1] === 'stats' && parts[2] === 'overview') {
    return sendJson(res, 200, { total: db.libraryDocuments.length, active: db.libraryDocuments.length });
  }
  if (req.method === 'GET' && !parts[1]) return sendJson(res, 200, { documents: db.libraryDocuments });
  const id = parts[1] ? decodeURIComponent(parts[1]) : null;
  const document = db.libraryDocuments.find((item) => String(item.id) === id);
  if (req.method === 'GET' && document) return sendJson(res, 200, { document });
  if (req.method === 'GET' && document && parts[2] === 'versions') return sendJson(res, 200, []);
  return sendJson(res, 404, { message: '资料不存在' });
}

const AGENT_QUERY_STOPWORDS = [
  '请问', '一下', '告诉我', '介绍', '需要', '哪些', '什么', '怎么', '怎样', '如何',
  '是不是', '有没有', '呢', '吗', '的', '了', '和', '与', '及', '在', '要', '是', '有', '我', '我们',
];

const AGENT_DOMAIN_TERMS = [
  '动火', '瓦斯', '超限', '停送电', '停电', '探放水', '应急', '处置', '事故', '透水', '冒顶', '爆破',
  '审批', '验收', '维护', '检修', '检查', '断层', '支护', '通风', '工艺流程', '质量标准', '技术参数',
  '操作规程', '作业规程', '风险辨识', '监护', '消防', '培训', '学习计划', '班前会', '检查清单',
];

const AGENT_HIGH_RISK_RULES = [
  { terms: ['动火'], label: '动火作业' },
  { terms: ['瓦斯', '超限'], label: '瓦斯超限' },
  { terms: ['停送电', '停电'], label: '停送电作业' },
  { terms: ['探放水'], label: '探放水作业' },
  { terms: ['爆破'], label: '爆破作业' },
  { terms: ['应急', '事故', '透水', '冒顶'], label: '应急处置' },
];

const AGENT_RATE_LIMIT = { windowMs: 5 * 60 * 1000, max: 30 };
const agentRateBuckets = new Map();

function extractAgentQueryTerms(question) {
  const text = String(question || '');
  const terms = new Set();
  AGENT_DOMAIN_TERMS.forEach((term) => { if (text.includes(term)) terms.add(term); });
  let cleaned = text;
  AGENT_QUERY_STOPWORDS.forEach((word) => { cleaned = cleaned.split(word).join(' '); });
  cleaned.split(/[^一-龥A-Za-z0-9]+/).forEach((piece) => {
    const word = piece.trim();
    if (word.length < 2 || AGENT_QUERY_STOPWORDS.includes(word)) return;
    if (word.length <= 6) {
      terms.add(word);
      return;
    }
    for (let i = 0; i + 2 <= word.length; i += 1) terms.add(word.slice(i, i + 2));
    for (let i = 0; i + 4 <= word.length; i += 2) terms.add(word.slice(i, i + 4));
  });
  return [...terms].slice(0, 24);
}

function scoreAgentText(text, terms) {
  if (!text) return 0;
  const haystack = String(text);
  return terms.reduce((score, term) => score + (haystack.includes(term) ? Math.min(term.length, 4) : 0), 0);
}

function readAgentFileText(file) {
  if (file._agentText !== undefined) return file._agentText;
  let text = '';
  try {
    text = getFileBuffer(file).toString('utf8');
  } catch {
    text = '';
  }
  if (text && /[\u0000-\u0008]/.test(text)) text = '';
  file._agentText = text;
  return text;
}

function extractAgentSnippet(text, terms, radius = 60) {
  const compact = String(text || '').replace(/\s+/g, ' ').trim();
  if (!compact) return '';
  const hit = terms.find((term) => compact.includes(term));
  if (!hit) return compact.slice(0, radius * 2);
  const index = compact.indexOf(hit);
  const start = Math.max(0, index - radius);
  const end = Math.min(compact.length, index + hit.length + radius);
  return `${start > 0 ? '…' : ''}${compact.slice(start, end)}${end < compact.length ? '…' : ''}`;
}

function canUserAccessPoint(user, point) {
  if (!user) return false;
  if (user.isAdmin) return true;
  if (point.userId && point.userId === user.id) return true;
  if (point.visibility === 'enterprise') return true;
  const ownScopes = [user.section, user.department].filter(Boolean);
  return ownScopes.includes(point.department) || ownScopes.includes(point.section) || ownScopes.includes(point.profession);
}

function detectAgentIntent(question) {
  if (question.includes('检查清单')) return { intent: 'checklist', intentLabel: '检查清单' };
  if (question.includes('学习计划')) return { intent: 'study_plan', intentLabel: '学习计划' };
  if (question.includes('班前会')) return { intent: 'pre_shift', intentLabel: '班前会提示' };
  return { intent: 'qa', intentLabel: '问答' };
}

function checkAgentRateLimit(userId) {
  const now = Date.now();
  const bucket = (agentRateBuckets.get(userId) || []).filter((time) => now - time < AGENT_RATE_LIMIT.windowMs);
  if (bucket.length >= AGENT_RATE_LIMIT.max) {
    agentRateBuckets.set(userId, bucket);
    return false;
  }
  bucket.push(now);
  agentRateBuckets.set(userId, bucket);
  return true;
}

function collectAgentCandidates(user, terms) {
  const candidates = [];
  db.knowledgePoints.filter((point) => canUserAccessPoint(user, point)).forEach((point) => {
    const pointScore = scoreAgentText(
      [point.name, point.description, point.category, ...(point.tags || [])].join(' '),
      terms
    );
    if (pointScore > 0) {
      candidates.push({ kind: 'knowledge_point', point, score: pointScore, snippet: point.description || '' });
    }
    db.files.filter((file) => file.knowledgePointId === point.id).forEach((file) => {
      const text = readAgentFileText(file);
      const fileScore = scoreAgentText([file.name, ...(file.tags || [])].join(' '), terms) * 2
        + scoreAgentText(text, terms);
      if (fileScore > 0) {
        candidates.push({ kind: 'file', point, file, score: fileScore, snippet: extractAgentSnippet(text, terms) });
      }
    });
  });
  (db.libraryDocuments || []).forEach((document) => {
    const docScore = scoreAgentText(
      [document.title, document.name, document.summary, document.description,
        document.profession, document.section, document.owner, ...(document.tags || [])].join(' '),
      terms
    );
    if (docScore > 0) {
      candidates.push({
        kind: 'library_document',
        document,
        score: docScore,
        snippet: document.summary || document.description || '',
      });
    }
  });
  return candidates.sort((a, b) => b.score - a.score);
}

function toAgentSource(candidate, index) {
  if (candidate.kind === 'library_document') {
    const document = candidate.document;
    return {
      id: `agent-source-${index}`,
      documentId: String(document.id),
      title: document.title || document.name || '未命名资料',
      owner: document.owner || document.profession || '资料库',
      profession: document.profession,
      section: document.section,
      category: document.typeLabel || document.category || '资料库资料',
      version: document.version || '',
      updatedAt: document.updatedAt,
      status: document.status || '已生效',
      summary: candidate.snippet,
      sourceType: 'library_document',
      passages: candidate.snippet ? [{ chunkIndex: 0, text: candidate.snippet }] : [],
    };
  }
  const { point, file } = candidate;
  if (file) {
    return {
      id: `agent-source-${index}`,
      documentId: String(file.id),
      title: file.name || '未命名文件',
      owner: point.department || point.section || point.profession || '科室资料',
      profession: point.profession,
      section: point.section || point.department,
      category: point.category || '科室资料',
      version: point.name || '',
      groupName: point.name,
      fileName: file.name,
      updatedAt: file.updatedAt,
      status: '已生效',
      summary: candidate.snippet || point.description || '',
      sourceType: 'section_file',
      passages: candidate.snippet ? [{ chunkIndex: 0, text: candidate.snippet }] : [],
    };
  }
  return {
    id: `agent-source-${index}`,
    documentId: String(point.id),
    title: point.name || '未命名文件夹',
    owner: point.department || point.section || point.profession || '科室资料',
    profession: point.profession,
    section: point.section || point.department,
    category: point.category || '科室资料',
    version: point.name || '',
    groupName: point.name,
    updatedAt: point.updatedAt,
    status: '已生效',
    summary: candidate.snippet,
    sourceType: 'knowledge_point',
    passages: candidate.snippet ? [{ chunkIndex: 0, text: candidate.snippet }] : [],
  };
}

function extractAgentClauses(candidates, terms) {
  const clauses = [];
  candidates.forEach((candidate) => {
    if (candidate.kind !== 'file' || clauses.length >= 6) return;
    const text = readAgentFileText(candidate.file);
    if (!text) return;
    text.split(/[\n。；;]+/).map((line) => line.trim()).filter((line) => line.length >= 8)
      .forEach((line, lineIndex) => {
        if (clauses.length >= 6) return;
        if (!terms.some((term) => line.includes(term))) return;
        const clauseNo = (line.match(/第[一二三四五六七八九十百零0-9]+条/) || [''])[0];
        clauses.push({
          id: `${candidate.file.id}-clause-${lineIndex}`,
          clauseNo,
          documentTitle: candidate.file.name || '未命名文件',
          version: '',
          text: line.slice(0, 160),
        });
      });
  });
  return clauses;
}

function buildAgentAnswer({ question, terms, candidates, context = {}, rateLimited = false }) {
  const { intent, intentLabel } = detectAgentIntent(question);
  const highRiskScenarios = AGENT_HIGH_RISK_RULES
    .filter((rule) => rule.terms.some((term) => question.includes(term)))
    .map((rule) => rule.label);
  const riskLevel = highRiskScenarios.length ? 'high' : 'normal';
  const disclaimer = highRiskScenarios.length
    ? '涉及高风险作业场景，本回答仅供学习参考，正式执行必须以审批流程和现行有效文件为准。'
    : null;
  const referencedId = context.referencedDocumentId || null;
  if (referencedId) {
    candidates.forEach((candidate) => {
      const candidateId = candidate.file?.id || candidate.document?.id || candidate.point?.id;
      if (String(candidateId) === String(referencedId)) candidate.score += 20;
    });
    candidates.sort((a, b) => b.score - a.score);
  }

  const top = rateLimited ? [] : candidates.slice(0, 5);
  const sources = top.map(toAgentSource);
  const clauses = rateLimited ? [] : extractAgentClauses(top, terms);
  const primary = sources[0] || null;

  let conclusion;
  let summary;
  let steps;
  if (rateLimited) {
    conclusion = '请求过于频繁，请稍后再试';
    summary = `已收到问题“${question}”。当前智能体请求超出限流阈值，暂时无法检索资料库，请稍后重新提问。`;
    steps = [];
  } else if (primary) {
    conclusion = `优先参照《${primary.title}》等 ${sources.length} 份资料执行，并结合现场条件复核`;
    summary = `围绕“${question}”，在当前科室权限范围内检索到 ${sources.length} 份相关资料`
      + `${terms.length ? `（命中：${terms.slice(0, 5).join('、')}）` : ''}。`
      + `${primary.summary ? `核心依据：${primary.summary}` : ''}`;
    steps = [
      {
        title: '查阅适用资料',
        detail: `优先阅读《${primary.title}》${sources[1] ? `和《${sources[1].title}》` : ''}，确认版本与适用范围。`,
      },
      {
        title: '核对条款与现场条件',
        detail: clauses.length
          ? `对照 ${clauses.length} 条命中条款逐项核对现场条件，差异项先复核再执行。`
          : '结合资料要求逐项核对现场条件，差异项先复核再执行。',
      },
      {
        title: '落实审批与现场确认',
        detail: '按正式审批流程明确责任人、时限和验收标准，确认无误后组织实施。',
      },
    ];
  } else {
    conclusion = '资料库中未找到依据';
    summary = `围绕“${question}”未在资料库和你的科室资料中检索到可用依据，可补充上传相关规程后重新提问，或改用资料中已有的术语描述问题。`;
    steps = [
      { title: '补充资料依据', detail: '由科室资料员上传相关规程、标准或措施模板后重新提问。' },
      { title: '调整提问方式', detail: '使用资料标题、条款号或专业术语重新描述问题。' },
    ];
  }

  const risks = highRiskScenarios.length
    ? ['涉及高风险场景，未经审批和现场确认不得组织作业。']
    : ['正式执行前需复核现场条件'];

  const checklist = sources.slice(0, 2).map((source) => ({
    documentTitle: source.title,
    version: source.version || '',
    items: [
      '确认资料为现行有效版本',
      clauses.length ? '逐条核对命中条款与现场条件' : '逐项核对资料要求与现场条件',
      '完成审批与现场确认后执行',
    ],
  }));

  return {
    conclusion,
    summary,
    steps,
    risks,
    sources,
    confidence: rateLimited ? 'rate_limited' : primary ? (top[0].score >= 10 ? 'high' : 'medium') : 'none',
    intent,
    intentLabel,
    checklist,
    clauses,
    riskLevel,
    highRiskScenarios,
    disclaimer,
    notice: rateLimited ? '智能体请求过于频繁，已为你提供模板回答，请稍后再试。' : null,
    queryTerms: terms,
    followupOf: context.isFollowup ? context.previousQuestion || null : null,
    contextUsed: context.isFollowup ? 'followup' : null,
    generatedAt: nowIso(),
    generator: 'template',
  };
}

// 与 admin-backend/server/utils/llmClient.js 保持同一套环境变量约定，
// 默认 DeepSeek，未配置 LLM_API_KEY 时自动回退模板回答。
const AGENT_LLM_CONFIG = {
  apiKey: String(process.env.LLM_API_KEY || '').trim(),
  baseUrl: String(process.env.LLM_API_BASE || 'https://api.deepseek.com/v1').trim().replace(/\/+$/, ''),
  model: String(process.env.LLM_MODEL || 'deepseek-chat').trim(),
  timeoutMs: Number(process.env.LLM_TIMEOUT_MS) || 20000,
  maxTokens: Number(process.env.LLM_MAX_TOKENS) || 1200,
};

function buildAgentLlmMessages({ question, sources, clauses, highRiskScenarios, context = {} }) {
  const sourceLines = sources.map((source, index) => {
    const passageText = (source.passages || []).map((passage) => passage.text).filter(Boolean).join('；');
    const meta = [source.owner, source.version].filter(Boolean).join(' · ');
    const lines = [`${index + 1}. 《${source.title}》${meta ? `(${meta})` : ''}`];
    if (passageText) lines.push(`   摘录：${passageText}`);
    if (source.summary && source.summary !== passageText) lines.push(`   摘要：${source.summary}`);
    return lines.join('\n');
  }).join('\n');
  const clauseLines = clauses.map((clause, index) => (
    `${index + 1}. ${clause.clauseNo ? `${clause.clauseNo} ` : ''}《${clause.documentTitle}》：${clause.text}`
  )).join('\n');

  const system = [
    '你是煤矿企业知识库智能体，只依据用户提供的资料摘录和条款原文回答问题，不得编造资料中没有的依据。',
    '回答使用简体中文，面向一线员工，结论明确、步骤可执行。',
    '涉及停送电、瓦斯、动火、探放水、爆破、应急处置等高风险场景时，必须提醒以正式审批流程和现行有效文件为准。',
    '只输出 JSON，不要输出多余文字，格式：',
    '{"conclusion":"一句话结论","summary":"120字以内摘要","steps":[{"title":"步骤名","detail":"具体做法"}],"risks":["风险提醒"]}',
    'steps 给 2-4 步，risks 给 1-3 条。',
  ].join('\n');

  const user = [
    `问题：${question}`,
    context.isFollowup && context.previousQuestion ? `上一个问题：${context.previousQuestion}` : '',
    highRiskScenarios.length ? `识别到高风险场景：${highRiskScenarios.join('、')}` : '',
    '可用资料摘录：',
    sourceLines || '（无）',
    clauseLines ? `\n命中条款原文：\n${clauseLines}` : '',
  ].filter(Boolean).join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

function parseAgentLlmJson(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      conclusion: typeof parsed.conclusion === 'string' ? parsed.conclusion.trim() : '',
      summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
      steps: Array.isArray(parsed.steps)
        ? parsed.steps
          .filter((step) => step && (step.title || step.detail))
          .slice(0, 4)
          .map((step) => ({
            title: String(step.title || '执行步骤').slice(0, 30),
            detail: String(step.detail || '').slice(0, 200),
          }))
        : [],
      risks: Array.isArray(parsed.risks)
        ? parsed.risks.filter((risk) => risk).map((risk) => String(risk).slice(0, 120)).slice(0, 3)
        : [],
    };
  } catch {
    return null;
  }
}

async function callAgentLlm(payload) {
  if (!AGENT_LLM_CONFIG.apiKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AGENT_LLM_CONFIG.timeoutMs);
  try {
    const response = await fetch(`${AGENT_LLM_CONFIG.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AGENT_LLM_CONFIG.apiKey}`,
      },
      body: JSON.stringify({
        model: AGENT_LLM_CONFIG.model,
        messages: buildAgentLlmMessages(payload),
        temperature: 0.3,
        max_tokens: AGENT_LLM_CONFIG.maxTokens,
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.warn('[agent-llm] 请求失败', response.status, await response.text().catch(() => ''));
      return null;
    }
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    return parseAgentLlmJson(content);
  } catch (error) {
    console.warn('[agent-llm] 调用异常，已回退模板回答。', error?.message || error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function handleAgentQuery(req, res) {
  const session = requireAuth(req, res);
  if (!session) return undefined;
  const body = await readJson(req);
  const question = normalizeName(body.question || body.query, '');
  if (!question) return sendJson(res, 400, { message: '请填写问题' });

  const context = body.context || {};
  const terms = extractAgentQueryTerms(question);
  (Array.isArray(context.queryTerms) ? context.queryTerms : []).forEach((term) => {
    if (term && !terms.includes(term) && terms.length < 24) terms.push(term);
  });

  const rateLimited = !checkAgentRateLimit(session.user.id);
  const candidates = rateLimited ? [] : collectAgentCandidates(session.user, terms);
  const answer = buildAgentAnswer({ question, terms, candidates, context, rateLimited });

  if (!rateLimited && answer.sources.length && AGENT_LLM_CONFIG.apiKey) {
    const llmAnswer = await callAgentLlm({
      question,
      context,
      sources: answer.sources,
      clauses: answer.clauses,
      highRiskScenarios: answer.highRiskScenarios,
    });
    if (llmAnswer) {
      if (llmAnswer.conclusion) answer.conclusion = llmAnswer.conclusion;
      if (llmAnswer.summary) answer.summary = llmAnswer.summary;
      if (llmAnswer.steps.length) answer.steps = llmAnswer.steps;
      if (llmAnswer.risks.length) answer.risks = llmAnswer.risks;
      answer.generator = 'llm';
    } else {
      answer.notice = answer.notice || '智能体模型暂时不可用，已为你提供检索模板回答。';
    }
  }

  addActivity(session.user.id, {
    type: 'agent_query',
    title: question.slice(0, 60),
    detail: `命中资料 ${answer.sources.length} 份，${answer.generator === 'llm' ? '模型生成' : '模板生成'}${rateLimited ? '（限流）' : ''}`,
  });

  return sendJson(res, 200, { answer });
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (req.method === 'OPTIONS') return sendEmpty(res);
  if (req.method === 'GET' && url.pathname === '/health') {
    return sendJson(res, 200, {
      ok: true,
      message: '后端已连接',
      database: stateStore.info.driver,
      storage: stateStore.info.label,
      agentLlm: AGENT_LLM_CONFIG.apiKey ? `configured (${AGENT_LLM_CONFIG.model})` : 'not-configured',
    });
  }
  if (parts[0] !== 'api') return sendJson(res, 404, { message: 'Not Found' });

  try {
    const resourceParts = parts.slice(1);
    const resource = resourceParts[0];
    if (resource === 'auth') return handleAuth(req, res, url, resourceParts);
    if (resource === 'users') return handleUsers(req, res, url, resourceParts);
    if (resource === 'departments') return handleDepartments(req, res, url, resourceParts);
    if (resource === 'knowledge-points') return handleKnowledgePoints(req, res, url, resourceParts);
    if (resource === 'section-categories') return handleSectionCategories(req, res, url, resourceParts);
    if (resource === 'files') return handleFiles(req, res, url, resourceParts);
    if (resource === 'private-knowledge') return handlePrivateKnowledge(req, res, url, resourceParts);
    if (resource === 'favorites') return handleFavorites(req, res, url, resourceParts);
    if (resource === 'audit-logs') return handleAuditLogs(req, res, url, resourceParts);
    if (resource === 'partner-state') return handlePartnerState(req, res, url, resourceParts);
    if (resource === 'library-documents') return handleLibraryDocuments(req, res, url, resourceParts);
    if (resource === 'agent' && resourceParts[1] === 'query') return handleAgentQuery(req, res);
    return sendJson(res, 404, { message: '接口不存在' });
  } catch (error) {
    console.error('[api-error]', req.method, url.pathname, error);
    return sendJson(res, 500, { message: error?.message || '服务器错误' });
  }
}

const server = http.createServer(route);
server.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
  console.log(`Storage: ${stateStore.info.driver} (${stateStore.info.label})`);
  console.log('Default accounts: admin@example.com/admin123, readonly@example.com/readonly123');
});
