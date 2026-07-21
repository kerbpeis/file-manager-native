import AsyncStorage from '@react-native-async-storage/async-storage';

// API 服务 - 与后端通信
// 未配置 API 地址时，应用继续以纯前端演示模式运行。
const normalizeBaseUrl = (url) => (url || '').replace(/\/$/, '');
const API_BASE_URL = normalizeBaseUrl(
  process.env.EXPO_PUBLIC_API_URL || process.env.API_URL || ''
);
const AUTH_TOKEN_KEY = 'authToken';

let runtimeAuthToken = null;
const authExpiredListeners = new Set();

export class ApiError extends Error {
  constructor(message, details = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = details.status || 0;
    this.endpoint = details.endpoint || '';
    this.data = details.data || null;
    this.code = details.code || (this.status === 401 ? 'UNAUTHORIZED' : 'API_ERROR');
    this.isNetworkError = Boolean(details.isNetworkError);
  }
}

export const isApiConfigured = () => Boolean(API_BASE_URL);
export const getApiBaseUrl = () => API_BASE_URL;

export const subscribeAuthExpired = (listener) => {
  if (typeof listener !== 'function') return () => {};
  authExpiredListeners.add(listener);
  return () => authExpiredListeners.delete(listener);
};

const notifyAuthExpired = (error) => {
  authExpiredListeners.forEach((listener) => {
    try {
      listener(error);
    } catch (listenerError) {
      console.warn('认证失效监听处理失败。', listenerError);
    }
  });
};

export const getApiRootUrl = () => {
  if (!API_BASE_URL) return '';
  return API_BASE_URL.replace(/\/api$/, '');
};

