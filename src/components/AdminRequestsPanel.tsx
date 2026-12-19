import { useEffect, useMemo, useState } from 'react';
import type {
  AdminDirectoryEntry,
  AdminKey,
  AdminNotificationRecord,
  RequestStatus,
  ServiceRequestRecord,
} from '../data/siteData';
import {
  findAdminEntry,
  formatRequestTimestamp,
  notificationTypeMeta,
  REQUEST_STATUS_OPTIONS,
  shortMessagePreview,
  telegramHandleUrl,
} from '../lib/requestRouting';
import {
  assignServiceRequestAdmins,
  deleteServiceRequest,
  markAllNotificationsRead,
  markRequestAsRead,
  setNotificationReadState,
  updateServiceRequestStatus,
  type AdminAuthUser,
  type AdminRequestsBundle,
} from '../lib/supabase';

type RequestFilterMode = 'all' | 'unread' | 'mine';
type NotifKindFilter = 'all' | 'unread' | 'routing' | 'status' | 'tasks' | 'admin';
type PanelSubTab = 'inbox' | 'notifications';

interface AdminRequestsPanelProps {
  adminUser: AdminAuthUser;
  bundle: AdminRequestsBundle;
  telegramUrl: string;
  selectedRequestId: string | null;
  onSelectRequestId: (id: string | null) => void;
  onCreateTaskFromRequest: (requestId: string) => void;
  onOpenTask: (taskId: string) => void;
  onRefresh: () => Promise<void>;
  onStatusBanner: (status: { type: 'ok' | 'bad'; text: string } | null) => void;
}

