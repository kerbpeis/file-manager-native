const COOLDOWN_MS = 30 * 60 * 1000;

export const DEFAULT_DEADLINE_REMINDER_OFFSETS = [24 * 60, 2 * 60];

export const DEADLINE_REMINDER_OPTIONS = [
  { value: 24 * 60, label: '提前 1 天' },
  { value: 2 * 60, label: '提前 2 小时' },
  { value: 30, label: '提前 30 分钟' },
];

const localId = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const buildLocalDate = (year, month, day, hour = 0, minute = 0) => {
  const value = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    value.getFullYear() !== year
    || value.getMonth() !== month - 1
    || value.getDate() !== day
    || value.getHours() !== hour
    || value.getMinutes() !== minute
  ) return null;
  return value;
};

export const parseTaskDeadline = (value, now = new Date()) => {
  const source = String(value || '').trim();
  if (!source || source === '待协商') return null;

  const absoluteMatch = source.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (absoluteMatch) {
    return buildLocalDate(
      Number(absoluteMatch[1]),
      Number(absoluteMatch[2]),
      Number(absoluteMatch[3]),
      Number(absoluteMatch[4] || 0),
      Number(absoluteMatch[5] || 0)
    );
  }

  const relativeMatch = source.match(/^(今天|明天|后天)(?:\s+)?(\d{1,2}):(\d{2})$/);
  if (relativeMatch) {
    const dayOffset = { 今天: 0, 明天: 1, 后天: 2 }[relativeMatch[1]];
    const hour = Number(relativeMatch[2]);
    const minute = Number(relativeMatch[3]);
    if (hour > 23 || minute > 59) return null;
    const valueDate = new Date(now);
    valueDate.setHours(0, 0, 0, 0);
    valueDate.setDate(valueDate.getDate() + dayOffset);
    valueDate.setHours(hour, minute, 0, 0);
    return valueDate;
  }

  return null;
};

export const formatDeadlineDate = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const formatDeadlineReminderOffset = (offsetMinutes) => {
  if (offsetMinutes >= 24 * 60 && offsetMinutes % (24 * 60) === 0) return `提前 ${offsetMinutes / (24 * 60)} 天`;
  if (offsetMinutes >= 60 && offsetMinutes % 60 === 0) return `提前 ${offsetMinutes / 60} 小时`;
  return `提前 ${offsetMinutes} 分钟`;
};

export const getDueDeadlineReminderOffset = (task, notifications, now = new Date()) => {
  if (!task || ['completed', 'declined', 'cancelled'].includes(task.status)) return null;
  const offsets = [...(task.deadlineReminderOffsets || [])]
    .filter((offset) => Number.isFinite(offset) && offset > 0)
    .sort((a, b) => a - b);
  if (!offsets.length || !task.deadlineAt) return null;

  const nowMs = now.getTime();
  const deadlineMs = new Date(task.deadlineAt).getTime();
  if (Number.isNaN(deadlineMs) || nowMs >= deadlineMs) return null;

  const reachedOffsets = offsets.filter((offset) => nowMs >= deadlineMs - offset * 60 * 1000);
  if (!reachedOffsets.length) return null;

  const currentOffset = reachedOffsets[0];
  const alreadySent = (notifications || []).some((notification) => (
    notification.type === 'task_deadline_reminder'
    && notification.taskId === task.id
    && notification.offsetMinutes === currentOffset
  ));
  return alreadySent ? null : currentOffset;
};

export const createDeadlineReminderNotification = ({ task, offsetMinutes, now = new Date() }) => ({
  id: localId('deadline-notification'),
  type: 'task_deadline_reminder',
  taskId: task.id,
  recipientIds: [...new Set(task.memberIds || [])],
  title: '协作任务即将截止',
  summary: `“${task.title}”将在${formatDeadlineReminderOffset(offsetMinutes).replace(/^提前\s*/, '').replace(/\s+/g, '')}后截止。`,
  deadline: task.deadline,
  deadlineAt: task.deadlineAt,
  offsetMinutes,
  status: 'sent',
  sentAt: now.toISOString(),
});

export const getReminderCooldown = (notifications, taskId, recipientId, now = Date.now()) => {
  const latest = [...(notifications || [])]
    .filter((item) => item.taskId === taskId && item.recipientId === recipientId)
    .sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt))[0];

  if (!latest) return { coolingDown: false, remainingMs: 0, nextAllowedAt: null };
  const nextAllowedAt = new Date(latest.nextAllowedAt).getTime();
  return {
    coolingDown: nextAllowedAt > now,
    remainingMs: Math.max(0, nextAllowedAt - now),
    nextAllowedAt: latest.nextAllowedAt,
  };
};

export const formatCooldown = (remainingMs) => {
  const minutes = Math.max(1, Math.ceil(remainingMs / 60000));
  return `${minutes} 分钟后可再次提醒`;
};

export const sendPartnerOnlineReminders = ({ sender, recipients, task, now = new Date() }) => {
  const sentAt = now.toISOString();
  const nextAllowedAt = new Date(now.getTime() + COOLDOWN_MS).toISOString();
  const skill = task.skillTags?.[0] || '相关专业';

  return recipients.map((recipient) => ({
    id: localId('notification'),
    type: 'partner_online_reminder',
    senderId: sender.id,
    recipientId: recipient.id,
    taskId: task.id,
    title: '有人正在寻找工作搭子',
    summary: `${sender.name}正在寻找“${skill}”搭子，邀请你上线查看「${task.title}」。`,
    deadline: task.deadline,
    skill,
    status: 'sent',
    sentAt,
    openedAt: null,
    cameOnlineAt: null,
    nextAllowedAt,
  }));
};

export const markPartnerNotificationOpened = (notification, now = new Date()) => ({
  ...notification,
  status: notification.status === 'came_online' ? 'came_online' : 'opened',
  openedAt: notification.openedAt || now.toISOString(),
});

export const markPartnerNotificationOnline = (notification, now = new Date()) => ({
  ...notification,
  status: 'came_online',
  openedAt: notification.openedAt || now.toISOString(),
  cameOnlineAt: now.toISOString(),
});
