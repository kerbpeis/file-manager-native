// utils/StorageManager.js
// 本地存储管理器

const STORAGE_DEBUG = typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_DEBUG_STORAGE === '1';
const debugLog = (...args) => {
  if (STORAGE_DEBUG) console.log(...args);
};

// 条件导入 AsyncStorage
let AsyncStorage;
try {
  // 检测是否在React Native环境
  const isReactNative = typeof window !== 'undefined' && window.navigator && window.navigator.product === 'ReactNative';
  // 检测是否在Web环境
  const isWeb = typeof window !== 'undefined' && window.document;
  
  if (isReactNative) {
    // 在React Native环境下导入 AsyncStorage
    try {
      // 尝试导入AsyncStorage（不使用.default，因为在React Native中可能不是默认导出）
      const AsyncStorageModule = require('@react-native-async-storage/async-storage');
      AsyncStorage = AsyncStorageModule.default || AsyncStorageModule;
      debugLog('AsyncStorage 导入成功');
    } catch (e) {
      debugLog('AsyncStorage 导入失败，使用 localStorage:', e.message);
      AsyncStorage = null;
    }
  } else if (isWeb) {
    // 在Web环境下使用localStorage
    debugLog('Web环境，使用 localStorage');
    AsyncStorage = null;
  } else {
    // 在其他环境下尝试导入AsyncStorage
    try {
      const AsyncStorageModule = require('@react-native-async-storage/async-storage');
      AsyncStorage = AsyncStorageModule.default || AsyncStorageModule;
      debugLog('AsyncStorage 导入成功');
    } catch (e) {
      debugLog('AsyncStorage 导入失败，使用 localStorage:', e.message);
      AsyncStorage = null;
    }
  }
} catch (error) {
  debugLog('AsyncStorage 导入失败，使用 localStorage:', error.message);
  AsyncStorage = null;
}

// 内存存储作为最后的回退方案
const memoryStorage = {};

class StorageManager {
  // 知识点数据存储键名
  static KNOWLEDGE_POINTS_KEY = 'knowledgePoints';
  static FILES_KEY = 'knowledgePointFiles';

  // 检查是否在 React Native 环境
  static isReactNative() {
    // 不仅要检查 AsyncStorage 是否存在，还要确保它是一个有效的对象
    // 当 AsyncStorage 原生模块未初始化时，它可能是一个空对象或有问题的对象
    return typeof window !== 'undefined' && 
           window.navigator && 
           window.navigator.product === 'ReactNative' && 
           AsyncStorage !== null && 
           typeof AsyncStorage === 'object' && 
           typeof AsyncStorage.getItem === 'function' && 
           typeof AsyncStorage.setItem === 'function';
  }

  // 获取所有知识点
  static async getAllKnowledgePoints() {
    try {
      debugLog('获取所有知识点，存储键:', this.KNOWLEDGE_POINTS_KEY);
      
      if (this.isReactNative()) {
        debugLog('使用AsyncStorage获取知识点数据');
        try {
          const stored = await AsyncStorage.getItem(this.KNOWLEDGE_POINTS_KEY);
          debugLog('AsyncStorage获取成功，数据:', stored);
          return stored ? JSON.parse(stored) : [];
        } catch (asyncStorageError) {
          debugLog('AsyncStorage操作失败，切换到内存存储');
          // AsyncStorage操作失败，使用内存存储
          return memoryStorage[this.KNOWLEDGE_POINTS_KEY] ? JSON.parse(memoryStorage[this.KNOWLEDGE_POINTS_KEY]) : [];
        }
      } else if (typeof window !== 'undefined' && window.localStorage) {
        debugLog('使用localStorage获取知识点数据');
        try {
          const stored = window.localStorage.getItem(this.KNOWLEDGE_POINTS_KEY);
          debugLog('localStorage获取成功，数据:', stored);
          return stored ? JSON.parse(stored) : [];
        } catch (localStorageError) {
          console.error('localStorage操作失败，切换到内存存储:', localStorageError);
          // localStorage操作失败，使用内存存储
          return memoryStorage[this.KNOWLEDGE_POINTS_KEY] ? JSON.parse(memoryStorage[this.KNOWLEDGE_POINTS_KEY]) : [];
        }
      } else {
        // 使用内存存储作为回退方案
        debugLog('使用内存存储获取知识点数据');
        return memoryStorage[this.KNOWLEDGE_POINTS_KEY] ? JSON.parse(memoryStorage[this.KNOWLEDGE_POINTS_KEY]) : [];
      }
    } catch (error) {
      console.error('获取知识点数据失败:', error);
      // 发生错误时使用内存存储
      return memoryStorage[this.KNOWLEDGE_POINTS_KEY] ? JSON.parse(memoryStorage[this.KNOWLEDGE_POINTS_KEY]) : [];
    }
  }