function RequestAssignmentControls({
  request,
  directory,
  busy,
  onSaveAssignment,
}: {
  request: ServiceRequestRecord;
  directory: AdminDirectoryEntry[];
  busy: boolean;
  onSaveAssignment: (primaryKey: AdminKey, ccKeys: AdminKey[]) => Promise<void>;
}) {
  const [primary, setPrimary] = useState<AdminKey>(request.assignedAdmin);
  const [extraCc, setExtraCc] = useState<AdminKey[]>(request.ccAdmins);

  useEffect(() => {
    setPrimary(request.assignedAdmin);
    setExtraCc(request.ccAdmins);
  }, [request.id, request.assignedAdmin, request.ccAdmins.join(',')]);

  const activeAdmins = directory.filter((a) => a.isActive);
  const toggleCoAdmin = (key: AdminKey) => {
    setExtraCc((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  return (
    <div className="req-assign-box">
      <div className="f2">
        <div>
          <label htmlFor={`assign-primary-${request.id}`}>Primary Lead Admin</label>
          <select
            id={`assign-primary-${request.id}`}
            value={primary}
            onChange={(e) => {
              const nextPrimary = e.target.value;
              setPrimary(nextPrimary);
              setExtraCc((prev) => prev.filter((k) => k !== nextPrimary));
            }}
          >
            {activeAdmins.map((a) => (
              <option key={a.adminKey} value={a.adminKey}>
                {a.name} ({a.roleTitle})
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="msg-tpl-label" style={{ marginBottom: 6 }}>
            Additional Admins Assigned (alongside default)
          </span>
          <div className="req-co-list">
            {activeAdmins
              .filter((a) => a.adminKey !== primary)
              .map((a) => {
                const checked = extraCc.includes(a.adminKey);
                return (
                  <label key={a.adminKey} className={checked ? 'quote-check is-checked' : 'quote-check'}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCoAdmin(a.adminKey)}
                    />
                    <span>{a.name}</span>
                  </label>
                );
              })}
          </div>
        </div>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <button
          type="button"
          className="btn sm"
          disabled={busy}
          onClick={() => void onSaveAssignment(primary, extraCc)}
        >
          {busy ? 'Saving...' : 'Save Admin Assignment'}
        </button>
      </div>
    </div>
  );
}

const STATUS_CLASS: Record<RequestStatus, string> = {
  New: 'req-status is-new',
  'In Review': 'req-status is-review',
  Contacted: 'req-status is-contacted',
  Closed: 'req-status is-closed',
};

export default function AdminRequestsPanel({
  adminUser,
  bundle,
  telegramUrl,
  selectedRequestId,
  onSelectRequestId,
  onCreateTaskFromRequest,
  onOpenTask,
  onRefresh,
  onStatusBanner,
}: AdminRequestsPanelProps) {
  const [subTab, setSubTab] = useState<PanelSubTab>('inbox');
  const [filterMode, setFilterMode] = useState<RequestFilterMode>('all');
  const [notifFilter, setNotifFilter] = useState<NotifKindFilter>('all');
  const [statusFilter, setStatusFilter] = useState<'All' | RequestStatus>('All');
  const [adminFilter, setAdminFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [openAssignCardId, setOpenAssignCardId] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const directory = bundle.directory;
  const requests = useMemo(
    () =>
      adminUser.isSuperadmin
        ? bundle.requests
        : bundle.requests.filter(
            (r) =>
              r.assignedAdmin === adminUser.adminKey ||
              r.ccAdmins.includes(adminUser.adminKey),
          ),
    [bundle.requests, adminUser.isSuperadmin, adminUser.adminKey],
  );
  const notifications = bundle.notifications;

  useEffect(() => {
    if (!selectedRequestId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSelectRequestId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRequestId, onSelectRequestId]);

  const myNotifByRequest = useMemo(() => {
    const map = new Map<string, AdminNotificationRecord>();
    notifications.forEach((n) => {
      if (n.requestId && n.recipientAdmin === adminUser.adminKey) {
        map.set(n.requestId, n);
      }
    });
    return map;
  }, [notifications, adminUser.adminKey]);

  const notifsByRequest = useMemo(() => {
    const map = new Map<string, AdminNotificationRecord[]>();
    notifications.forEach((n) => {
      if (!n.requestId) return;
      const list = map.get(n.requestId) || [];
      list.push(n);
      map.set(n.requestId, list);
    });
    return map;
  }, [notifications]);

  const requestById = useMemo(
    () => new Map(requests.map((r) => [r.id, r])),
    [requests],
  );
  const taskById = useMemo(
    () => new Map(bundle.tasks.map((t) => [t.id, t])),
    [bundle.tasks],
  );

  const visibleNotifications = useMemo(() => {
    const base = adminUser.isSuperadmin
      ? notifications
      : notifications.filter((n) => n.recipientAdmin === adminUser.adminKey);
    return [...base]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((n) => {
        if (notifFilter === 'unread') return !n.isRead;
        if (notifFilter === 'routing') {
          return n.notificationType === 'new_request' || n.notificationType === 'request_assigned';
        }
        if (notifFilter === 'status') {
          return (
            n.notificationType === 'request_status_changed' ||
            n.notificationType === 'task_status_changed'
          );
        }
        if (notifFilter === 'tasks') {
          return (
            n.notificationType === 'task_assigned' ||
            n.notificationType === 'task_reassigned' ||
            n.notificationType === 'task_status_changed'
          );
        }
        if (notifFilter === 'admin') {
          return n.notificationType === 'admin_linked' || n.notificationType === 'admin_unlinked';
        }
        return true;
      });
  }, [notifications, adminUser.isSuperadmin, adminUser.adminKey, notifFilter]);

  const unreadNotifCount = useMemo(() => {
    const base = adminUser.isSuperadmin
      ? notifications
      : notifications.filter((n) => n.recipientAdmin === adminUser.adminKey);
    return base.filter((n) => !n.isRead).length;
  }, [notifications, adminUser.isSuperadmin, adminUser.adminKey]);

  const isUnreadForMe = (req: ServiceRequestRecord): boolean => {
    if (adminUser.isSuperadmin) {
      return !req.readBySuperadmin;
    }
    const mine = myNotifByRequest.get(req.id);
    if (mine) return !mine.isRead;
    return !req.readByAdmin;
  };

  const unreadCount = useMemo(
    () => requests.filter((r) => isUnreadForMe(r)).length,
    [requests, myNotifByRequest, adminUser.isSuperadmin, adminUser.adminKey],
  );

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (filterMode === 'unread' && !isUnreadForMe(r)) return false;
      if (
        filterMode === 'mine' &&
        r.assignedAdmin !== adminUser.adminKey &&
        !r.ccAdmins.includes(adminUser.adminKey)
      ) {
        return false;
      }
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (
        adminFilter !== 'all' &&
        r.assignedAdmin !== adminFilter &&
        !r.ccAdmins.includes(adminFilter)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.organization || '').toLowerCase().includes(q) ||
        r.service.toLowerCase().includes(q) ||
        r.message.toLowerCase().includes(q)
      );
    });
  }, [requests, filterMode, statusFilter, adminFilter, search, adminUser, myNotifByRequest]);

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedRequestId) || null,
    [requests, selectedRequestId],
  );

  useEffect(() => {
    if (!selectedRequest) return;
    if (isUnreadForMe(selectedRequest)) {
      void markRequestAsRead(selectedRequest, adminUser).then(onRefresh);
    }
  }, [selectedRequest?.id]);

  const handleOpenRequest = async (req: ServiceRequestRecord) => {
    setConfirmDeleteId(null);
    onSelectRequestId(req.id);
    if (isUnreadForMe(req)) {
      await markRequestAsRead(req, adminUser);
      await onRefresh();
    }
  };

  const handleToggleRead = async (req: ServiceRequestRecord, nextRead: boolean) => {
    setBusyId(req.id);
    onStatusBanner(null);
    try {
      const mine = myNotifByRequest.get(req.id);
      if (mine) {
        await setNotificationReadState(mine, req, adminUser, nextRead);
      } else if (nextRead) {
        await markRequestAsRead(req, adminUser);
      }
      await onRefresh();
    } catch (err) {
      onStatusBanner({
        type: 'bad',
        text: err instanceof Error ? err.message : 'Unable to update read status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (reqId: string, nextStatus: RequestStatus) => {
    setBusyId(reqId);
    onStatusBanner(null);
    try {
      await updateServiceRequestStatus(reqId, nextStatus);
      await onRefresh();
      onStatusBanner({ type: 'ok', text: `Request status updated to "${nextStatus}".` });
    } catch (err) {
      onStatusBanner({
        type: 'bad',
        text: err instanceof Error ? err.message : 'Unable to update status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAssignment = async (
    req: ServiceRequestRecord,
    nextPrimary: AdminKey,
    nextCc: AdminKey[],
  ) => {
    if (!adminUser.isSuperadmin) return;
    setBusyId(req.id);
    onStatusBanner(null);
    try {
      const assignRes = await assignServiceRequestAdmins(req, nextPrimary, nextCc);
      setOpenAssignCardId(null);
      await onRefresh();
      const lead = findAdminEntry(nextPrimary, directory);
      const coNames = nextCc
        .filter((k) => k !== nextPrimary)
        .map((k) => findAdminEntry(k, directory).name);
      const emailNote = assignRes.emailDelivered
        ? ' Email alert sent.'
        : ' In-app notification updated.';
      onStatusBanner({
        type: 'ok',
        text: coNames.length
          ? `Request assigned to ${lead.name} + ${coNames.join(', ')}.${emailNote}`
          : `Request assigned to ${lead.name}.${emailNote}`,
      });
    } catch (err) {
      onStatusBanner({
        type: 'bad',
        text: err instanceof Error ? err.message : 'Unable to assign request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRequest = async (reqId: string) => {
    setBusyId(reqId);
    onStatusBanner(null);
    try {
      await deleteServiceRequest(reqId);
      setConfirmDeleteId(null);
      if (selectedRequestId === reqId) onSelectRequestId(null);
      await onRefresh();
      onStatusBanner({ type: 'ok', text: 'Service request deleted.' });
    } catch (err) {
      onStatusBanner({
        type: 'bad',
        text: err instanceof Error ? err.message : 'Unable to delete request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const copyValue = (label: string, val: string) => {
    if (!val || !navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(val).then(() => {
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 2000);
    });
  };

  const replyMailto = (req: ServiceRequestRecord): string => {
    const subj = `Re: ${req.service} — EZON Digital Solutions`;
    const body = `Hello ${req.name},\n\nThank you for reaching out to EZON Digital Solutions regarding ${req.service}.\n\n`;
    return `mailto:${req.email}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`;
  };

  if (!bundle.ready) {
    return (
      <div className="card">
        <h3>Request Routing &amp; Notifications Setup Required</h3>
        <p style={{ marginTop: 8 }}>
          Run the latest <code>supabase/schema.sql</code> in your <strong>Supabase Dashboard &rarr; SQL Editor</strong>{' '}
          to enable <code>service_requests</code>, <code>admin_notifications</code>, automatic routing triggers, and{' '}
          <code>admin_directory</code>.
        </p>
        {bundle.errorMessage && (
          <p style={{ marginTop: 10, fontSize: '.84rem', color: '#7a1610' }}>
            Backend detail: {bundle.errorMessage}
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="filters" role="tablist" aria-label="Requests and Notifications views" style={{ marginBottom: 20 }}>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'inbox'}
          aria-pressed={subTab === 'inbox'}
          onClick={() => setSubTab('inbox')}
        >
          Service Requests ({requests.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'notifications'}
          aria-pressed={subTab === 'notifications'}
          onClick={() => setSubTab('notifications')}
        >
          <span>Activity Notifications</span>
          {unreadNotifCount > 0 && <span className="tab-badge">{unreadNotifCount}</span>}
        </button>
      </div>

      {subTab === 'inbox' && (
        <div>
          <div className="card req-toolbar-card">
            <div className="req-toolbar-top">
              <div className="filters" role="group" aria-label="Filter notifications" style={{ marginBottom: 0 }}>
                {(
                  [
                    ['all', `All (${requests.length})`],
                    ['unread', `Unread (${unreadCount})`],
                    ['mine', 'My Assigned'],
                  ] as [RequestFilterMode, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filterMode === key}
                    onClick={() => setFilterMode(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn o sm"
                onClick={() => void onRefresh()}
              >
                Refresh Inbox
              </button>
            </div>

            <div className="req-controls-grid is-super">
              <div>
                <label htmlFor="req-search">Search Requests</label>
                <input
                  id="req-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Client name, email, organization, or message..."
                />
              </div>
              <div>
                <label htmlFor="req-status-filter">Status</label>
                <select
                  id="req-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | RequestStatus)}
                >
                  <option value="All">All Statuses</option>
                  {REQUEST_STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="req-admin-filter">Assigned Admin</label>
                <select
                  id="req-admin-filter"
                  value={adminFilter}
                  onChange={(e) => setAdminFilter(e.target.value)}
                >
                  <option value="all">All Admins</option>
                  {directory.map((a) => (
                    <option key={a.adminKey} value={a.adminKey}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '42px 24px' }}>
              <h3 style={{ marginBottom: 8 }}>No Matching Requests</h3>
              <p style={{ maxWidth: 480, margin: '0 auto' }}>
                {requests.length === 0
                  ? 'Client inquiries submitted on Contact Us will automatically route here with live unread alerts.'
                  : 'Try adjusting your search or filter selections.'}
              </p>
            </div>
          ) : (
            <div className="req-list">
              {filteredRequests.map((req) => {
                const unread = isUnreadForMe(req);
                const assignedEntry = findAdminEntry(req.assignedAdmin, directory);
                const isBusy = busyId === req.id;
                return (
                  <article key={req.id} className={unread ? 'card req-card is-unread' : 'card req-card'}>
                    <div className="req-card-head">
                      <div className="req-head-left">
                        {unread && <span className="req-unread-dot" aria-label="Unread notification" title="Unread" />}
                        <span className="req-date">{formatRequestTimestamp(req.createdAt)}</span>
                        <span className="pill">{req.service}</span>
                        <span className="pill req-admin-pill">
                          Assigned: {assignedEntry.name}
                        </span>
                        {req.ccAdmins.length > 0 && (
                          <span className="pill req-cc-pill">
                            CC: {req.ccAdmins.map((k) => findAdminEntry(k, directory).name).join(', ')}
                          </span>
                        )}
                      </div>
                      <span className={STATUS_CLASS[req.status]}>{req.status}</span>
                    </div>

                    <div className="req-client-row">
                      <div>
                        <h3>
                          {req.name}
                          {req.organization ? <span className="req-org"> &middot; {req.organization}</span> : null}
                        </h3>
                        <p className="req-contact-line">
                          <a href={`mailto:${req.email}`}>{req.email}</a>
                          {req.phone ? <span> &middot; {req.phone}</span> : null}
                          {req.budget ? <span> &middot; Budget: {req.budget}</span> : null}
                        </p>
                      </div>
                      {adminUser.isSuperadmin && (
                        <div className="req-read-badges">
                          <span className={req.readByAdmin ? 'req-read-chip is-read' : 'req-read-chip'}>
                            {assignedEntry.name}: {req.readByAdmin ? 'Read' : 'Unread'}
                          </span>
                          <span className={req.readBySuperadmin ? 'req-read-chip is-read' : 'req-read-chip'}>
                            Superadmin: {req.readBySuperadmin ? 'Read' : 'Unread'}
                          </span>
                        </div>
                      )}
                    </div>

                    <p className="req-preview">{shortMessagePreview(req.message, 170)}</p>

                    {adminUser.isSuperadmin && openAssignCardId === req.id && (
                      <RequestAssignmentControls
                        request={req}
                        directory={directory}
                        busy={isBusy}
                        onSaveAssignment={(primary, cc) => handleSaveAssignment(req, primary, cc)}
                      />
                    )}

                    <div className="req-actions">
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => void handleOpenRequest(req)}
                      >
                        View Details
                      </button>

                      <button
                        type="button"
                        className="btn o sm"
                        disabled={isBusy}
                        onClick={() => void handleToggleRead(req, unread)}
                      >
                        {unread ? 'Mark as Read' : 'Mark Unread'}
                      </button>

                      {adminUser.isSuperadmin && (
                        <>
                          <button
                            type="button"
                            className="btn o sm"
                            onClick={() =>
                              setOpenAssignCardId(openAssignCardId === req.id ? null : req.id)
                            }
                          >
                            {openAssignCardId === req.id ? 'Close Assign' : 'Assign / Reassign'}
                          </button>
                          <button
                            type="button"
                            className="btn o sm"
                            onClick={() => onCreateTaskFromRequest(req.id)}
                          >
                            + Assign Task
                          </button>
                        </>
                      )}

                      <a className="btn o sm" href={replyMailto(req)}>
                        Reply by Email
                      </a>
                      <a
                        className="btn o sm"
                        href={assignedEntry.telegram ? telegramHandleUrl(assignedEntry.telegram) : telegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open Telegram
                      </a>

                      <div className="req-inline-status">
                        <label htmlFor={`st-sel-${req.id}`} className="hp">
                          Update Status for {req.name}
                        </label>
                        <select
                          id={`st-sel-${req.id}`}
                          value={req.status}
                          disabled={isBusy}
                          onChange={(e) => void handleStatusChange(req.id, e.target.value as RequestStatus)}
                        >
                          {REQUEST_STATUS_OPTIONS.map((st) => (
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
        </div>
      )}

      {subTab === 'notifications' && (
        <div>
          <div className="card req-toolbar-card">
            <div className="req-toolbar-top">
              <div className="filters" role="group" aria-label="Filter notification type" style={{ marginBottom: 0 }}>
                {(
                  [
                    ['all', 'All Events'],
                    ['unread', `Unread (${unreadNotifCount})`],
                    ['routing', 'Routing & Assignments'],
                    ['status', 'Status Changes'],
                    ['tasks', 'Tasks'],
                    ...(adminUser.isSuperadmin ? ([['admin', 'Admin Linking']] as const) : []),
                  ] as [NotifKindFilter, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={notifFilter === key}
                    onClick={() => setNotifFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="row" style={{ gap: 10 }}>
                {unreadNotifCount > 0 && (
                  <button
                    type="button"
                    className="btn o sm"
                    onClick={() =>
                      void markAllNotificationsRead(adminUser).then(onRefresh)
                    }
                  >
                    Mark All Read
                  </button>
                )}
                <button type="button" className="btn o sm" onClick={() => void onRefresh()}>
                  Refresh
                </button>
              </div>
            </div>
          </div>

          {visibleNotifications.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '40px 24px' }}>
              <h3 style={{ marginBottom: 6 }}>No Activity Events Yet</h3>
              <p>Routing decisions, assignments, status changes, and admin linking events appear here chronologically.</p>
            </div>
          ) : (
            <div className="req-list">
              {visibleNotifications.map((n) => {
                const meta = notificationTypeMeta(n.notificationType);
                const recipient = findAdminEntry(n.recipientAdmin, directory);
                const linkedReq = n.requestId ? requestById.get(n.requestId) : undefined;
                const linkedTask = n.taskId ? taskById.get(n.taskId) : undefined;
                return (
                  <article key={n.id} className={n.isRead ? 'card req-card' : 'card req-card is-unread'}>
                    <div className="req-card-head">
                      <div className="req-head-left">
                        {!n.isRead && <span className="req-unread-dot" aria-label="Unread" />}
                        <span className={meta.className}>{meta.label}</span>
                        <span className="pill req-admin-pill">For: {recipient.name}</span>
                        <span className="req-date">{formatRequestTimestamp(n.createdAt)}</span>
                      </div>
                      <span className={n.isRead ? 'req-read-chip is-read' : 'req-read-chip'}>
                        {n.isRead ? 'Read' : 'Unread'}
                      </span>
                    </div>
                    <h3 style={{ fontSize: '1.05rem', color: 'var(--d)', marginBottom: 2 }}>{n.title}</h3>
                    {n.preview && <p className="req-preview">{n.preview}</p>}
                    <div className="req-actions">
                      {linkedReq && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => {
                            void setNotificationReadState(n, linkedReq, adminUser, true).then(onRefresh);
                            onSelectRequestId(linkedReq.id);
                          }}
                        >
                          Open Request Details
                        </button>
                      )}
                      {linkedTask && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => {
                            void setNotificationReadState(n, undefined, adminUser, true, linkedTask).then(onRefresh);
                            onOpenTask(linkedTask.id);
                          }}
                        >
                          Open Assigned Task
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn o sm"
                        onClick={() =>
                          void setNotificationReadState(n, linkedReq, adminUser, !n.isRead, linkedTask).then(onRefresh)
                        }
                      >
                        {n.isRead ? 'Mark Unread' : 'Mark as Read'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {selectedRequest && (() => {
        const assignedEntry = findAdminEntry(selectedRequest.assignedAdmin, directory);
        const reqNotifs = notifsByRequest.get(selectedRequest.id) || [];
        const directTgHref = assignedEntry.telegram ? telegramHandleUrl(assignedEntry.telegram) : telegramUrl;

        return (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="req-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) onSelectRequestId(null);
            }}
          >
            <div className="modal req-detail-modal">
              <div className="modal-top">
                <div className="pills" style={{ marginBottom: 0 }}>
                  <span className="pill">{selectedRequest.service}</span>
                  <span className={STATUS_CLASS[selectedRequest.status]}>{selectedRequest.status}</span>
                </div>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Close request details"
                  onClick={() => onSelectRequestId(null)}
                >
                  &times;
                </button>
              </div>

              <h3 id="req-modal-title">{selectedRequest.name}</h3>
              <p className="req-date" style={{ marginBottom: 14 }}>
                Submitted {formatRequestTimestamp(selectedRequest.createdAt)} &middot; Assigned to{' '}
                <strong>{assignedEntry.name}</strong>
              </p>

              <div className="req-detail-grid">
                <div>
                  <span className="ct-row-label">Email</span>
                  <div className="req-detail-val">
                    <a href={`mailto:${selectedRequest.email}`}>{selectedRequest.email}</a>
                    <button
                      type="button"
                      className={copiedField === 'email' ? 'ct-copy-btn is-copied' : 'ct-copy-btn'}
                      onClick={() => copyValue('email', selectedRequest.email)}
                    >
                      {copiedField === 'email' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <div>
                  <span className="ct-row-label">Phone</span>
                  <div className="req-detail-val">
                    <span>{selectedRequest.phone || 'Not provided'}</span>
                    {selectedRequest.phone && (
                      <button
                        type="button"
                        className={copiedField === 'phone' ? 'ct-copy-btn is-copied' : 'ct-copy-btn'}
                        onClick={() => copyValue('phone', selectedRequest.phone!)}
                      >
                        {copiedField === 'phone' ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <span className="ct-row-label">Organization</span>
                  <div className="req-detail-val">{selectedRequest.organization || 'Not specified'}</div>
                </div>
                <div>
                  <span className="ct-row-label">Budget</span>
                  <div className="req-detail-val">{selectedRequest.budget || 'Prefer not to say'}</div>
                </div>
                {adminUser.isSuperadmin && (
                  <div>
                    <span className="ct-row-label">Email Alert Status</span>
                    <div className="req-detail-val">{selectedRequest.emailStatus || 'pending'}</div>
                  </div>
                )}
              </div>

              <h4>Client Message</h4>
              <div className="req-message-box">{selectedRequest.message}</div>

              <div className="req-modal-controls">
                <div>
                  <label htmlFor="modal-req-status">Update Status</label>
                  <select
                    id="modal-req-status"
                    value={selectedRequest.status}
                    disabled={busyId === selectedRequest.id}
                    onChange={(e) =>
                      void handleStatusChange(selectedRequest.id, e.target.value as RequestStatus)
                    }
                  >
                    {REQUEST_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>

                {adminUser.isSuperadmin && (
                  <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn o sm"
                      onClick={() => {
                        onSelectRequestId(null);
                        onCreateTaskFromRequest(selectedRequest.id);
                      }}
                    >
                      + Create Task from This Request
                    </button>
                  </div>
                )}
              </div>

              {adminUser.isSuperadmin && (
                <div style={{ marginTop: 14 }}>
                  <RequestAssignmentControls
                    request={selectedRequest}
                    directory={directory}
                    busy={busyId === selectedRequest.id}
                    onSaveAssignment={(primary, cc) =>
                      handleSaveAssignment(selectedRequest, primary, cc)
                    }
                  />
                </div>
              )}

              {adminUser.isSuperadmin && reqNotifs.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <h4>Notification Audit Log</h4>
                  <ul className="req-audit-list">
                    {reqNotifs.map((n) => {
                      const recAdmin = findAdminEntry(n.recipientAdmin, directory);
                      return (
                        <li key={n.id}>
                          <span>
                            <strong>{recAdmin.name}</strong> ({n.notificationRole === 'superadmin_copy' ? 'Superadmin Copy' : n.notificationRole.toUpperCase()})
                          </span>
                          <span className={n.isRead ? 'req-read-chip is-read' : 'req-read-chip'}>
                            {n.isRead ? `Read ${formatRequestTimestamp(n.readAt)}` : 'Unread'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="ins-modal-actions">
                <div className="row">
                  <a className="btn sm" href={replyMailto(selectedRequest)}>
                    Reply by Email
                  </a>
                  <a
                    className="btn o sm"
                    href={telegramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open Telegram
                  </a>
                  {adminUser.isSuperadmin && assignedEntry.adminKey !== adminUser.adminKey && assignedEntry.telegram && (
                    <a
                      className="btn o sm"
                      href={directTgHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Ping {assignedEntry.name}
                    </a>
                  )}
                </div>

                <div className="row">
                  {adminUser.isSuperadmin &&
                    (confirmDeleteId === selectedRequest.id ? (
                      <>
                        <button
                          type="button"
                          className="btn sm admin-danger"
                          disabled={busyId === selectedRequest.id}
                          onClick={() => void handleDeleteRequest(selectedRequest.id)}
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
                        onClick={() => setConfirmDeleteId(selectedRequest.id)}
                      >
                        Delete Request
                      </button>
                    ))}
                  <button
                    type="button"
                    className="btn o sm"
                    onClick={() => onSelectRequestId(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
