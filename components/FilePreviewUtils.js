/**
 * 文件预览工具 - 知识卡详情页文件预览功能
 * 支持图片、文本、PDF、Office、视频、音频等多种格式
 */

import { Linking } from 'react-native';

const FILE_PREVIEW_DEBUG = typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_DEBUG_FILE_PREVIEW === '1';
const debugLog = (...args) => {
  if (FILE_PREVIEW_DEBUG) console.log(...args);
};

// 可预览的图片格式（含 SVG）
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'];

// 可预览的文本格式
const TEXT_EXTENSIONS = ['txt', 'html', 'htm', 'md', 'css', 'js', 'json', 'xml', 'csv', 'yaml', 'yml', 'ts', 'tsx', 'jsx'];

// Office 文档格式
const OFFICE_EXTENSIONS = ['xlsx', 'xls', 'docx', 'doc', 'pptx', 'ppt'];

// 视频格式
const VIDEO_EXTENSIONS = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm'];

// 音频格式
const AUDIO_EXTENSIONS = ['mp3', 'wav', 'ogg', 'm4a', 'flac'];

/**
 * 创建通用模态框结构
 */
const createModalFrame = (title, onClose) => {
  const modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.95);display:flex;flex-direction:column;z-index:9999;cursor:zoom-out';

  const header = document.createElement('div');
  header.style.cssText = 'background:rgba(0,0,0,0.8);color:white;padding:15px 20px;display:flex;justify-content:space-between;align-items:center';

  const titleEl = document.createElement('h3');
  titleEl.textContent = title;
  titleEl.style.cssText = 'margin:0;font-size:18px';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '×';
  closeBtn.style.cssText = 'background:transparent;color:white;border:none;font-size:24px;cursor:pointer;padding:0;width:30px;height:30px;display:flex;align-items:center;justify-content:center';
  closeBtn.onclick = () => {
    document.body.removeChild(modal);
    onClose?.();
  };

  modal.onclick = (e) => {
    if (e.target === modal) {
      document.body.removeChild(modal);
      onClose?.();
    }
  };

  header.appendChild(titleEl);
  header.appendChild(closeBtn);
  modal.appendChild(header);
  return { modal, header };
};

/**
 * 创建内容区域
 */
const createContentArea = (flexCenter = true) => {
  const content = document.createElement('div');
  content.style.cssText = `flex:1;padding:20px;display:flex;flex-direction:column;${flexCenter ? 'align-items:center;justify-content:center' : 'overflow:auto'}`;
  return content;
};

/**
 * 显示错误/回退界面
 */
const showErrorFallback = (content, file, message) => {
  const modal = content.closest('[style*="position:fixed"]') || content.parentElement;
  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'text-align:center;color:white;';
  wrapper.innerHTML = `<div style="font-size:48px;margin-bottom:20px;">⚠️</div><h3>${message}</h3><p>${file.name}</p>`;
  const btnGroup = document.createElement('div');
  btnGroup.style.cssText = 'margin-top:20px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;';
  const downloadBtn = document.createElement('button');
  downloadBtn.textContent = '下载文件';
  downloadBtn.style.cssText = 'background:#10B981;color:white;border:none;padding:12px 24px;border-radius:6px;cursor:pointer;';
  downloadBtn.onclick = () => {
    const link = document.createElement('a');
    link.href = file.content || file.uri;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (modal && modal.parentNode) modal.remove();
  };
  const closeBtn = document.createElement('button');
  closeBtn.textContent = '关闭';
  closeBtn.style.cssText = 'background:#3B82F6;color:white;border:none;padding:12px 24px;border-radius:6px;cursor:pointer;';
  closeBtn.onclick = () => { if (modal && modal.parentNode) modal.remove(); };
  btnGroup.appendChild(downloadBtn);
  btnGroup.appendChild(closeBtn);
  wrapper.appendChild(btnGroup);
  content.innerHTML = '';
  content.appendChild(wrapper);
};

/**
 * 图片预览
 */
