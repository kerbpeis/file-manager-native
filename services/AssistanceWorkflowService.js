const TERMINAL_STATUSES = ['completed', 'cancelled', 'declined'];
const STARTED_STATUSES = ['in_progress', 'awaiting_confirmation', 'completed'];

export const participantRoleMeta = {
  requester: { label: '负责人' },
  required: { label: '必需成员' },
  optional: { label: '候选成员' },
};

export const participantResponseMeta = {
  pending: { label: '待响应', color: '#B7791F', background: '#FFF2D8' },
  accepted: { label: '已接受', color: '#23866A', background: '#DDF7ED' },
  declined: { label: '已拒绝', color: '#A5483D', background: '#FCE8E3' },
  withdrawn: { label: '已退出', color: '#66737C', background: '#EDF1F2' },
};

export const subtaskStatusMeta = {
  todo: { label: '待开始' },
  in_progress: { label: '进行中' },
  completed: { label: '已完成' },
  rework: { label: '需完善' },
};

export const createParticipant = ({
  userId,
  role = 'required',
  responseStatus = 'pending',
  active = true,
  effective = true,
  invitedAt = new Date().toISOString(),
  respondedAt = null,
  replacementForUserId = null,
}) => ({
  userId,
  role,
  responseStatus,
  active,
  effective,
  invitedAt,
  respondedAt,
  replacementForUserId,
  replacedByUserId: null,
});

export const addTaskActivity = (task, text, type = 'system', userId = null, now = new Date().toISOString()) => ({
  ...task,
  activityLog: [{
    id: `activity-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    text,
    userId,
    createdAt: now,
  }, ...(task.activityLog || [])],
});

export const getAcceptedParticipantIds = (task) => (task.participants || [])
  .filter((participant) => participant.active && participant.responseStatus === 'accepted')
  .map((participant) => participant.userId);

export const getVisibleTaskParticipantIds = (task) => (task.participants || [])
  .filter((participant) => participant.active)
  .map((participant) => participant.userId);

export const deriveRecruitmentStatus = (task) => {
  if (TERMINAL_STATUSES.includes(task.status)) return task.status;
  if (STARTED_STATUSES.includes(task.status)) return task.status;
  const required = (task.participants || []).filter((participant) => (
    participant.active
    && participant.effective !== false
    && participant.role === 'required'
    && participant.userId !== task.requesterId
  ));
  if (required.length === 0 || required.some((participant) => participant.responseStatus === 'declined')) return 'matching';
  if (required.every((participant) => participant.responseStatus === 'accepted')) return 'in_progress';
  return 'pending';
};

export const updateParticipantResponse = (task, userId, responseStatus, now = new Date().toISOString()) => {
  const participants = (task.participants || []).map((participant) => participant.userId === userId
    ? { ...participant, responseStatus, respondedAt: now, effective: responseStatus === 'accepted' ? true : participant.effective }
    : participant);
  const updated = { ...task, participants };
  return { ...updated, status: deriveRecruitmentStatus(updated) };
};

export const getRequiredSubtaskProgress = (task) => {
  const required = (task.subtasks || []).filter((subtask) => subtask.required !== false);
  const completed = required.filter((subtask) => subtask.status === 'completed').length;
  return { completed, total: required.length, ratio: required.length ? completed / required.length : 0 };
};

export const canSubmitForAcceptance = (task, userId) => {
  const participant = (task.participants || []).find((item) => item.userId === userId && item.active);
  const { completed, total } = getRequiredSubtaskProgress(task);
  return Boolean(
    task.status === 'in_progress'
    && participant?.role === 'required'
    && participant.responseStatus === 'accepted'
    && total > 0
    && completed === total
    && (task.deliverables || []).length > 0
  );
};

export const isTaskOverdue = (task, now = Date.now()) => Boolean(
  task.deadlineAt
  && !TERMINAL_STATUSES.includes(task.status)
  && new Date(task.deadlineAt).getTime() < now
  && getRequiredSubtaskProgress(task).ratio < 1
);

export const migrateTaskToV4 = (task, parseDeadline) => {
  const now = task.createdAt || new Date().toISOString();
  const legacyMembers = [...new Set([task.requesterId, ...(task.memberIds || [])].filter(Boolean))];
  const acceptedByLegacyStatus = STARTED_STATUSES.includes(task.status);
  const participants = Array.isArray(task.participants) && task.participants.length
    ? task.participants.map((participant) => ({
      active: true,
      effective: true,
      invitedAt: now,
      respondedAt: null,
      replacementForUserId: null,
      replacedByUserId: null,
      ...participant,
    }))
    : legacyMembers.map((userId) => createParticipant({
      userId,
      role: userId === task.requesterId ? 'requester' : 'required',
      responseStatus: userId === task.requesterId || acceptedByLegacyStatus ? 'accepted' : 'pending',
      invitedAt: now,
      respondedAt: userId === task.requesterId || acceptedByLegacyStatus ? now : null,
    }));
  const subtasks = Array.isArray(task.subtasks)
    ? task.subtasks
    : (task.checklist || []).map((item, index) => ({
      id: item.id || `subtask-${task.id}-${index}`,
      title: item.title,
      assigneeId: task.requesterId,
      required: true,
      deadline: task.deadline || '待协商',
      deadlineAt: task.deadlineAt || parseDeadline(task.deadline)?.toISOString() || null,
      status: item.done ? 'completed' : 'todo',
      deliverableIds: [],
      createdAt: now,
      updatedAt: now,
    }));
  const activityLog = task.activityLog || (task.matchingActivities || []);
  return {
    ...task,
    participants,
    memberIds: getAcceptedParticipantIds({ participants }),
    subtasks,
    deliverables: task.deliverables || [],
    poolApplications: task.poolApplications || [],
    changeRequests: task.changeRequests || [],
    activityLog,
    matchingActivities: activityLog,
    overdueReminderSentAt: task.overdueReminderSentAt || null,
  };
};
