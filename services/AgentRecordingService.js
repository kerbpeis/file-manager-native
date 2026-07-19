const fieldTranscript = [
  '今天对三号转载机进行停机检查，现场由张三、王磊和赵强共同确认。',
  '检查发现减速机温度偏高，接线腔附近有轻微异响，需要在本班结束前复测温度并补充振动数据。',
  '王磊负责联系调度确认停机窗口，赵强负责复核设备隔离状态，张三整理检查记录并发起协作。',
].join('');

export const createAgentRecordingResult = ({ durationMillis = 0, kind = 'field_note', uri = null }) => {
  const createdAt = new Date().toISOString();
  if (kind === 'question') {
    return {
      id: `agent-recording-${Date.now()}`,
      kind,
      uri,
      durationMillis,
      createdAt,
      transcript: '主运输系统停机检查时，需要重点确认哪些安全条件？',
    };
  }

  return {
    id: `agent-recording-${Date.now()}`,
    kind,
    uri,
    durationMillis,
    createdAt,
    title: '主运输系统停机检查记录',
    transcript: fieldTranscript,
    summary: '现场已完成初步停机检查，减速机温度和异响需要复测，并补充设备隔离与调度窗口确认。',
    facts: [
      { label: '参与人员', value: '张三、王磊、赵强', icon: 'account-group-outline' },
      { label: '涉及设备', value: '三号转载机、减速机', icon: 'cog-outline' },
      { label: '完成时限', value: '本班结束前', icon: 'clock-outline' },
    ],
    risks: [
      '减速机温度偏高，需复测并确认是否达到停机处置阈值。',
      '接线腔附近存在轻微异响，复产前需完成设备状态复核。',
    ],
    actions: [
      { id: 'action-1', title: '确认停机窗口', owner: '王磊', status: '待处理' },
      { id: 'action-2', title: '复核设备隔离状态', owner: '赵强', status: '待处理' },
      { id: 'action-3', title: '补充温度与振动数据', owner: '张三', status: '待处理' },
    ],
    references: [
      '主运输系统停机检查表',
      '机电设备检修安全技术措施',
    ],
  };
};

export const formatRecordingDuration = (durationMillis = 0) => {
  const totalSeconds = Math.max(0, Math.floor(durationMillis / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = hours ? [hours, minutes, seconds] : [minutes, seconds];
  return parts.map((value) => String(value).padStart(2, '0')).join(':');
};
