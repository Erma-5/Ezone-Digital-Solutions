import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type {
  AdminKey,
  AdminTaskRecord,
  TaskPriority,
  TaskStatus,
} from '../data/siteData';
import {
  findAdminEntry,
  formatRequestTimestamp,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUS_OPTIONS,
} from '../lib/requestRouting';
import {
  deleteAdminTask,
  reassignAdminTask,
  saveAdminTask,
  updateAdminTaskProgress,
  type AdminAuthUser,
  type AdminRequestsBundle,
} from '../lib/supabase';

interface AdminTasksPanelProps {
  adminUser: AdminAuthUser;
  bundle: AdminRequestsBundle;
  prefillRequestId?: string | null;
  highlightTaskId?: string | null;
  onClearPrefillRequest: () => void;
  onOpenLinkedRequest: (requestId: string) => void;
  onRefresh: () => Promise<void>;
  onStatusBanner: (status: { type: 'ok' | 'bad'; text: string } | null) => void;
}

const PRIORITY_CLASS: Record<TaskPriority, string> = {
  Low: 'task-pri is-low',
  Medium: 'task-pri is-normal',
  High: 'task-pri is-high',
};

const TASK_STATUS_CLASS: Record<TaskStatus, string> = {
  Pending: 'req-status is-new',
  'In Progress': 'req-status is-review',
  Completed: 'req-status is-contacted',
};

