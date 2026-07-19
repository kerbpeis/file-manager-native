export const DOCUMENT_COLLABORATION_TYPES = [
  {
    id: 'regulation',
    label: '规程修订',
    icon: 'file-document-edit-outline',
    title: '跨科室规程修订',
    description: '多科室共同起草、复核和会签规程文本，最终形成可归档版本。',
    defaultSkills: '规程编制、专业复核、会审组织',
  },
  {
    id: 'measure',
    label: '专项措施',
    icon: 'file-cog-outline',
    title: '专项安全技术措施共创',
    description: '围绕现场条件联合编制专项措施，明确技术参数、风险控制和交底清单。',
    defaultSkills: '专项措施、风险辨识、现场交底',
  },
  {
    id: 'meeting',
    label: '会审纪要',
    icon: 'clipboard-text-outline',
    title: '跨科室会审纪要',
    description: '收集各科室审查意见，合并形成问题清单、修改结论和会签记录。',
    defaultSkills: '会审组织、意见汇总、纪要归档',
  },
  {
    id: 'inspection',
    label: '检查报告',
    icon: 'file-search-outline',
    title: '联合检查报告',
    description: '多专业共同完成检查记录、问题判定、整改建议和闭环验收说明。',
    defaultSkills: '现场检查、隐患闭环、报告编制',
  },
];

export const DOCUMENT_ROLE_BLUEPRINT = [
  {
    key: 'owner',
    label: '主笔统稿',
    scope: '发起科室',
    skill: '规程编制',
    responsibility: '搭建正文结构，统一文档口径和最终版本。',
  },
  {
    key: 'technical',
    label: '专业复核',
    scope: '相关业务科室',
    skill: '专业复核',
    responsibility: '核对技术参数、适用条件和现场可执行性。',
  },
  {
    key: 'safety',
    label: '风险会签',
    scope: '安全监管/通风/机电等',
    skill: '风险辨识',
    responsibility: '补充风险点、控制措施和会签意见。',
  },
  {
    key: 'archive',
    label: '归档发布',
    scope: '资料管理/负责人',
    skill: '归档发布',
    responsibility: '确认附件齐全、版本有效并进入资料库。',
  },
];

export const getDocumentCollaborationType = (typeId) => (
  DOCUMENT_COLLABORATION_TYPES.find((item) => item.id === typeId) || DOCUMENT_COLLABORATION_TYPES[0]
);