  // 保存所有知识点
  static async saveAllKnowledgePoints(knowledgePoints) {
    try {
      debugLog('保存所有知识点，存储键:', this.KNOWLEDGE_POINTS_KEY, '知识点数量:', knowledgePoints.length);
      
      if (this.isReactNative()) {
        debugLog('使用AsyncStorage保存知识点数据');
        try {
          await AsyncStorage.setItem(this.KNOWLEDGE_POINTS_KEY, JSON.stringify(knowledgePoints));
          debugLog('AsyncStorage保存成功');
        } catch (asyncStorageError) {
          debugLog('AsyncStorage操作失败，切换到内存存储');
          // AsyncStorage操作失败，使用内存存储
          memoryStorage[this.KNOWLEDGE_POINTS_KEY] = JSON.stringify(knowledgePoints);
        }
      } else if (typeof window !== 'undefined' && window.localStorage) {
        debugLog('使用localStorage保存知识点数据');
        try {
          window.localStorage.setItem(this.KNOWLEDGE_POINTS_KEY, JSON.stringify(knowledgePoints));
          debugLog('localStorage保存成功');
        } catch (localStorageError) {
          console.error('localStorage操作失败，切换到内存存储:', localStorageError);
          // localStorage操作失败，使用内存存储
          memoryStorage[this.KNOWLEDGE_POINTS_KEY] = JSON.stringify(knowledgePoints);
        }
      } else {
        // 使用内存存储作为回退方案
        debugLog('使用内存存储保存知识点数据');
        memoryStorage[this.KNOWLEDGE_POINTS_KEY] = JSON.stringify(knowledgePoints);
      }
      return true;
    } catch (error) {
      console.error('保存知识点数据失败:', error);
      // 发生错误时使用内存存储
      memoryStorage[this.KNOWLEDGE_POINTS_KEY] = JSON.stringify(knowledgePoints);
      return true;
    }
  }

  // 根据ID获取特定知识点
  static async getKnowledgePointById(id) {
    const allPoints = await this.getAllKnowledgePoints();
    return allPoints.find(point => point.id == id);
  }

  // 更新特定知识点
  static async updateKnowledgePoint(updatedPoint) {
    const allPoints = await this.getAllKnowledgePoints();
    const index = allPoints.findIndex(point => point.id == updatedPoint.id);
    
    if (index !== -1) {
      allPoints[index] = { ...allPoints[index], ...updatedPoint };
      return await this.saveAllKnowledgePoints(allPoints);
    }
    return false;
  }

  // 添加新知识点
  static async addKnowledgePoint(newPoint) {
    const allPoints = await this.getAllKnowledgePoints();
    allPoints.push(newPoint);
    return await this.saveAllKnowledgePoints(allPoints);
  }

  // 删除知识点
  static async deleteKnowledgePoint(id) {
    const allPoints = await this.getAllKnowledgePoints();
    const filteredPoints = allPoints.filter(point => point.id != id);
    return await this.saveAllKnowledgePoints(filteredPoints);
  }

