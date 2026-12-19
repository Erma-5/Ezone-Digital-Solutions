import {
  DEFAULT_ADMIN_DIRECTORY,
  type AdminDirectoryEntry,
  type AdminKey,
  type NotificationKind,
  type RequestStatus,
  type TaskPriority,
  type TaskStatus,
} from '../data/siteData';

export const REQUEST_STATUS_OPTIONS: RequestStatus[] = [
  'New',
  'In Review',
  'Contacted',
  'Closed',
];

export const TASK_PRIORITY_OPTIONS: TaskPriority[] = [
  'Low',
  'Medium',
  'High',
];

export const TASK_STATUS_OPTIONS: TaskStatus[] = [
  'Pending',
  'In Progress',
  'Completed',
];

export interface RoutingDecision {
  assignedAdmin: AdminKey;
  ccAdmins: AdminKey[];
  ruleSummary: string;
}

const WEB_SVC_RE = /\b(web|e-commerce|ecommerce|software|websites?|frontend|backend|full-stack|fullstack|apps?|storefronts?)\b/i;
const MARKETING_SVC_RE = /\b(digital marketing|marketing|advertising|business development|client relations|marketing strategy|campaigns?|ads|seo)\b/i;
const MEDIA_SVC_RE = /\b(videos?|photos?|photography|videography|promotional|production|shoots?|cameras?|films?)\b/i;
const SOCIAL_SVC_RE = /\b(social media|social|content|audience|engagement|planning|scheduling|community)\b/i;
const MULTI_SVC_RE = /\b(multiple|not sure|other|initial consultation)\b/i;

const MARKETING_MSG_RE = /\b(digital marketing|marketing|advertising|business development|client relations|marketing strategy|campaigns?|paid ads?|seo|leads?)\b/i;
const MEDIA_MSG_RE = /\b(videos?|photos?|photography|videography|promotional videos?|production|motion graphics|shoots?|cameras?|films?|reels?)\b/i;
const SOCIAL_MSG_RE = /\b(social media|content planning|content creation|audience engagement|scheduling|content calendars?|community|copywriting)\b/i;

/**
 * Deterministic request routing matching PostgreSQL `private.compute_request_routing`.
 * Rules:
 * 1. Web / E-commerce / Software / Website Design / Frontend & Backend -> Ermias Gesgis
 * 2. Digital Marketing & Advertising / Business Development / Marketing Strategy -> Abdurahman
 * 3. Video Editing & Production / Photography & Videography / Promotional Video -> Abel
 * 4. Social Media Management / Content Planning / Audience Engagement -> Fikadu
 * 5. Multiple / Not Sure Yet -> Ermias (Superadmin) + keyword-matched CCs in message
 */
export function routeServiceRequest(service: string, message: string): RoutingDecision {
  const svc = (service || '').trim();
  const msg = (message || '').trim();

  if (MULTI_SVC_RE.test(svc)) {
    const ccAdmins: AdminKey[] = [];
    if (MARKETING_MSG_RE.test(msg)) ccAdmins.push('abdurahman');
    if (MEDIA_MSG_RE.test(msg)) ccAdmins.push('abel');
    if (SOCIAL_MSG_RE.test(msg)) ccAdmins.push('fikadu');
    return {
      assignedAdmin: 'ermias',
      ccAdmins,
      ruleSummary: ccAdmins.length
        ? `Routed to Ermias (Superadmin) with CC to ${ccAdmins.join(', ')} based on message keywords`
        : 'Routed to Ermias (Superadmin) as multi-service inquiry',
    };
  }

  if (WEB_SVC_RE.test(svc)) {
    return {
      assignedAdmin: 'ermias',
      ccAdmins: [],
      ruleSummary: 'Web / E-commerce / Software request routed to Ermias Gesgis',
    };
  }

  if (MARKETING_SVC_RE.test(svc)) {
    return {
      assignedAdmin: 'abdurahman',
      ccAdmins: [],
      ruleSummary: 'Digital Marketing & Strategy request routed to Abdurahman',
    };
  }

  if (MEDIA_SVC_RE.test(svc)) {
    return {
      assignedAdmin: 'abel',
      ccAdmins: [],
      ruleSummary: 'Video & Photography request routed to Abel',
    };
  }

  if (SOCIAL_SVC_RE.test(svc)) {
    return {
      assignedAdmin: 'fikadu',
      ccAdmins: [],
      ruleSummary: 'Social Media & Content request routed to Fikadu',
    };
  }

  return {
    assignedAdmin: 'ermias',
    ccAdmins: [],
    ruleSummary: 'Default escalation to Ermias Gesgis (Superadmin)',
  };
}

export function findAdminEntry(
  key: AdminKey,
  directory: AdminDirectoryEntry[] = DEFAULT_ADMIN_DIRECTORY,
): AdminDirectoryEntry {
  const found = directory.find((a) => a.adminKey === key);
  if (found) return found;
  const fallback = DEFAULT_ADMIN_DIRECTORY.find((a) => a.adminKey === key);
  if (fallback) return fallback;
  return {
    adminKey: key,
    name: key ? key.charAt(0).toUpperCase() + key.slice(1) : 'Ermias Gesgis',
    roleTitle: 'Admin',
    adminRole: 'admin',
    email: 'ermiasgesgis@gmail.com',
    specialties: [],
    isActive: true,
  };
}

export function formatRequestTimestamp(iso?: string): string {
  if (!iso) return 'Just now';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function shortMessagePreview(msg: string, maxLen = 130): string {
  const compact = (msg || '').replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLen) return compact;
  return `${compact.slice(0, maxLen - 1).trimEnd()}…`;
}

export function telegramHandleUrl(handle?: string): string {
  const raw = (handle || '').trim().replace(/^@+/, '');
  if (!raw) return 'https://t.me/ezonedigitalsolutions';
  if (/^[a-zA-Z0-9_]{4,64}$/.test(raw)) return `https://t.me/${raw}`;
  return 'https://t.me/ezonedigitalsolutions';
}

export function notificationTypeMeta(type: NotificationKind): {
  label: string;
  className: string;
  category: 'request' | 'task' | 'system';
} {
  switch (type) {
    case 'task_assigned':
      return { label: 'Task Assigned', className: 'notif-kind is-task', category: 'task' };
    case 'task_reassigned':
      return { label: 'Task Reassigned', className: 'notif-kind is-reassign', category: 'task' };
    case 'task_status_changed':
      return { label: 'Task Status Updated', className: 'notif-kind is-status', category: 'task' };
    case 'request_assigned':
      return { label: 'Request Assigned', className: 'notif-kind is-req-assign', category: 'request' };
    case 'request_status_changed':
      return { label: 'Request Status Updated', className: 'notif-kind is-status', category: 'request' };
    case 'admin_linked':
      return { label: 'Admin Auth Linked', className: 'notif-kind is-admin-link', category: 'system' };
    case 'admin_unlinked':
      return { label: 'Admin Access Revoked', className: 'notif-kind is-reassign', category: 'system' };
    default:
      return { label: 'New Client Request', className: 'notif-kind is-new-req', category: 'request' };
  }
}
