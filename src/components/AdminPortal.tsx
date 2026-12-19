import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  DEFAULT_ABOUT_CMS,
  DEFAULT_ADMIN_DIRECTORY,
  DEFAULT_CONTACT_CMS,
  DEFAULT_HOME_CMS,
  DEFAULT_PROCESS_CMS,
  SERVICE_SCOPES,
  type AboutCms,
  type AdminNotificationRecord,
  type ContactCms,
  type ContactSettings,
  type EngagementModel,
  type FaqItem,
  type HomeCms,
  type InsightItem,
  type ProcessCms,
  type ProcessStandardItem,
  type ProcessStepItem,
  type ProjectIconKind,
  type ProjectItem,
  type RequestStatus,
  type ServiceBundle,
  type ServiceItem,
  type TaskPriority,
  type TaskStatus,
  type TeamMember,
} from '../data/siteData';
import {
  findAdminEntry,
  formatRequestTimestamp,
  notificationTypeMeta,
  shortMessagePreview,
} from '../lib/requestRouting';
import {
  deleteBundle,
  deleteEngagementModel,
  deleteInsight,
  deleteProject,
  deleteService,
  deleteServiceFaq,
  deleteTeamMember,
  fetchAdminRequestsBundle,
  isSupabaseConfigured,
  markAllNotificationsRead,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
  saveBundle,
  saveContactSettings,
  saveEngagementModel,
  saveInsight,
  saveProject,
  saveService,
  saveServiceFaq,
  saveSiteSection,
  saveTeamMember,
  setNotificationReadState,
  signInAdmin,
  signOutAdmin,
  subscribeToAdminRequests,
  uploadAdminMedia,
  type AdminAuthUser,
  type AdminRequestsBundle,
} from '../lib/supabase';
import AdminRequestsPanel from './AdminRequestsPanel';
import AdminTasksPanel from './AdminTasksPanel';
import AdminTeamRoutingPanel from './AdminTeamRoutingPanel';

type AdminSection = 'overview' | 'inbox' | 'tasks' | 'cms' | 'routing' | 'account';
type CmsTab = 'projects' | 'services' | 'insights' | 'team' | 'home' | 'about' | 'process' | 'contact';
type DrawerTab = 'all' | 'unread' | 'requests' | 'tasks';
type ServiceSubTab = 'catalog' | 'bundles' | 'models' | 'faq';
type HomeSubTab = 'hero' | 'about' | 'why' | 'mini';
type AboutSubTab = 'hero' | 'mv' | 'values';
type ProcessSubTab = 'steps' | 'inputs' | 'standards' | 'copy';
type ContactSubTab = 'details' | 'next' | 'faq';

const CMS_TABS: CmsTab[] = ['projects', 'services', 'insights', 'team', 'home', 'about', 'process', 'contact'];

function SidebarIcon({ kind }: { kind: AdminSection }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (kind) {
    case 'overview':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'inbox':
      return (
        <svg {...props}>
          <path d="M4 6h16v12H4z" />
          <path d="M4 7l8 6 8-6" />
        </svg>
      );
    case 'tasks':
      return (
        <svg {...props}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
          <path d="M8 12l2.8 2.8L16.5 9" />
        </svg>
      );
    case 'cms':
      return (
        <svg {...props}>
          <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" />
          <path d="M3 12l9 4.5 9-4.5" />
          <path d="M3 16.5L12 21l9-4.5" />
        </svg>
      );
    case 'routing':
      return (
        <svg {...props}>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
          <circle cx="17" cy="9.5" r="2.2" />
          <path d="M16 19a4 4 0 0 1 4.5-3.2" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </svg>
      );
  }
}

interface AdminPortalProps {
  adminUser: AdminAuthUser | null;
  onAdminAuthChange: (user: AdminAuthUser | null) => void;
  initialTab?: string;
  initialRequestId?: string;
  initialTaskId?: string;
  projects: ProjectItem[];
  services: ServiceItem[];
  bundles: ServiceBundle[];
  engagementModels: EngagementModel[];
  servicesFaq: FaqItem[];
  insights: InsightItem[];
  team: TeamMember[];
  contact: ContactSettings;
  homeCms: HomeCms;
  aboutCms: AboutCms;
  processCms: ProcessCms;
  contactCms: ContactCms;
  siteContentReady: boolean;
  fromBackend: boolean;
  onReloadContent: () => Promise<void>;
}

interface StatusBanner {
  type: 'ok' | 'bad';
  text: string;
}