export const showImagePreview = (file) => {
  const { modal, header } = createModalFrame(file.name);
  const content = createContentArea();

  const img = document.createElement('img');
  img.src = file.content || file.uri;
  img.style.cssText = 'max-width:90%;max-height:80%;object-fit:contain;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,0.3)';
  img.onerror = () => showErrorFallback(content, file, '图片加载失败');

  content.appendChild(img);
  modal.appendChild(content);
  document.body.appendChild(modal);
};

/**
 * 获取文本内容 - 支持 content (base64) 和 uri (fetch)
 */
const getTextContent = async (file) => {
  if (file.content) {
    try {
      const base64Content = file.content.split(',')[1];
      return base64Content ? atob(base64Content) : '';
    } catch {
      return '文件内容无法解码';
    }
  }
  if (file.uri) {
    try {
      const res = await fetch(file.uri);
      return await res.text();
    } catch (e) {
      console.error('获取文本内容失败:', e);
      return '无法加载文件内容';
    }
  }
  return '文件内容不可用';
};

/**
 * 文本预览
 */
export const showTextPreview = async (file) => {
  const { modal, header } = createModalFrame(file.name);
  const content = createContentArea(false);
  content.style.overflow = 'auto';

  content.innerHTML = '<div style="color:white;text-align:center;padding:20px;">加载中...</div>';
  modal.appendChild(content);
  document.body.appendChild(modal);

  const decodedContent = await getTextContent(file);

  content.innerHTML = '';
  const pre = document.createElement('pre');
  pre.style.cssText = 'background:#1E1E1E;color:#D4D4D4;padding:20px;border-radius:8px;white-space:pre-wrap;font-family:Monaco,Consolas,monospace;font-size:14px;line-height:1.5;margin:0;flex:1';

  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'csv') {
    const lines = decodedContent.split('\n').filter(l => l.trim());
    const table = document.createElement('table');
    table.style.cssText = 'border-collapse:collapse;width:100%;font-size:13px';
    lines.slice(0, 100).forEach((line, i) => {
      const tr = document.createElement('tr');
      const cells = line.split(',').map(c => c.replace(/^"|"$/g, '').trim());
      cells.forEach(cell => {
        const td = document.createElement(i === 0 ? 'th' : 'td');
        td.textContent = cell;
        td.style.cssText = 'border:1px solid #444;padding:8px;text-align:left';
        if (i === 0) td.style.background = '#2D2D2D';
        tr.appendChild(td);
      });
      table.appendChild(tr);
    });
    if (lines.length > 100) {
      const more = document.createElement('p');
      more.style.color = '#9CA3AF';
      more.textContent = `... 仅显示前 100 行，共 ${lines.length} 行`;
      pre.appendChild(table);
      pre.appendChild(more);
    } else {
      pre.appendChild(table);
    }
  } else {
    pre.textContent = decodedContent;
  }

  const copyBtn = document.createElement('button');
  copyBtn.textContent = '复制内容';
  copyBtn.style.cssText = 'background:#10B981;color:white;border:none;padding:10px 15px;border-radius:6px;cursor:pointer;margin-top:15px;align-self:flex-start';
  copyBtn.onclick = () => {
    navigator.clipboard.writeText(decodedContent).then(() => {
      copyBtn.textContent = '已复制!';
      copyBtn.style.background = '#3B82F6';
      setTimeout(() => {
        copyBtn.textContent = '复制内容';
        copyBtn.style.background = '#10B981';
      }, 2000);
    });
  };

  content.appendChild(pre);
  content.appendChild(copyBtn);
};

/**
 * PDF 预览
 */
export const showPdfPreview = (file) => {
  const { modal, header } = createModalFrame(file.name);
  const content = createContentArea();

  const iframe = document.createElement('iframe');
  iframe.src = file.content || file.uri;
  iframe.style.cssText = 'width:90%;height:90%;border:none;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,0.3)';
  iframe.onerror = () => showErrorFallback(content, file, 'PDF 加载失败');

  content.appendChild(iframe);
  modal.appendChild(content);
  document.body.appendChild(modal);
};

