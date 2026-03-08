// API 服务 - 与后端通信
// 注意：当前版本为纯前端版本，所有数据保存在 localStorage
const API_BASE_URL = process.env.API_URL || '';

// 通用请求方法
const request = async (endpoint, options = {}) => {
  // 如果没有配置 API 地址，直接返回错误
  if (!API_BASE_URL) {
    console.warn('API 服务未配置，当前为纯前端模式');
    throw new Error('API 服务不可用：未配置后端地址');
  }
  
  const url = `${API_BASE_URL}${endpoint}`;
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
  };

  // 从本地存储获取token
  let token = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    token = localStorage.getItem('authToken');
  }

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
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || '请求失败');
    }

    return data;
  } catch (error) {
    console.error(`API 请求失败：${endpoint}`, error);
    // 如果是网络连接错误，提示用户
    if (error.message.includes('ERR_CONNECTION_REFUSED') || 
        error.message.includes('NetworkError') ||
        error.message.includes('Failed to fetch')) {
      console.warn('无法连接到后端 API，请检查后端服务是否启动，或切换到纯前端模式');
    }
    throw error;
  }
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
    formData.append('file', file);
    
    Object.keys(metadata).forEach(key => {
      formData.append(key, metadata[key]);
    });

    const url = `${API_BASE_URL}/files`;
    let token = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      token = localStorage.getItem('authToken');
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: formData
    });

    return response.json();
  },

  // 更新文件信息
  updateFile: (id, data) => request(`/files/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data)
  }),

  // 删除文件
  deleteFile: (id) => request(`/files/${id}`, { method: 'DELETE' }),

  // 下载文件
  downloadFile: async (id) => {
    const url = `${API_BASE_URL}/files/${id}/download`;
    let token = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      token = localStorage.getItem('authToken');
    }

    const response = await fetch(url, {
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      }
    });

    return response.json();
  },

  // 获取文件版本历史
  getFileVersions: (id) => request(`/files/${id}/versions`),

  // 上传新版本
  uploadNewVersion: async (id, file, changeLog) => {
    const formData = new FormData();
    formData.append('file', file);
    if (changeLog) {
      formData.append('changeLog', changeLog);
    }

    const url = `${API_BASE_URL}/files/${id}/versions`;
    let token = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      token = localStorage.getItem('authToken');
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: formData
    });

    return response.json();
  },

  // 收藏/取消收藏
  toggleFavorite: (id) => request(`/files/${id}/favorite`, { method: 'POST' })
};

// 评论API
export const CommentAPI = {
  // 获取评论列表
  getComments: (params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/comments?${queryString}`);
  },

  // 获取单个评论
  getComment: (id) => request(`/comments/${id}`),

  // 创建评论
  createComment: (data) => request('/comments', {
    method: 'POST',
    body: JSON.stringify(data)
  }),

  // 更新评论
  updateComment: (id, content) => request(`/comments/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ content })
  }),

  // 删除评论
  deleteComment: (id) => request(`/comments/${id}`, { method: 'DELETE' }),

  // 点赞/取消点赞
  toggleLike: (id) => request(`/comments/${id}/like`, { method: 'POST' }),

  // 获取回复列表
  getReplies: (id, params = {}) => {
    const queryString = new URLSearchParams(params).toString();
    return request(`/comments/${id}/replies?${queryString}`);
  }
};

// 部门 API
export const DepartmentAPI = {
  // 获取部门列表
  getDepartments: async (params = {}) => {
    try {
      const queryString = new URLSearchParams(params).toString();
      return await request(`/departments?${queryString}`);
    } catch (error) {
      console.warn('获取部门列表失败，使用模拟数据');
      return { departments: [] };
    }
  },

  // 获取专业分类
  getProfessions: async () => {
    try {
      return await request('/departments/professions');
    } catch (error) {
      console.warn('获取专业分类失败，使用模拟数据');
      // 返回空的 professions 数组，让前端使用 mockData
      return { professions: [] };
    }
  },

  // 获取科室列表
  getSections: (professionId) => {
    const queryString = professionId ? `?professionId=${professionId}` : '';
    return request(`/departments/sections${queryString}`);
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
  getCurrentUser: () => request('/auth/me')
};

export default {
  File: FileAPI,
  Comment: CommentAPI,
  Department: DepartmentAPI,
  KnowledgePoint: KnowledgePointAPI,
  Auth: AuthAPI
};