function ItemActions({
  itemKey,
  id,
  confirmDeleteKey,
  busy,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  itemKey: string;
  id?: string;
  confirmDeleteKey: string | null;
  busy: boolean;
  onEdit: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  return (
    <div className="row">
      <button type="button" className="btn o sm" onClick={onEdit}>
        Edit
      </button>
      {id &&
        (confirmDeleteKey === itemKey ? (
          <>
            <button type="button" className="btn sm admin-danger" disabled={busy} onClick={onConfirmDelete}>
              Confirm Delete
            </button>
            <button type="button" className="btn o sm" onClick={onCancelDelete}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className="btn o sm" onClick={onRequestDelete}>
            Delete
          </button>
        ))}
    </div>
  );
}

const ICON_OPTIONS: [ProjectIconKind, string][] = [
  ['store', 'E-Commerce / Store'],
  ['campaign', 'Marketing / Analytics'],
  ['video', 'Video / Production'],
  ['photo', 'Photography / Camera'],
  ['social', 'Social Media / Mobile'],
  ['web', 'Website / Browser'],
];

const splitLines = (raw: string): string[] =>
  raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

const splitTags = (raw: string): string[] =>
  raw
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return 'Admin';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

const VALUE_ICON_OPTIONS: [string, string][] = [
  ['Integrity', 'Integrity (Shield Check)'],
  ['Craft', 'Craft (Layers)'],
  ['Collaboration', 'Collaboration (People)'],
  ['Innovation', 'Innovation (Lightbulb)'],
  ['Accountability', 'Accountability (Check Circle)'],
  ['Respect', 'Respect (Heart)'],
];

const PROCESS_ICON_OPTIONS: [ProcessStandardItem['icon'], string][] = [
  ['assets', 'Brand Assets & Access'],
  ['decision', 'Decision Maker'],
  ['feedback', 'Milestone Feedback'],
  ['goals', 'Project Goals'],
  ['scope', 'Written Scope'],
  ['reviews', 'Milestone Reviews'],
  ['support', 'Post-Launch Support'],
];

const PROCESS_PHASE_OPTIONS: ProcessStepItem['phase'][] = [
  'Discover',
  'Plan',
  'Build',
  'Launch & Care',
];

interface SimpleCmsEntry {
  title: string;
  description: string;
  icon?: string;
}

/** Shared Add / Edit / Delete list panel used across Home, About, Process, and Contact CMS blocks. */
function TitleDescCmsEditor({
  heading,
  itemLabel,
  titleLabel = 'Title *',
  descLabel = 'Description *',
  items,
  iconOptions,
  busy,
  onSaveList,
  onError,
}: {
  heading: string;
  itemLabel: string;
  titleLabel?: string;
  descLabel?: string;
  items: SimpleCmsEntry[];
  iconOptions?: Array<[string, string]>;
  busy: boolean;
  onSaveList: (next: SimpleCmsEntry[]) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const defaultIcon = iconOptions?.[0]?.[0] || '';
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [confirmIdx, setConfirmIdx] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState(defaultIcon);

  const reset = () => {
    setEditIdx(null);
    setTitle('');
    setDescription('');
    setIcon(defaultIcon);
  };

  return (
    <div className="admin-grid">
      <div className="card">
        <h3>{editIdx !== null ? `Edit ${itemLabel}` : `Add ${itemLabel}`}</h3>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim().length < 2 || description.trim().length < 4) {
              onError(`Enter a valid ${itemLabel.toLowerCase()} title and description.`);
              return;
            }
            const entry: SimpleCmsEntry = {
              title: title.trim(),
              description: description.trim(),
              ...(iconOptions ? { icon: icon || defaultIcon } : {}),
            };
            const next =
              editIdx !== null
                ? items.map((it, idx) => (idx === editIdx ? entry : it))
                : [...items, entry];
            void onSaveList(next).then(reset);
          }}
        >
          {iconOptions && (
            <div>
              <label htmlFor={`cms-ico-${heading}`}>Icon Style</label>
              <select
                id={`cms-ico-${heading}`}
                value={icon || defaultIcon}
                onChange={(e) => setIcon(e.target.value)}
              >
                {iconOptions.map(([val, lbl]) => (
                  <option key={val} value={val}>{lbl}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor={`cms-t-${heading}`}>{titleLabel}</label>
            <input
              id={`cms-t-${heading}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor={`cms-d-${heading}`}>{descLabel}</label>
            <textarea
              id={`cms-d-${heading}`}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>
          <div className="row">
            <button className="btn sm" type="submit" disabled={busy}>
              {busy ? 'Saving...' : editIdx !== null ? `Update ${itemLabel}` : `Add ${itemLabel}`}
            </button>
            {editIdx !== null && (
              <button type="button" className="btn o sm" onClick={reset}>
                Cancel Edit
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="g">
        {items.map((item, idx) => (
          <div key={`${item.title}-${idx}`} className="card admin-item">
            <div className="admin-item-head">
              <div>
                {item.icon && (
                  <div className="pills" style={{ marginBottom: 4 }}>
                    <span className="pill">{item.icon}</span>
                  </div>
                )}
                <h3>{item.title}</h3>
              </div>
              <div className="row">
                <button
                  type="button"
                  className="btn o sm"
                  onClick={() => {
                    setEditIdx(idx);
                    setConfirmIdx(null);
                    setTitle(item.title);
                    setDescription(item.description);
                    setIcon(item.icon || defaultIcon);
                  }}
                >
                  Edit
                </button>
                {items.length > 1 &&
                  (confirmIdx === idx ? (
                    <>
                      <button
                        type="button"
                        className="btn sm admin-danger"
                        disabled={busy}
                        onClick={() => {
                          const next = items.filter((_, i) => i !== idx);
                          void onSaveList(next).then(() => {
                            setConfirmIdx(null);
                            if (editIdx === idx) reset();
                          });
                        }}
                      >
                        Confirm Delete
                      </button>
                      <button type="button" className="btn o sm" onClick={() => setConfirmIdx(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn o sm" onClick={() => setConfirmIdx(idx)}>
                      Delete
                    </button>
                  ))}
              </div>
            </div>
            <p style={{ fontSize: '.9rem' }}>{item.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminPortal({
  adminUser,
  onAdminAuthChange,
  initialTab,
  initialRequestId,
  initialTaskId,
  projects,
  services,
  bundles,
  engagementModels,
  servicesFaq,
  insights,
  team,
  contact,
  homeCms,
  aboutCms,
  processCms,
  contactCms,
  siteContentReady,
  fromBackend,
  onReloadContent,
}: AdminPortalProps) {
  const [section, setSection] = useState<AdminSection>(() => {
    if (initialRequestId) return 'inbox';
    if (initialTaskId) return 'tasks';
    if (!initialTab) return 'overview';
    if (initialTab === 'requests' || initialTab === 'inbox') return 'inbox';
    if (initialTab === 'tasks') return 'tasks';
    if (initialTab === 'account') return 'account';
    if (adminUser?.isSuperadmin && (initialTab === 'cms' || CMS_TABS.includes(initialTab as CmsTab))) {
      return 'cms';
    }
    if (adminUser?.isSuperadmin && (initialTab === 'routing' || initialTab === 'admins')) {
      return 'routing';
    }
    return 'overview';
  });
  const [cmsTab, setCmsTab] = useState<CmsTab>(() =>
    initialTab && CMS_TABS.includes(initialTab as CmsTab) ? (initialTab as CmsTab) : 'projects',
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('all');
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(initialRequestId || null);
  const [prefillTaskRequestId, setPrefillTaskRequestId] = useState<string | null>(null);
  const [highlightTaskId, setHighlightTaskId] = useState<string | null>(initialTaskId || null);
  const [requestsBundle, setRequestsBundle] = useState<AdminRequestsBundle>({
    requests: [],
    notifications: [],
    tasks: [],
    directory: DEFAULT_ADMIN_DIRECTORY,
    ready: true,
    tasksReady: true,
  });
  const [svcSubTab, setSvcSubTab] = useState<ServiceSubTab>('catalog');
  const [homeSubTab, setHomeSubTab] = useState<HomeSubTab>('hero');
  const [aboutSubTab, setAboutSubTab] = useState<AboutSubTab>('hero');
  const [procSubTab, setProcSubTab] = useState<ProcessSubTab>('steps');
  const [contactSubTab, setContactSubTab] = useState<ContactSubTab>('details');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<StatusBanner | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Project form state
  const emptyProject = (): ProjectItem => ({
    category: 'Web',
    icon: 'web',
    title: '',
    description: '',
    tags: [],
    service: services[0]?.title || 'Web Development & E-commerce',
    highlights: [],
    imageUrl: '',
    industry: '',
    liveUrl: '',
    caseStudyUrl: '',
    featured: true,
    displayOrder: projects.length + 1,
  });
  const [projForm, setProjForm] = useState<ProjectItem>(emptyProject);
  const [projTagsText, setProjTagsText] = useState('');
  const [projHighlightsText, setProjHighlightsText] = useState('');

  // Service form state
  const emptyService = (): ServiceItem => ({
    icon: '✨',
    title: '',
    summary: '',
    benefits: [],
    offerings: [],
    defaultMessage: '',
    messageOptions: [],
    image: '',
    idealFor: '',
    scopeDeliverables: [],
    timeline: '',
    displayOrder: services.length + 1,
  });
  const [svcForm, setSvcForm] = useState<ServiceItem>(emptyService);
  const [svcBenefitsText, setSvcBenefitsText] = useState('');
  const [svcOfferingsText, setSvcOfferingsText] = useState('');
  const [svcScopeText, setSvcScopeText] = useState('');

  // Service Bundle form state
  const emptyBundle = (): ServiceBundle => ({
    title: '',
    description: '',
    included: [],
    displayOrder: bundles.length + 1,
  });
  const [bundleForm, setBundleForm] = useState<ServiceBundle>(emptyBundle);

  // Engagement Model form state
  const emptyModel = (): EngagementModel => ({
    icon: 'project',
    title: '',
    description: '',
    points: [],
    displayOrder: engagementModels.length + 1,
  });
  const [modelForm, setModelForm] = useState<EngagementModel>(emptyModel);
  const [modelPointsText, setModelPointsText] = useState('');

  // Services FAQ form state
  const emptyFaq = (): FaqItem => ({
    question: '',
    answer: '',
    displayOrder: servicesFaq.length + 1,
  });
  const [faqForm, setFaqForm] = useState<FaqItem>(emptyFaq);

  // Insight form state
  const emptyInsight = (): InsightItem => ({
    category: 'Digital Marketing',
    title: '',
    description: '',
    body: '',
    imageUrl: '',
    tags: [],
    publishedAt: '',
    readTime: '',
    featured: false,
    displayOrder: insights.length + 1,
  });
  const [insForm, setInsForm] = useState<InsightItem>(emptyInsight);
  const [insTagsText, setInsTagsText] = useState('');

  // Team form state
  const emptyTeam = (): TeamMember => ({
    name: '',
    role: '',
    specialty: '',
    email: '',
    tg: '',
    photo: '',
    bio: '',
    displayOrder: team.length + 1,
  });
  const [teamForm, setTeamForm] = useState<TeamMember>(emptyTeam);

  // Contact form state
  const [contactForm, setContactForm] = useState<ContactSettings>(contact);

  // Page CMS states (Home, About, Process, Contact Next/FAQ)
  const [homeForm, setHomeForm] = useState<HomeCms>(homeCms);
  const [homeTagsText, setHomeTagsText] = useState(homeCms.panelTags.join(', '));
  const [aboutForm, setAboutForm] = useState<AboutCms>(aboutCms);
  const [aboutPillsText, setAboutPillsText] = useState(aboutCms.heroPills.join(', '));
  const [procForm, setProcForm] = useState<ProcessCms>(processCms);
  const [stepEditIdx, setStepEditIdx] = useState<number | null>(null);
  const [stepConfirmIdx, setStepConfirmIdx] = useState<number | null>(null);
  const emptyStep = (n: number): ProcessStepItem => ({
    step: String(n).padStart(2, '0'),
    phase: 'Build',
    title: '',
    description: '',
    deliverable: '',
  });
  const [stepDraft, setStepDraft] = useState<ProcessStepItem>(() => emptyStep(processCms.steps.length + 1));
  const [contactCmsForm, setContactCmsForm] = useState<ContactCms>(contactCms);

  useEffect(() => {
    setContactForm(contact);
  }, [contact]);

  useEffect(() => {
    setHomeForm(homeCms);
    setHomeTagsText(homeCms.panelTags.join(', '));
  }, [homeCms]);

  useEffect(() => {
    setAboutForm(aboutCms);
    setAboutPillsText(aboutCms.heroPills.join(', '));
  }, [aboutCms]);

  useEffect(() => {
    setProcForm(processCms);
    if (stepEditIdx === null) {
      setStepDraft({
        step: String(processCms.steps.length + 1).padStart(2, '0'),
        phase: 'Build',
        title: '',
        description: '',
        deliverable: '',
      });
    }
  }, [processCms, stepEditIdx]);

  useEffect(() => {
    setContactCmsForm(contactCms);
  }, [contactCms]);

  useEffect(() => {
    const isSuper = Boolean(adminUser?.isSuperadmin);
    if (initialRequestId) {
      setSection('inbox');
      setSelectedRequestId(initialRequestId);
    } else if (initialTaskId) {
      setSection('tasks');
      setHighlightTaskId(initialTaskId);
    } else if (initialTab) {
      if (initialTab === 'requests' || initialTab === 'inbox') {
        setSection('inbox');
      } else if (initialTab === 'tasks') {
        setSection('tasks');
      } else if (initialTab === 'account') {
        setSection('account');
      } else if (isSuper && (initialTab === 'cms' || CMS_TABS.includes(initialTab as CmsTab))) {
        setSection('cms');
        if (CMS_TABS.includes(initialTab as CmsTab)) {
          setCmsTab(initialTab as CmsTab);
        }
      } else if (isSuper && (initialTab === 'routing' || initialTab === 'admins')) {
        setSection('routing');
      } else if (!isSuper && (initialTab === 'cms' || initialTab === 'routing' || initialTab === 'admins' || CMS_TABS.includes(initialTab as CmsTab))) {
        setSection('overview');
      }
    }
    if (!isSuper && (section === 'cms' || section === 'routing')) {
      setSection('overview');
    }
  }, [initialTab, initialRequestId, initialTaskId, adminUser?.isSuperadmin]);

  const refreshRequests = useCallback(async () => {
    if (!adminUser) return;
    const data = await fetchAdminRequestsBundle();
    setRequestsBundle(data);
  }, [adminUser]);

  useEffect(() => {
    if (!adminUser) return;
    void refreshRequests();
    const unsubscribe = subscribeToAdminRequests(() => {
      void refreshRequests();
    });
    const timer = window.setInterval(() => {
      void refreshRequests();
    }, 20000);
    const onWindowFocus = () => {
      void refreshRequests();
    };
    window.addEventListener('focus', onWindowFocus);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [adminUser, refreshRequests]);

  const scopedRequests = useMemo(() => {
    if (!adminUser) return [];
    return adminUser.isSuperadmin
      ? requestsBundle.requests
      : requestsBundle.requests.filter(
          (r) =>
            r.assignedAdmin === adminUser.adminKey ||
            r.ccAdmins.includes(adminUser.adminKey),
        );
  }, [adminUser, requestsBundle.requests]);

  const scopedTasks = useMemo(() => {
    if (!adminUser) return [];
    return adminUser.isSuperadmin
      ? requestsBundle.tasks
      : requestsBundle.tasks.filter((t) => t.assignedTo === adminUser.adminKey);
  }, [adminUser, requestsBundle.tasks]);

  const unreadCount = useMemo(() => {
    if (!adminUser) return 0;
    if (adminUser.isSuperadmin) {
      return scopedRequests.filter((r) => !r.readBySuperadmin).length;
    }
    const notifMap = new Map(
      requestsBundle.notifications
        .filter((n) => n.requestId && n.recipientAdmin === adminUser.adminKey)
        .map((n) => [n.requestId, n]),
    );
    return scopedRequests.filter((r) => {
      const n = notifMap.get(r.id);
      return n ? !n.isRead : !r.readByAdmin;
    }).length;
  }, [adminUser, scopedRequests, requestsBundle.notifications]);

  const newRequestsCount = useMemo(
    () => scopedRequests.filter((r) => r.status === 'New').length,
    [scopedRequests],
  );
  const inReviewOrContactedCount = useMemo(
    () =>
      scopedRequests.filter(
        (r) => r.status === 'In Review' || r.status === 'Contacted',
      ).length,
    [scopedRequests],
  );

  const unreadTasksCount = useMemo(() => {
    if (!adminUser) return 0;
    return scopedTasks.filter((t) => !t.isRead && t.assignedTo === adminUser.adminKey).length;
  }, [adminUser, scopedTasks]);

  const visibleNotifications = useMemo(() => {
    if (!adminUser) return [];
    const list = adminUser.isSuperadmin
      ? requestsBundle.notifications
      : requestsBundle.notifications.filter((n) => n.recipientAdmin === adminUser.adminKey);
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [adminUser, requestsBundle.notifications]);

  const bellUnreadCount = useMemo(() => {
    if (!adminUser) return 0;
    if (visibleNotifications.length > 0) {
      return visibleNotifications.filter((n) => !n.isRead).length;
    }
    return unreadCount + unreadTasksCount;
  }, [adminUser, visibleNotifications, unreadCount, unreadTasksCount]);

  const drawerNotifications = useMemo(() => {
    return visibleNotifications.filter((n) => {
      if (drawerTab === 'unread') return !n.isRead;
      if (drawerTab === 'requests') {
        return notificationTypeMeta(n.notificationType).category === 'request';
      }
      if (drawerTab === 'tasks') {
        return notificationTypeMeta(n.notificationType).category === 'task';
      }
      return true;
    });
  }, [visibleNotifications, drawerTab]);

  useEffect(() => {
    if (!drawerOpen && !mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, mobileNavOpen]);

  const handleOpenNotification = async (notif: AdminNotificationRecord) => {
    if (!adminUser) return;
    setDrawerOpen(false);
    const linkedReq = notif.requestId
      ? requestsBundle.requests.find((r) => r.id === notif.requestId)
      : undefined;
    const linkedTask = notif.taskId
      ? requestsBundle.tasks.find((t) => t.id === notif.taskId)
      : undefined;
    if (!notif.isRead) {
      await setNotificationReadState(notif, linkedReq, adminUser, true, linkedTask);
      await refreshRequests();
    }
    if (notif.taskId) {
      setHighlightTaskId(notif.taskId);
      setSection('tasks');
      setStatus(null);
    } else if (notif.requestId) {
      setSelectedRequestId(notif.requestId);
      setSection('inbox');
      setStatus(null);
    }
  };

  const navigateSection = (next: AdminSection) => {
    if (!adminUser?.isSuperadmin && (next === 'cms' || next === 'routing')) {
      setSection('overview');
      return;
    }
    setSection(next);
    setMobileNavOpen(false);
    setStatus(null);
    setConfirmDeleteKey(null);
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!email.trim() || password.length < 8) {
      setAuthError('Enter a valid admin email and password (minimum 8 characters).');
      return;
    }
    setAuthBusy(true);
    try {
      const user = await signInAdmin(email, password);
      setPassword('');
      onAdminAuthChange(user);
      await onReloadContent();
      setStatus({ type: 'ok', text: 'Signed in cleanly. Changes saved here update the live database.' });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    setStatus(null);
    await signOutAdmin();
    onAdminAuthChange(null);
    setEmail('');
    setPassword('');
    window.location.hash = '#admin';
  };

  const handleUpload = async (
    file: File | undefined,
    folder: 'projects' | 'services' | 'team' | 'insights' | 'site',
    onSuccess: (url: string) => void,
  ) => {
    if (!file) return;
    setUploading(true);
    setStatus(null);
    try {
      const publicUrl = await uploadAdminMedia(file, folder);
      if (!publicUrl) throw new Error('Uploaded image URL failed validation.');
      onSuccess(publicUrl);
      setStatus({ type: 'ok', text: 'Image uploaded safely. Click Save to apply.' });
    } catch (err) {
      setStatus({ type: 'bad', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setStatus(null);
    try {
      await fn();
      await onReloadContent();
      setStatus({ type: 'ok', text: successMessage });
      setConfirmDeleteKey(null);
    } catch (err) {
      setStatus({ type: 'bad', text: err instanceof Error ? err.message : 'Request failed.' });
    } finally {
      setBusy(false);
    }
  };

  if (!adminUser) {
    return (
      <div className="page">
        <div className="pg">
          <div className="wrap">
            <h1>Admin Portal</h1>
            <p>Sign in with an authorized EZON administrator account to manage projects and site content.</p>
          </div>
        </div>
        <section className="sec">
          <div className="wrap admin-login-wrap">
            <div className="card">
              <h2 style={{ fontSize: '1.45rem' }}>Administrator Sign In</h2>
              {!isSupabaseConfigured && (
                <div className="notice-strip" role="note" style={{ marginTop: 14, marginBottom: 14 }}>
                  <p>
                    <strong>Backend setup required:</strong> Configure <code>VITE_SUPABASE_URL</code> and{' '}
                    <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code> and apply{' '}
                    <code>supabase/schema.sql</code> to enable live admin authentication. See{' '}
                    <code>ADMIN_SETUP.md</code>.
                  </p>
                </div>
              )}
              <form onSubmit={handleLogin} noValidate style={{ marginTop: 14 }}>
                <div>
                  <label htmlFor="admin-email">Admin Email</label>
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={!isSupabaseConfigured || authBusy}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="admin-pass">Password</label>
                  <input
                    id="admin-pass"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={!isSupabaseConfigured || authBusy}
                    required
                  />
                </div>
                {authError && (
                  <div id="st" className="bad" role="alert">
                    {authError}
                  </div>
                )}
                <div className="row" style={{ alignItems: 'center' }}>
                  <button className="btn" type="submit" disabled={!isSupabaseConfigured || authBusy}>
                    {authBusy ? 'Signing in...' : 'Sign In'}
                  </button>
                  <a className="btn o" href="#home">Back to Website</a>
                </div>
              </form>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const effectiveSection: AdminSection =
    !adminUser.isSuperadmin && (section === 'cms' || section === 'routing')
      ? 'overview'
      : section;

  const sidebarItems: Array<{ key: AdminSection; label: string; badge?: number }> = [
    { key: 'overview', label: 'Dashboard / Overview' },
    { key: 'inbox', label: 'Inbox & Notifications', badge: unreadCount },
    { key: 'tasks', label: 'Tasks', badge: unreadTasksCount },
    ...(adminUser.isSuperadmin
      ? [
          { key: 'cms' as AdminSection, label: 'Website CMS' },
          { key: 'routing' as AdminSection, label: 'Team & Routing' },
        ]
      : []),
    { key: 'account', label: 'Account / Sign Out' },
  ];

  const sectionHeading: Record<AdminSection, string> = {
    overview: 'Dashboard Overview',
    inbox: 'Inbox & Notifications',
    tasks: 'Tasks',
    cms: 'Website CMS',
    routing: 'Team & Routing',
    account: 'Account & Security',
  };

  const REQ_STATUS_BADGE: Record<RequestStatus, string> = {
    New: 'req-status is-new',
    'In Review': 'req-status is-review',
    Contacted: 'req-status is-contacted',
    Closed: 'req-status is-closed',
  };
  const TASK_PRI_BADGE: Record<TaskPriority, string> = {
    Low: 'task-pri is-low',
    Medium: 'task-pri is-normal',
    High: 'task-pri is-high',
  };
  const TASK_ST_BADGE: Record<TaskStatus, string> = {
    Pending: 'req-status is-new',
    'In Progress': 'req-status is-review',
    Completed: 'req-status is-contacted',
  };

  return (
    <div className="page admin-workspace">
      <div className="pg admin-banner">
        <div className="wrap admin-head">
          <div className="admin-head-title">
            <button
              type="button"
              className="admin-mobile-toggle"
              aria-label="Open admin navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((prev) => !prev)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1>{sectionHeading[effectiveSection]}</h1>
              <p>
                Signed in as <strong>{adminUser.name}</strong> ({adminUser.isSuperadmin ? 'Superadmin' : adminUser.roleTitle}) &middot;{' '}
                {maskEmail(adminUser.email)}
              </p>
            </div>
          </div>

          <div className="row" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className={bellUnreadCount > 0 ? 'admin-bell-btn has-unread' : 'admin-bell-btn'}
              aria-expanded={drawerOpen}
              aria-haspopup="dialog"
              onClick={() => setDrawerOpen(true)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.7 21a2 2 0 0 1-3.4 0" />
              </svg>
              <span>Notifications</span>
              {bellUnreadCount > 0 && <span className="admin-bell-badge">{bellUnreadCount}</span>}
            </button>
            <a className="btn o sm admin-head-btn" href="#home">View Live Site</a>
            <button type="button" className="btn sm" onClick={handleLogout}>
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {mobileNavOpen && (
        <div
          className="admin-sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <div className={sidebarCollapsed ? 'admin-shell is-collapsed' : 'admin-shell'}>
        <aside
          className={mobileNavOpen ? 'admin-sidebar is-mobile-open' : 'admin-sidebar'}
          aria-label="Admin navigation sidebar"
        >
          <div className="admin-side-top">
            {!sidebarCollapsed && <span className="admin-side-brand">EZON Portal</span>}
            <button
              type="button"
              className="admin-collapse-btn"
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setSidebarCollapsed((c) => !c)}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {sidebarCollapsed ? <path d="M9 18l6-6-6-6" /> : <path d="M15 18l-6-6 6-6" />}
              </svg>
            </button>
          </div>

          <nav className="admin-side-nav">
            {sidebarItems.map((item) => {
              const active = effectiveSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={active ? 'admin-side-link is-active' : 'admin-side-link'}
                  title={item.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => navigateSection(item.key)}
                >
                  <SidebarIcon kind={item.key} />
                  {!sidebarCollapsed && <span className="admin-side-text">{item.label}</span>}
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="admin-side-badge">{item.badge}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="admin-side-foot">
            {!sidebarCollapsed && (
              <div className="admin-side-user">
                <strong>{adminUser.name}</strong>
                <span>{adminUser.isSuperadmin ? 'Superadmin' : adminUser.roleTitle}</span>
              </div>
            )}
            <button
              type="button"
              className="admin-side-signout"
              title="Sign Out"
              onClick={handleLogout}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        <div className="admin-main">
          {adminUser.isSuperadmin && !fromBackend && effectiveSection === 'cms' && (
            <div className="notice-strip" role="note">
              <p>
                <strong>Database not seeded yet:</strong> Currently showing bundled defaults. Run{' '}
                <code>supabase/seed.sql</code> in Supabase SQL Editor or create new items below to store records in Postgres.
              </p>
            </div>
          )}

          {status && (
            <div
              id="st"
              className={status.type === 'bad' ? 'bad' : undefined}
              role="status"
              aria-live="polite"
              style={{ marginBottom: 20 }}
            >
              {status.text}
            </div>
          )}

          {adminUser.isSuperadmin && !siteContentReady && effectiveSection === 'cms' && (
            <div className="notice-strip" role="note">
              <p>
                <strong>CMS Page Blocks Pending Setup:</strong> To save edits for Home Page, About Page, Process Page, and Contact FAQ in Postgres, run the latest{' '}
                <code>supabase/schema.sql</code> in Supabase SQL Editor.
              </p>
            </div>
          )}

          {effectiveSection === 'overview' && (
            <div style={{ display: 'grid', gap: 24 }}>
              <div className={adminUser.isSuperadmin ? 'req-stats' : 'req-stats is-three'}>
                <div className="req-stat-card is-accent">
                  <span className="req-stat-num">{unreadCount}</span>
                  <span className="req-stat-label">Unread Alerts</span>
                </div>
                <div className="req-stat-card">
                  <span className="req-stat-num">{newRequestsCount}</span>
                  <span className="req-stat-label">New Requests</span>
                </div>
                <div className="req-stat-card">
                  <span className="req-stat-num">{inReviewOrContactedCount}</span>
                  <span className="req-stat-label">In Review / Contacted</span>
                </div>
                {adminUser.isSuperadmin && (
                  <div className="req-stat-card">
                    <span className="req-stat-num">{requestsBundle.requests.length}</span>
                    <span className="req-stat-label">All Team Requests</span>
                  </div>
                )}
              </div>

              <div className="admin-grid">
                <div className="card">
                  <div className="admin-item-head" style={{ marginBottom: 14 }}>
                    <div>
                      <h3 style={{ marginBottom: 2 }}>Recent Service Requests</h3>
                      <p style={{ fontSize: '.86rem' }}>
                        {adminUser.isSuperadmin ? 'Latest inquiries across all EZON services' : 'Latest client requests routed to you'}
                      </p>
                    </div>
                    <button type="button" className="btn o sm" onClick={() => navigateSection('inbox')}>
                      Open Inbox &rarr;
                    </button>
                  </div>
                  {scopedRequests.length === 0 ? (
                    <p style={{ fontSize: '.9rem' }}>No routed service requests yet.</p>
                  ) : (
                    <div className="ov-list">
                      {scopedRequests.slice(0, 5).map((r) => {
                        const lead = findAdminEntry(r.assignedAdmin, requestsBundle.directory);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            className="ov-item"
                            onClick={() => {
                              setSelectedRequestId(r.id);
                              navigateSection('inbox');
                            }}
                          >
                            <div className="ov-item-top">
                              <strong>{r.name}</strong>
                              <span className={REQ_STATUS_BADGE[r.status]}>{r.status}</span>
                            </div>
                            <span className="ov-item-sub">
                              {r.service} &middot; Assigned: {lead.name}
                            </span>
                            <span className="ov-item-prev">{shortMessagePreview(r.message, 90)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="card">
                  <div className="admin-item-head" style={{ marginBottom: 14 }}>
                    <div>
                      <h3 style={{ marginBottom: 2 }}>
                        {adminUser.isSuperadmin ? 'Team Task Board' : 'Your Assigned Tasks'}
                      </h3>
                      <p style={{ fontSize: '.86rem' }}>
                        {unreadTasksCount > 0 ? `${unreadTasksCount} unread task update(s)` : 'Track Pending, In Progress, and Completed work'}
                      </p>
                    </div>
                    <button type="button" className="btn o sm" onClick={() => navigateSection('tasks')}>
                      Open Tasks &rarr;
                    </button>
                  </div>
                  {scopedTasks.length === 0 ? (
                    <p style={{ fontSize: '.9rem' }}>No tasks assigned yet.</p>
                  ) : (
                    <div className="ov-list">
                      {scopedTasks.slice(0, 5).map((t) => {
                        const assignee = findAdminEntry(t.assignedTo, requestsBundle.directory);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            className="ov-item"
                            onClick={() => {
                              setHighlightTaskId(t.id);
                              navigateSection('tasks');
                            }}
                          >
                            <div className="ov-item-top">
                              <strong>{t.title}</strong>
                              <span className={TASK_ST_BADGE[t.status]}>{t.status}</span>
                            </div>
                            <div className="row" style={{ gap: 6, marginTop: 4 }}>
                              <span className={TASK_PRI_BADGE[t.priority]}>{t.priority}</span>
                              <span className="pill req-admin-pill" style={{ margin: 0 }}>
                                {assignee.name}
                              </span>
                              {t.dueDate && (
                                <span className="pill req-cc-pill" style={{ margin: 0 }}>
                                  Due {t.dueDate}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {adminUser.isSuperadmin && (
                <div className="card">
                  <h3>Superadmin Quick Actions</h3>
                  <div className="row" style={{ marginTop: 12 }}>
                    <button type="button" className="btn sm" onClick={() => navigateSection('tasks')}>
                      + Create / Assign Task
                    </button>
                    <button type="button" className="btn o sm" onClick={() => navigateSection('cms')}>
                      Edit Website CMS
                    </button>
                    <button type="button" className="btn o sm" onClick={() => navigateSection('routing')}>
                      Manage Admins &amp; Routing
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {effectiveSection === 'inbox' && (
            <AdminRequestsPanel
              adminUser={adminUser}
              bundle={requestsBundle}
              telegramUrl={contact.telegramUrl}
              selectedRequestId={selectedRequestId}
              onSelectRequestId={setSelectedRequestId}
              onCreateTaskFromRequest={(reqId) => {
                setPrefillTaskRequestId(reqId);
                setSection('tasks');
                setStatus(null);
              }}
              onOpenTask={(taskId) => {
                setHighlightTaskId(taskId);
                setSection('tasks');
                setStatus(null);
              }}
              onRefresh={refreshRequests}
              onStatusBanner={setStatus}
            />
          )}

          {effectiveSection === 'tasks' && (
            <AdminTasksPanel
              adminUser={adminUser}
              bundle={requestsBundle}
              prefillRequestId={prefillTaskRequestId}
              highlightTaskId={highlightTaskId}
              onClearPrefillRequest={() => setPrefillTaskRequestId(null)}
              onOpenLinkedRequest={(reqId) => {
                setSelectedRequestId(reqId);
                setSection('inbox');
                setStatus(null);
              }}
              onRefresh={refreshRequests}
              onStatusBanner={setStatus}
            />
          )}

          {effectiveSection === 'routing' && adminUser.isSuperadmin && (
            <AdminTeamRoutingPanel
              adminUser={adminUser}
              bundle={requestsBundle}
              onRefresh={refreshRequests}
              onStatusBanner={setStatus}
            />
          )}

          {effectiveSection === 'account' && (
            <div className="card" style={{ maxWidth: 640 }}>
              <h3>Signed-In Account &amp; Permissions</h3>
              <p style={{ marginTop: 6, fontSize: '.9rem' }}>
                Your portal access is strictly enforced via Supabase Auth and PostgreSQL Row-Level Security.
              </p>
              <div className="req-detail-grid" style={{ marginTop: 16 }}>
                <div>
                  <span className="ct-row-label">Name</span>
                  <div className="req-detail-val">{adminUser.name}</div>
                </div>
                <div>
                  <span className="ct-row-label">Permission Role</span>
                  <div className="req-detail-val">
                    {adminUser.isSuperadmin ? 'Superadmin (Full Access)' : 'Admin (Scoped to Assigned Items)'}
                  </div>
                </div>
                <div>
                  <span className="ct-row-label">Email</span>
                  <div className="req-detail-val">{adminUser.email}</div>
                </div>
                <div>
                  <span className="ct-row-label">Role Title</span>
                  <div className="req-detail-val">{adminUser.roleTitle}</div>
                </div>
              </div>
              <div className="row" style={{ marginTop: 16 }}>
                <button type="button" className="btn sm" onClick={handleLogout}>
                  Sign Out
                </button>
                <a className="btn o sm" href="#home">Return to Public Website</a>
              </div>
            </div>
          )}

          {effectiveSection === 'cms' && adminUser.isSuperadmin && (
            <>
              <div className="filters" role="tablist" aria-label="Website CMS sections">
                {(
                  [
                    ['projects', `Projects (${projects.length})`],
                    ['services', `Services (${services.length})`],
                    ['insights', `Insights (${insights.length})`],
                    ['team', `Team (${team.length})`],
                    ['home', 'Home Page'],
                    ['about', 'About Page'],
                    ['process', `Process (${processCms.steps.length})`],
                    ['contact', 'Contact & FAQ'],
                  ] as [CmsTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={cmsTab === key}
                    aria-pressed={cmsTab === key}
                    onClick={() => {
                      setCmsTab(key);
                      setStatus(null);
                      setConfirmDeleteKey(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {cmsTab === 'projects' && (
            <div className="admin-grid">
              <div className="card">
                <h3>{projForm.id ? 'Edit Project' : 'Add Project'}</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!projForm.title.trim() || projForm.description.trim().length < 5) {
                      setStatus({ type: 'bad', text: 'Enter a project title and description.' });
                      return;
                    }
                    const safeImg = sanitizeMediaUrl(projForm.imageUrl);
                    if (projForm.imageUrl && !safeImg) {
                      setStatus({ type: 'bad', text: 'Enter a valid https:// URL or /Images/... path for cover image.' });
                      return;
                    }
                    const safeLive = sanitizeExternalUrl(projForm.liveUrl);
                    if (projForm.liveUrl && !safeLive) {
                      setStatus({ type: 'bad', text: 'Live Preview URL must begin with https:// or http://' });
                      return;
                    }
                    const safeCase = sanitizeExternalUrl(projForm.caseStudyUrl);
                    if (projForm.caseStudyUrl && !safeCase) {
                      setStatus({ type: 'bad', text: 'Case Study URL must begin with https:// or http://' });
                      return;
                    }
                    void runAction(async () => {
                      await saveProject({
                        ...projForm,
                        imageUrl: safeImg,
                        liveUrl: safeLive,
                        caseStudyUrl: safeCase,
                        tags: splitTags(projTagsText),
                        highlights: splitLines(projHighlightsText),
                      });
                      setProjForm(emptyProject());
                      setProjTagsText('');
                      setProjHighlightsText('');
                    }, projForm.id ? 'Project updated.' : 'Project added.');
                  }}
                >
                  <div className="f2">
                    <div>
                      <label htmlFor="p-title">Project Title *</label>
                      <input
                        id="p-title"
                        value={projForm.title}
                        onChange={(e) => setProjForm({ ...projForm, title: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="p-cat">Category *</label>
                      <input
                        id="p-cat"
                        value={projForm.category}
                        onChange={(e) => setProjForm({ ...projForm, category: e.target.value })}
                        placeholder="Web, Marketing, Video, Photography..."
                        required
                      />
                    </div>
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="p-icon">Fallback SVG Icon</label>
                      <select
                        id="p-icon"
                        value={projForm.icon}
                        onChange={(e) => setProjForm({ ...projForm, icon: e.target.value as ProjectIconKind })}
                      >
                        {ICON_OPTIONS.map(([val, lbl]) => (
                          <option key={val} value={val}>{lbl}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="p-svc">Related Service</label>
                      <select
                        id="p-svc"
                        value={projForm.service}
                        onChange={(e) => setProjForm({ ...projForm, service: e.target.value })}
                      >
                        {services.map((s) => (
                          <option key={s.title} value={s.title}>{s.title}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="p-desc">Short Description *</label>
                    <textarea
                      id="p-desc"
                      rows={3}
                      value={projForm.description}
                      onChange={(e) => setProjForm({ ...projForm, description: e.target.value })}
                      required
                    />
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="p-tags">Tags (comma separated)</label>
                      <input
                        id="p-tags"
                        value={projTagsText}
                        onChange={(e) => setProjTagsText(e.target.value)}
                        placeholder="React, Responsive design, SEO"
                      />
                    </div>
                    <div>
                      <label htmlFor="p-industry">Industry / Sector (optional)</label>
                      <input
                        id="p-industry"
                        value={projForm.industry || ''}
                        onChange={(e) => setProjForm({ ...projForm, industry: e.target.value })}
                        placeholder="E-commerce, NGO, Retail, Corporate"
                      />
                    </div>
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="p-live">Live Preview URL (optional)</label>
                      <input
                        id="p-live"
                        value={projForm.liveUrl || ''}
                        onChange={(e) => setProjForm({ ...projForm, liveUrl: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>
                    <div>
                      <label htmlFor="p-case">Case Study URL (optional)</label>
                      <input
                        id="p-case"
                        value={projForm.caseStudyUrl || ''}
                        onChange={(e) => setProjForm({ ...projForm, caseStudyUrl: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="p-order">Display Order</label>
                      <input
                        id="p-order"
                        type="number"
                        value={projForm.displayOrder ?? 0}
                        onChange={(e) => setProjForm({ ...projForm, displayOrder: Number(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="p-hi">Key Deliverables (one per line)</label>
                    <textarea
                      id="p-hi"
                      rows={3}
                      value={projHighlightsText}
                      onChange={(e) => setProjHighlightsText(e.target.value)}
                    />
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="p-img">Cover Image URL (optional)</label>
                      <input
                        id="p-img"
                        value={projForm.imageUrl || ''}
                        onChange={(e) => setProjForm({ ...projForm, imageUrl: e.target.value })}
                        placeholder="/Images/... or https://..."
                      />
                    </div>
                    <div>
                      <label htmlFor="p-file">Or Upload Cover Photo (JPG/PNG/WEBP)</label>
                      <input
                        id="p-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploading}
                        onChange={(e) =>
                          void handleUpload(e.target.files?.[0], 'projects', (url) =>
                            setProjForm((prev) => ({ ...prev, imageUrl: url })),
                          )
                        }
                      />
                    </div>
                  </div>
                  <label className="admin-check">
                    <input
                      type="checkbox"
                      checked={Boolean(projForm.featured)}
                      onChange={(e) => setProjForm({ ...projForm, featured: e.target.checked })}
                    />
                    <span>Feature on Home page (Featured Projects)</span>
                  </label>
                  <div className="row">
                    <button className="btn sm" type="submit" disabled={busy || uploading}>
                      {busy ? 'Saving...' : projForm.id ? 'Update Project' : 'Add Project'}
                    </button>
                    {projForm.id && (
                      <button
                        type="button"
                        className="btn o sm"
                        onClick={() => {
                          setProjForm(emptyProject());
                          setProjTagsText('');
                          setProjHighlightsText('');
                        }}
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="g">
                {projects.map((p, idx) => {
                  const key = p.id || `proj-${idx}`;
                  return (
                    <div key={key} className="card admin-item">
                      <div className="admin-item-head">
                        <div>
                          <div className="pills" style={{ marginBottom: 6 }}>
                            <span className="pill">{p.category}</span>
                            {p.featured && <span className="pill">Featured on Home</span>}
                            {!p.id && <span className="pill w">Default fallback</span>}
                          </div>
                          <h3>{p.title}</h3>
                        </div>
                        <ItemActions
                          itemKey={key}
                          id={p.id}
                          confirmDeleteKey={confirmDeleteKey}
                          busy={busy}
                          onEdit={() => {
                            setProjForm(p);
                            setProjTagsText(p.tags.join(', '));
                            setProjHighlightsText(p.highlights.join('\n'));
                          }}
                          onRequestDelete={() => setConfirmDeleteKey(key)}
                          onCancelDelete={() => setConfirmDeleteKey(null)}
                          onConfirmDelete={() => void runAction(() => deleteProject(p.id!), 'Project deleted.')}
                        />
                      </div>
                      <p style={{ fontSize: '.92rem' }}>{p.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {cmsTab === 'services' && (
            <div>
              <div className="filters" role="tablist" aria-label="Services management subsections" style={{ marginBottom: 20 }}>
                {(
                  [
                    ['catalog', `Catalog & Full Scopes (${services.length})`],
                    ['bundles', `Popular Bundles (${bundles.length})`],
                    ['models', `Ways to Work (${engagementModels.length})`],
                    ['faq', `Services FAQ (${servicesFaq.length})`],
                  ] as [ServiceSubTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={svcSubTab === key}
                    aria-pressed={svcSubTab === key}
                    onClick={() => {
                      setSvcSubTab(key);
                      setConfirmDeleteKey(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {svcSubTab === 'catalog' && (
                <div className="admin-grid">
                  <div className="card">
                    <h3>{svcForm.id ? 'Edit Service' : 'Add Service'}</h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!svcForm.title.trim() || svcForm.summary.trim().length < 5) {
                          setStatus({ type: 'bad', text: 'Enter a service title and summary.' });
                          return;
                        }
                        const safeImg = sanitizeMediaUrl(svcForm.image);
                        if (svcForm.image && !safeImg) {
                          setStatus({ type: 'bad', text: 'Enter a valid https:// URL or /Images/... path.' });
                          return;
                        }
                        void runAction(async () => {
                          await saveService({
                            ...svcForm,
                            image: safeImg,
                            benefits: splitLines(svcBenefitsText),
                            offerings: splitLines(svcOfferingsText),
                            scopeDeliverables: splitLines(svcScopeText),
                          });
                          setSvcForm(emptyService());
                          setSvcBenefitsText('');
                          setSvcOfferingsText('');
                          setSvcScopeText('');
                        }, svcForm.id ? 'Service updated.' : 'Service added.');
                      }}
                    >
                      <div className="f2">
                        <div>
                          <label htmlFor="s-title">Service Title *</label>
                          <input
                            id="s-title"
                            value={svcForm.title}
                            onChange={(e) => setSvcForm({ ...svcForm, title: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="s-order">Display Order</label>
                          <input
                            id="s-order"
                            type="number"
                            value={svcForm.displayOrder ?? 0}
                            onChange={(e) => setSvcForm({ ...svcForm, displayOrder: Number(e.target.value) || 0 })}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="s-sum">Short Summary *</label>
                        <textarea
                          id="s-sum"
                          rows={2}
                          value={svcForm.summary}
                          onChange={(e) => setSvcForm({ ...svcForm, summary: e.target.value })}
                          required
                        />
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="s-ben">Benefits (one per line)</label>
                          <textarea
                            id="s-ben"
                            rows={4}
                            value={svcBenefitsText}
                            onChange={(e) => setSvcBenefitsText(e.target.value)}
                          />
                        </div>
                        <div>
                          <label htmlFor="s-off">What We Offer (one per line)</label>
                          <textarea
                            id="s-off"
                            rows={4}
                            value={svcOfferingsText}
                            onChange={(e) => setSvcOfferingsText(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="s-ideal">Full Scope: Ideal For</label>
                          <input
                            id="s-ideal"
                            value={svcForm.idealFor || ''}
                            onChange={(e) => setSvcForm({ ...svcForm, idealFor: e.target.value })}
                            placeholder="Teams needing..."
                          />
                        </div>
                        <div>
                          <label htmlFor="s-tl">Full Scope: Typical Timeline</label>
                          <input
                            id="s-tl"
                            value={svcForm.timeline || ''}
                            onChange={(e) => setSvcForm({ ...svcForm, timeline: e.target.value })}
                            placeholder="2–6 weeks depending on scope"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="s-scope-del">Full Scope: Key Deliverables (one per line)</label>
                        <textarea
                          id="s-scope-del"
                          rows={3}
                          value={svcScopeText}
                          onChange={(e) => setSvcScopeText(e.target.value)}
                        />
                      </div>
                      <div>
                        <label htmlFor="s-default-msg">Default Inquiry Template (optional)</label>
                        <textarea
                          id="s-default-msg"
                          rows={3}
                          value={svcForm.defaultMessage}
                          onChange={(e) => setSvcForm({ ...svcForm, defaultMessage: e.target.value })}
                        />
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="s-img">Cover Image URL (optional)</label>
                          <input
                            id="s-img"
                            value={svcForm.image || ''}
                            onChange={(e) => setSvcForm({ ...svcForm, image: e.target.value })}
                          />
                        </div>
                        <div>
                          <label htmlFor="s-file">Or Upload Service Cover</label>
                          <input
                            id="s-file"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            disabled={uploading}
                            onChange={(e) =>
                              void handleUpload(e.target.files?.[0], 'services', (url) =>
                                setSvcForm((prev) => ({ ...prev, image: url })),
                              )
                            }
                          />
                        </div>
                      </div>
                      <div className="row">
                        <button className="btn sm" type="submit" disabled={busy || uploading}>
                          {busy ? 'Saving...' : svcForm.id ? 'Update Service' : 'Add Service'}
                        </button>
                        {svcForm.id && (
                          <button
                            type="button"
                            className="btn o sm"
                            onClick={() => {
                              setSvcForm(emptyService());
                              setSvcBenefitsText('');
                              setSvcOfferingsText('');
                              setSvcScopeText('');
                            }}
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  <div className="g">
                    {services.map((s, idx) => {
                      const key = s.id || `svc-${idx}`;
                      return (
                        <div key={key} className="card admin-item">
                          <div className="admin-item-head">
                            <div>
                              {!s.id && <span className="pill w">Default fallback</span>}
                              <h3>{s.title}</h3>
                            </div>
                            <ItemActions
                              itemKey={key}
                              id={s.id}
                              confirmDeleteKey={confirmDeleteKey}
                              busy={busy}
                              onEdit={() => {
                                const fallbackScope = SERVICE_SCOPES[s.title];
                                setSvcForm({
                                  ...s,
                                  idealFor: s.idealFor || fallbackScope?.idealFor || '',
                                  timeline: s.timeline || fallbackScope?.timeline || '',
                                });
                                setSvcBenefitsText(s.benefits.join('\n'));
                                setSvcOfferingsText(s.offerings.join('\n'));
                                setSvcScopeText(
                                  (s.scopeDeliverables && s.scopeDeliverables.length > 0
                                    ? s.scopeDeliverables
                                    : fallbackScope?.deliverables || []
                                  ).join('\n'),
                                );
                              }}
                              onRequestDelete={() => setConfirmDeleteKey(key)}
                              onCancelDelete={() => setConfirmDeleteKey(null)}
                              onConfirmDelete={() => void runAction(() => deleteService(s.id!), 'Service deleted.')}
                            />
                          </div>
                          <p style={{ fontSize: '.92rem' }}>{s.summary}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {svcSubTab === 'bundles' && (
                <div className="admin-grid">
                  <div className="card">
                    <h3>{bundleForm.id ? 'Edit Service Bundle' : 'Add Service Bundle'}</h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!bundleForm.title.trim() || bundleForm.description.trim().length < 5) {
                          setStatus({ type: 'bad', text: 'Enter a bundle title and description.' });
                          return;
                        }
                        void runAction(async () => {
                          await saveBundle(bundleForm);
                          setBundleForm(emptyBundle());
                        }, bundleForm.id ? 'Bundle updated.' : 'Bundle added.');
                      }}
                    >
                      <div className="f2">
                        <div>
                          <label htmlFor="b-title">Bundle Title *</label>
                          <input
                            id="b-title"
                            value={bundleForm.title}
                            onChange={(e) => setBundleForm({ ...bundleForm, title: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="b-order">Display Order</label>
                          <input
                            id="b-order"
                            type="number"
                            value={bundleForm.displayOrder ?? 0}
                            onChange={(e) => setBundleForm({ ...bundleForm, displayOrder: Number(e.target.value) || 0 })}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="b-desc">Short Description *</label>
                        <textarea
                          id="b-desc"
                          rows={3}
                          value={bundleForm.description}
                          onChange={(e) => setBundleForm({ ...bundleForm, description: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <span className="quote-group-label">Included Services</span>
                        <div className="quote-checks">
                          {services.map((s) => {
                            const checked = bundleForm.included.includes(s.title);
                            return (
                              <label key={s.title} className={checked ? 'quote-check is-checked' : 'quote-check'}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setBundleForm((prev) => ({
                                      ...prev,
                                      included: e.target.checked
                                        ? [...prev.included, s.title]
                                        : prev.included.filter((item) => item !== s.title),
                                    }))
                                  }
                                />
                                <span>{s.title}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                      <div className="row">
                        <button className="btn sm" type="submit" disabled={busy}>
                          {busy ? 'Saving...' : bundleForm.id ? 'Update Bundle' : 'Add Bundle'}
                        </button>
                        {bundleForm.id && (
                          <button type="button" className="btn o sm" onClick={() => setBundleForm(emptyBundle())}>
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  <div className="g">
                    {bundles.map((b, idx) => {
                      const key = b.id || `bnd-${idx}`;
                      return (
                        <div key={key} className="card admin-item">
                          <div className="admin-item-head">
                            <div>
                              {!b.id && <span className="pill w">Default fallback</span>}
                              <h3>{b.title}</h3>
                            </div>
                            <ItemActions
                              itemKey={key}
                              id={b.id}
                              confirmDeleteKey={confirmDeleteKey}
                              busy={busy}
                              onEdit={() => setBundleForm(b)}
                              onRequestDelete={() => setConfirmDeleteKey(key)}
                              onCancelDelete={() => setConfirmDeleteKey(null)}
                              onConfirmDelete={() => void runAction(() => deleteBundle(b.id!), 'Bundle deleted.')}
                            />
                          </div>
                          <p style={{ fontSize: '.92rem' }}>{b.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {svcSubTab === 'models' && (
                <div className="admin-grid">
                  <div className="card">
                    <h3>{modelForm.id ? 'Edit Engagement Model' : 'Add Way to Work'}</h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!modelForm.title.trim() || modelForm.description.trim().length < 5) {
                          setStatus({ type: 'bad', text: 'Enter a title and description.' });
                          return;
                        }
                        void runAction(async () => {
                          await saveEngagementModel({
                            ...modelForm,
                            points: splitLines(modelPointsText),
                          });
                          setModelForm(emptyModel());
                          setModelPointsText('');
                        }, modelForm.id ? 'Engagement model updated.' : 'Engagement model added.');
                      }}
                    >
                      <div className="f2">
                        <div>
                          <label htmlFor="m-title">Title *</label>
                          <input
                            id="m-title"
                            value={modelForm.title}
                            onChange={(e) => setModelForm({ ...modelForm, title: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="m-icon">Icon</label>
                          <select
                            id="m-icon"
                            value={modelForm.icon}
                            onChange={(e) =>
                              setModelForm({
                                ...modelForm,
                                icon: e.target.value as 'project' | 'retainer' | 'custom',
                              })
                            }
                          >
                            <option value="project">One-Time Project (Checklist)</option>
                            <option value="retainer">Monthly Retainer (Cycle)</option>
                            <option value="custom">Custom Scope (Modules)</option>
                          </select>
                        </div>
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="m-order">Display Order</label>
                          <input
                            id="m-order"
                            type="number"
                            value={modelForm.displayOrder ?? 0}
                            onChange={(e) => setModelForm({ ...modelForm, displayOrder: Number(e.target.value) || 0 })}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="m-desc">Description *</label>
                        <textarea
                          id="m-desc"
                          rows={3}
                          value={modelForm.description}
                          onChange={(e) => setModelForm({ ...modelForm, description: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="m-pts">Key Highlights (one per line)</label>
                        <textarea
                          id="m-pts"
                          rows={3}
                          value={modelPointsText}
                          onChange={(e) => setModelPointsText(e.target.value)}
                        />
                      </div>
                      <div className="row">
                        <button className="btn sm" type="submit" disabled={busy}>
                          {busy ? 'Saving...' : modelForm.id ? 'Update Model' : 'Add Model'}
                        </button>
                        {modelForm.id && (
                          <button
                            type="button"
                            className="btn o sm"
                            onClick={() => {
                              setModelForm(emptyModel());
                              setModelPointsText('');
                            }}
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  <div className="g">
                    {engagementModels.map((em, idx) => {
                      const key = em.id || `mod-${idx}`;
                      return (
                        <div key={key} className="card admin-item">
                          <div className="admin-item-head">
                            <div>
                              {!em.id && <span className="pill w">Default fallback</span>}
                              <h3>{em.title}</h3>
                            </div>
                            <ItemActions
                              itemKey={key}
                              id={em.id}
                              confirmDeleteKey={confirmDeleteKey}
                              busy={busy}
                              onEdit={() => {
                                setModelForm(em);
                                setModelPointsText(em.points.join('\n'));
                              }}
                              onRequestDelete={() => setConfirmDeleteKey(key)}
                              onCancelDelete={() => setConfirmDeleteKey(null)}
                              onConfirmDelete={() =>
                                void runAction(() => deleteEngagementModel(em.id!), 'Engagement model deleted.')
                              }
                            />
                          </div>
                          <p style={{ fontSize: '.92rem' }}>{em.description}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {svcSubTab === 'faq' && (
                <div className="admin-grid">
                  <div className="card">
                    <h3>{faqForm.id ? 'Edit FAQ Item' : 'Add Services FAQ'}</h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (faqForm.question.trim().length < 4 || faqForm.answer.trim().length < 5) {
                          setStatus({ type: 'bad', text: 'Enter a valid question and answer.' });
                          return;
                        }
                        void runAction(async () => {
                          await saveServiceFaq(faqForm);
                          setFaqForm(emptyFaq());
                        }, faqForm.id ? 'FAQ updated.' : 'FAQ added.');
                      }}
                    >
                      <div className="f2">
                        <div>
                          <label htmlFor="f-q">Question *</label>
                          <input
                            id="f-q"
                            value={faqForm.question}
                            onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="f-order">Display Order</label>
                          <input
                            id="f-order"
                            type="number"
                            value={faqForm.displayOrder ?? 0}
                            onChange={(e) => setFaqForm({ ...faqForm, displayOrder: Number(e.target.value) || 0 })}
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="f-a">Answer *</label>
                        <textarea
                          id="f-a"
                          rows={4}
                          value={faqForm.answer}
                          onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
                          required
                        />
                      </div>
                      <div className="row">
                        <button className="btn sm" type="submit" disabled={busy}>
                          {busy ? 'Saving...' : faqForm.id ? 'Update FAQ' : 'Add FAQ'}
                        </button>
                        {faqForm.id && (
                          <button type="button" className="btn o sm" onClick={() => setFaqForm(emptyFaq())}>
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  <div className="g">
                    {servicesFaq.map((item, idx) => {
                      const key = item.id || `faq-${idx}`;
                      return (
                        <div key={key} className="card admin-item">
                          <div className="admin-item-head">
                            <div>
                              {!item.id && <span className="pill w">Default fallback</span>}
                              <h3>{item.question}</h3>
                            </div>
                            <ItemActions
                              itemKey={key}
                              id={item.id}
                              confirmDeleteKey={confirmDeleteKey}
                              busy={busy}
                              onEdit={() => setFaqForm(item)}
                              onRequestDelete={() => setConfirmDeleteKey(key)}
                              onCancelDelete={() => setConfirmDeleteKey(null)}
                              onConfirmDelete={() =>
                                void runAction(() => deleteServiceFaq(item.id!), 'FAQ deleted.')
                              }
                            />
                          </div>
                          <p style={{ fontSize: '.92rem' }}>{item.answer}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {cmsTab === 'insights' && (
            <div className="admin-grid">
              <div className="card">
                <h3>{insForm.id ? 'Edit Article' : 'Add Insight Article'}</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!insForm.title.trim() || insForm.description.trim().length < 5) {
                      setStatus({ type: 'bad', text: 'Enter an article title and summary excerpt.' });
                      return;
                    }
                    const nextArticle: InsightItem = {
                      ...insForm,
                      tags: insTagsText
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean),
                    };
                    void runAction(async () => {
                      await saveInsight(nextArticle);
                      setInsForm(emptyInsight());
                      setInsTagsText('');
                    }, insForm.id ? 'Article updated.' : 'Article published.');
                  }}
                >
                  <div className="f2">
                    <div>
                      <label htmlFor="i-cat">Category *</label>
                      <input
                        id="i-cat"
                        value={insForm.category}
                        onChange={(e) => setInsForm({ ...insForm, category: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="i-order">Display Order</label>
                      <input
                        id="i-order"
                        type="number"
                        value={insForm.displayOrder ?? 0}
                        onChange={(e) => setInsForm({ ...insForm, displayOrder: Number(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="i-title">Article Title *</label>
                    <input
                      id="i-title"
                      value={insForm.title}
                      onChange={(e) => setInsForm({ ...insForm, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="i-date">Publish Date (optional)</label>
                      <input
                        id="i-date"
                        type="date"
                        value={insForm.publishedAt || ''}
                        onChange={(e) => setInsForm({ ...insForm, publishedAt: e.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="i-read">Read Time (optional)</label>
                      <input
                        id="i-read"
                        value={insForm.readTime || ''}
                        onChange={(e) => setInsForm({ ...insForm, readTime: e.target.value })}
                        placeholder="4 min read"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="i-tags">Topic Tags (comma separated)</label>
                    <input
                      id="i-tags"
                      value={insTagsText}
                      onChange={(e) => setInsTagsText(e.target.value)}
                      placeholder="Paid Ads, SEO, Content Strategy"
                    />
                  </div>
                  <div>
                    <label htmlFor="i-desc">Summary / Excerpt *</label>
                    <textarea
                      id="i-desc"
                      rows={3}
                      value={insForm.description}
                      onChange={(e) => setInsForm({ ...insForm, description: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="i-body">Full Article Body (separate paragraphs with a blank line)</label>
                    <textarea
                      id="i-body"
                      rows={6}
                      value={insForm.body || ''}
                      onChange={(e) => setInsForm({ ...insForm, body: e.target.value })}
                      placeholder="Write the full article content for the reading view..."
                    />
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="i-img">Cover Image URL (optional)</label>
                      <input
                        id="i-img"
                        value={insForm.imageUrl || ''}
                        onChange={(e) => setInsForm({ ...insForm, imageUrl: e.target.value })}
                        placeholder="/Images/... or https://..."
                      />
                    </div>
                    <div>
                      <label htmlFor="i-file">Or Upload Cover Photo (JPG/PNG/WEBP)</label>
                      <input
                        id="i-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploading}
                        onChange={(e) =>
                          void handleUpload(e.target.files?.[0], 'insights', (url) =>
                            setInsForm((prev) => ({ ...prev, imageUrl: url })),
                          )
                        }
                      />
                    </div>
                  </div>
                  <label className="admin-check">
                    <input
                      type="checkbox"
                      checked={Boolean(insForm.featured)}
                      onChange={(e) => setInsForm({ ...insForm, featured: e.target.checked })}
                    />
                    <span>Feature in Insights Spotlight</span>
                  </label>
                  <div className="row">
                    <button className="btn sm" type="submit" disabled={busy || uploading}>
                      {busy ? 'Saving...' : insForm.id ? 'Update Article' : 'Publish Article'}
                    </button>
                    {insForm.id && (
                      <button
                        type="button"
                        className="btn o sm"
                        onClick={() => {
                          setInsForm(emptyInsight());
                          setInsTagsText('');
                        }}
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="g">
                {insights.map((a, idx) => {
                  const key = a.id || `ins-${idx}`;
                  return (
                    <div key={key} className="card admin-item">
                      <div className="admin-item-head">
                        <div>
                          <div className="pills" style={{ marginBottom: 6 }}>
                            <span className="pill">{a.category}</span>
                            {a.featured && <span className="pill">Spotlight</span>}
                            {a.readTime && <span className="pill">{a.readTime}</span>}
                          </div>
                          <h3>{a.title}</h3>
                        </div>
                        <ItemActions
                          itemKey={key}
                          id={a.id}
                          confirmDeleteKey={confirmDeleteKey}
                          busy={busy}
                          onEdit={() => {
                            setInsForm(a);
                            setInsTagsText((a.tags || []).join(', '));
                          }}
                          onRequestDelete={() => setConfirmDeleteKey(key)}
                          onCancelDelete={() => setConfirmDeleteKey(null)}
                          onConfirmDelete={() => void runAction(() => deleteInsight(a.id!), 'Article deleted.')}
                        />
                      </div>
                      <p style={{ fontSize: '.92rem' }}>{a.description}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {cmsTab === 'team' && (
            <div className="admin-grid">
              <div className="card">
                <h3>{teamForm.id ? 'Edit Team Member' : 'Add Team Member'}</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!teamForm.name.trim() || !teamForm.role.trim()) {
                      setStatus({ type: 'bad', text: 'Enter name and role.' });
                      return;
                    }
                    const safePhoto = sanitizeMediaUrl(teamForm.photo);
                    if (teamForm.photo && !safePhoto) {
                      setStatus({ type: 'bad', text: 'Enter a valid https:// URL or /Images/... photo path.' });
                      return;
                    }
                    void runAction(async () => {
                      await saveTeamMember({ ...teamForm, photo: safePhoto });
                      setTeamForm(emptyTeam());
                    }, teamForm.id ? 'Team member updated.' : 'Team member added.');
                  }}
                >
                  <div className="f2">
                    <div>
                      <label htmlFor="t-name">Name *</label>
                      <input
                        id="t-name"
                        value={teamForm.name}
                        onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="t-role">Role *</label>
                      <input
                        id="t-role"
                        value={teamForm.role}
                        onChange={(e) => setTeamForm({ ...teamForm, role: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="t-spec">Specialty *</label>
                    <input
                      id="t-spec"
                      value={teamForm.specialty}
                      onChange={(e) => setTeamForm({ ...teamForm, specialty: e.target.value })}
                      required
                    />
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="t-email">Email</label>
                      <input
                        id="t-email"
                        type="email"
                        value={teamForm.email || ''}
                        onChange={(e) => setTeamForm({ ...teamForm, email: e.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="t-tg">Telegram Username</label>
                      <input
                        id="t-tg"
                        value={teamForm.tg || ''}
                        onChange={(e) => setTeamForm({ ...teamForm, tg: e.target.value })}
                        placeholder="@username"
                      />
                    </div>
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="t-photo">Photo URL (optional)</label>
                      <input
                        id="t-photo"
                        value={teamForm.photo || ''}
                        onChange={(e) => setTeamForm({ ...teamForm, photo: e.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="t-file">Or Upload Portrait</label>
                      <input
                        id="t-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploading}
                        onChange={(e) =>
                          void handleUpload(e.target.files?.[0], 'team', (url) =>
                            setTeamForm((prev) => ({ ...prev, photo: url })),
                          )
                        }
                      />
                    </div>
                  </div>
                  <div className="f2">
                    <div>
                      <label htmlFor="t-bio">Bio</label>
                      <textarea
                        id="t-bio"
                        rows={3}
                        value={teamForm.bio}
                        onChange={(e) => setTeamForm({ ...teamForm, bio: e.target.value })}
                      />
                    </div>
                    <div>
                      <label htmlFor="t-order">Display Order</label>
                      <input
                        id="t-order"
                        type="number"
                        value={teamForm.displayOrder ?? 0}
                        onChange={(e) => setTeamForm({ ...teamForm, displayOrder: Number(e.target.value) || 0 })}
                      />
                    </div>
                  </div>
                  <div className="row">
                    <button className="btn sm" type="submit" disabled={busy || uploading}>
                      {busy ? 'Saving...' : teamForm.id ? 'Update Member' : 'Add Member'}
                    </button>
                    {teamForm.id && (
                      <button type="button" className="btn o sm" onClick={() => setTeamForm(emptyTeam())}>
                        Cancel Edit
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="g">
                {team.map((m, idx) => {
                  const key = m.id || `team-${idx}`;
                  return (
                    <div key={key} className="card admin-item">
                      <div className="admin-item-head">
                        <div>
                          {!m.id && <span className="pill w">Default fallback</span>}
                          <h3>{m.name}</h3>
                          <p style={{ color: 'var(--s)', fontSize: '.9rem', fontWeight: 600 }}>{m.role}</p>
                        </div>
                        <ItemActions
                          itemKey={key}
                          id={m.id}
                          confirmDeleteKey={confirmDeleteKey}
                          busy={busy}
                          onEdit={() => setTeamForm(m)}
                          onRequestDelete={() => setConfirmDeleteKey(key)}
                          onCancelDelete={() => setConfirmDeleteKey(null)}
                          onConfirmDelete={() => void runAction(() => deleteTeamMember(m.id!), 'Team member deleted.')}
                        />
                      </div>
                      <p style={{ fontSize: '.9rem' }}>{m.bio}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {cmsTab === 'home' && (
            <div>
              <div className="filters" role="tablist" aria-label="Home page sections" style={{ marginBottom: 22 }}>
                {(
                  [
                    ['hero', 'Hero & Bottom CTA'],
                    ['about', 'About EZON & Highlights'],
                    ['why', `Why Choose EZON (${homeCms.whyItems.length})`],
                    ['mini', `Mini Process (${homeCms.miniProcessSteps.length})`],
                  ] as [HomeSubTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={homeSubTab === key}
                    aria-pressed={homeSubTab === key}
                    onClick={() => setHomeSubTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {homeSubTab === 'hero' && (
                <div className="card" style={{ maxWidth: 820 }}>
                  <h3>Home Hero &amp; Bottom CTA Banner</h3>
                  <form
                    style={{ marginTop: 14 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const safeImg = sanitizeMediaUrl(homeForm.heroImageUrl) || DEFAULT_HOME_CMS.heroImageUrl;
                      void runAction(
                        () => saveSiteSection('home_cms', { ...homeForm, heroImageUrl: safeImg }),
                        'Home hero & CTA updated.',
                      );
                    }}
                  >
                    <div className="f2">
                      <div>
                        <label htmlFor="h-head">Hero Headline *</label>
                        <input
                          id="h-head"
                          value={homeForm.heroHeadline}
                          onChange={(e) => setHomeForm({ ...homeForm, heroHeadline: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="h-tag">Hero Tagline *</label>
                        <input
                          id="h-tag"
                          value={homeForm.heroTagline}
                          onChange={(e) => setHomeForm({ ...homeForm, heroTagline: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="h-desc">Hero Description *</label>
                      <textarea
                        id="h-desc"
                        rows={3}
                        value={homeForm.heroDescription}
                        onChange={(e) => setHomeForm({ ...homeForm, heroDescription: e.target.value })}
                        required
                      />
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="h-cta1">Primary CTA Button Label *</label>
                        <input
                          id="h-cta1"
                          value={homeForm.heroPrimaryCta}
                          onChange={(e) => setHomeForm({ ...homeForm, heroPrimaryCta: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="h-cta2">Secondary CTA Button Label *</label>
                        <input
                          id="h-cta2"
                          value={homeForm.heroSecondaryCta}
                          onChange={(e) => setHomeForm({ ...homeForm, heroSecondaryCta: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="h-img">Hero Image URL</label>
                        <input
                          id="h-img"
                          value={homeForm.heroImageUrl}
                          onChange={(e) => setHomeForm({ ...homeForm, heroImageUrl: e.target.value })}
                          placeholder="/hero-ezon.jpg or https://..."
                        />
                      </div>
                      <div>
                        <label htmlFor="h-file">Or Upload New Hero Photo (JPG/PNG/WEBP)</label>
                        <input
                          id="h-file"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploading}
                          onChange={(e) =>
                            void handleUpload(e.target.files?.[0], 'site', (url) =>
                              setHomeForm((prev) => ({ ...prev, heroImageUrl: url })),
                            )
                          }
                        />
                      </div>
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="h-ctah">Bottom CTA Heading *</label>
                        <input
                          id="h-ctah"
                          value={homeForm.ctaHeading}
                          onChange={(e) => setHomeForm({ ...homeForm, ctaHeading: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="h-ctab">Bottom CTA Button Label *</label>
                        <input
                          id="h-ctab"
                          value={homeForm.ctaButtonLabel}
                          onChange={(e) => setHomeForm({ ...homeForm, ctaButtonLabel: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="h-ctat">Bottom CTA Subtitle *</label>
                      <input
                        id="h-ctat"
                        value={homeForm.ctaText}
                        onChange={(e) => setHomeForm({ ...homeForm, ctaText: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <button className="btn sm" type="submit" disabled={busy || uploading}>
                        {busy ? 'Saving...' : 'Save Home Hero & CTA'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {homeSubTab === 'about' && (
                <div className="g" style={{ gap: 24 }}>
                  <div className="card" style={{ maxWidth: 880 }}>
                    <h3>About EZON Text &amp; Highlight Panel Copy</h3>
                    <form
                      style={{ marginTop: 14 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const nextHome: HomeCms = {
                          ...homeForm,
                          panelTags: splitTags(homeTagsText),
                        };
                        void runAction(() => saveSiteSection('home_cms', nextHome), 'Home About & Panel updated.');
                      }}
                    >
                      <div className="f2">
                        <div>
                          <label htmlFor="ha-eye">About Eyebrow *</label>
                          <input
                            id="ha-eye"
                            value={homeForm.aboutEyebrow}
                            onChange={(e) => setHomeForm({ ...homeForm, aboutEyebrow: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="ha-head">About Heading *</label>
                          <input
                            id="ha-head"
                            value={homeForm.aboutHeading}
                            onChange={(e) => setHomeForm({ ...homeForm, aboutHeading: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="ha-tag">About Tagline *</label>
                          <input
                            id="ha-tag"
                            value={homeForm.aboutTagline}
                            onChange={(e) => setHomeForm({ ...homeForm, aboutTagline: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="ha-btn">Button Label *</label>
                          <input
                            id="ha-btn"
                            value={homeForm.aboutButtonLabel}
                            onChange={(e) => setHomeForm({ ...homeForm, aboutButtonLabel: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="ha-p1">Paragraph 1 *</label>
                        <textarea
                          id="ha-p1"
                          rows={3}
                          value={homeForm.aboutParagraph1}
                          onChange={(e) => setHomeForm({ ...homeForm, aboutParagraph1: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="ha-p2">Paragraph 2 *</label>
                        <textarea
                          id="ha-p2"
                          rows={2}
                          value={homeForm.aboutParagraph2}
                          onChange={(e) => setHomeForm({ ...homeForm, aboutParagraph2: e.target.value })}
                          required
                        />
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="hp-kick">Right Panel Kicker *</label>
                          <input
                            id="hp-kick"
                            value={homeForm.panelKicker}
                            onChange={(e) => setHomeForm({ ...homeForm, panelKicker: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="hp-head">Right Panel Heading *</label>
                          <input
                            id="hp-head"
                            value={homeForm.panelHeading}
                            onChange={(e) => setHomeForm({ ...homeForm, panelHeading: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="hp-tags">Bottom Discipline Pills (comma separated)</label>
                        <input
                          id="hp-tags"
                          value={homeTagsText}
                          onChange={(e) => setHomeTagsText(e.target.value)}
                        />
                      </div>
                      <div>
                        <button className="btn sm" type="submit" disabled={busy}>
                          {busy ? 'Saving...' : 'Save About & Highlight Panel'}
                        </button>
                      </div>
                    </form>
                  </div>

                  <TitleDescCmsEditor
                    heading="panel-highlights"
                    itemLabel="Highlight Point"
                    items={homeForm.panelHighlights}
                    busy={busy}
                    onError={(text) => setStatus({ type: 'bad', text })}
                    onSaveList={(next) =>
                      runAction(
                        () => saveSiteSection('home_cms', { ...homeForm, panelHighlights: next }),
                        'Highlight points updated.',
                      )
                    }
                  />
                </div>
              )}

              {homeSubTab === 'why' && (
                <div className="g" style={{ gap: 24 }}>
                  <div className="card" style={{ maxWidth: 820 }}>
                    <h3>&ldquo;Why Choose EZON?&rdquo; Section Heading</h3>
                    <form
                      style={{ marginTop: 12 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction(() => saveSiteSection('home_cms', homeForm), 'Section heading saved.');
                      }}
                    >
                      <div className="f2">
                        <div>
                          <label htmlFor="wy-eye">Eyebrow *</label>
                          <input
                            id="wy-eye"
                            value={homeForm.whyEyebrow}
                            onChange={(e) => setHomeForm({ ...homeForm, whyEyebrow: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="wy-head">Heading *</label>
                          <input
                            id="wy-head"
                            value={homeForm.whyHeading}
                            onChange={(e) => setHomeForm({ ...homeForm, whyHeading: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="wy-lead">Lead Text *</label>
                        <input
                          id="wy-lead"
                          value={homeForm.whyLead}
                          onChange={(e) => setHomeForm({ ...homeForm, whyLead: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <button className="btn sm" type="submit" disabled={busy}>
                          Save Heading
                        </button>
                      </div>
                    </form>
                  </div>

                  <TitleDescCmsEditor
                    heading="why-ezon"
                    itemLabel="Why Choose Card"
                    items={homeForm.whyItems}
                    busy={busy}
                    onError={(text) => setStatus({ type: 'bad', text })}
                    onSaveList={(next) =>
                      runAction(
                        () => saveSiteSection('home_cms', { ...homeForm, whyItems: next }),
                        'Why Choose EZON cards updated.',
                      )
                    }
                  />
                </div>
              )}

              {homeSubTab === 'mini' && (
                <TitleDescCmsEditor
                  heading="home-mini-proc"
                  itemLabel="Working Process Card"
                  items={homeForm.miniProcessSteps}
                  busy={busy}
                  onError={(text) => setStatus({ type: 'bad', text })}
                  onSaveList={(next) =>
                    runAction(
                      () => saveSiteSection('home_cms', { ...homeForm, miniProcessSteps: next }),
                      'Home process overview updated.',
                    )
                  }
                />
              )}
            </div>
          )}

          {cmsTab === 'about' && (
            <div>
              <div className="filters" role="tablist" aria-label="About page sections" style={{ marginBottom: 22 }}>
                {(
                  [
                    ['hero', 'Hero & Pills'],
                    ['mv', 'Mission & Vision'],
                    ['values', `Core Values (${aboutCms.values.length})`],
                  ] as [AboutSubTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={aboutSubTab === key}
                    aria-pressed={aboutSubTab === key}
                    onClick={() => setAboutSubTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {aboutSubTab === 'hero' && (
                <div className="card" style={{ maxWidth: 820 }}>
                  <h3>About Us Hero &amp; Capability Pills</h3>
                  <form
                    style={{ marginTop: 14 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const nextAbout: AboutCms = {
                        ...aboutForm,
                        heroPills: splitTags(aboutPillsText),
                      };
                      void runAction(() => saveSiteSection('about_cms', nextAbout), 'About hero updated.');
                    }}
                  >
                    <div>
                      <label htmlFor="ab-head">Hero Heading *</label>
                      <input
                        id="ab-head"
                        value={aboutForm.heroHeading}
                        onChange={(e) => setAboutForm({ ...aboutForm, heroHeading: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="ab-p1">Paragraph 1 *</label>
                      <textarea
                        id="ab-p1"
                        rows={3}
                        value={aboutForm.heroParagraph1}
                        onChange={(e) => setAboutForm({ ...aboutForm, heroParagraph1: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="ab-p2">Paragraph 2 *</label>
                      <textarea
                        id="ab-p2"
                        rows={3}
                        value={aboutForm.heroParagraph2}
                        onChange={(e) => setAboutForm({ ...aboutForm, heroParagraph2: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="ab-pills">Capability Pills (comma separated)</label>
                      <input
                        id="ab-pills"
                        value={aboutPillsText}
                        onChange={(e) => setAboutPillsText(e.target.value)}
                      />
                    </div>
                    <div>
                      <button className="btn sm" type="submit" disabled={busy}>
                        {busy ? 'Saving...' : 'Save About Hero'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {aboutSubTab === 'mv' && (
                <div className="card" style={{ maxWidth: 820 }}>
                  <h3>Mission &amp; Vision</h3>
                  <form
                    style={{ marginTop: 14 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAction(() => saveSiteSection('about_cms', aboutForm), 'Mission & Vision updated.');
                    }}
                  >
                    <div className="f2">
                      <div>
                        <label htmlFor="mv-mt">Mission Heading *</label>
                        <input
                          id="mv-mt"
                          value={aboutForm.missionTitle}
                          onChange={(e) => setAboutForm({ ...aboutForm, missionTitle: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="mv-vt">Vision Heading *</label>
                        <input
                          id="mv-vt"
                          value={aboutForm.visionTitle}
                          onChange={(e) => setAboutForm({ ...aboutForm, visionTitle: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="mv-mtxt">Mission Statement *</label>
                        <textarea
                          id="mv-mtxt"
                          rows={3}
                          value={aboutForm.missionText}
                          onChange={(e) => setAboutForm({ ...aboutForm, missionText: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="mv-vtxt">Vision Statement *</label>
                        <textarea
                          id="mv-vtxt"
                          rows={3}
                          value={aboutForm.visionText}
                          onChange={(e) => setAboutForm({ ...aboutForm, visionText: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="mv-mimp">Mission Impact Line</label>
                        <input
                          id="mv-mimp"
                          value={aboutForm.missionImpact}
                          onChange={(e) => setAboutForm({ ...aboutForm, missionImpact: e.target.value })}
                        />
                      </div>
                      <div>
                        <label htmlFor="mv-vimp">Vision Impact Line</label>
                        <input
                          id="mv-vimp"
                          value={aboutForm.visionImpact}
                          onChange={(e) => setAboutForm({ ...aboutForm, visionImpact: e.target.value })}
                        />
                      </div>
                    </div>
                    <div>
                      <button className="btn sm" type="submit" disabled={busy}>
                        {busy ? 'Saving...' : 'Save Mission & Vision'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {aboutSubTab === 'values' && (
                <TitleDescCmsEditor
                  heading="about-values"
                  itemLabel="Core Value"
                  items={aboutForm.values}
                  iconOptions={VALUE_ICON_OPTIONS}
                  busy={busy}
                  onError={(text) => setStatus({ type: 'bad', text })}
                  onSaveList={(next) =>
                    runAction(
                      () =>
                        saveSiteSection('about_cms', {
                          ...aboutForm,
                          values: next.map((v) => ({
                            icon: v.icon || v.title,
                            title: v.title,
                            description: v.description,
                          })),
                        }),
                      'Core Values updated.',
                    )
                  }
                />
              )}
            </div>
          )}

          {cmsTab === 'process' && (
            <div>
              <div className="filters" role="tablist" aria-label="Process page sections" style={{ marginBottom: 22 }}>
                {(
                  [
                    ['steps', `Timeline Steps (${processCms.steps.length})`],
                    ['inputs', `Client Inputs (${processCms.clientInputs.length})`],
                    ['standards', `Quality Standards (${processCms.standards.length})`],
                    ['copy', 'Hero & Bottom CTA'],
                  ] as [ProcessSubTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={procSubTab === key}
                    aria-pressed={procSubTab === key}
                    onClick={() => setProcSubTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {procSubTab === 'steps' && (
                <div className="admin-grid">
                  <div className="card">
                    <h3>{stepEditIdx !== null ? 'Edit Timeline Step' : 'Add Timeline Step'}</h3>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (stepDraft.title.trim().length < 2 || stepDraft.description.trim().length < 4) {
                          setStatus({ type: 'bad', text: 'Enter a step title and description.' });
                          return;
                        }
                        const cleanStep: ProcessStepItem = {
                          step: stepDraft.step.trim() || String(procForm.steps.length + 1).padStart(2, '0'),
                          phase: stepDraft.phase,
                          title: stepDraft.title.trim(),
                          description: stepDraft.description.trim(),
                          deliverable: stepDraft.deliverable.trim() || 'Project Deliverable',
                        };
                        const nextSteps =
                          stepEditIdx !== null
                            ? procForm.steps.map((s, idx) => (idx === stepEditIdx ? cleanStep : s))
                            : [...procForm.steps, cleanStep];
                        void runAction(async () => {
                          await saveSiteSection('process_cms', { ...procForm, steps: nextSteps });
                          setStepEditIdx(null);
                          setStepDraft(emptyStep(nextSteps.length + 1));
                        }, stepEditIdx !== null ? 'Process step updated.' : 'Process step added.');
                      }}
                    >
                      <div className="f2">
                        <div>
                          <label htmlFor="ps-num">Step Number *</label>
                          <input
                            id="ps-num"
                            value={stepDraft.step}
                            onChange={(e) => setStepDraft({ ...stepDraft, step: e.target.value })}
                            placeholder="01"
                            required
                          />
                        </div>
                        <div>
                          <label htmlFor="ps-phase">Phase *</label>
                          <select
                            id="ps-phase"
                            value={stepDraft.phase}
                            onChange={(e) => setStepDraft({ ...stepDraft, phase: e.target.value as ProcessStepItem['phase'] })}
                          >
                            {PROCESS_PHASE_OPTIONS.map((ph) => (
                              <option key={ph} value={ph}>{ph}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label htmlFor="ps-title">Step Title *</label>
                        <input
                          id="ps-title"
                          value={stepDraft.title}
                          onChange={(e) => setStepDraft({ ...stepDraft, title: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="ps-deliv">What You Receive Pill *</label>
                        <input
                          id="ps-deliv"
                          value={stepDraft.deliverable}
                          onChange={(e) => setStepDraft({ ...stepDraft, deliverable: e.target.value })}
                          placeholder="Discovery Notes"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="ps-desc">Step Description *</label>
                        <textarea
                          id="ps-desc"
                          rows={3}
                          value={stepDraft.description}
                          onChange={(e) => setStepDraft({ ...stepDraft, description: e.target.value })}
                          required
                        />
                      </div>
                      <div className="row">
                        <button className="btn sm" type="submit" disabled={busy}>
                          {busy ? 'Saving...' : stepEditIdx !== null ? 'Update Step' : 'Add Step'}
                        </button>
                        {stepEditIdx !== null && (
                          <button
                            type="button"
                            className="btn o sm"
                            onClick={() => {
                              setStepEditIdx(null);
                              setStepDraft(emptyStep(procForm.steps.length + 1));
                            }}
                          >
                            Cancel Edit
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  <div className="g">
                    {procForm.steps.map((st, idx) => (
                      <div key={`${st.step}-${idx}`} className="card admin-item">
                        <div className="admin-item-head">
                          <div>
                            <div className="pills" style={{ marginBottom: 6 }}>
                              <span className="pill">Step {st.step}</span>
                              <span className="pill">{st.phase}</span>
                              <span className="pill pill-ind">{st.deliverable}</span>
                            </div>
                            <h3>{st.title}</h3>
                          </div>
                          <div className="row">
                            <button
                              type="button"
                              className="btn o sm"
                              onClick={() => {
                                setStepEditIdx(idx);
                                setStepConfirmIdx(null);
                                setStepDraft(st);
                              }}
                            >
                              Edit
                            </button>
                            {procForm.steps.length > 1 &&
                              (stepConfirmIdx === idx ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn sm admin-danger"
                                    disabled={busy}
                                    onClick={() => {
                                      const next = procForm.steps.filter((_, i) => i !== idx);
                                      void runAction(async () => {
                                        await saveSiteSection('process_cms', { ...procForm, steps: next });
                                        setStepConfirmIdx(null);
                                        if (stepEditIdx === idx) {
                                          setStepEditIdx(null);
                                          setStepDraft(emptyStep(next.length + 1));
                                        }
                                      }, 'Process step deleted.');
                                    }}
                                  >
                                    Confirm Delete
                                  </button>
                                  <button type="button" className="btn o sm" onClick={() => setStepConfirmIdx(null)}>
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button type="button" className="btn o sm" onClick={() => setStepConfirmIdx(idx)}>
                                  Delete
                                </button>
                              ))}
                          </div>
                        </div>
                        <p style={{ fontSize: '.9rem' }}>{st.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {procSubTab === 'inputs' && (
                <TitleDescCmsEditor
                  heading="proc-inputs"
                  itemLabel="Client Readiness Item"
                  items={procForm.clientInputs}
                  iconOptions={PROCESS_ICON_OPTIONS}
                  busy={busy}
                  onError={(text) => setStatus({ type: 'bad', text })}
                  onSaveList={(next) =>
                    runAction(
                      () =>
                        saveSiteSection('process_cms', {
                          ...procForm,
                          clientInputs: next.map((x) => ({
                            icon: (x.icon as ProcessStandardItem['icon']) || 'assets',
                            title: x.title,
                            description: x.description,
                          })),
                        }),
                      'Client inputs updated.',
                    )
                  }
                />
              )}

              {procSubTab === 'standards' && (
                <TitleDescCmsEditor
                  heading="proc-standards"
                  itemLabel="Quality Standard"
                  items={procForm.standards}
                  iconOptions={PROCESS_ICON_OPTIONS}
                  busy={busy}
                  onError={(text) => setStatus({ type: 'bad', text })}
                  onSaveList={(next) =>
                    runAction(
                      () =>
                        saveSiteSection('process_cms', {
                          ...procForm,
                          standards: next.map((x) => ({
                            icon: (x.icon as ProcessStandardItem['icon']) || 'scope',
                            title: x.title,
                            description: x.description,
                          })),
                        }),
                      'Quality standards updated.',
                    )
                  }
                />
              )}

              {procSubTab === 'copy' && (
                <div className="card" style={{ maxWidth: 820 }}>
                  <h3>Our Process Hero, Section Copy &amp; Bottom CTA</h3>
                  <form
                    style={{ marginTop: 14 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAction(() => saveSiteSection('process_cms', procForm), 'Process page copy saved.');
                    }}
                  >
                    <div className="f2">
                      <div>
                        <label htmlFor="pc-eye">Hero Eyebrow *</label>
                        <input
                          id="pc-eye"
                          value={procForm.heroEyebrow}
                          onChange={(e) => setProcForm({ ...procForm, heroEyebrow: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="pc-head">Hero Heading *</label>
                        <input
                          id="pc-head"
                          value={procForm.heroHeading}
                          onChange={(e) => setProcForm({ ...procForm, heroHeading: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="pc-lead">Hero Subtitle *</label>
                      <input
                        id="pc-lead"
                        value={procForm.heroLead}
                        onChange={(e) => setProcForm({ ...procForm, heroLead: e.target.value })}
                        required
                      />
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="pc-whead">Workflow Heading *</label>
                        <input
                          id="pc-whead"
                          value={procForm.workflowHeading}
                          onChange={(e) => setProcForm({ ...procForm, workflowHeading: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="pc-ctah">Bottom CTA Heading *</label>
                        <input
                          id="pc-ctah"
                          value={procForm.ctaHeading}
                          onChange={(e) => setProcForm({ ...procForm, ctaHeading: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="pc-ctat">Bottom CTA Subtitle *</label>
                        <input
                          id="pc-ctat"
                          value={procForm.ctaText}
                          onChange={(e) => setProcForm({ ...procForm, ctaText: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="pc-ctab">Bottom CTA Button Label *</label>
                        <input
                          id="pc-ctab"
                          value={procForm.ctaButtonLabel}
                          onChange={(e) => setProcForm({ ...procForm, ctaButtonLabel: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <button className="btn sm" type="submit" disabled={busy}>
                        {busy ? 'Saving...' : 'Save Process Page Copy'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {cmsTab === 'contact' && (
            <div>
              <div className="filters" role="tablist" aria-label="Contact sections" style={{ marginBottom: 22 }}>
                {(
                  [
                    ['details', 'Company Contact Details'],
                    ['next', `What Happens Next (${contactCms.nextSteps.length})`],
                    ['faq', `Contact FAQ (${contactCms.faq.length})`],
                  ] as [ContactSubTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={contactSubTab === key}
                    aria-pressed={contactSubTab === key}
                    onClick={() => setContactSubTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {contactSubTab === 'details' && (
                <div className="card" style={{ maxWidth: 740 }}>
                  <h3>Company Contact Details</h3>
                  <form
                    style={{ marginTop: 14 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (
                        !sanitizeExternalUrl(contactForm.telegramUrl) ||
                        !sanitizeExternalUrl(contactForm.tiktokUrl)
                      ) {
                        setStatus({ type: 'bad', text: 'Telegram and TikTok URLs must begin with https://' });
                        return;
                      }
                      void runAction(() => saveContactSettings(contactForm), 'Contact settings updated.');
                    }}
                  >
                    <div className="f2">
                      <div>
                        <label htmlFor="c-email">Official Email *</label>
                        <input
                          id="c-email"
                          type="email"
                          value={contactForm.companyEmail}
                          onChange={(e) => setContactForm({ ...contactForm, companyEmail: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="c-phone">Phone *</label>
                        <input
                          id="c-phone"
                          value={contactForm.phone}
                          onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="c-loc">Location *</label>
                        <input
                          id="c-loc"
                          value={contactForm.location}
                          onChange={(e) => setContactForm({ ...contactForm, location: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="c-hrs">Working Hours *</label>
                        <input
                          id="c-hrs"
                          value={contactForm.workingHours}
                          onChange={(e) => setContactForm({ ...contactForm, workingHours: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="c-tgurl">Telegram URL *</label>
                        <input
                          id="c-tgurl"
                          value={contactForm.telegramUrl}
                          onChange={(e) => setContactForm({ ...contactForm, telegramUrl: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="c-tgh">Telegram Label</label>
                        <input
                          id="c-tgh"
                          value={contactForm.telegramHandle}
                          onChange={(e) => setContactForm({ ...contactForm, telegramHandle: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="f2">
                      <div>
                        <label htmlFor="c-tturl">TikTok URL *</label>
                        <input
                          id="c-tturl"
                          value={contactForm.tiktokUrl}
                          onChange={(e) => setContactForm({ ...contactForm, tiktokUrl: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="c-tth">TikTok Label</label>
                        <input
                          id="c-tth"
                          value={contactForm.tiktokHandle}
                          onChange={(e) => setContactForm({ ...contactForm, tiktokHandle: e.target.value })}
                        />
                      </div>
                    </div>
                    <div>
                      <button className="btn sm" type="submit" disabled={busy}>
                        {busy ? 'Saving...' : 'Save Contact Details'}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {contactSubTab === 'next' && (
                <TitleDescCmsEditor
                  heading="contact-next"
                  itemLabel="Next Step"
                  items={contactCmsForm.nextSteps}
                  busy={busy}
                  onError={(text) => setStatus({ type: 'bad', text })}
                  onSaveList={(next) =>
                    runAction(
                      () => saveSiteSection('contact_cms', { ...contactCmsForm, nextSteps: next }),
                      'Contact next steps updated.',
                    )
                  }
                />
              )}

              {contactSubTab === 'faq' && (
                <TitleDescCmsEditor
                  heading="contact-faq"
                  itemLabel="Contact FAQ"
                  titleLabel="Question *"
                  descLabel="Answer *"
                  items={contactCmsForm.faq.map((q) => ({ title: q.question, description: q.answer }))}
                  busy={busy}
                  onError={(text) => setStatus({ type: 'bad', text })}
                  onSaveList={(next) =>
                    runAction(
                      () =>
                        saveSiteSection('contact_cms', {
                          ...contactCmsForm,
                          faq: next.map((x) => ({ question: x.title, answer: x.description })),
                        }),
                      'Contact FAQ updated.',
                    )
                  }
                />
              )}
            </div>
          )}
            </>
          )}
        </div>
      </div>

      {drawerOpen && (
        <div
          className="notif-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Admin Notifications Drawer"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <aside className="notif-drawer">
            <div className="notif-drawer-head">
              <div>
                <h3>Notifications ({bellUnreadCount} unread)</h3>
                <p>
                  {adminUser.isSuperadmin
                    ? 'All client requests, assignments & task alerts'
                    : 'Requests & tasks assigned to you'}
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                aria-label="Close notifications drawer"
                onClick={() => setDrawerOpen(false)}
              >
                &times;
              </button>
            </div>

            <div className="notif-drawer-tools">
              <div className="filters" role="tablist" aria-label="Filter notifications drawer" style={{ marginBottom: 0 }}>
                {(
                  [
                    ['all', 'All'],
                    ['unread', `Unread (${bellUnreadCount})`],
                    ['requests', 'Requests'],
                    ['tasks', 'Tasks'],
                  ] as [DrawerTab, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === key}
                    aria-pressed={drawerTab === key}
                    onClick={() => setDrawerTab(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {bellUnreadCount > 0 && (
                <button
                  type="button"
                  className="btn o sm"
                  onClick={() => void markAllNotificationsRead(adminUser).then(refreshRequests)}
                >
                  Mark all as read
                </button>
              )}
            </div>

            {drawerNotifications.length === 0 ? (
              <p className="admin-bell-empty">
                No notifications in this view.
              </p>
            ) : (
              <ul className="notif-drawer-list">
                {drawerNotifications.map((n) => {
                  const meta = notificationTypeMeta(n.notificationType);
                  const rec = findAdminEntry(n.recipientAdmin, requestsBundle.directory);
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        className={n.isRead ? 'admin-bell-item' : 'admin-bell-item is-unread'}
                        onClick={() => void handleOpenNotification(n)}
                      >
                        <div className="admin-bell-item-top">
                          <span className={meta.className}>{meta.label}</span>
                          {adminUser.isSuperadmin && (
                            <span className="pill req-admin-pill" style={{ margin: 0, fontSize: '.68rem' }}>
                              {rec.name}
                            </span>
                          )}
                          {!n.isRead && <span className="req-unread-dot" />}
                        </div>
                        <strong>{n.title}</strong>
                        <span className="admin-bell-item-prev">{n.preview}</span>
                        <span className="admin-bell-item-time">{formatRequestTimestamp(n.createdAt)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="notif-drawer-foot">
              <button
                type="button"
                className="svc-scope-link"
                onClick={() => {
                  setDrawerOpen(false);
                  navigateSection('inbox');
                }}
              >
                Open Inbox &amp; Activity Log &rarr;
              </button>
              <button
                type="button"
                className="svc-scope-link"
                onClick={() => {
                  setDrawerOpen(false);
                  navigateSection('tasks');
                }}
              >
                Open Tasks &rarr;
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