/**
 * 视频预览
 */
export const showVideoPreview = (file) => {
  const { modal, header } = createModalFrame(file.name);
  const content = createContentArea();

  const video = document.createElement('video');
  video.src = file.content || file.uri;
  video.style.cssText = 'max-width:90%;max-height:80%;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,0.3)';
  video.controls = true;
  video.onerror = () => showErrorFallback(content, file, '视频加载失败');

  content.appendChild(video);
  modal.appendChild(content);
  document.body.appendChild(modal);
};

/**
 * 音频预览
 */
export const showAudioPreview = (file) => {
  const { modal, header } = createModalFrame(file.name);
  const content = createContentArea();

  const container = document.createElement('div');
  container.style.cssText = 'background:white;padding:30px;border-radius:12px;text-align:center;max-width:500px;width:90%';

  const audio = document.createElement('audio');
  audio.src = file.content || file.uri;
  audio.controls = true;
  audio.style.cssText = 'width:100%;margin-top:20px';
  audio.onerror = () => {
    container.innerHTML = `
      <div style="text-align:center;">
        <div style="font-size:48px;margin-bottom:20px;">🎵</div>
        <h3>音频加载失败</h3>
        <p>${file.name}</p>
        <button onclick="this.closest('[style*=\"position:fixed\"]')?.remove()" 
                style="background:#3B82F6;color:white;border:none;padding:10px 20px;border-radius:6px;cursor:pointer;margin-top:15px;">
          关闭
        </button>
      </div>
    `;
  };

  container.innerHTML = '<div style="font-size:48px;margin-bottom:20px;">🎵</div><h3>' + file.name + '</h3><p>音频文件</p>';
  container.appendChild(audio);
  content.appendChild(container);
  modal.appendChild(content);
  document.body.appendChild(modal);
};

/**
 * Office 文档预览
 */
