const TERMINAL_TASK_STATUSES = ['completed', 'cancelled', 'declined'];

/**
 * @typedef {Object} ActionInboxItem
 * @property {string} id
 * @property {string} taskId
 * @property {string} conversationId
 * @property {string} type
 * @property {string} title
 * @property {string} summary
 * @property {string} actionLabel
 * @property {number} priority
 * @property {string} target
 */

const isSameLocalDay = (left, right) => (
  left.getFullYear() === right.getFullYear()
  && left.getMonth() === right.getMonth()
  && left.getDate() === right.getDate()
);

const getDeadline = (task) => {
  if (!task?.deadlineAt) return null;
  const deadline = new Date(task.deadlineAt);
  return Number.isNaN(deadline.getTime()) ? null : deadline;
};

const createItem = ({ task, type, title, summary, actionLabel, priority, createdAt, target = 'overview' }) => ({
  id: `${type}:${task.id}`,
  taskId: task.id,
  conversationId: task.conversationId,
  type,
  title,
  summary,
  actionLabel,
  priority,
  createdAt: createdAt || task.createdAt,
  target,
});

export const buildActionInbox = ({ tasks = [], currentUserId, now = new Date() }) => {
  const items = [];

  tasks.forEach((task) => {
    if (TERMINAL_TASK_STATUSES.includes(task.status)) return;
    const participant = (task.participants || []).find((item) => item.userId === currentUserId && item.active);
    const isRequester = task.requesterId === currentUserId;
    const deadline = getDeadline(task);
    const overdue = deadline && deadline.getTime() < now.getTime();
    const dueToday = deadline && isSameLocalDay(deadline, now);

    if (participant?.responseStatus === 'pending' && !isRequester) {
      items.push(createItem({
        task,
        type: 'invitation',
        title: overdue ? '协作邀请已过截止时间' : '待响应协作邀请',
        summary: `“${task.title}”正在等待你的决定`,
        actionLabel: '查看邀请',
        priority: overdue ? 510 : 310,
        target: 'members',
      }));
      return;
    }

    const pendingApplications = (task.poolApplications || []).filter((item) => item.status === 'pending');
    if (isRequester && pendingApplications.length) {
      items.push(createItem({
        task,
        type: 'pool_approval',
        title: `${pendingApplications.length} 份协助申请待审批`,
        summary: `“${task.title}”已有同事申请加入`,
        actionLabel: '去审批',
        priority: 330,
        createdAt: pendingApplications[0].createdAt,
        target: 'members',
      }));
    }

    const pendingChanges = (task.changeRequests || []).filter((item) => item.status === 'pending');
    if (isRequester && pendingChanges.length) {
      items.push(createItem({
        task,
        type: 'change_approval',
        title: `${pendingChanges.length} 项任务变更待审批`,
        summary: `“${task.title}”提交了延期或任务调整`,
        actionLabel: '处理变更',
        priority: 320,
        createdAt: pendingChanges[0].createdAt,
        target: 'changes',
      }));
    }

    if (isRequester && task.status === 'awaiting_confirmation') {
      items.push(createItem({
        task,
        type: 'acceptance',
        title: '协作成果等待验收',
        summary: `“${task.title}”已提交成果`,
        actionLabel: '去验收',
        priority: 340,
        target: 'deliverables',
      }));
    }

    if (overdue && (isRequester || participant?.responseStatus === 'accepted')) {
      items.push(createItem({
        task,
        type: 'overdue',
        title: '协作任务已逾期',
        summary: `“${task.title}”仍有必需工作未完成`,
        actionLabel: '立即处理',
        priority: 500,
        target: 'subtasks',
      }));
    } else if (dueToday && (isRequester || participant?.responseStatus === 'accepted')) {
      items.push(createItem({
        task,
        type: 'due_today',
        title: '今天截止',
        summary: `“${task.title}”需要在今天完成`,
        actionLabel: '查看进度',
        priority: 400,
        target: 'subtasks',
      }));
    }

    if (isRequester && task.status === 'matching') {
      items.push(createItem({
        task,
        type: 'recruiting',
        title: '协作仍在招募',
        summary: `“${task.title}”还没有找到合适搭子`,
        actionLabel: '继续招募',
        priority: 120,
        target: 'matching',
      }));
    }
  });

  return items.sort((left, right) => (
    right.priority - left.priority
    || new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime()
  ));
};

export const actionInboxMeta = {
  overdue: { icon: 'clock-alert-outline', tone: 'danger' },
  due_today: { icon: 'calendar-today', tone: 'warning' },
  invitation: { icon: 'account-arrow-left-outline', tone: 'warning' },
  pool_approval: { icon: 'account-check-outline', tone: 'info' },
  change_approval: { icon: 'file-document-edit-outline', tone: 'info' },
  acceptance: { icon: 'clipboard-check-outline', tone: 'success' },
  recruiting: { icon: 'account-search-outline', tone: 'neutral' },
};