export const buildApiUrl = (endpoint = '') => {
  if (/^https?:\/\//i.test(endpoint)) return endpoint;
  if (endpoint.startsWith('/api/')) {
    const rootUrl = API_BASE_URL.replace(/\/api$/, '');
    return `${rootUrl}${endpoint}`;
  }
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE_URL}${normalizedEndpoint}`;
};

export const setAuthToken = (token) => {
  runtimeAuthToken = token || null;
  if (typeof window !== 'undefined' && window.localStorage) {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
    return;
  }

  if (token) {
    AsyncStorage.setItem(AUTH_TOKEN_KEY, token).catch(() => {});
  } else {
    AsyncStorage.removeItem(AUTH_TOKEN_KEY).catch(() => {});
  }
};

export const getAuthToken = () => {
  if (runtimeAuthToken) return runtimeAuthToken;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  }
  return null;
};

export const restoreAuthToken = async () => {
  if (runtimeAuthToken) return runtimeAuthToken;

  if (typeof window !== 'undefined' && window.localStorage) {
    runtimeAuthToken = window.localStorage.getItem(AUTH_TOKEN_KEY);
    return runtimeAuthToken;
  }

  try {
    runtimeAuthToken = await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    return runtimeAuthToken;
  } catch {
    return null;
  }
};

export const checkApiHealth = async () => {
  if (!API_BASE_URL) {
    return {
      ok: false,
      configured: false,
      status: 'local',
      message: '后端 API 未配置',
    };
  }

  try {
    const response = await fetch(`${getApiRootUrl()}/health`);
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : {};
    return {
      ok: response.ok,
      configured: true,
      status: response.ok ? 'online' : 'offline',
      message: data.message || (response.ok ? '后端已连接' : '后端暂不可用'),
      database: data.database,
    };
  } catch (error) {
    return {
      ok: false,
      configured: true,
      status: 'offline',
      message: '无法连接后端服务',
      error: error?.message || 'Network error',
    };
  }
};

// 通用请求方法
const request = async (endpoint, options = {}) => {
  // 如果没有配置 API 地址，直接返回错误
  if (!API_BASE_URL) {
    console.warn('API 服务未配置，当前为纯前端模式');
    throw new ApiError('API 服务不可用：未配置后端地址', {
      endpoint,
      code: 'API_NOT_CONFIGURED',
    });
  }
  
  const url = `${API_BASE_URL}${endpoint}`;
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
  };

  // 从本地存储获取token
  const token = getAuthToken();
  const hadToken = Boolean(token);

  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };

  try {
    const response = await fetch(url, config);
    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : {};

    if (!response.ok) {
      const apiError = new ApiError(data.message || '请求失败', {
        status: response.status,
        endpoint,
        data,
      });
      if (response.status === 401) {
        setAuthToken(null);
        if (hadToken) notifyAuthExpired(apiError);
      }
      throw apiError;
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error(`API 请求失败：${endpoint}`, error);
    // 如果是网络连接错误，提示用户
    if (error.message.includes('ERR_CONNECTION_REFUSED') || 
        error.message.includes('NetworkError') ||
        error.message.includes('Failed to fetch')) {
      console.warn('无法连接到后端 API，请检查后端服务是否启动，或切换到纯前端模式');
    }
    throw new ApiError(
      error?.message || '网络连接失败',
      {
        endpoint,
        code: 'NETWORK_ERROR',
        isNetworkError: true,
      }
    );
  }
};

const dataUriToBlob = (dataUri) => {
  const [header, data] = dataUri.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mimeType = mimeMatch?.[1] || 'application/octet-stream';
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
};

const appendUploadFile = (formData, file) => {
  const webFile = file?.file || file?.sourceFile;
  if (webFile) {
    formData.append('file', webFile, file.name);
    return;
  }

  if (typeof window !== 'undefined' && typeof atob !== 'undefined' && file?.uri?.startsWith('data:')) {
    formData.append('file', dataUriToBlob(file.uri), file.name || 'document');
    return;
  }

  if (typeof Blob !== 'undefined' && file instanceof Blob) {
    formData.append('file', file, file.name || 'document');
    return;
  }

  formData.append('file', {
    uri: file.uri,
    name: file.name || 'document',
    type: file.mimeType || file.type || 'application/octet-stream',
  });
};

const uploadForm = async (endpoint, formData, method = 'POST') => {
  if (!API_BASE_URL) {
    throw new ApiError('API 服务不可用：未配置后端地址', {
      endpoint,
      code: 'API_NOT_CONFIGURED',
    });
  }

  const token = getAuthToken();
  const hadToken = Boolean(token);
  try {
    const response = await fetch(buildApiUrl(endpoint), {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : {};
    if (!response.ok) {
      const apiError = new ApiError(data.message || '请求失败', {
        status: response.status,
        endpoint,
        data,
      });
      if (response.status === 401) {
        setAuthToken(null);
        if (hadToken) notifyAuthExpired(apiError);
      }
      throw apiError;
    }
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(error?.message || '上传请求失败', {
      endpoint,
      code: 'NETWORK_ERROR',
      isNetworkError: true,
    });
  }
};

const appendMetadata = (formData, metadata = {}) => {
  Object.entries(metadata).forEach(([key, value]) => {
    if (value == null) return;
    formData.append(key, Array.isArray(value) ? value.join(',') : value);
  });
};

// 文件API
export const FileAPI = {
  // 获取文件列表
  getFiles: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/files?${queryString}`);
  },

  // 获取单个文件
  getFile: (id) => request(`/files/${id}`),

  // 上传文件
  uploadFile: async (file, metadata = {}) => {
    const formData = new FormData();
    appendUploadFile(formData, file);
    appendMetadata(formData, metadata);
    return uploadForm('/files', formData);
  },

  // 更新文件信息
  updateFile: (id, data) => request(`/files/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  // 删除文件
  deleteFile: (id) => request(`/files/${id}`, { method: 'DELETE' }),

  // 移动文件到其他资料组
  moveFile: (id, knowledgePointId) => request(`/files/${id}/move`, {
    method: 'PATCH',
    body: JSON.stringify({ knowledgePointId }),
  }),

  // 下载文件
  downloadFile: (id) => request(`/files/${id}/download`),

  // 获取文件版本历史
  getFileVersions: (id) => request(`/files/${id}/versions`),

  // 上传新版本
  uploadNewVersion: async (id, file, changeLog, metadata = {}) => {
    const formData = new FormData();
    appendUploadFile(formData, file);
    if (changeLog) {
      formData.append('changeLog', changeLog);
    }
    appendMetadata(formData, metadata);
    return uploadForm(`/files/${id}/versions`, formData);
  },

  // 收藏/取消收藏
  toggleFavorite: (id) => request(`/files/${id}/favorite`, { method: 'POST' })
};

// 资料库 API：对应后端 /api/library-documents，不包含评论或历史版本恢复。
export const LibraryDocumentAPI = {
  getAccess: () => request('/library-documents/access/me'),

  getDocuments: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/library-documents${queryString ? `?${queryString}` : ''}`);
  },

  getStats: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/library-documents/stats/overview${queryString ? `?${queryString}` : ''}`);
  },

  getDocument: (id) => request(`/library-documents/${id}`),

  createDocument: async (file, metadata = {}) => {
    const formData = new FormData();
    appendUploadFile(formData, file);
    appendMetadata(formData, metadata);
    return uploadForm('/library-documents', formData);
  },

  updateDocument: (id, data) => request(`/library-documents/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),

  deleteDocument: (id) => request(`/library-documents/${id}`, { method: 'DELETE' }),

  getDownload: (id) => request(`/library-documents/${id}/download`),

  getVersions: (id) => request(`/library-documents/${id}/versions`),

  uploadNewVersion: async (id, file, metadata = {}) => {
    const formData = new FormData();
    appendUploadFile(formData, file);
    appendMetadata(formData, metadata);
    return uploadForm(`/library-documents/${id}/versions`, formData);
  },
};