export const showOfficePreview = (file) => {
  const fileUrl = file.content || file.uri;
  const { modal, header } = createModalFrame(file.name);
  const content = createContentArea();

  if (fileUrl.startsWith('data:')) {
    // 对于base64数据，显示文件信息并提供下载选项
    content.innerHTML = `
      <div style="text-align:center;color:white;max-width:500px;">
        <div style="font-size:48px;margin-bottom:20px;">📄</div>
        <h3>Office 文档</h3>
        <div style="background:rgba(255,255,255,0.1);padding:20px;border-radius:12px;margin:20px 0;text-align:left;">
          <p><strong>文件名:</strong> ${file.name}</p>
          <p><strong>文件大小:</strong> ${file.size || '-'}</p>
          <p><strong>上传日期:</strong> ${file.date || '-'}</p>
          <p><strong>文件类型:</strong> ${file.type || '-'}</p>
        </div>
        <div style="margin:25px 0;padding:15px;background:rgba(59,130,246,0.2);border-radius:8px;border:1px solid rgba(59,130,246,0.5);">
          <p style="margin:0;color:#93C5FD;font-size:14px;line-height:1.5;">
            <strong>💡 提示：</strong><br>
            本地存储格式，无法直接在线预览。<br>
            请下载文件后使用相应的Office软件打开查看。
          </p>
        </div>
        <div style="margin-top:30px;display:flex;gap:15px;justify-content:center;flex-wrap:wrap;">
          <button onclick="
            // 创建下载链接并触发下载
            const link = document.createElement('a');
            link.href = '${fileUrl.replace(/'/g, "\\'")}';
            link.download = '${file.name.replace(/'/g, "\\'")}';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // 关闭模态框
            const modal = this.closest('[style*=\"position:fixed\"]');
            if (modal && modal.parentNode) modal.remove();
          " style="background:#10B981;color:white;border:none;padding:14px 28px;border-radius:8px;cursor:pointer;font-size:16px;font-weight:500;min-width:120px;">
            下载文件
          </button>
          <button onclick="this.closest('[style*=\"position:fixed\"]')?.remove()" 
                  style="background:#3B82F6;color:white;border:none;padding:14px 28px;border-radius:8px;cursor:pointer;font-size:16px;font-weight:500;min-width:120px;">
            关闭
          </button>
        </div>
        <div style="margin-top:25px;font-size:13px;color:#9CA3AF;line-height:1.6;text-align:left;">
          <p><strong>💡 使用建议：</strong></p>
          <p>• 点击<strong>下载文件</strong>保存到本地后用Office软件打开</p>
          <p>• 支持的格式：Word、Excel、PowerPoint等Office文档</p>
          <p>• 浏览器安全策略可能限制在线预览功能</p>
          <p>• 生产环境可考虑使用云端Office预览服务</p>
        </div>
      </div>
    `;
  } else {
    // 对于普通URL，尝试多种预览服务
    const iframe = document.createElement('iframe');
    
    // 优先尝试Microsoft Office Online Viewer
    const officeOnlineUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(fileUrl)}`;
    
    // 备选Google Docs Viewer
    const googleDocsUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`;
    
    iframe.src = officeOnlineUrl;
    iframe.style.cssText = 'width:90%;height:90%;border:none;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,0.3)';
    
    // 如果Office Online失败，尝试Google Docs
    iframe.onerror = () => {
      debugLog('Office Online预览失败，尝试Google Docs Viewer');
      iframe.src = googleDocsUrl;
      
      // 如果Google Docs也失败，则显示错误回退
      iframe.onerror = () => {
        debugLog('Google Docs Viewer也失败');
        content.innerHTML = `
          <div style="text-align:center;color:white;max-width:500px;">
            <div style="font-size:48px;margin-bottom:20px;">⚠️</div>
            <h3>在线预览失败</h3>
            <p>无法在线预览文件: ${file.name}</p>
            <p style="margin-top:20px;color:#9CA3AF;">可能的原因：</p>
            <ul style="text-align:left;color:#9CA3AF;margin:15px 0;">
              <li>文件格式不受支持</li>
              <li>文件过大</li>
              <li>网络连接问题</li>
              <li>安全策略限制</li>
              <li>跨域请求被阻止</li>
            </ul>
            <div style="margin-top:30px;display:flex;gap:15px;justify-content:center;flex-wrap:wrap;">
              <button onclick="
                const link=document.createElement('a');
                link.href='${fileUrl.replace(/'/g, "\\'")}';
                link.download='${file.name.replace(/'/g, "\\'")}';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                
                // 关闭模态框
                const modal = this.closest('[style*=\"position:fixed\"]');
                if (modal && modal.parentNode) modal.remove();
              " style="background:#10B981;color:white;border:none;padding:14px 28px;border-radius:8px;cursor:pointer;font-size:16px;font-weight:500;min-width:120px;">
                下载文件
              </button>
              <button onclick="this.closest('[style*=\"position:fixed\"]')?.remove()" 
                      style="background:#3B82F6;color:white;border:none;padding:14px 28px;border-radius:8px;cursor:pointer;font-size:16px;font-weight:500;min-width:120px;">
                关闭
              </button>
            </div>
          </div>
        `;
      };
    };
    
    content.appendChild(iframe);
  }

  modal.appendChild(content);
  document.body.appendChild(modal);
};

/**
 * 显示文件信息模态框（无预览或预览失败时）
 */
