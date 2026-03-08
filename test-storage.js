// 测试StorageManager在web环境中的功能
const StorageManager = require('./utils/StorageManager').default;

console.log('=== 测试StorageManager ===');

// 测试isReactNative方法
console.log('isReactNative():', StorageManager.isReactNative());

// 测试获取所有知识点
console.log('\n=== 测试获取所有知识点 ===');
StorageManager.getAllKnowledgePoints()
  .then(knowledgePoints => {
    console.log('获取到的知识点数量:', knowledgePoints.length);
    console.log('知识点数据:', knowledgePoints);
  })
  .catch(error => {
    console.error('获取知识点失败:', error);
  });

// 测试保存知识点
console.log('\n=== 测试保存知识点 ===');
const testKnowledgePoint = {
  id: 1,
  name: '测试知识点',
  description: '这是一个测试知识点',
  department: '测试部门',
  files: []
};

StorageManager.addKnowledgePoint(testKnowledgePoint)
  .then(result => {
    console.log('保存知识点结果:', result);
    // 再次获取所有知识点，验证保存是否成功
    return StorageManager.getAllKnowledgePoints();
  })
  .then(knowledgePoints => {
    console.log('保存后知识点数量:', knowledgePoints.length);
    console.log('保存后知识点数据:', knowledgePoints);
  })
  .catch(error => {
    console.error('保存知识点失败:', error);
  });

// 测试文件操作
console.log('\n=== 测试文件操作 ===');
const testFile = {
  id: 1,
  name: '测试文件.txt',
  size: '1KB',
  type: 'text/plain',
  uploadDate: new Date().toISOString()
};

StorageManager.addFileToKnowledgePoint(1, testFile)
  .then(result => {
    console.log('添加文件结果:', result);
    // 获取文件列表
    return StorageManager.getFilesForKnowledgePoint(1);
  })
  .then(files => {
    console.log('获取到的文件数量:', files.length);
    console.log('文件数据:', files);
  })
  .catch(error => {
    console.error('文件操作失败:', error);
  });

console.log('\n=== 测试完成 ===');
console.log('如果没有出现AsyncStorage相关的错误，说明修复成功！');