export default function AdminTasksPanel({
  adminUser,
  bundle,
  prefillRequestId,
  highlightTaskId,
  onClearPrefillRequest,
  onOpenLinkedRequest,
  onRefresh,
  onStatusBanner,
}: AdminTasksPanelProps) {
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [editOriginalAssignee, setEditOriginalAssignee] = useState<AdminKey | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedTo, setAssignedTo] = useState<AdminKey>('abdurahman');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('Pending');
  const [dueDate, setDueDate] = useState('');
  const [relatedRequestId, setRelatedRequestId] = useState('');
  const [busy, setBusy] = useState(false);

  const [filterStatus, setFilterStatus] = useState<'All' | TaskStatus | 'Unread'>('All');
  const [filterAssignee, setFilterAssignee] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notesDraftById, setNotesDraftById] = useState<Record<string, string>>({});
  const [expandedNotesId, setExpandedNotesId] = useState<string | null>(null);

  const directory = bundle.directory;
  const tasks = useMemo(
    () =>
      adminUser.isSuperadmin
        ? bundle.tasks
        : bundle.tasks.filter((t) => t.assignedTo === adminUser.adminKey),
    [bundle.tasks, adminUser.isSuperadmin, adminUser.adminKey],
  );
  const requests = bundle.requests;

  const requestById = useMemo(
    () => new Map(requests.map((r) => [r.id, r])),
    [requests],
  );

  useEffect(() => {
    if (!prefillRequestId) return;
    const req = requestById.get(prefillRequestId);
    setEditId(undefined);
    setEditOriginalAssignee(undefined);
    setRelatedRequestId(prefillRequestId);
    if (req) {
      setTitle(`Follow up on ${req.service} for ${req.name}`);
      setAssignedTo(req.assignedAdmin || 'abdurahman');
      setDescription(`Related client inquiry from ${req.name} (${req.email}).\n\nTask details: `);
    }
    onClearPrefillRequest();
  }, [prefillRequestId, requestById, onClearPrefillRequest]);

  const resetForm = () => {
    setEditId(undefined);
    setEditOriginalAssignee(undefined);
    setTitle('');
    setDescription('');
    setAssignedTo('abdurahman');
    setPriority('Medium');
    setStatus('Pending');
    setDueDate('');
    setRelatedRequestId('');
  };

  const pendingCount = useMemo(() => tasks.filter((t) => t.status === 'Pending').length, [tasks]);
  const progressCount = useMemo(() => tasks.filter((t) => t.status === 'In Progress').length, [tasks]);
  const completedCount = useMemo(() => tasks.filter((t) => t.status === 'Completed').length, [tasks]);
  const unreadMineCount = useMemo(
    () => tasks.filter((t) => !t.isRead && t.assignedTo === adminUser.adminKey).length,
    [tasks, adminUser.adminKey],
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filterStatus === 'Unread') {
        if (t.isRead || t.assignedTo !== adminUser.adminKey) return false;
      } else if (filterStatus !== 'All' && t.status !== filterStatus) {
        return false;
      }
      if (adminUser.isSuperadmin && filterAssignee !== 'all' && t.assignedTo !== filterAssignee) {
        return false;
      }
      if (!q) return true;
      const linked = t.relatedRequestId ? requestById.get(t.relatedRequestId) : undefined;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.adminNotes || '').toLowerCase().includes(q) ||
        (linked ? `${linked.name} ${linked.service}`.toLowerCase().includes(q) : false)
      );
    });
  }, [tasks, filterStatus, filterAssignee, search, adminUser.isSuperadmin, adminUser.adminKey, requestById]);

  const handleSubmitTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminUser.isSuperadmin) return;
    if (title.trim().length < 2) {
      onStatusBanner({ type: 'bad', text: 'Enter a task title (minimum 2 characters).' });
      return;
    }
    setBusy(true);
    onStatusBanner(null);
    try {
      const saveRes = await saveAdminTask({
        id: editId,
        title,
        description,
        assignedTo,
        previousAssignedTo: editOriginalAssignee,
        assignedBy: adminUser.adminKey,
        relatedRequestId: relatedRequestId || undefined,
        priority,
        status,
        dueDate: dueDate || undefined,
      });
      await onRefresh();
      const target = findAdminEntry(assignedTo, directory);
      const emailNote =
        !editId || saveRes.reassigned
          ? saveRes.emailDelivered
            ? ` Email notification sent to ${target.email}.`
            : ' In-app notification created cleanly.'
          : '';
      resetForm();
      onStatusBanner({
        type: 'ok',
        text: `${editId ? (saveRes.reassigned ? `Task reassigned to ${target.name}.` : 'Task updated cleanly.') : `Task assigned to ${target.name}.`}${emailNote}`,
      });
    } catch (err) {
      onStatusBanner({
        type: 'bad',
        text: err instanceof Error ? err.message : 'Unable to save task.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickReassign = async (task: AdminTaskRecord, nextAdminKey: AdminKey) => {
    if (!adminUser.isSuperadmin || task.assignedTo === nextAdminKey) return;
    setBusy(true);
    onStatusBanner(null);
    try {
      const res = await reassignAdminTask(task, nextAdminKey);
      await onRefresh();
      const target = findAdminEntry(nextAdminKey, directory);
      onStatusBanner({
        type: 'ok',
        text: `Task reassigned to ${target.name}.${res.emailDelivered ? ` Email sent to ${target.email}.` : ' In-app notification updated.'}`,
      });
    } catch (err) {
      onStatusBanner({
        type: 'bad',
        text: err instanceof Error ? err.message : 'Unable to reassign task.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (task: AdminTaskRecord, nextStatus: TaskStatus) => {
    setBusy(true);
    onStatusBanner(null);
    try {
      await updateAdminTaskProgress(
        task.id,
        {
          status: nextStatus,
          ...(task.assignedTo === adminUser.adminKey && !task.isRead ? { isRead: true } : {}),
        },
        task.assignedTo,
      );
      await onRefresh();
      onStatusBanner({ type: 'ok', text: `Task marked "${nextStatus}".` });
    } catch (err) {
      onStatusBanner({
        type: 'bad',
        text: err instanceof Error ? err.message : 'Unable to update task.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveNotes = async (task: AdminTaskRecord) => {
    const notes = notesDraftById[task.id] ?? task.adminNotes ?? '';
    setBusy(true);
    onStatusBanner(null);
    try {
      await updateAdminTaskProgress(
        task.id,
        {
          adminNotes: notes.trim(),
          ...(task.assignedTo === adminUser.adminKey && !task.isRead ? { isRead: true } : {}),
        },
        task.assignedTo,
      );
      setExpandedNotesId(null);
      await onRefresh();
      onStatusBanner({ type: 'ok', text: 'Task progress note saved.' });
    } catch (err) {
      onStatusBanner({
        type: 'bad',
        text: err instanceof Error ? err.message : 'Unable to save progress note.',
      });
    } finally {
      setBusy(false);
    }
  };

  if (!bundle.tasksReady) {
    return (
      <div className="card">
        <h3>Admin Tasks Setup Required</h3>
        <p style={{ marginTop: 8 }}>
          Run the latest <code>supabase/schema.sql</code> in your <strong>Supabase Dashboard &rarr; SQL Editor</strong>{' '}
          to create the <code>admin_tasks</code> table and enable Superadmin-to-Admin task assignment.
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 22 }}>
      <div className="req-stats">
        <div className="req-stat-card is-accent">
          <span className="req-stat-num">{unreadMineCount}</span>
          <span className="req-stat-label">Unread Tasks for You</span>
        </div>
        <div className="req-stat-card">
          <span className="req-stat-num">{pendingCount}</span>
          <span className="req-stat-label">Pending</span>
        </div>
        <div className="req-stat-card">
          <span className="req-stat-num">{progressCount}</span>
          <span className="req-stat-label">In Progress</span>
        </div>
        <div className="req-stat-card">
          <span className="req-stat-num">{completedCount}</span>
          <span className="req-stat-label">Completed</span>
        </div>
      </div>

      <div className={adminUser.isSuperadmin ? 'admin-grid' : undefined}>
        {adminUser.isSuperadmin && (
          <div className="card">
            <h3>{editId ? 'Edit Assigned Task' : 'Assign Task to Admin'}</h3>
            <p style={{ fontSize: '.88rem', marginBottom: 14 }}>
              Create standalone team tasks or tie deliverables directly to an incoming client service request.
            </p>
            <form onSubmit={(e) => void handleSubmitTask(e)}>
              <div>
                <label htmlFor="tk-title">Task Title *</label>
                <input
                  id="tk-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Prepare landing page hero assets & copy"
                  required
                />
              </div>

              <div className="f2">
                <div>
                  <label htmlFor="tk-admin">Assign To Admin *</label>
                  <select
                    id="tk-admin"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                  >
                    {directory
                      .filter((a) => a.isActive)
                      .map((a) => (
                        <option key={a.adminKey} value={a.adminKey}>
                          {a.name} ({a.roleTitle})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tk-pri">Priority</label>
                  <select
                    id="tk-pri"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  >
                    {TASK_PRIORITY_OPTIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="f2">
                <div>
                  <label htmlFor="tk-st">Status</label>
                  <select
                    id="tk-st"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  >
                    {TASK_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tk-req">Link to Service Request (optional)</label>
                  <select
                    id="tk-req"
                    value={relatedRequestId}
                    onChange={(e) => setRelatedRequestId(e.target.value)}
                  >
                    <option value="">Standalone internal task</option>
                    {requests.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} — {r.service}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="tk-due">Due Date (optional)</label>
                <input
                  id="tk-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="tk-desc">Task Instructions / Deliverables</label>
                <textarea
                  id="tk-desc"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Outline expected deliverables, references, or client goals..."
                />
              </div>

              <div className="row">
                <button className="btn sm" type="submit" disabled={busy}>
                  {busy ? 'Saving...' : editId ? 'Update Task' : 'Assign Task'}
                </button>
                {(editId || relatedRequestId || title) && (
                  <button type="button" className="btn o sm" onClick={resetForm}>
                    Clear
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card req-toolbar-card" style={{ marginBottom: 0 }}>
            <div className="req-toolbar-top">
              <div className="filters" role="group" aria-label="Filter tasks" style={{ marginBottom: 0 }}>
                {(
                  [
                    ['All', `All (${tasks.length})`],
                    ['Unread', `Unread (${unreadMineCount})`],
                    ['Pending', `Pending (${pendingCount})`],
                    ['In Progress', `In Progress (${progressCount})`],
                    ['Completed', `Completed (${completedCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filterStatus === key}
                    onClick={() => setFilterStatus(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button type="button" className="btn o sm" onClick={() => void onRefresh()}>
                Refresh Tasks
              </button>
            </div>

            <div className={adminUser.isSuperadmin ? 'req-controls-grid' : undefined} style={{ display: 'grid', gap: 12 }}>
              <div>
                <label htmlFor="tk-search">Search Tasks</label>
                <input
                  id="tk-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Title, notes, client name..."
                />
              </div>
              {adminUser.isSuperadmin && (
                <div>
                  <label htmlFor="tk-filter-admin">Filter by Assignee</label>
                  <select
                    id="tk-filter-admin"
                    value={filterAssignee}
                    onChange={(e) => setFilterAssignee(e.target.value)}
                  >
                    <option value="all">All Admins</option>
                    {directory.map((a) => (
                      <option key={a.adminKey} value={a.adminKey}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '36px 24px' }}>
              <h3 style={{ marginBottom: 6 }}>No Tasks Found</h3>
              <p>
                {adminUser.isSuperadmin
                  ? 'Assign a task using the form to delegate deliverables to team members.'
                  : 'Tasks assigned to you by Ermias (Superadmin) will appear here.'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 22 }}>
              {TASK_STATUS_OPTIONS.filter(
                (groupStatus) => filterStatus === 'All' || filterStatus === 'Unread' || filterStatus === groupStatus,
              ).map((groupStatus) => {
                const groupTasks = filteredTasks.filter((t) => t.status === groupStatus);
                return (
                  <section key={groupStatus} className="task-group">
                    <div className="task-group-head">
                      <span className={TASK_STATUS_CLASS[groupStatus]}>{groupStatus}</span>
                      <span className="task-group-count">{groupTasks.length} {groupTasks.length === 1 ? 'task' : 'tasks'}</span>
                    </div>
                    {groupTasks.length === 0 ? (
                      <div className="task-group-empty">No tasks in {groupStatus}.</div>
                    ) : (
                      <div className="req-list">
                        {groupTasks.map((t) => {
                          const assignee = findAdminEntry(t.assignedTo, directory);
                          const assigner = findAdminEntry(t.assignedBy, directory);
                          const linkedReq = t.relatedRequestId ? requestById.get(t.relatedRequestId) : undefined;
                          const isUnread = !t.isRead && t.assignedTo === adminUser.adminKey;
                          const isHighlighted = highlightTaskId === t.id;
                          const isNotesOpen = expandedNotesId === t.id;

                          return (
                            <article
                              key={t.id}
                              className={`card req-card${isUnread || isHighlighted ? ' is-unread' : ''}`}
                            >
                              <div className="req-card-head">
                                <div className="req-head-left">
                                  {isUnread && <span className="req-unread-dot" aria-label="Unread task" title="Unread" />}
                                  <span className={PRIORITY_CLASS[t.priority]}>{t.priority} Priority</span>
                                  <span className="pill req-admin-pill">To: {assignee.name}</span>
                                  {t.dueDate && <span className="pill req-cc-pill">Due: {t.dueDate}</span>}
                                  {!t.isRead && adminUser.isSuperadmin && t.assignedTo !== adminUser.adminKey && (
                                    <span className="req-read-chip">Unseen by {assignee.name}</span>
                                  )}
                                </div>
                                <span className={TASK_STATUS_CLASS[t.status]}>{t.status}</span>
                              </div>

                              <div>
                                <h3 style={{ fontSize: '1.08rem', color: 'var(--d)', marginBottom: 4 }}>{t.title}</h3>
                                <p className="req-date" style={{ marginBottom: 6 }}>
                                  Assigned {formatRequestTimestamp(t.createdAt)} by {assigner.name}
                                </p>
                                {t.description && (
                                  <p className="req-preview" style={{ whiteSpace: 'pre-wrap' }}>
                                    {t.description}
                                  </p>
                                )}
                              </div>

                              {linkedReq && (
                                <div>
                                  <button
                                    type="button"
                                    className="svc-scope-link"
                                    onClick={() => onOpenLinkedRequest(linkedReq.id)}
                                  >
                                    Linked Service Request: {linkedReq.name} ({linkedReq.service}) &rarr;
                                  </button>
                                </div>
                              )}

                              {t.adminNotes && !isNotesOpen && (
                                <div className="req-message-box" style={{ padding: '10px 12px', fontSize: '.86rem' }}>
                                  <strong>Progress Note:</strong> {t.adminNotes}
                                </div>
                              )}

                              {isNotesOpen && (
                                <div className="req-uid-box">
                                  <label htmlFor={`note-${t.id}`}>Progress / Handoff Note</label>
                                  <textarea
                                    id={`note-${t.id}`}
                                    rows={2}
                                    value={notesDraftById[t.id] ?? t.adminNotes ?? ''}
                                    onChange={(e) =>
                                      setNotesDraftById((prev) => ({ ...prev, [t.id]: e.target.value }))
                                    }
                                    placeholder="Add an update on your work or deliverable link..."
                                  />
                                  <div className="row" style={{ marginTop: 8 }}>
                                    <button
                                      type="button"
                                      className="btn sm"
                                      disabled={busy}
                                      onClick={() => void handleSaveNotes(t)}
                                    >
                                      Save Note
                                    </button>
                                    <button
                                      type="button"
                                      className="btn o sm"
                                      onClick={() => setExpandedNotesId(null)}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              )}

                              <div className="req-actions">
                                <button
                                  type="button"
                                  className="btn o sm"
                                  disabled={busy}
                                  onClick={() => {
                                    setNotesDraftById((prev) => ({
                                      ...prev,
                                      [t.id]: prev[t.id] ?? t.adminNotes ?? '',
                                    }));
                                    setExpandedNotesId(isNotesOpen ? null : t.id);
                                  }}
                                >
                                  {isNotesOpen ? 'Hide Note' : 'Add / Edit Note'}
                                </button>

                                {t.assignedTo === adminUser.adminKey && (
                                  <button
                                    type="button"
                                    className="btn o sm"
                                    disabled={busy}
                                    onClick={() =>
                                      void updateAdminTaskProgress(t.id, { isRead: !t.isRead }, t.assignedTo).then(onRefresh)
                                    }
                                  >
                                    {t.isRead ? 'Mark Unread' : 'Mark Read'}
                                  </button>
                                )}

                                {adminUser.isSuperadmin && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn o sm"
                                      onClick={() => {
                                        setEditId(t.id);
                                        setEditOriginalAssignee(t.assignedTo);
                                        setTitle(t.title);
                                        setDescription(t.description);
                                        setAssignedTo(t.assignedTo);
                                        setPriority(t.priority);
                                        setStatus(t.status);
                                        setDueDate(t.dueDate || '');
                                        setRelatedRequestId(t.relatedRequestId || '');
                                      }}
                                    >
                                      Edit
                                    </button>
                                    <div style={{ minWidth: 165 }}>
                                      <label htmlFor={`tk-re-${t.id}`} className="hp">
                                        Reassign {t.title}
                                      </label>
                                      <select
                                        id={`tk-re-${t.id}`}
                                        value={t.assignedTo}
                                        disabled={busy}
                                        title="Assign / Reassign Admin"
                                        style={{ padding: '8px 10px', fontSize: '.82rem', borderRadius: 9 }}
                                        onChange={(e) => void handleQuickReassign(t, e.target.value)}
                                      >
                                        {directory
                                          .filter((a) => a.isActive)
                                          .map((a) => (
                                            <option key={a.adminKey} value={a.adminKey}>
                                              Assignee: {a.name}
                                            </option>
                                          ))}
                                      </select>
                                    </div>
                                    {confirmDeleteId === t.id ? (
                                      <>
                                        <button
                                          type="button"
                                          className="btn sm admin-danger"
                                          disabled={busy}
                                          onClick={() => {
                                            setBusy(true);
                                            void deleteAdminTask(t.id)
                                              .then(onRefresh)
                                              .then(() => {
                                                setConfirmDeleteId(null);
                                                onStatusBanner({ type: 'ok', text: 'Task deleted.' });
                                              })
                                              .finally(() => setBusy(false));
                                          }}
                                        >
                                          Confirm Delete
                                        </button>
                                        <button
                                          type="button"
                                          className="btn o sm"
                                          onClick={() => setConfirmDeleteId(null)}
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        className="btn o sm"
                                        onClick={() => setConfirmDeleteId(t.id)}
                                      >
                                        Delete
                                      </button>
                                    )}
                                  </>
                                )}

                                <div className="req-inline-status">
                                  <label htmlFor={`tk-st-${t.id}`} className="hp">
                                    Update status for {t.title}
                                  </label>
                                  <select
                                    id={`tk-st-${t.id}`}
                                    value={t.status}
                                    disabled={busy}
                                    onChange={(e) => void handleStatusChange(t, e.target.value as TaskStatus)}
                                  >
                                    {TASK_STATUS_OPTIONS.map((st) => (
                                      <option key={st} value={st}>{st}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
