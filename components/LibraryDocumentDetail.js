import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadows } from '../constants/theme';
import {
  deleteLibraryDocument,
  downloadLibraryDocument,
  getLibraryEffectState,
  getLibraryFileType,
  getLibraryReviewState,
  publishLibraryDocumentVersion,
  updateLibraryDocument,
} from '../services/LibraryDocumentService';

const documentCategories = ['国家规程', '企业标准', '措施模板', '验收清单', '操作流程'];

const formatDate = (value) => {
  if (!value) return '未设置';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const getPreviewSections = (document) => [
  {
    id: 'scope',
    title: '适用范围',
    body: `本资料适用于${document.profession}专业${document.section}相关工作。资料库仅收录已明确、已生效文件，执行前请确认当前版本为${document.version}并结合现场条件使用。`,
  },
  {
    id: 'requirements',
    title: '核心要求',
    body: document.summary || '暂无内容摘要。',
  },
  {
    id: 'execution',
    title: '执行与留痕',
    body: '正式执行前完成风险辨识、审批和班前贯彻；执行过程记录关键参数、现场确认与异常处置；结束后归档审批记录、成果文件和复核结论。',
  },
];

const stringifyTags = (tags) => (tags || []).join('、');

const detailFileTypeLabels = {
  pdf: 'PDF',
  word: 'Word 文档',
  spreadsheet: '表格文件',
  presentation: '演示文稿',
  image: '图片文件',
  text: '文本文件',
  archive: '压缩包',
  other: '其他文件',
};

const detailTonePalette = {
  success: { background: colors.successSoft, color: colors.successText, icon: 'check-circle-outline' },
  warning: { background: colors.warningSoft, color: colors.warningText, icon: 'calendar-clock-outline' },
  error: { background: colors.errorSoft, color: colors.errorText, icon: 'alert-circle-outline' },
  neutral: { background: colors.surfaceMuted, color: colors.textSecondary, icon: 'calendar-blank-outline' },
};

const getDetailStateVisual = (state) => ({
  ...state,
  ...(detailTonePalette[state.tone] || detailTonePalette.neutral),
});

const buildEditForm = (document) => ({
  title: document?.title || '',
  category: document?.category || '措施模板',
  profession: document?.profession || '',
  section: document?.section || '',
  effectiveDate: document?.effectiveDate || '',
  reviewDate: document?.reviewDate || '',
  issuer: document?.issuer || document?.owner || '',
  approver: document?.approver || '',
  tags: stringifyTags(document?.tags),
  summary: document?.summary || '',
  visibility: document?.visibility || 'department',
});

const DetailHeaderButton = ({ icon, label, onPress, disabled }) => (
  <TouchableOpacity
    style={[styles.headerButton, disabled && styles.disabled]}
    onPress={onPress}
    disabled={disabled}
    activeOpacity={0.72}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <MaterialCommunityIcons name={icon} size={23} color={colors.text} />
  </TouchableOpacity>
);

const Reader = ({ document, visible, onClose, onDownload, downloading, canDownload }) => {
  const insets = useSafeAreaInsets();
  const sections = getPreviewSections(document);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.readerPage}>
        <View style={[styles.readerHeader, { paddingTop: Math.max(insets.top, 12) }]}>
          <DetailHeaderButton icon="arrow-left" label="返回资料详情" onPress={onClose} />
          <View style={styles.readerHeaderCopy}>
            <Text style={styles.readerEyebrow}>资料阅览</Text>
            <Text style={styles.readerHeaderTitle} numberOfLines={1}>{document.title}</Text>
          </View>
          <DetailHeaderButton icon="download-outline" label="下载资料" onPress={onDownload} disabled={downloading || !canDownload} />
        </View>
        <ScrollView style={styles.readerScroll} contentContainerStyle={[styles.readerContent, { paddingBottom: Math.max(insets.bottom, 24) + 30 }]} showsVerticalScrollIndicator={false}>
          <View style={styles.readerDocumentHead}>
            <Text style={styles.readerDocumentType}>{document.category}</Text>
            <Text style={styles.readerDocumentTitle}>{document.title}</Text>
            <View style={styles.readerVersionLine}>
              <Text style={styles.readerVersion}>{document.version}</Text>
            <Text style={styles.readerVersionMeta}>生效 {formatDate(document.effectiveDate)}</Text>
            </View>
          </View>
          <View style={styles.readerToc}>
            <Text style={styles.readerTocTitle}>目录</Text>
            {sections.map((section, index) => (
              <View key={section.id} style={styles.readerTocRow}>
                <Text style={styles.readerTocIndex}>{String(index + 1).padStart(2, '0')}</Text>
                <Text style={styles.readerTocText}>{section.title}</Text>
              </View>
            ))}
          </View>
          {sections.map((section, index) => (
            <View key={section.id} style={styles.readerSection}>
              <Text style={styles.readerSectionIndex}>第 {index + 1} 节</Text>
              <Text style={styles.readerSectionTitle}>{section.title}</Text>
              <Text style={styles.readerSectionBody}>{section.body}</Text>
            </View>
          ))}
          <View style={styles.prototypeNotice}>
            <MaterialCommunityIcons name="information-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.prototypeNoticeText}>当前展示为交互原型生成的正文预览，正式资料内容以源文件为准。</Text>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
};