// 收藏 API：统一管理资料库文件和知识点收藏。
export const FavoriteAPI = {
  getFavorites: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/favorites${queryString ? `?${queryString}` : ''}`);
  },

  addFavorite: (data) => request('/favorites', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  deleteFavorite: (type, id) => request(`/favorites/${type}/${id}`, { method: 'DELETE' }),
};

// 科室资料分类/书签配置 API
export const SectionCategoryAPI = {
  getCategories: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/section-categories${queryString ? `?${queryString}` : ''}`);
  },

  saveCategories: (data) => request('/section-categories', {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
};

// 操作审计日志 API：用于资料库管理动作回溯。
export const AuditLogAPI = {
  getLogs: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/audit-logs${queryString ? `?${queryString}` : ''}`);
  },
};

// 用户与权限管理 API：管理员维护账号、组织归属和资料权限。
export const UserAPI = {
  getUsers: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/users${queryString ? `?${queryString}` : ''}`);
  },

  getPermissions: () => request('/users/permissions'),

  createUser: (data) => request('/users', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  updateUser: (id, data) => request(`/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  }),

  deleteUser: (id) => request(`/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

// 个人知识空间 API：同步“我的”页书签、个人条目、文件夹和最近阅读。
export const PrivateKnowledgeAPI = {
  getWorkspace: () => request('/private-knowledge'),

  saveWorkspace: (workspace) => request('/private-knowledge', {
    method: 'PUT',
    body: JSON.stringify({ workspace }),
  }),

  deleteWorkspace: () => request('/private-knowledge', { method: 'DELETE' }),

  getReadingHistory: () => request('/private-knowledge/reading-history'),

  saveReadingHistory: (readingHistory) => request('/private-knowledge/reading-history', {
    method: 'PUT',
    body: JSON.stringify({ readingHistory }),
  }),

  getDownloadHistory: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/private-knowledge/download-history${queryString ? `?${queryString}` : ''}`);
  },

  getActivityHistory: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/private-knowledge/activity-history${queryString ? `?${queryString}` : ''}`);
  },

  getLearningProgress: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/private-knowledge/learning-progress${queryString ? `?${queryString}` : ''}`);
  },

  saveLearningProgress: (progress) => request('/private-knowledge/learning-progress', {
    method: 'PUT',
    body: JSON.stringify({ progress }),
  }),

  updateLearningProgress: (documentId, data) => request(`/private-knowledge/learning-progress/${encodeURIComponent(documentId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  }),

  getAgentInteractions: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/private-knowledge/agent-interactions${queryString ? `?${queryString}` : ''}`);
  },

  createAgentInteraction: (interaction) => request('/private-knowledge/agent-interactions', {
    method: 'POST',
    body: JSON.stringify({ interaction }),
  }),

  deleteAgentInteraction: (interactionId) => request(`/private-knowledge/agent-interactions/${encodeURIComponent(interactionId)}`, {
    method: 'DELETE',
  }),

  clearAgentInteractions: () => request('/private-knowledge/agent-interactions', { method: 'DELETE' }),

  getShareRequests: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/private-knowledge/share-requests${queryString ? `?${queryString}` : ''}`);
  },

  createShareRequest: (shareRequest) => request('/private-knowledge/share-requests', {
    method: 'POST',
    body: JSON.stringify({ request: shareRequest }),
  }),

  updateShareRequest: (requestId, data) => request(`/private-knowledge/share-requests/${encodeURIComponent(requestId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  }),
};

// 智能体 API：按登录用户权限检索资料库和个人知识后返回结构化答案。
export const AgentAPI = {
  query: (data) => request('/agent/query', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
};

// 搭子协作状态 API：以登录用户为维度同步本地工作台状态。
export const PartnerStateAPI = {
  getState: () => request('/partner-state'),

  getDomainState: () => request('/partner-state/domain'),

  getMembers: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/partner-state/members${queryString ? `?${queryString}` : ''}`);
  },

  updateMemberPresence: (memberId, data) => request(`/partner-state/members/${encodeURIComponent(memberId)}/presence`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  }),

  getConversations: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/partner-state/conversations${queryString ? `?${queryString}` : ''}`);
  },

  createConversation: (data) => request('/partner-state/conversations', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  updateConversation: (conversationId, changes) => request(`/partner-state/conversations/${encodeURIComponent(conversationId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ changes }),
  }),

  getConversationMessages: (conversationId, params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/partner-state/conversations/${encodeURIComponent(conversationId)}/messages${queryString ? `?${queryString}` : ''}`);
  },

  appendMessage: (conversationId, message) => request(`/partner-state/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    body: JSON.stringify(message),
  }),

  markConversationRead: (conversationId, data = {}) => request(`/partner-state/conversations/${encodeURIComponent(conversationId)}/read`, {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  getTasks: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/partner-state/tasks${queryString ? `?${queryString}` : ''}`);
  },

  updateTask: (taskId, data) => request(`/partner-state/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  }),

  getNotifications: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/partner-state/notifications${queryString ? `?${queryString}` : ''}`);
  },

  createNotifications: (notifications) => request('/partner-state/notifications', {
    method: 'POST',
    body: JSON.stringify({ notifications }),
  }),

  updateNotification: (notificationId, changes) => request(`/partner-state/notifications/${encodeURIComponent(notificationId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ changes }),
  }),

  saveState: (state) => request('/partner-state', {
    method: 'PUT',
    body: JSON.stringify({ state }),
  }),

  deleteState: () => request('/partner-state', { method: 'DELETE' }),
};