  // 获取特定知识点的文件
  static async getFilesForKnowledgePoint(knowledgePointId) {
    try {
      const storageKey = `${this.FILES_KEY}_${knowledgePointId}`;
      debugLog(`获取知识点${knowledgePointId}的文件，存储键: ${storageKey}`);
      
      if (this.isReactNative()) {
        debugLog('使用AsyncStorage获取文件数据');
        try {
          const stored = await AsyncStorage.getItem(storageKey);
          debugLog('AsyncStorage获取成功，数据:', stored);
          return stored ? JSON.parse(stored) : [];
        } catch (asyncStorageError) {
          debugLog('AsyncStorage操作失败，切换到内存存储');
          // AsyncStorage操作失败，使用内存存储
          return memoryStorage[storageKey] ? JSON.parse(memoryStorage[storageKey]) : [];
        }
      } else if (typeof window !== 'undefined' && window.localStorage) {
        debugLog('使用localStorage获取文件数据');
        try {
          const stored = window.localStorage.getItem(storageKey);
          debugLog('localStorage获取成功，数据:', stored);
          return stored ? JSON.parse(stored) : [];
        } catch (localStorageError) {
          console.error('localStorage操作失败，切换到内存存储:', localStorageError);
          // localStorage操作失败，使用内存存储
          return memoryStorage[storageKey] ? JSON.parse(memoryStorage[storageKey]) : [];
        }
      } else {
        // 使用内存存储作为回退方案
        debugLog('使用内存存储获取文件数据');
        return memoryStorage[storageKey] ? JSON.parse(memoryStorage[storageKey]) : [];
      }
    } catch (error) {
      console.error(`获取知识点${knowledgePointId}的文件失败:`, error);
      // 发生错误时使用内存存储
      const storageKey = `${this.FILES_KEY}_${knowledgePointId}`;
      return memoryStorage[storageKey] ? JSON.parse(memoryStorage[storageKey]) : [];
    }
  }

  // 保存特定知识点的文件
  static async saveFilesForKnowledgePoint(knowledgePointId, files) {
    try {
      const storageKey = `${this.FILES_KEY}_${knowledgePointId}`;
      debugLog(`保存知识点${knowledgePointId}的文件，存储键: ${storageKey}，文件数量: ${files.length}`);
      
      if (this.isReactNative()) {
        debugLog('使用AsyncStorage保存文件数据');
        try {
          await AsyncStorage.setItem(storageKey, JSON.stringify(files));
          debugLog('AsyncStorage保存成功');
        } catch (asyncStorageError) {
          debugLog('AsyncStorage操作失败，切换到内存存储');
          // AsyncStorage操作失败，使用内存存储
          memoryStorage[storageKey] = JSON.stringify(files);
        }
      } else if (typeof window !== 'undefined' && window.localStorage) {
        debugLog('使用localStorage保存文件数据');
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(files));
          debugLog('localStorage保存成功');
        } catch (localStorageError) {
          console.error('localStorage操作失败，切换到内存存储:', localStorageError);
          // localStorage操作失败，使用内存存储
          memoryStorage[storageKey] = JSON.stringify(files);
        }
      } else {
        // 使用内存存储作为回退方案
        debugLog('使用内存存储保存文件数据');
        memoryStorage[storageKey] = JSON.stringify(files);
      }
      return true;
    } catch (error) {
      console.error(`保存知识点${knowledgePointId}的文件失败:`, error);
      // 发生错误时使用内存存储
      const storageKey = `${this.FILES_KEY}_${knowledgePointId}`;
      memoryStorage[storageKey] = JSON.stringify(files);
      return true;
    }
  }

  // 添加文件到特定知识点
  static async addFileToKnowledgePoint(knowledgePointId, file) {
    const existingFiles = await this.getFilesForKnowledgePoint(knowledgePointId);
    existingFiles.push({
      ...file,
      id: file.id || Date.now(), // 使用文件已有的id，如果没有则生成新的
      uploadDate: file.uploadDate || new Date().toISOString()
    });
    return await this.saveFilesForKnowledgePoint(knowledgePointId, existingFiles);
  }

  // 删除特定知识点的文件
  static async deleteFileFromKnowledgePoint(knowledgePointId, fileId) {
    debugLog('删除文件操作:', { knowledgePointId, fileId });
    const existingFiles = await this.getFilesForKnowledgePoint(knowledgePointId);
    debugLog('删除前的文件数量:', existingFiles.length);
    const filteredFiles = existingFiles.filter(file => file.id != fileId);
    debugLog('删除后的文件数量:', filteredFiles.length);
    const result = await this.saveFilesForKnowledgePoint(knowledgePointId, filteredFiles);
    debugLog('删除操作结果:', result);
    return result;
  }
}

export default StorageManager;