const VersionUpdateSheet = ({ visible, document, onClose, onSubmit }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width < 768;
  const [form, setForm] = useState({ version: '', note: '' });
  const [sourceFile, setSourceFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setForm({ version: '', note: '' });
    setSourceFile(null);
    setError('');
    setSaving(false);
  }, [document, visible]);

  const pickFile = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
    if (result.canceled) return;
    const asset = result.assets?.[0];
    if (!asset) return;
    let uri = asset.uri;
    let transient = false;
    if (Platform.OS === 'web' && asset.file) {
      if ((asset.size || 0) <= 2 * 1024 * 1024) {
        uri = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error('无法读取所选文件'));
          reader.readAsDataURL(asset.file);
        });
      } else {
        transient = true;
      }
    }
    setSourceFile({ name: asset.name, uri, mimeType: asset.mimeType, size: asset.size, transient, file: asset.file || null });
    setError('');
  };

  const submit = async () => {
    if (!form.version.trim() || !form.note.trim() || !sourceFile) {
      setError('请填写版本号、更新说明，并选择本次版本文件。');
      return;
    }
    setSaving(true);
    try {
      const nextDocument = await publishLibraryDocumentVersion(document, form, sourceFile);
      await onSubmit(nextDocument);
    } catch (submitError) {
      setError(submitError?.message || '版本保存失败，请稍后重试。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={saving ? undefined : onClose}>
      <View style={[styles.sheetOverlay, !isCompact && styles.sheetOverlayCentered]}>
        <Pressable style={styles.sheetBackdrop} onPress={saving ? undefined : onClose} />
        <View style={[styles.updateSheet, !isCompact && styles.updateSheetWide, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.updateHeader}>
            <View style={styles.updateHeaderCopy}>
              <Text style={styles.updateTitle}>更新资料版本</Text>
              <Text style={styles.updateCaption}>原版本 {document.version} · 新版本将立即成为当前版本</Text>
            </View>
            <DetailHeaderButton icon="close" label="关闭版本更新" onPress={onClose} disabled={saving} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.formField}>
              <Text style={styles.formLabel}>新版本号</Text>
              <TextInput style={styles.formInput} value={form.version} onChangeText={(version) => setForm((current) => ({ ...current, version }))} placeholder="例如 V3.3" placeholderTextColor="#91A09E" />
            </View>
            <View style={styles.formField}>
              <Text style={styles.formLabel}>更新说明</Text>
              <TextInput style={[styles.formInput, styles.formTextArea]} multiline value={form.note} onChangeText={(note) => setForm((current) => ({ ...current, note }))} placeholder="说明本次修改内容和使用注意事项" placeholderTextColor="#91A09E" textAlignVertical="top" />
            </View>
            <View style={styles.formField}>
              <Text style={styles.formLabel}>版本文件</Text>
              <TouchableOpacity style={[styles.filePicker, sourceFile && styles.filePickerSelected]} onPress={pickFile} disabled={saving}>
                <View style={styles.filePickerIcon}><MaterialCommunityIcons name={sourceFile ? 'file-check-outline' : 'tray-arrow-up'} size={23} color={colors.primary} /></View>
                <View style={styles.filePickerCopy}>
                  <Text style={styles.filePickerTitle} numberOfLines={1}>{sourceFile?.name || '选择新版本文件'}</Text>
                  <Text style={styles.filePickerCaption}>{sourceFile ? '点击可重新选择' : '支持 PDF、Word、Excel、图片及其他资料文件'}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {!!error && <View style={styles.formError}><MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.errorText} /><Text style={styles.formErrorText}>{error}</Text></View>}
            <TouchableOpacity style={[styles.updateSubmit, saving && styles.disabled]} onPress={submit} disabled={saving} activeOpacity={0.82}>
              {saving ? <ActivityIndicator color={colors.white} /> : <MaterialCommunityIcons name="file-replace-outline" size={20} color={colors.white} />}
              <Text style={styles.updateSubmitText}>{saving ? '正在保存' : '发布新版本'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const MetadataEditSheet = ({ visible, document, onClose, onSubmit }) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width < 768;
  const [form, setForm] = useState(() => buildEditForm(document));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setForm(buildEditForm(document));
    setError('');
    setSaving(false);
  }, [document, visible]);

  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (error) setError('');
  };

  const submit = async () => {
    if (!form.title.trim() || !form.profession.trim() || !form.section.trim()) {
      setError('请填写资料名称、专业和科室。');
      return;
    }

    setSaving(true);
    try {
      const nextDocument = await updateLibraryDocument(document, form);
      await onSubmit(nextDocument);
    } catch (submitError) {
      setError(submitError?.message || '资料信息保存失败，请稍后重试。');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={saving ? undefined : onClose}>
      <View style={[styles.sheetOverlay, !isCompact && styles.sheetOverlayCentered]}>
        <Pressable style={styles.sheetBackdrop} onPress={saving ? undefined : onClose} />
        <View style={[styles.updateSheet, !isCompact && styles.updateSheetWide, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.updateHeader}>
            <View style={styles.updateHeaderCopy}>
              <Text style={styles.updateTitle}>编辑资料信息</Text>
              <Text style={styles.updateCaption}>修改名称、归属、标签和摘要，不改变源文件版本</Text>
            </View>
            <DetailHeaderButton icon="close" label="关闭编辑资料信息" onPress={onClose} disabled={saving} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.formField}>
              <Text style={styles.formLabel}>资料名称</Text>
              <TextInput style={styles.formInput} value={form.title} onChangeText={(title) => updateField('title', title)} placeholder="资料名称" placeholderTextColor="#91A09E" editable={!saving} />
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>资料类型</Text>
              <View style={styles.categoryOptions}>
                {documentCategories.map((category) => {
                  const active = form.category === category;
                  return (
                    <TouchableOpacity key={category} style={[styles.categoryOption, active && styles.categoryOptionActive]} activeOpacity={0.76} disabled={saving} onPress={() => updateField('category', category)}>
                      <Text style={[styles.categoryOptionText, active && styles.categoryOptionTextActive]}>{category}</Text>
                      {active ? <MaterialCommunityIcons name="check" size={15} color={colors.white} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.formGrid}>
              <View style={[styles.formField, styles.formFieldHalf]}>
                <Text style={styles.formLabel}>专业</Text>
                <TextInput style={styles.formInput} value={form.profession} onChangeText={(profession) => updateField('profession', profession)} placeholder="生产技术" placeholderTextColor="#91A09E" editable={!saving} />
              </View>
              <View style={[styles.formField, styles.formFieldHalf]}>
                <Text style={styles.formLabel}>科室</Text>
                <TextInput style={styles.formInput} value={form.section} onChangeText={(section) => updateField('section', section)} placeholder="采煤管理室" placeholderTextColor="#91A09E" editable={!saving} />
              </View>
            </View>

            <View style={styles.formGrid}>
              <View style={[styles.formField, styles.formFieldHalf]}>
                <Text style={styles.formLabel}>生效日期</Text>
                <TextInput style={styles.formInput} value={form.effectiveDate} onChangeText={(effectiveDate) => updateField('effectiveDate', effectiveDate)} placeholder="YYYY-MM-DD" placeholderTextColor="#91A09E" editable={!saving} />
              </View>
              <View style={[styles.formField, styles.formFieldHalf]}>
                <Text style={styles.formLabel}>复审日期</Text>
                <TextInput style={styles.formInput} value={form.reviewDate} onChangeText={(reviewDate) => updateField('reviewDate', reviewDate)} placeholder="YYYY-MM-DD" placeholderTextColor="#91A09E" editable={!saving} />
              </View>
            </View>

            <View style={styles.formGrid}>
              <View style={[styles.formField, styles.formFieldHalf]}>
                <Text style={styles.formLabel}>发布单位</Text>
                <TextInput style={styles.formInput} value={form.issuer} onChangeText={(issuer) => updateField('issuer', issuer)} placeholder="生产技术部" placeholderTextColor="#91A09E" editable={!saving} />
              </View>
              <View style={[styles.formField, styles.formFieldHalf]}>
                <Text style={styles.formLabel}>批准单位</Text>
                <TextInput style={styles.formInput} value={form.approver} onChangeText={(approver) => updateField('approver', approver)} placeholder="可选" placeholderTextColor="#91A09E" editable={!saving} />
              </View>
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>标签</Text>
              <TextInput style={styles.formInput} value={form.tags} onChangeText={(tags) => updateField('tags', tags)} placeholder="过断层、审批、现场确认" placeholderTextColor="#91A09E" editable={!saving} />
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>资料摘要</Text>
              <TextInput style={[styles.formInput, styles.formTextArea]} multiline value={form.summary} onChangeText={(summary) => updateField('summary', summary)} placeholder="简要说明适用场景、关键要求和归档注意事项" placeholderTextColor="#91A09E" textAlignVertical="top" editable={!saving} />
            </View>

            {!!error && <View style={styles.formError}><MaterialCommunityIcons name="alert-circle-outline" size={17} color={colors.errorText} /><Text style={styles.formErrorText}>{error}</Text></View>}
            <TouchableOpacity style={[styles.updateSubmit, saving && styles.disabled]} onPress={submit} disabled={saving} activeOpacity={0.82}>
              {saving ? <ActivityIndicator color={colors.white} /> : <MaterialCommunityIcons name="content-save-outline" size={20} color={colors.white} />}
              <Text style={styles.updateSubmitText}>{saving ? '正在保存' : '保存资料信息'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const LibraryDocumentDetail = ({
  document,
  visible,
  canManage,
  onClose,
  onAskAgent,
  onStartCollaboration,
  onReloadDocument,
  onDocumentUpdated,
  onDocumentDeleted,
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isCompact = width < 768;
  const [showMore, setShowMore] = useState(false);
  const [showReader, setShowReader] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [busyAction, setBusyAction] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    if (!visible) {
      setShowMore(false);
      setShowReader(false);
      setShowUpdate(false);
      setShowEdit(false);
      setBusyAction(null);
      setNotice(null);
    }
  }, [visible]);

  if (!document) return null;

  const showNotice = (tone, message) => {
    setNotice({ tone, message });
    setTimeout(() => setNotice(null), 3600);
  };

  const canDownloadDocument = document.canDownload !== false;
  const canUpdateDocument = typeof document.canUpdate === 'boolean' ? document.canUpdate : canManage;
  const canDeleteDocument = typeof document.canDelete === 'boolean' ? document.canDelete : canManage;
  const canUploadVersionDocument = typeof document.canUploadVersion === 'boolean' ? document.canUploadVersion : canManage;
  const hasManagementActions = canUpdateDocument || canDeleteDocument || canUploadVersionDocument;

  const handleDownload = async () => {
    if (busyAction) return;
    if (!canDownloadDocument) {
      showNotice('error', '当前账号没有下载此资料的权限。');
      return;
    }
    setBusyAction('download');
    try {
      const result = await downloadLibraryDocument(document);
      const generatedNote = result.generated ? '这是原型生成的文本预览，不是正式 PDF。' : '';
      showNotice('success', Platform.OS === 'web' ? `已开始下载"${result.fileName}"。${generatedNote}` : `已打开系统保存面板。${generatedNote}`);
    } catch (error) {
      showNotice('error', error?.message || '下载失败，请稍后重试。');
    } finally {
      setBusyAction(null);
    }
  };

  const runNavigationAction = async (type, callback) => {
    if (busyAction) return;
    setBusyAction(type);
    setShowMore(false);
    await Promise.resolve(callback?.(document));
    setBusyAction(null);
  };

  const submitVersion = async (nextDocument) => {
    setBusyAction('update');
    try {
      await Promise.resolve(onDocumentUpdated?.(nextDocument));
      setShowUpdate(false);
      showNotice('success', `已发布 ${nextDocument.version}，资料清单和版本记录已同步更新。`);
    } finally {
      setBusyAction(null);
    }
  };

  const submitMetadata = async (nextDocument) => {
    setBusyAction('edit');
    try {
      await Promise.resolve(onDocumentUpdated?.(nextDocument));
      setShowEdit(false);
      showNotice('success', '资料信息已保存，资料清单已同步更新。');
    } finally {
      setBusyAction(null);
    }
  };

  const runDelete = async () => {
    if (busyAction) return;
    setBusyAction('delete');
    setShowMore(false);
    try {
      await deleteLibraryDocument(document);
      await Promise.resolve(onDocumentDeleted?.(document));
    } catch (error) {
      showNotice('error', error?.message || '删除失败，请稍后重试。');
    } finally {
      setBusyAction(null);
    }
  };

  const confirmDelete = () => {
    const message = `删除“${document.title}”后，资料库列表将不再显示此资料。`;
    if (Platform.OS === 'web') {
      if (window.confirm(message)) runDelete();
      return;
    }
    Alert.alert('删除资料', message, [
      { text: '取消', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: runDelete },
    ]);
  };

  const sourceLabel = document.sourceFile?.name || '暂无正式源文件，阅览与下载将使用原型预览';
  const effectVisual = getDetailStateVisual(getLibraryEffectState(document));
  const reviewVisual = getDetailStateVisual(getLibraryReviewState(document));
  const fileTypeLabel = detailFileTypeLabels[getLibraryFileType(document)] || detailFileTypeLabels.other;
  const versionCount = Math.max(1, document.versionHistory?.length || 1);

  return (
    <>
      <Modal visible={visible} transparent={!isCompact} animationType={isCompact ? 'slide' : 'fade'} onRequestClose={busyAction ? undefined : onClose}>
        <View style={[styles.detailOverlay, isCompact && styles.detailOverlayCompact]}>
          {!isCompact && <Pressable style={styles.detailBackdrop} onPress={busyAction ? undefined : onClose} />}
          <View style={[styles.detailPanel, isCompact ? styles.detailPanelCompact : styles.detailPanelWide]}>
            <View style={[styles.detailHeader, { paddingTop: isCompact ? Math.max(insets.top, 10) : 14 }]}>
              <DetailHeaderButton icon={isCompact ? 'arrow-left' : 'close'} label={isCompact ? '返回资料库' : '关闭资料详情'} onPress={onClose} disabled={!!busyAction} />
              <View style={styles.detailHeaderCopy}>
                <Text style={styles.detailHeaderEyebrow}>资料详情</Text>
                <Text style={styles.detailHeaderMeta} numberOfLines={1}>{document.profession} · {document.section}</Text>
              </View>
              <DetailHeaderButton icon="dots-horizontal" label="更多资料操作" onPress={() => setShowMore(true)} disabled={!!busyAction} />
            </View>

            {!!notice && (
              <View style={[styles.notice, notice.tone === 'error' ? styles.noticeError : styles.noticeSuccess]}>
                <MaterialCommunityIcons name={notice.tone === 'error' ? 'alert-circle-outline' : 'check-circle-outline'} size={18} color={notice.tone === 'error' ? colors.errorText : colors.successText} />
                <Text style={[styles.noticeText, notice.tone === 'error' ? styles.noticeTextError : styles.noticeTextSuccess]}>{notice.message}</Text>
              </View>
            )}
            {!!document.detailLoading && (
              <View style={[styles.notice, styles.noticeInfo]}>
                <ActivityIndicator size="small" color={colors.infoText} />
                <Text style={[styles.noticeText, styles.noticeTextInfo]}>正在同步后端资料详情...</Text>
              </View>
            )}
            {!!document.detailLoadError && (
              <View style={[styles.notice, styles.noticeWarning]}>
                <MaterialCommunityIcons name="cloud-alert-outline" size={18} color={colors.warningText} />
                <Text style={[styles.noticeText, styles.noticeTextWarning]} numberOfLines={2}>
                  详情同步失败，当前显示列表缓存：{document.detailLoadError}
                </Text>
                {onReloadDocument ? (
                  <TouchableOpacity
                    style={[styles.noticeRetry, busyAction && styles.disabled]}
                    onPress={() => onReloadDocument(document)}
                    disabled={!!busyAction}
                    activeOpacity={0.72}
                  >
                    <Text style={styles.noticeRetryText}>重试</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )}

            <ScrollView style={styles.detailScroll} contentContainerStyle={[styles.detailContent, { paddingBottom: (isCompact ? 104 : 92) + Math.max(insets.bottom, 8) }]} showsVerticalScrollIndicator={false}>
              <View style={styles.identityBlock}>
                <View style={[styles.documentMark, { backgroundColor: `${document.color}16` }]}>
                  <MaterialCommunityIcons name={document.icon} size={29} color={document.color} />
                </View>
                <View style={styles.identityCopy}>
                  <View style={styles.identityMetaLine}>
                    <Text style={styles.categoryText}>{document.category}</Text>
                    <Text style={styles.identitySeparator}>/</Text>
                    <Text style={styles.versionValue}>{document.version}</Text>
                  </View>
                  <Text style={styles.documentTitle}>{document.title}</Text>
                  <View style={styles.statusLine}>
                    <View style={[styles.statusBadge, { backgroundColor: effectVisual.background }]}>
                      <MaterialCommunityIcons name={effectVisual.icon} size={14} color={effectVisual.color} />
                      <Text style={[styles.statusBadgeText, { color: effectVisual.color }]}>{effectVisual.label}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: reviewVisual.background }]}>
                      <MaterialCommunityIcons name={reviewVisual.icon} size={14} color={reviewVisual.color} />
                      <Text style={[styles.statusBadgeText, { color: reviewVisual.color }]}>{reviewVisual.label}</Text>
                    </View>
                    <Text style={styles.updatedText}>生效 {formatDate(document.effectiveDate)} · 更新 {formatDate(document.updatedAt)}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.pathLine}>
                <MaterialCommunityIcons name="source-branch" size={16} color={colors.primary} />
                <Text style={styles.pathText}>{document.profession} / {document.section} / {document.category}</Text>
              </View>
              <Text style={styles.summaryText}>{document.summary}</Text>

              <View style={styles.sectionBlock}>
                <Text style={styles.sectionLabel}>来源信息</Text>
                <View style={styles.factGrid}>
                  <View style={styles.factItem}><Text style={styles.factLabel}>当前状态</Text><Text style={styles.factValue}>{effectVisual.label}</Text></View>
                  <View style={styles.factItem}><Text style={styles.factLabel}>生效日期</Text><Text style={styles.factValue}>{formatDate(document.effectiveDate)}</Text></View>
                  <View style={styles.factItem}><Text style={styles.factLabel}>复审日期</Text><Text style={styles.factValue}>{formatDate(document.reviewDate)} · {reviewVisual.caption}</Text></View>
                  <View style={styles.factItem}><Text style={styles.factLabel}>文件类型</Text><Text style={styles.factValue}>{fileTypeLabel}</Text></View>
                  <View style={styles.factItem}><Text style={styles.factLabel}>版本数量</Text><Text style={styles.factValue}>{versionCount} 个版本</Text></View>
                  <View style={styles.factItem}><Text style={styles.factLabel}>发布单位</Text><Text style={styles.factValue}>{document.issuer}</Text></View>
                  <View style={styles.factItem}><Text style={styles.factLabel}>批准单位</Text><Text style={styles.factValue}>{document.approver}</Text></View>
                </View>
                <View style={styles.sourceFileRow}>
                  <MaterialCommunityIcons name="file-certificate-outline" size={20} color={colors.primary} />
                  <View style={styles.sourceFileCopy}><Text style={styles.sourceFileLabel}>当前源文件</Text><Text style={styles.sourceFileValue} numberOfLines={2}>{sourceLabel}</Text></View>
                </View>
              </View>

              {!!document.tags?.length && (
                <View style={styles.sectionBlock}>
                  <Text style={styles.sectionLabel}>资料标签</Text>
                  <View style={styles.tagRow}>{document.tags.map((tag) => <View key={tag} style={styles.tag}><Text style={styles.tagText}>{tag}</Text></View>)}</View>
                </View>
              )}

              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeadingRow}>
                  <Text style={styles.sectionLabel}>版本记录</Text>
                  <Text style={styles.sectionCount}>{versionCount} 个版本</Text>
                </View>
                <View style={styles.versionList}>
                  {(document.versionHistory || []).map((item, index) => (
                    <View key={`${item.version}-${item.date}-${index}`} style={[styles.versionRow, index < document.versionHistory.length - 1 && styles.versionRowBorder]}>
                      <View style={[styles.versionDot, index === 0 && styles.versionDotActive]} />
                      <View style={styles.versionCopy}>
                        <View style={styles.versionTopLine}><Text style={styles.versionName}>{item.version}</Text><Text style={styles.versionDate}>{formatDate(item.date)}</Text></View>
                        <Text style={styles.versionNote}>{item.note}</Text>
                        {!!item.sourceFile?.name && <Text style={styles.versionFile} numberOfLines={1}>{item.sourceFile.name}</Text>}
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>

            <View style={[styles.detailFooter, { paddingBottom: Math.max(insets.bottom, 12) }]}>
              <TouchableOpacity style={styles.readButton} onPress={() => setShowReader(true)} disabled={!!busyAction} activeOpacity={0.82} accessibilityRole="button" accessibilityLabel="阅览当前资料">
                <MaterialCommunityIcons name="book-open-page-variant-outline" size={20} color={colors.white} />
                <Text style={styles.readButtonText}>阅览</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.downloadButton, (busyAction === 'download' || !canDownloadDocument) && styles.disabled]} onPress={handleDownload} disabled={!!busyAction || !canDownloadDocument} activeOpacity={0.82} accessibilityRole="button" accessibilityLabel="下载当前资料">
                {busyAction === 'download' ? <ActivityIndicator color={colors.primary} /> : <MaterialCommunityIcons name="download-outline" size={20} color={colors.primary} />}
                <Text style={styles.downloadButtonText}>{busyAction === 'download' ? '准备中' : canDownloadDocument ? '下载' : '无权限'}</Text>
              </TouchableOpacity>
            </View>

            {showMore && (
              <View style={[styles.moreOverlay, isCompact && styles.moreOverlayCompact]}>
                <Pressable style={styles.moreBackdrop} onPress={() => setShowMore(false)} />
                <View style={[styles.moreSheet, !isCompact && styles.moreSheetWide, { paddingBottom: isCompact ? Math.max(insets.bottom, 16) : 16 }]}>
                  {isCompact && <View style={styles.sheetHandle} />}
                  <View style={styles.moreHeading}><Text style={styles.moreTitle}>更多操作</Text><DetailHeaderButton icon="close" label="关闭更多操作" onPress={() => setShowMore(false)} /></View>
                  <TouchableOpacity style={styles.moreAction} onPress={() => runNavigationAction('agent', onAskAgent)} disabled={!!busyAction} accessibilityRole="button" accessibilityLabel="询问智能体">
                    <View style={styles.moreActionIcon}><MaterialCommunityIcons name="robot-outline" size={22} color={colors.primary} /></View>
                    <View style={styles.moreActionCopy}><Text style={styles.moreActionTitle}>询问智能体</Text><Text style={styles.moreActionCaption}>带入当前资料作为回答依据</Text></View>
                    <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.moreAction} onPress={() => runNavigationAction('collaboration', onStartCollaboration)} disabled={!!busyAction} accessibilityRole="button" accessibilityLabel="围绕资料发起协作">
                    <View style={styles.moreActionIcon}><MaterialCommunityIcons name="handshake-outline" size={22} color={colors.primary} /></View>
                    <View style={styles.moreActionCopy}><Text style={styles.moreActionTitle}>发起协作</Text><Text style={styles.moreActionCaption}>围绕资料建立任务并关联原文</Text></View>
                    <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
                  </TouchableOpacity>
                  {hasManagementActions && (
                    <>
                      {canUpdateDocument ? (
                        <TouchableOpacity style={styles.moreAction} onPress={() => { setShowMore(false); setShowEdit(true); }} disabled={!!busyAction} accessibilityRole="button" accessibilityLabel="编辑资料信息">
                          <View style={styles.moreActionIcon}><MaterialCommunityIcons name="pencil-outline" size={22} color={colors.primary} /></View>
                          <View style={styles.moreActionCopy}><Text style={styles.moreActionTitle}>编辑信息</Text><Text style={styles.moreActionCaption}>修改名称、归属、标签和摘要</Text></View>
                          <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
                        </TouchableOpacity>
                      ) : null}
                      {canUploadVersionDocument ? (
                        <TouchableOpacity style={styles.moreAction} onPress={() => { setShowMore(false); setShowUpdate(true); }} disabled={!!busyAction} accessibilityRole="button" accessibilityLabel="更新资料版本">
                          <View style={styles.moreActionIcon}><MaterialCommunityIcons name="file-replace-outline" size={22} color={colors.primary} /></View>
                          <View style={styles.moreActionCopy}><Text style={styles.moreActionTitle}>更新版本</Text><Text style={styles.moreActionCaption}>上传新文件并登记版本说明</Text></View>
                          <MaterialCommunityIcons name="chevron-right" size={21} color={colors.textSecondary} />
                        </TouchableOpacity>
                      ) : null}
                      {canDeleteDocument ? (
                        <TouchableOpacity style={[styles.moreAction, styles.moreActionDanger]} onPress={confirmDelete} disabled={!!busyAction} accessibilityRole="button" accessibilityLabel="删除资料">
                          <View style={[styles.moreActionIcon, styles.moreActionIconDanger]}><MaterialCommunityIcons name="delete-outline" size={22} color={colors.error} /></View>
                          <View style={styles.moreActionCopy}><Text style={[styles.moreActionTitle, styles.moreActionTitleDanger]}>删除资料</Text><Text style={styles.moreActionCaption}>从资料库移除此资料</Text></View>
                          <MaterialCommunityIcons name="chevron-right" size={21} color={colors.error} />
                        </TouchableOpacity>
                      ) : null}
                    </>
                  )}
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Reader document={document} visible={showReader} onClose={() => setShowReader(false)} onDownload={handleDownload} downloading={busyAction === 'download'} canDownload={canDownloadDocument} />
      <MetadataEditSheet visible={showEdit} document={document} onClose={() => setShowEdit(false)} onSubmit={submitMetadata} />
      <VersionUpdateSheet visible={showUpdate} document={document} onClose={() => setShowUpdate(false)} onSubmit={submitVersion} />
    </>
  );
};

const styles = StyleSheet.create({
  disabled: { opacity: 0.5 },
  detailOverlay: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end' },
  detailOverlayCompact: { backgroundColor: colors.background },
  detailBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay },
  detailPanel: { backgroundColor: colors.background, overflow: 'hidden', ...(Platform.OS === 'web' ? { overscrollBehavior: 'contain' } : {}) },
  detailPanelCompact: { flex: 1, width: '100%' },
  detailPanelWide: { width: '62%', minWidth: 620, maxWidth: 760, height: '100%', borderLeftWidth: 1, borderLeftColor: colors.border, ...shadows.strong },
  detailHeader: { minHeight: 72, paddingHorizontal: 14, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  headerButton: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  detailHeaderCopy: { flex: 1, alignItems: 'center', paddingHorizontal: 8 },
  detailHeaderEyebrow: { fontSize: 15, fontWeight: '900', color: colors.text },
  detailHeaderMeta: { marginTop: 2, fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  notice: { marginHorizontal: 16, marginTop: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'flex-start', zIndex: 3 },
  noticeSuccess: { backgroundColor: colors.successSoft },
  noticeError: { backgroundColor: colors.errorSoft },
  noticeInfo: { backgroundColor: colors.infoSoft, borderWidth: 1, borderColor: colors.info + '24' },
  noticeWarning: { backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: colors.warning + '33' },
  noticeText: { flex: 1, marginLeft: 8, fontSize: 12, lineHeight: 18, fontWeight: '700' },
  noticeTextSuccess: { color: colors.successText },
  noticeTextError: { color: colors.errorText },
  noticeTextInfo: { color: colors.infoText },
  noticeTextWarning: { color: colors.warningText },
  noticeRetry: { minHeight: 30, alignItems: 'center', justifyContent: 'center', marginLeft: 8, paddingHorizontal: 10, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.warning + '35' },
  noticeRetryText: { fontSize: 12, fontWeight: '900', color: colors.warningText },
  detailScroll: { flex: 1, ...(Platform.OS === 'web' ? { overscrollBehavior: 'contain' } : {}) },
  detailContent: { paddingHorizontal: 18, paddingTop: 20 },
  identityBlock: { flexDirection: 'row', alignItems: 'flex-start' },
  documentMark: { width: 54, height: 54, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  identityCopy: { flex: 1, minWidth: 0 },
  identityMetaLine: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  categoryText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  identitySeparator: { marginHorizontal: 6, color: colors.border },
  versionValue: { fontSize: 12, fontWeight: '900', color: colors.textSecondary },
  documentTitle: { fontSize: 23, lineHeight: 31, fontWeight: '900', color: colors.text },
  statusLine: { marginTop: 10, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 9 },
  statusBadge: { minHeight: 27, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, borderRadius: 7 },
  statusBadgeText: { fontSize: 11, fontWeight: '900' },
  updatedText: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  pathLine: { marginTop: 18, flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.borderSoft },
  pathText: { flex: 1, marginLeft: 7, fontSize: 12, lineHeight: 18, fontWeight: '700', color: colors.primaryDark },
  summaryText: { marginTop: 16, maxWidth: 620, fontSize: 15, lineHeight: 24, color: colors.textSecondary },
  sectionBlock: { marginTop: 26 },
  sectionHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: { fontSize: 15, fontWeight: '900', color: colors.text },
  sectionCount: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  factGrid: { marginTop: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.borderSoft },
  factItem: { minHeight: 48, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  factLabel: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  factValue: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '800', textAlign: 'right', color: colors.text },
  sourceFileRow: { marginTop: 10, paddingVertical: 11, flexDirection: 'row', alignItems: 'center' },
  sourceFileCopy: { flex: 1, marginLeft: 10 },
  sourceFileLabel: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  sourceFileValue: { marginTop: 2, fontSize: 12, lineHeight: 17, fontWeight: '700', color: colors.text },
  tagRow: { marginTop: 10, flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  tag: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 6, backgroundColor: colors.surfaceMuted },
  tagText: { fontSize: 11, fontWeight: '800', color: colors.primaryDark },
  versionList: { marginTop: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.borderSoft },
  versionRow: { paddingVertical: 13, flexDirection: 'row', alignItems: 'flex-start' },
  versionRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  versionDot: { width: 9, height: 9, borderRadius: 5, marginTop: 5, marginRight: 11, backgroundColor: colors.border },
  versionDotActive: { backgroundColor: colors.primary },
  versionCopy: { flex: 1 },
  versionTopLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  versionName: { fontSize: 13, fontWeight: '900', color: colors.text },
  versionDate: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  versionNote: { marginTop: 4, fontSize: 12, lineHeight: 18, color: colors.textSecondary },
  versionFile: { marginTop: 5, fontSize: 11, fontWeight: '700', color: colors.primary },
  detailFooter: { position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: 76, paddingHorizontal: 16, paddingTop: 11, flexDirection: 'row', gap: 10, backgroundColor: colors.glass, borderTopWidth: 1, borderTopColor: colors.borderSoft },
  readButton: { flex: 1.3, minHeight: 48, borderRadius: 10, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  readButtonText: { marginLeft: 7, fontSize: 14, fontWeight: '900', color: colors.white },
  downloadButton: { flex: 1, minHeight: 48, borderRadius: 10, backgroundColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  downloadButtonText: { marginLeft: 7, fontSize: 14, fontWeight: '900', color: colors.primary },
  moreOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 20, justifyContent: 'flex-start', alignItems: 'flex-end', paddingTop: 65, paddingRight: 12 },
  moreOverlayCompact: { justifyContent: 'flex-end', alignItems: 'stretch', paddingTop: 0, paddingRight: 0 },
  moreBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(23, 33, 43, 0.22)' },
  moreSheet: { width: '100%', padding: 16, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  moreSheetWide: { width: 360, borderRadius: 12, ...shadows.medium },
  sheetHandle: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12, backgroundColor: colors.border },
  moreHeading: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  moreTitle: { fontSize: 18, fontWeight: '900', color: colors.text },
  moreAction: { minHeight: 68, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.borderSoft },
  moreActionIcon: { width: 40, height: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  moreActionCopy: { flex: 1, marginLeft: 11 },
  moreActionTitle: { fontSize: 14, fontWeight: '900', color: colors.text },
  moreActionCaption: { marginTop: 3, fontSize: 11, color: colors.textSecondary },
  moreActionDanger: { borderTopColor: colors.errorSoft },
  moreActionIconDanger: { backgroundColor: colors.errorSoft },
  moreActionTitleDanger: { color: colors.error },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end' },
  sheetOverlayCentered: { justifyContent: 'center', alignItems: 'center', padding: 28 },
  sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.overlay },
  updateSheet: { width: '100%', maxHeight: '92%', padding: 17, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: colors.surface },
  updateSheetWide: { maxWidth: 560, borderRadius: 14, ...shadows.strong },
  updateHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  updateHeaderCopy: { flex: 1 },
  updateTitle: { fontSize: 20, fontWeight: '900', color: colors.text },
  updateCaption: { marginTop: 3, fontSize: 12, color: colors.textSecondary },
  formGrid: { flexDirection: 'row', gap: 10 },
  formField: { marginTop: 15 },
  formFieldHalf: { flex: 1, minWidth: 0 },
  formLabel: { marginBottom: 7, fontSize: 12, fontWeight: '800', color: colors.text },
  formInput: { minHeight: 46, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 8, backgroundColor: colors.surfaceSoft, color: colors.text, fontSize: 14 },
  formTextArea: { minHeight: 92, paddingTop: 12, paddingBottom: 12 },
  categoryOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryOption: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, borderRadius: 8, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceSoft },
  categoryOptionActive: { borderColor: colors.primary, backgroundColor: colors.primary },
  categoryOptionText: { fontSize: 12, fontWeight: '800', color: colors.textSecondary },
  categoryOptionTextActive: { color: colors.white },
  filePicker: { minHeight: 68, padding: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceSoft },
  filePickerSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  filePickerIcon: { width: 42, height: 42, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  filePickerCopy: { flex: 1, marginLeft: 10 },
  filePickerTitle: { fontSize: 13, fontWeight: '900', color: colors.text },
  filePickerCaption: { marginTop: 3, fontSize: 10, lineHeight: 15, color: colors.textSecondary },
  formError: { marginTop: 14, padding: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.errorSoft },
  formErrorText: { flex: 1, marginLeft: 7, fontSize: 11, lineHeight: 17, fontWeight: '700', color: colors.errorText },
  updateSubmit: { minHeight: 48, marginTop: 16, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  updateSubmitText: { marginLeft: 7, fontSize: 14, fontWeight: '900', color: colors.white },
  readerPage: { flex: 1, backgroundColor: '#F4F7F4' },
  readerHeader: { minHeight: 72, paddingHorizontal: 12, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
  readerHeaderCopy: { flex: 1, paddingHorizontal: 8 },
  readerEyebrow: { fontSize: 10, fontWeight: '800', color: colors.primary },
  readerHeaderTitle: { marginTop: 2, fontSize: 14, fontWeight: '900', color: colors.text },
  readerScroll: { flex: 1 },
  readerContent: { width: '100%', maxWidth: 780, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 28 },
  readerDocumentHead: { paddingBottom: 24, borderBottomWidth: 2, borderBottomColor: colors.text },
  readerDocumentType: { fontSize: 11, fontWeight: '900', color: colors.primary },
  readerDocumentTitle: { marginTop: 10, fontSize: 27, lineHeight: 38, fontWeight: '900', color: colors.text },
  readerVersionLine: { marginTop: 14, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  readerVersion: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 5, overflow: 'hidden', fontSize: 12, fontWeight: '900', color: colors.white, backgroundColor: colors.primary },
  readerVersionMeta: { fontSize: 11, fontWeight: '600', color: colors.textSecondary },
  readerToc: { marginTop: 28, paddingVertical: 18, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  readerTocTitle: { marginBottom: 8, fontSize: 15, fontWeight: '900', color: colors.text },
  readerTocRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center' },
  readerTocIndex: { width: 34, fontSize: 11, fontWeight: '900', color: colors.primary },
  readerTocText: { fontSize: 13, fontWeight: '700', color: colors.text },
  readerSection: { marginTop: 34 },
  readerSectionIndex: { fontSize: 10, fontWeight: '900', color: colors.primary },
  readerSectionTitle: { marginTop: 6, fontSize: 21, fontWeight: '900', color: colors.text },
  readerSectionBody: { marginTop: 12, fontSize: 16, lineHeight: 29, color: '#33413E' },
  prototypeNotice: { marginTop: 38, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'flex-start' },
  prototypeNoticeText: { flex: 1, marginLeft: 8, fontSize: 11, lineHeight: 17, color: colors.textSecondary },
});

export default LibraryDocumentDetail;