export const showFileInfoModal = (file, showPreviewButton = false) => {
  const modal = document.createElement('div');
  modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.9);display:flex;flex-direction:column;z-index:9999';

  const header = document.createElement('div');
  header.style.cssText = 'background:rgba(0,0,0,0.8);color:white;padding:15px 20px;display:flex;justify-content:space-between;align-items:center';

  const title = document.createElement('h3');
  title.textContent = file.name;
  title.style.margin = '0';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '×';
  closeBtn.style.cssText = 'background:transparent;color:white;border:none;font-size:24px;cursor:pointer;padding:0;width:30px;height:30px;display:flex;align-items:center;justify-content:center';
  closeBtn.onclick = () => document.body.removeChild(modal);

  header.appendChild(title);
  header.appendChild(closeBtn);

  const content = document.createElement('div');
  content.style.cssText = 'flex:1;padding:20px;display:flex;flex-direction:column;align-items:center;justify-content:center';

  const fileInfo = document.createElement('div');
  fileInfo.style.cssText = 'background:white;padding:30px;border-radius:12px;max-width:500px;width:90%;box-shadow:0 4px 20px rgba(0,0,0,0.2)';

  const infoList = document.createElement('ul');
  infoList.style.cssText = 'list-style:none;padding:0;margin:0';

  [{ label: '文件名', value: file.name }, { label: '文件类型', value: file.type }, { label: '文件大小', value: file.size }, { label: '上传日期', value: file.date }].forEach(item => {
    const li = document.createElement('li');
    li.style.cssText = 'display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid #eee;font-size:14px';
    li.innerHTML = `<span style="font-weight:bold;color:#666">${item.label}:</span><span style="margin-left:10px;color:#333">${item.value || '-'}</span>`;
    infoList.appendChild(li);
  });

  fileInfo.appendChild(infoList);

  if (showPreviewButton && (file.content || file.uri)) {
    const previewBtn = document.createElement('button');
    previewBtn.textContent = '尝试在线预览';
    previewBtn.style.cssText = 'background:#10B981;color:white;border:none;padding:12px 24px;border-radius:6px;cursor:pointer;margin-top:20px;width:100%;font-size:16px;font-weight:500';
    previewBtn.onclick = () => {
      const link = document.createElement('a');
      link.href = file.content || file.uri;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };
    fileInfo.appendChild(previewBtn);
  }

  const downloadBtn = document.createElement('button');
  downloadBtn.textContent = '下载文件';
  downloadBtn.style.cssText = 'background:#3B82F6;color:white;border:none;padding:12px 24px;border-radius:6px;cursor:pointer;margin-top:10px;width:100%;font-size:16px;font-weight:500';
  downloadBtn.onclick = () => {
    const link = document.createElement('a');
    link.href = file.content || file.uri;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  fileInfo.appendChild(downloadBtn);

  content.appendChild(fileInfo);
  modal.appendChild(header);
  modal.appendChild(content);
  document.body.appendChild(modal);
};

/**
 * Web 平台统一预览入口
 */
export const previewFileOnWeb = async (file) => {
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (IMAGE_EXTENSIONS.includes(ext)) {
    showImagePreview(file);
    return;
  }
  if (TEXT_EXTENSIONS.includes(ext)) {
    await showTextPreview(file);
    return;
  }
  if (ext === 'pdf') {
    showPdfPreview(file);
    return;
  }
  if (OFFICE_EXTENSIONS.includes(ext)) {
    showOfficePreview(file);
    return;
  }
  if (VIDEO_EXTENSIONS.includes(ext)) {
    showVideoPreview(file);
    return;
  }
  if (AUDIO_EXTENSIONS.includes(ext)) {
    showAudioPreview(file);
    return;
  }

  showFileInfoModal(file, !!(file.content || file.uri));
};

/**
 * 移动平台预览 - 使用系统应用打开
 */
export const previewFileOnMobile = async (file, Alert) => {
  const fileUri = file.content || file.uri;
  if (!fileUri) {
    Alert.alert('错误', '文件内容不可用');
    return;
  }

  if (fileUri.startsWith('data:')) {
    Alert.alert('文件预览', `${file.name}\n\nBase64 格式文件建议在 Web 端预览，或通过分享/导出后使用系统应用打开。`);
    return;
  }

  try {
    const canOpen = await Linking.canOpenURL(fileUri);
    if (canOpen) {
      await Linking.openURL(fileUri);
    } else {
      Alert.alert('提示', `正在打开文件: ${file.name}`, [
        { text: '确定', onPress: () => Linking.openURL(fileUri).catch(() => Alert.alert('错误', '无法打开文件')) }
      ]);
    }
  } catch (e) {
    Alert.alert('错误', '无法打开文件，请尝试下载后查看');
  }
};