// 部门 API
export const DepartmentAPI = {
  // 获取部门列表
  getDepartments: async (params = {}) => {
    try {
      const queryString = new URLSearchParams(params).toString();
      return await request(`/departments${queryString ? `?${queryString}` : ''}`);
    } catch (error) {
      console.warn('获取部门列表失败，使用模拟数据');
      return { departments: [], fallback: true, error: error?.message || '获取部门列表失败' };
    }
  },

  // 获取专业分类
  getProfessions: async () => {
    try {
      return await request('/departments/professions');
    } catch (error) {
      console.warn('获取专业分类失败，使用模拟数据');
      // 返回空的 professions 数组，让前端使用 mockData
      return { professions: [], fallback: true, error: error?.message || '获取专业分类失败' };
    }
  },

  // 获取科室列表
  getSections: async (params = {}) => {
    const normalizedParams = typeof params === 'object' && params !== null
      ? params
      : { professionId: params };
    const cleanParams = Object.fromEntries(
      Object.entries(normalizedParams).filter(([, value]) => value !== undefined && value !== null && value !== '')
    );
    const queryString = new URLSearchParams(cleanParams).toString();
    try {
      return await request(`/departments/sections${queryString ? `?${queryString}` : ''}`);
    } catch (error) {
      console.warn('获取科室列表失败，使用模拟数据');
      return { sections: [], fallback: true, error: error?.message || '获取科室列表失败' };
    }
  },

  // 获取单个部门
  getDepartment: (id) => request(`/departments/${id}`),

  // 获取部门成员
  getDepartmentMembers: (id) => request(`/departments/${id}/members`),

  // 检查权限
  checkPermission: (departmentId, action) => {
    const queryString = new URLSearchParams({ departmentId, action }).toString();
    return request(`/departments/check-permission?${queryString}`);
  }
};

// 知识点API
export const KnowledgePointAPI = {
  // 获取知识点列表
  getKnowledgePoints: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/knowledge-points?${queryString}`);
  },

  // 获取单个知识点
  getKnowledgePoint: (id) => request(`/knowledge-points/${id}`),

  // 创建知识点
  createKnowledgePoint: (data) => request('/knowledge-points', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  // 更新知识点
  updateKnowledgePoint: (id, data) => request(`/knowledge-points/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  // 删除知识点
  deleteKnowledgePoint: (id) => request(`/knowledge-points/${id}`, { method: 'DELETE' }),

  // 收藏/取消收藏
  toggleFavorite: (id) => request(`/knowledge-points/${id}/favorite`, { method: 'POST' })
};

// 认证API
export const AuthAPI = {
  // 健康检查
  health: checkApiHealth,

  // 登录
  login: (email, password) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  }),

  // 注册
  register: (data) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  // 获取当前用户
  getCurrentUser: () => request('/auth/me'),

  // 退出登录
  logout: () => request('/auth/logout', { method: 'POST' })
};

export default {
  isApiConfigured,
  setAuthToken,
  getAuthToken,
  restoreAuthToken,
  subscribeAuthExpired,
  getApiBaseUrl,
  getApiRootUrl,
  checkApiHealth,
  buildApiUrl,
  File: FileAPI,
  LibraryDocument: LibraryDocumentAPI,
  Favorite: FavoriteAPI,
  SectionCategory: SectionCategoryAPI,
  AuditLog: AuditLogAPI,
  User: UserAPI,
  PrivateKnowledge: PrivateKnowledgeAPI,
  Agent: AgentAPI,
  Department: DepartmentAPI,
  KnowledgePoint: KnowledgePointAPI,
  Auth: AuthAPI
};
