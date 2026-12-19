import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_ABOUT_CMS,
  DEFAULT_ADMIN_DIRECTORY,
  DEFAULT_CONTACT,
  DEFAULT_CONTACT_CMS,
  DEFAULT_HOME_CMS,
  DEFAULT_PROCESS_CMS,
  ENGAGEMENT_MODELS,
  IN,
  PR,
  SERVICE_BUNDLES,
  SERVICES_FAQ,
  SV,
  TEAM,
  type AboutCms,
  type AdminDirectoryEntry,
  type AdminKey,
  type AdminNotificationRecord,
  type AdminRole,
  type AdminTaskRecord,
  type ContactCms,
  type ContactSettings,
  type EngagementModel,
  type FaqItem,
  type HomeCms,
  type InsightItem,
  type MessageOption,
  type NotificationKind,
  type ProcessCms,
  type ProcessStandardItem,
  type ProcessStepItem,
  type ProjectIconKind,
  type ProjectItem,
  type RequestStatus,
  type ServiceBundle,
  type ServiceItem,
  type ServiceRequestRecord,
  type SuperadminAlertMode,
  type TaskPriority,
  type TaskStatus,
  type TeamMember,
  type TitleDescItem,
} from '../data/siteData';
import { findAdminEntry, routeServiceRequest, type RoutingDecision } from './requestRouting';

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || '';

const VALID_ICONS = new Set<ProjectIconKind>([
  'store',
  'campaign',
  'video',
  'photo',
  'social',
  'web',
]);

function isValidSupabaseEndpoint(urlStr: string): boolean {
  if (!urlStr) return false;
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol === 'https:') return true;
    return parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  } catch {
    return false;
  }
}

/** Reject dangerous schemes (javascript:, data:, etc.) and path traversal on media paths. */
export function sanitizeMediaUrl(value?: string | null): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.includes('..')) {
    return raw;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

/** Allow only safe http(s) URLs for external links (Telegram/TikTok). */
export function sanitizeExternalUrl(value?: string | null): string {
  const raw = (value || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export const isSupabaseConfigured = isValidSupabaseEndpoint(rawUrl) && rawAnonKey.length > 20;

// In-memory auth storage avoids writing tokens to localStorage/sessionStorage (XSS exposure mitigation).
// TODO(security): For multi-tab persistent sessions in production without browser-readable storage,
// front Supabase Auth with a backend/Edge BFF setting HttpOnly, Secure, SameSite cookies.
const memoryStore = new Map<string, string>();
const inMemoryStorage = {
  getItem: (key: string) => memoryStore.get(key) ?? null,
  setItem: (key: string, value: string) => {
    memoryStore.set(key, value);
  },
  removeItem: (key: string) => {
    memoryStore.delete(key);
  },
};

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        storage: inMemoryStorage,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export type SiteContentKey = 'home_cms' | 'about_cms' | 'process_cms' | 'contact_cms';

export interface SiteContentBundle {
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
}

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

async function hasValidImageMagicBytes(file: File): Promise<boolean> {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === 'image/jpeg') {
    return header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  }
  if (file.type === 'image/png') {
    return (
      header.length >= 8 &&
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47
    );
  }
  if (file.type === 'image/webp') {
    return (
      header.length >= 12 &&
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46 &&
      header[8] === 0x57 &&
      header[9] === 0x45 &&
      header[10] === 0x42 &&
      header[11] === 0x50
    );
  }
  return false;
}

/** Validate and upload an image into the public `ezone-media` bucket using a non-guessable UUID path. */
export async function uploadAdminMedia(
  file: File,
  folder: 'projects' | 'services' | 'team' | 'insights' | 'site',
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  const ext = MIME_EXT[file.type];
  if (!ext) {
    throw new Error('Only JPG, PNG, and WEBP image files are permitted.');
  }
  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be 5 MB or smaller.');
  }
  if (!(await hasValidImageMagicBytes(file))) {
    throw new Error('The selected file does not match a valid image signature.');
  }

  const key = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('ezone-media').upload(key, file, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) {
    throw new Error('Upload failed. Ensure the ezone-media storage bucket and admin policies are active.');
  }
  const { data } = supabase.storage.from('ezone-media').getPublicUrl(key);
  return sanitizeMediaUrl(data.publicUrl);
}

function mapProjectRow(row: Record<string, unknown>): ProjectItem {
  const rawIcon = String(row.icon || 'web') as ProjectIconKind;
  return {
    id: row.id ? String(row.id) : undefined,
    category: String(row.category || 'Web'),
    icon: VALID_ICONS.has(rawIcon) ? rawIcon : 'web',
    title: String(row.title || ''),
    description: String(row.description || ''),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    service: String(row.service || 'Web Development & E-commerce'),
    highlights: Array.isArray(row.highlights) ? row.highlights.map(String) : [],
    imageUrl: sanitizeMediaUrl(row.image_url ? String(row.image_url) : ''),
    industry: row.industry ? String(row.industry) : undefined,
    liveUrl: sanitizeExternalUrl(row.live_url ? String(row.live_url) : ''),
    caseStudyUrl: sanitizeExternalUrl(row.case_study_url ? String(row.case_study_url) : ''),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    featured: Boolean(row.is_featured),
    displayOrder: typeof row.display_order === 'number' ? row.display_order : 0,
  };
}

function mapServiceRow(row: Record<string, unknown>): ServiceItem {
  const rawOpts = Array.isArray(row.message_options) ? row.message_options : [];
  const messageOptions: MessageOption[] = rawOpts
    .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === 'object'))
    .map((o) => ({
      label: String(o.label || ''),
      text: String(o.text || ''),
    }))
    .filter((o) => o.label && o.text);

  return {
    id: row.id ? String(row.id) : undefined,
    icon: String(row.icon || '✨'),
    title: String(row.title || ''),
    summary: String(row.summary || ''),
    benefits: Array.isArray(row.benefits) ? row.benefits.map(String) : [],
    offerings: Array.isArray(row.offerings) ? row.offerings.map(String) : [],
    defaultMessage: String(row.default_message || ''),
    messageOptions,
    image: sanitizeMediaUrl(row.image_url ? String(row.image_url) : ''),
    idealFor: row.ideal_for ? String(row.ideal_for) : undefined,
    scopeDeliverables: Array.isArray(row.scope_deliverables) ? row.scope_deliverables.map(String) : undefined,
    timeline: row.typical_timeline ? String(row.typical_timeline) : undefined,
    displayOrder: typeof row.display_order === 'number' ? row.display_order : 0,
  };
}

function mapBundleRow(row: Record<string, unknown>): ServiceBundle {
  return {
    id: row.id ? String(row.id) : undefined,
    title: String(row.title || ''),
    description: String(row.description || ''),
    included: Array.isArray(row.included) ? row.included.map(String) : [],
    displayOrder: typeof row.display_order === 'number' ? row.display_order : 0,
  };
}

function mapEngagementRow(row: Record<string, unknown>): EngagementModel {
  const icon = String(row.icon || 'project');
  return {
    id: row.id ? String(row.id) : undefined,
    icon: icon === 'retainer' || icon === 'custom' ? icon : 'project',
    title: String(row.title || ''),
    description: String(row.description || ''),
    points: Array.isArray(row.points) ? row.points.map(String) : [],
    displayOrder: typeof row.display_order === 'number' ? row.display_order : 0,
  };
}

function mapFaqRow(row: Record<string, unknown>): FaqItem {
  return {
    id: row.id ? String(row.id) : undefined,
    question: String(row.question || ''),
    answer: String(row.answer || ''),
    displayOrder: typeof row.display_order === 'number' ? row.display_order : 0,
  };
}

function mapInsightRow(row: Record<string, unknown>): InsightItem {
  return {
    id: row.id ? String(row.id) : undefined,
    category: String(row.category || 'Business'),
    title: String(row.title || ''),
    description: String(row.description || ''),
    body: row.body ? String(row.body) : undefined,
    imageUrl: sanitizeMediaUrl(row.image_url ? String(row.image_url) : ''),
    tags: Array.isArray(row.tags) ? row.tags.map(String).filter(Boolean) : undefined,
    publishedAt: row.published_at ? String(row.published_at) : undefined,
    readTime: row.read_time ? String(row.read_time) : undefined,
    featured: Boolean(row.is_featured),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    displayOrder: typeof row.display_order === 'number' ? row.display_order : 0,
  };
}

function mapTeamRow(row: Record<string, unknown>): TeamMember {
  return {
    id: row.id ? String(row.id) : undefined,
    name: String(row.name || ''),
    role: String(row.role || ''),
    specialty: String(row.specialty || ''),
    email: row.email ? String(row.email) : undefined,
    tg: row.telegram ? String(row.telegram) : undefined,
    photo: sanitizeMediaUrl(row.photo_url ? String(row.photo_url) : ''),
    bio: String(row.bio || ''),
    displayOrder: typeof row.display_order === 'number' ? row.display_order : 0,
  };
}

function mapContactRow(row: Record<string, unknown>): ContactSettings {
  const rawHours = String(row.working_hours || '').trim();
  const workingHours =
    !rawHours || rawHours.toLowerCase() === 'mon to mon 24/7'
      ? DEFAULT_CONTACT.workingHours
      : rawHours;

  const rawTgUrl = sanitizeExternalUrl(String(row.telegram_url || ''));
  const telegramUrl =
    !rawTgUrl || rawTgUrl === 'https://t.me/+DZ42H89JLrNkMzdk'
      ? DEFAULT_CONTACT.telegramUrl
      : rawTgUrl;

  const rawTtUrl = sanitizeExternalUrl(String(row.tiktok_url || ''));
  const tiktokUrl =
    !rawTtUrl || rawTtUrl === 'https://www.tiktok.com/@ezon.digital.solutions'
      ? DEFAULT_CONTACT.tiktokUrl
      : rawTtUrl;

  const rawTtHandle = String(row.tiktok_handle || '').trim();
  const tiktokHandle =
    !rawTtHandle || rawTtHandle === '@ezon.digital.solutions'
      ? DEFAULT_CONTACT.tiktokHandle
      : rawTtHandle;

  return {
    id: row.id ? String(row.id) : undefined,
    companyEmail: String(row.company_email || DEFAULT_CONTACT.companyEmail),
    phone: String(row.phone || DEFAULT_CONTACT.phone),
    location: String(row.location || DEFAULT_CONTACT.location),
    workingHours,
    telegramUrl,
    telegramHandle: String(row.telegram_handle || DEFAULT_CONTACT.telegramHandle),
    tiktokUrl,
    tiktokHandle,
  };
}

function strVal(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.trim() ? v.trim() : fallback;
}

function strArray(v: unknown, fallback: string[]): string[] {
  if (!Array.isArray(v)) return fallback;
  const list = v.map((item) => String(item || '').trim()).filter(Boolean);
  return list.length > 0 ? list : fallback;
}

function titleDescArray(v: unknown, fallback: TitleDescItem[]): TitleDescItem[] {
  if (!Array.isArray(v)) return fallback;
  const list = v
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      title: String(item.title || '').trim(),
      description: String(item.description || '').trim(),
    }))
    .filter((item) => item.title && item.description);
  return list.length > 0 ? list : fallback;
}

function parseHomeCms(raw?: Record<string, unknown>): HomeCms {
  if (!raw) return DEFAULT_HOME_CMS;
  return {
    heroHeadline: strVal(raw.heroHeadline, DEFAULT_HOME_CMS.heroHeadline),
    heroTagline: strVal(raw.heroTagline, DEFAULT_HOME_CMS.heroTagline),
    heroDescription: strVal(raw.heroDescription, DEFAULT_HOME_CMS.heroDescription),
    heroImageUrl: sanitizeMediaUrl(typeof raw.heroImageUrl === 'string' ? raw.heroImageUrl : '') || DEFAULT_HOME_CMS.heroImageUrl,
    heroPrimaryCta: strVal(raw.heroPrimaryCta, DEFAULT_HOME_CMS.heroPrimaryCta),
    heroSecondaryCta: strVal(raw.heroSecondaryCta, DEFAULT_HOME_CMS.heroSecondaryCta),
    aboutEyebrow: strVal(raw.aboutEyebrow, DEFAULT_HOME_CMS.aboutEyebrow),
    aboutHeading: strVal(raw.aboutHeading, DEFAULT_HOME_CMS.aboutHeading),
    aboutTagline: strVal(raw.aboutTagline, DEFAULT_HOME_CMS.aboutTagline),
    aboutParagraph1: strVal(raw.aboutParagraph1, DEFAULT_HOME_CMS.aboutParagraph1),
    aboutParagraph2: strVal(raw.aboutParagraph2, DEFAULT_HOME_CMS.aboutParagraph2),
    aboutButtonLabel: strVal(raw.aboutButtonLabel, DEFAULT_HOME_CMS.aboutButtonLabel),
    panelKicker: strVal(raw.panelKicker, DEFAULT_HOME_CMS.panelKicker),
    panelHeading: strVal(raw.panelHeading, DEFAULT_HOME_CMS.panelHeading),
    panelHighlights: titleDescArray(raw.panelHighlights, DEFAULT_HOME_CMS.panelHighlights),
    panelTags: strArray(raw.panelTags, DEFAULT_HOME_CMS.panelTags),
    whyEyebrow: strVal(raw.whyEyebrow, DEFAULT_HOME_CMS.whyEyebrow),
    whyHeading: strVal(raw.whyHeading, DEFAULT_HOME_CMS.whyHeading),
    whyLead: strVal(raw.whyLead, DEFAULT_HOME_CMS.whyLead),
    whyItems: titleDescArray(raw.whyItems, DEFAULT_HOME_CMS.whyItems),
    miniProcessEyebrow: strVal(raw.miniProcessEyebrow, DEFAULT_HOME_CMS.miniProcessEyebrow),
    miniProcessHeading: strVal(raw.miniProcessHeading, DEFAULT_HOME_CMS.miniProcessHeading),
    miniProcessLead: strVal(raw.miniProcessLead, DEFAULT_HOME_CMS.miniProcessLead),
    miniProcessSteps: titleDescArray(raw.miniProcessSteps, DEFAULT_HOME_CMS.miniProcessSteps),
    ctaHeading: strVal(raw.ctaHeading, DEFAULT_HOME_CMS.ctaHeading),
    ctaText: strVal(raw.ctaText, DEFAULT_HOME_CMS.ctaText),
    ctaButtonLabel: strVal(raw.ctaButtonLabel, DEFAULT_HOME_CMS.ctaButtonLabel),
  };
}

function parseAboutCms(raw?: Record<string, unknown>): AboutCms {
  if (!raw) return DEFAULT_ABOUT_CMS;
  const values = Array.isArray(raw.values)
    ? raw.values
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          icon: strVal(item.icon, strVal(item.title, 'Integrity')),
          title: String(item.title || '').trim(),
          description: String(item.description || '').trim(),
        }))
        .filter((item) => item.title && item.description)
    : [];

  return {
    heroHeading: strVal(raw.heroHeading, DEFAULT_ABOUT_CMS.heroHeading),
    heroParagraph1: strVal(raw.heroParagraph1, DEFAULT_ABOUT_CMS.heroParagraph1),
    heroParagraph2: strVal(raw.heroParagraph2, DEFAULT_ABOUT_CMS.heroParagraph2),
    heroPills: strArray(raw.heroPills, DEFAULT_ABOUT_CMS.heroPills),
    missionTitle: strVal(raw.missionTitle, DEFAULT_ABOUT_CMS.missionTitle),
    missionText: strVal(raw.missionText, DEFAULT_ABOUT_CMS.missionText),
    missionImpact: strVal(raw.missionImpact, DEFAULT_ABOUT_CMS.missionImpact),
    visionTitle: strVal(raw.visionTitle, DEFAULT_ABOUT_CMS.visionTitle),
    visionText: strVal(raw.visionText, DEFAULT_ABOUT_CMS.visionText),
    visionImpact: strVal(raw.visionImpact, DEFAULT_ABOUT_CMS.visionImpact),
    valuesEyebrow: strVal(raw.valuesEyebrow, DEFAULT_ABOUT_CMS.valuesEyebrow),
    valuesHeading: strVal(raw.valuesHeading, DEFAULT_ABOUT_CMS.valuesHeading),
    values: values.length > 0 ? values : DEFAULT_ABOUT_CMS.values,
  };
}

const VALID_PHASES = new Set<ProcessStepItem['phase']>(['Discover', 'Plan', 'Build', 'Launch & Care']);
const VALID_STD_ICONS = new Set<ProcessStandardItem['icon']>(['assets', 'decision', 'feedback', 'goals', 'scope', 'reviews', 'support']);

function parseProcessStandards(v: unknown, fallback: ProcessStandardItem[]): ProcessStandardItem[] {
  if (!Array.isArray(v)) return fallback;
  const list = v
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const icon = String(item.icon || 'goals') as ProcessStandardItem['icon'];
      return {
        icon: VALID_STD_ICONS.has(icon) ? icon : fallback[0]?.icon ?? 'goals',
        title: String(item.title || '').trim(),
        description: String(item.description || '').trim(),
      };
    })
    .filter((item) => item.title && item.description);
  return list.length > 0 ? list : fallback;
}

function parseProcessCms(raw?: Record<string, unknown>): ProcessCms {
  if (!raw) return DEFAULT_PROCESS_CMS;
  const rawSteps = Array.isArray(raw.steps)
    ? raw.steps
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item, idx) => {
          const phase = String(item.phase || 'Build') as ProcessStepItem['phase'];
          return {
            step: strVal(item.step, String(idx + 1).padStart(2, '0')),
            phase: VALID_PHASES.has(phase) ? phase : 'Build',
            title: String(item.title || '').trim(),
            description: String(item.description || '').trim(),
            deliverable: strVal(item.deliverable, 'Project Deliverable'),
          };
        })
        .filter((item) => item.title && item.description)
    : [];

  return {
    heroEyebrow: strVal(raw.heroEyebrow, DEFAULT_PROCESS_CMS.heroEyebrow),
    heroHeading: strVal(raw.heroHeading, DEFAULT_PROCESS_CMS.heroHeading),
    heroLead: strVal(raw.heroLead, DEFAULT_PROCESS_CMS.heroLead),
    workflowEyebrow: strVal(raw.workflowEyebrow, DEFAULT_PROCESS_CMS.workflowEyebrow),
    workflowHeading: strVal(raw.workflowHeading, DEFAULT_PROCESS_CMS.workflowHeading),
    workflowLead: strVal(raw.workflowLead, DEFAULT_PROCESS_CMS.workflowLead),
    steps: rawSteps.length > 0 ? rawSteps : DEFAULT_PROCESS_CMS.steps,
    clientInputsEyebrow: strVal(raw.clientInputsEyebrow, DEFAULT_PROCESS_CMS.clientInputsEyebrow),
    clientInputsHeading: strVal(raw.clientInputsHeading, DEFAULT_PROCESS_CMS.clientInputsHeading),
    clientInputsLead: strVal(raw.clientInputsLead, DEFAULT_PROCESS_CMS.clientInputsLead),
    clientInputs: parseProcessStandards(raw.clientInputs, DEFAULT_PROCESS_CMS.clientInputs),
    standardsEyebrow: strVal(raw.standardsEyebrow, DEFAULT_PROCESS_CMS.standardsEyebrow),
    standardsHeading: strVal(raw.standardsHeading, DEFAULT_PROCESS_CMS.standardsHeading),
    standardsLead: strVal(raw.standardsLead, DEFAULT_PROCESS_CMS.standardsLead),
    standards: parseProcessStandards(raw.standards, DEFAULT_PROCESS_CMS.standards),
    ctaHeading: strVal(raw.ctaHeading, DEFAULT_PROCESS_CMS.ctaHeading),
    ctaText: strVal(raw.ctaText, DEFAULT_PROCESS_CMS.ctaText),
    ctaButtonLabel: strVal(raw.ctaButtonLabel, DEFAULT_PROCESS_CMS.ctaButtonLabel),
  };
}

function parseContactCms(raw?: Record<string, unknown>): ContactCms {
  if (!raw) return DEFAULT_CONTACT_CMS;
  const faq = Array.isArray(raw.faq)
    ? raw.faq
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          question: String(item.question || '').trim(),
          answer: String(item.answer || '').trim(),
        }))
        .filter((item) => item.question && item.answer)
    : [];

  return {
    nextHeading: strVal(raw.nextHeading, DEFAULT_CONTACT_CMS.nextHeading),
    nextSteps: titleDescArray(raw.nextSteps, DEFAULT_CONTACT_CMS.nextSteps),
    faqEyebrow: strVal(raw.faqEyebrow, DEFAULT_CONTACT_CMS.faqEyebrow),
    faqHeading: strVal(raw.faqHeading, DEFAULT_CONTACT_CMS.faqHeading),
    faqLead: strVal(raw.faqLead, DEFAULT_CONTACT_CMS.faqLead),
    faq: faq.length > 0 ? faq : DEFAULT_CONTACT_CMS.faq,
  };
}

/** Load public site data from Supabase if configured and populated; fallback to bundled defaults safely. */
export async function fetchSiteContent(): Promise<SiteContentBundle> {
  const fallback: SiteContentBundle = {
    projects: PR,
    services: SV,
    bundles: SERVICE_BUNDLES,
    engagementModels: ENGAGEMENT_MODELS,
    servicesFaq: SERVICES_FAQ,
    insights: IN,
    team: TEAM,
    contact: DEFAULT_CONTACT,
    homeCms: DEFAULT_HOME_CMS,
    aboutCms: DEFAULT_ABOUT_CMS,
    processCms: DEFAULT_PROCESS_CMS,
    contactCms: DEFAULT_CONTACT_CMS,
    siteContentReady: false,
    fromBackend: false,
  };

  if (!supabase) return fallback;

  try {
    const [projRes, svcRes, bundleRes, modelRes, faqRes, insRes, teamRes, cfgRes, contentRes] = await Promise.all([
      supabase.from('projects').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
      supabase.from('services').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      supabase.from('service_bundles').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      supabase.from('engagement_models').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      supabase.from('services_faq').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      supabase.from('insights').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
      supabase.from('team_members').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      supabase.from('site_settings').select('*').limit(1).maybeSingle(),
      supabase.from('site_content').select('key, data'),
    ]);

    const contentMap: Record<string, Record<string, unknown>> = {};
    if (!contentRes.error && Array.isArray(contentRes.data)) {
      contentRes.data.forEach((row) => {
        if (row && typeof row.key === 'string' && row.data && typeof row.data === 'object') {
          contentMap[row.key] = row.data as Record<string, unknown>;
        }
      });
    }

    return {
      projects: !projRes.error && projRes.data && projRes.data.length > 0 ? projRes.data.map(mapProjectRow) : PR,
      services: !svcRes.error && svcRes.data && svcRes.data.length > 0 ? svcRes.data.map(mapServiceRow) : SV,
      bundles: !bundleRes.error && bundleRes.data && bundleRes.data.length > 0 ? bundleRes.data.map(mapBundleRow) : SERVICE_BUNDLES,
      engagementModels: !modelRes.error && modelRes.data && modelRes.data.length > 0 ? modelRes.data.map(mapEngagementRow) : ENGAGEMENT_MODELS,
      servicesFaq: !faqRes.error && faqRes.data && faqRes.data.length > 0 ? faqRes.data.map(mapFaqRow) : SERVICES_FAQ,
      insights: !insRes.error && insRes.data && insRes.data.length > 0 ? insRes.data.map(mapInsightRow) : IN,
      team: !teamRes.error && teamRes.data && teamRes.data.length > 0 ? teamRes.data.map(mapTeamRow) : TEAM,
      contact: !cfgRes.error && cfgRes.data ? mapContactRow(cfgRes.data) : DEFAULT_CONTACT,
      homeCms: parseHomeCms(contentMap.home_cms),
      aboutCms: parseAboutCms(contentMap.about_cms),
      processCms: parseProcessCms(contentMap.process_cms),
      contactCms: parseContactCms(contentMap.contact_cms),
      siteContentReady: !contentRes.error,
      fromBackend:
        !projRes.error || !svcRes.error || !insRes.error || !teamRes.error || !cfgRes.error,
    };
  } catch {
    return fallback;
  }
}

export interface AdminAuthUser {
  userId: string;
  email: string;
  adminKey: AdminKey;
  name: string;
  roleTitle: string;
  adminRole: AdminRole;
  telegram?: string;
  isSuperadmin: boolean;
}

function resolveAdminProfile(
  userId: string,
  rawEmail: string,
  row?: Record<string, unknown> | null,
  dirRows?: AdminDirectoryEntry[],
): AdminAuthUser {
  const email = String(row?.email || rawEmail || '').trim().toLowerCase();
  const dirList = dirRows && dirRows.length > 0 ? dirRows : DEFAULT_ADMIN_DIRECTORY;
  const dirMatch = dirList.find((d) => d.email.toLowerCase() === email);
  const rawKey = typeof row?.admin_key === 'string' && row.admin_key ? row.admin_key : dirMatch?.adminKey;
  const adminKey =
    rawKey ||
    (email === 'ermiasgesgis@gmail.com'
      ? 'ermias'
      : email === 'abdu438801@gmail.com'
        ? 'abdurahman'
        : email === 'phetrosabel4@gmail.com'
          ? 'abel'
          : email === 'fikaduindrias@gmail.com'
            ? 'fikadu'
            : email.split('@')[0] || 'admin');

  const rawRole = row?.admin_role === 'superadmin' || dirMatch?.adminRole === 'superadmin' || email === 'ermiasgesgis@gmail.com'
    ? 'superadmin'
    : 'admin';

  const fallback = findAdminEntry(adminKey, dirList);
  return {
    userId,
    email,
    adminKey,
    name: strVal(row?.name, fallback.name),
    roleTitle: strVal(row?.role_title, fallback.roleTitle),
    adminRole: rawRole,
    telegram: typeof row?.telegram === 'string' && row.telegram ? row.telegram : fallback.telegram,
    isSuperadmin: rawRole === 'superadmin',
  };
}

/** Verify current signed-in user exists in RLS-protected `public.admin_users`. */
export async function verifyCurrentAdmin(): Promise<AdminAuthUser | null> {
  if (!supabase) return null;
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) return null;

  let adminRow: Record<string, unknown> | null = null;
  const extRes = await supabase
    .from('admin_users')
    .select('user_id, email, admin_key, name, role_title, admin_role, telegram, is_active')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (!extRes.error) {
    adminRow = extRes.data as Record<string, unknown> | null;
  } else {
    const basicRes = await supabase
      .from('admin_users')
      .select('user_id, email')
      .eq('user_id', userData.user.id)
      .maybeSingle();
    if (basicRes.error) return null;
    adminRow = basicRes.data as Record<string, unknown> | null;
  }

  if (!adminRow) return null;
  if (adminRow.is_active === false) return null;

  const dirRes = await supabase.from('admin_directory').select('*');
  const dirList = !dirRes.error && Array.isArray(dirRes.data)
    ? dirRes.data.map(mapAdminDirectoryRow)
    : DEFAULT_ADMIN_DIRECTORY;

  return resolveAdminProfile(String(adminRow.user_id), userData.user.email || '', adminRow, dirList);
}

export async function signInAdmin(email: string, password: string): Promise<AdminAuthUser> {
  if (!supabase) {
    throw new Error('Supabase backend is not configured yet.');
  }
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new Error('Enter your admin email and password.');
  }

  const { error: authErr } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (authErr) {
    throw new Error('Invalid email or password.');
  }

  const verified = await verifyCurrentAdmin();
  if (!verified) {
    await supabase.auth.signOut();
    throw new Error('Access denied. This account is not registered as an active EZON admin.');
  }
  return verified;
}

export async function signOutAdmin(): Promise<void> {
  memoryStore.clear();
  if (supabase) {
    await supabase.auth.signOut();
  }
}

export async function saveProject(item: ProjectItem): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const basePayload = {
    category: item.category.trim(),
    icon: VALID_ICONS.has(item.icon) ? item.icon : 'web',
    title: item.title.trim(),
    description: item.description.trim(),
    tags: item.tags,
    service: item.service.trim(),
    highlights: item.highlights,
    image_url: sanitizeMediaUrl(item.imageUrl) || null,
    is_featured: Boolean(item.featured),
    display_order: item.displayOrder ?? 0,
  };
  const extendedPayload = {
    ...basePayload,
    industry: item.industry?.trim() || null,
    live_url: sanitizeExternalUrl(item.liveUrl) || null,
    case_study_url: sanitizeExternalUrl(item.caseStudyUrl) || null,
  };
  const writeRow = (data: Record<string, unknown>) =>
    item.id
      ? supabase!.from('projects').update(data).eq('id', item.id)
      : supabase!.from('projects').insert(data);

  let res = await writeRow(extendedPayload);
  if (res.error && res.error.code === 'PGRST204') {
    // Fallback if optional portfolio columns haven't been migrated in SQL Editor yet
    res = await writeRow(basePayload);
  }
  if (res.error) throw new Error('Unable to save project.');
}

export async function deleteProject(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) throw new Error('Unable to delete project.');
}

export async function saveService(item: ServiceItem): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = {
    icon: item.icon.trim() || '✨',
    title: item.title.trim(),
    summary: item.summary.trim(),
    benefits: item.benefits,
    offerings: item.offerings,
    default_message: item.defaultMessage.trim(),
    message_options: item.messageOptions,
    image_url: sanitizeMediaUrl(item.image) || null,
    ideal_for: item.idealFor?.trim() || null,
    scope_deliverables: item.scopeDeliverables ?? [],
    typical_timeline: item.timeline?.trim() || null,
    display_order: item.displayOrder ?? 0,
  };
  const res = item.id
    ? await supabase.from('services').update(payload).eq('id', item.id)
    : await supabase.from('services').insert(payload);
  if (res.error) throw new Error('Unable to save service.');
}

export async function deleteService(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('services').delete().eq('id', id);
  if (error) throw new Error('Unable to delete service.');
}

export async function saveBundle(item: ServiceBundle): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = {
    title: item.title.trim(),
    description: item.description.trim(),
    included: item.included,
    display_order: item.displayOrder ?? 0,
  };
  const res = item.id
    ? await supabase.from('service_bundles').update(payload).eq('id', item.id)
    : await supabase.from('service_bundles').insert(payload);
  if (res.error) throw new Error('Unable to save service bundle. Ensure latest schema.sql is applied.');
}

export async function deleteBundle(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('service_bundles').delete().eq('id', id);
  if (error) throw new Error('Unable to delete service bundle.');
}

export async function saveEngagementModel(item: EngagementModel): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = {
    icon: item.icon,
    title: item.title.trim(),
    description: item.description.trim(),
    points: item.points,
    display_order: item.displayOrder ?? 0,
  };
  const res = item.id
    ? await supabase.from('engagement_models').update(payload).eq('id', item.id)
    : await supabase.from('engagement_models').insert(payload);
  if (res.error) throw new Error('Unable to save engagement model. Ensure latest schema.sql is applied.');
}

export async function deleteEngagementModel(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('engagement_models').delete().eq('id', id);
  if (error) throw new Error('Unable to delete engagement model.');
}

export async function saveServiceFaq(item: FaqItem): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = {
    question: item.question.trim(),
    answer: item.answer.trim(),
    display_order: item.displayOrder ?? 0,
  };
  const res = item.id
    ? await supabase.from('services_faq').update(payload).eq('id', item.id)
    : await supabase.from('services_faq').insert(payload);
  if (res.error) throw new Error('Unable to save FAQ item. Ensure latest schema.sql is applied.');
}

export async function deleteServiceFaq(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('services_faq').delete().eq('id', id);
  if (error) throw new Error('Unable to delete FAQ item.');
}

export async function saveInsight(item: InsightItem): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const basePayload = {
    category: item.category.trim(),
    title: item.title.trim(),
    description: item.description.trim(),
    display_order: item.displayOrder ?? 0,
  };
  const extendedPayload = {
    ...basePayload,
    image_url: sanitizeMediaUrl(item.imageUrl) || null,
    body: item.body?.trim() || null,
    tags: item.tags ?? [],
    published_at: item.publishedAt?.trim() || null,
    read_time: item.readTime?.trim() || null,
    is_featured: Boolean(item.featured),
  };
  const writeRow = (data: Record<string, unknown>) =>
    item.id
      ? supabase!.from('insights').update(data).eq('id', item.id)
      : supabase!.from('insights').insert(data);

  let res = await writeRow(extendedPayload);
  if (res.error && res.error.code === 'PGRST204') {
    // Fallback if optional Insights columns haven't been migrated in SQL Editor yet
    res = await writeRow(basePayload);
  }
  if (res.error) throw new Error('Unable to save insight article.');
}

export async function deleteInsight(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('insights').delete().eq('id', id);
  if (error) throw new Error('Unable to delete insight article.');
}

export async function saveTeamMember(item: TeamMember): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = {
    name: item.name.trim(),
    role: item.role.trim(),
    specialty: item.specialty.trim(),
    email: item.email?.trim() || null,
    telegram: item.tg?.trim() || null,
    photo_url: sanitizeMediaUrl(item.photo) || null,
    bio: item.bio.trim(),
    display_order: item.displayOrder ?? 0,
  };
  const res = item.id
    ? await supabase.from('team_members').update(payload).eq('id', item.id)
    : await supabase.from('team_members').insert(payload);
  if (res.error) throw new Error('Unable to save team member.');
}

export async function deleteTeamMember(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('team_members').delete().eq('id', id);
  if (error) throw new Error('Unable to delete team member.');
}

export async function saveContactSettings(item: ContactSettings): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = {
    company_email: item.companyEmail.trim(),
    phone: item.phone.trim(),
    location: item.location.trim(),
    working_hours: item.workingHours.trim(),
    telegram_url: sanitizeExternalUrl(item.telegramUrl) || DEFAULT_CONTACT.telegramUrl,
    telegram_handle: item.telegramHandle.trim(),
    tiktok_url: sanitizeExternalUrl(item.tiktokUrl) || DEFAULT_CONTACT.tiktokUrl,
    tiktok_handle: item.tiktokHandle.trim(),
  };
  const res = item.id
    ? await supabase.from('site_settings').update(payload).eq('id', item.id)
    : await supabase.from('site_settings').insert(payload);
  if (res.error) throw new Error('Unable to save contact details.');
}

export async function saveSiteSection(
  key: SiteContentKey,
  data: HomeCms | AboutCms | ProcessCms | ContactCms,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase
    .from('site_content')
    .upsert({ key, data, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) {
    throw new Error('Unable to save page section. Run the latest supabase/schema.sql in Supabase SQL Editor.');
  }
}

function mapAdminDirectoryRow(row: Record<string, unknown>): AdminDirectoryEntry {
  const role: AdminRole = row.admin_role === 'superadmin' ? 'superadmin' : 'admin';
  const alertMode: SuperadminAlertMode = row.superadmin_alert_mode === 'daily' ? 'daily' : 'all';
  return {
    adminKey: String(row.admin_key || ''),
    name: String(row.name || ''),
    roleTitle: String(row.role_title || ''),
    adminRole: role,
    email: String(row.email || ''),
    telegram: row.telegram ? String(row.telegram) : undefined,
    specialties: Array.isArray(row.specialties) ? row.specialties.map(String).filter(Boolean) : [],
    superadminAlertMode: alertMode,
    isActive: row.is_active !== false,
  };
}

function mapServiceRequestRow(row: Record<string, unknown>): ServiceRequestRecord {
  const rawStatus = String(row.status || 'New');
  const status: RequestStatus =
    rawStatus === 'In Review' || rawStatus === 'Contacted' || rawStatus === 'Closed' ? rawStatus : 'New';
  return {
    id: String(row.id || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    name: String(row.name || ''),
    email: String(row.email || ''),
    phone: row.phone ? String(row.phone) : undefined,
    organization: row.organization ? String(row.organization) : undefined,
    service: String(row.service || ''),
    budget: row.budget ? String(row.budget) : undefined,
    message: String(row.message || ''),
    assignedAdmin: String(row.assigned_admin || 'ermias'),
    ccAdmins: Array.isArray(row.cc_admins) ? row.cc_admins.map(String).filter(Boolean) : [],
    status,
    readByAdmin: Boolean(row.read_by_admin),
    readBySuperadmin: Boolean(row.read_by_superadmin),
    emailStatus: row.email_status ? String(row.email_status) : undefined,
  };
}

const VALID_NOTIF_KINDS = new Set<NotificationKind>([
  'new_request',
  'request_assigned',
  'request_status_changed',
  'task_assigned',
  'task_reassigned',
  'task_status_changed',
  'admin_linked',
  'admin_unlinked',
]);

function mapNotificationRow(row: Record<string, unknown>): AdminNotificationRecord {
  const rawRole = String(row.notification_role || 'assigned');
  const notificationRole =
    rawRole === 'cc' || rawRole === 'superadmin_copy' ? rawRole : 'assigned';
  const rawType = String(row.notification_type || 'new_request') as NotificationKind;
  const notificationType: NotificationKind = VALID_NOTIF_KINDS.has(rawType)
    ? rawType
    : row.task_id
      ? 'task_assigned'
      : 'new_request';
  return {
    id: String(row.id || ''),
    requestId: row.request_id ? String(row.request_id) : undefined,
    taskId: row.task_id ? String(row.task_id) : undefined,
    recipientAdmin: String(row.recipient_admin || ''),
    notificationRole,
    notificationType,
    title: String(row.title || ''),
    preview: String(row.preview || ''),
    isRead: Boolean(row.is_read),
    readAt: row.read_at ? String(row.read_at) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

function withTimeout<T>(promise: PromiseLike<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(timeoutMessage)), ms);
    Promise.resolve(promise).then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export interface SubmitServiceRequestInput {
  name: string;
  email: string;
  phone?: string;
  organization?: string;
  service: string;
  budget?: string;
  message: string;
}

export interface SubmitServiceRequestResult {
  savedToDb: boolean;
  requestId: string;
  routing: RoutingDecision;
  dbError?: string;
}

/**
 * Save incoming Contact Us request into Postgres FIRST.
 * Server-side BEFORE/AFTER INSERT triggers compute routing and create `admin_notifications`.
 */
export async function submitServiceRequest(
  input: SubmitServiceRequestInput,
): Promise<SubmitServiceRequestResult> {
  const requestId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const routing = routeServiceRequest(input.service, input.message);

  if (!supabase) {
    return { savedToDb: false, requestId, routing, dbError: 'Backend not configured.' };
  }

  try {
    const { error } = await withTimeout(
      supabase.from('service_requests').insert({
        id: requestId,
        name: input.name.trim(),
        email: input.email.trim(),
        phone: input.phone?.trim() || null,
        organization: input.organization?.trim() || null,
        service: input.service.trim(),
        budget: input.budget?.trim() || null,
        message: input.message.trim(),
        assigned_admin: routing.assignedAdmin,
        cc_admins: routing.ccAdmins,
      }),
      6000,
      'Database save timed out.',
    );
    if (error) {
      return { savedToDb: false, requestId, routing, dbError: error.message };
    }
    return { savedToDb: true, requestId, routing };
  } catch (err) {
    return {
      savedToDb: false,
      requestId,
      routing,
      dbError: err instanceof Error ? err.message : 'Unable to reach database.',
    };
  }
}

export async function sendRequestEmailNotification(
  requestId: string,
): Promise<{ delivered: boolean; reason?: string }> {
  if (!supabase) return { delivered: false, reason: 'Backend not configured.' };
  try {
    const { data, error } = await withTimeout(
      supabase.functions.invoke('notify-request', {
        body: {
          action: 'new_request',
          requestId,
          portalBaseUrl: window.location.origin,
        },
      }),
      4500,
      'Email notification request timed out.',
    );
    if (error) {
      return { delivered: false, reason: error.message };
    }
    if (data && typeof data === 'object' && (data as Record<string, unknown>).delivered === true) {
      return { delivered: true };
    }
    const reason =
      data && typeof data === 'object' && typeof (data as Record<string, unknown>).reason === 'string'
        ? String((data as Record<string, unknown>).reason)
        : 'Email provider not configured.';
    return { delivered: false, reason };
  } catch (err) {
    return {
      delivered: false,
      reason: err instanceof Error ? err.message : 'Email notification skipped.',
    };
  }
}

function mapAdminTaskRow(row: Record<string, unknown>): AdminTaskRecord {
  const rawPri = String(row.priority || 'Medium');
  const priority: TaskPriority =
    rawPri === 'Low'
      ? 'Low'
      : rawPri === 'High' || rawPri === 'Urgent'
        ? 'High'
        : 'Medium';
  const rawSt = String(row.status || 'Pending');
  const status: TaskStatus =
    rawSt === 'In Progress' || rawSt === 'Completed' ? rawSt : 'Pending';
  return {
    id: String(row.id || ''),
    title: String(row.title || ''),
    description: String(row.description || ''),
    assignedTo: String(row.assigned_to || 'ermias'),
    assignedBy: String(row.assigned_by || 'ermias'),
    relatedRequestId: row.related_request_id ? String(row.related_request_id) : undefined,
    priority,
    status,
    dueDate: row.due_date ? String(row.due_date) : undefined,
    isRead: Boolean(row.is_read),
    readAt: row.read_at ? String(row.read_at) : undefined,
    adminNotes: row.admin_notes ? String(row.admin_notes) : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export interface AdminRequestsBundle {
  requests: ServiceRequestRecord[];
  notifications: AdminNotificationRecord[];
  tasks: AdminTaskRecord[];
  directory: AdminDirectoryEntry[];
  ready: boolean;
  tasksReady: boolean;
  errorMessage?: string;
}

export async function fetchAdminRequestsBundle(): Promise<AdminRequestsBundle> {
  if (!supabase) {
    return {
      requests: [],
      notifications: [],
      tasks: [],
      directory: DEFAULT_ADMIN_DIRECTORY,
      ready: false,
      tasksReady: false,
      errorMessage: 'Supabase not configured.',
    };
  }

  try {
    const [reqRes, notifRes, taskRes, dirRes, usersRes] = await Promise.all([
      supabase.from('service_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('admin_notifications').select('*').order('created_at', { ascending: false }),
      supabase.from('admin_tasks').select('*').order('created_at', { ascending: false }),
      supabase
        .from('admin_directory')
        .select('*')
        .order('admin_role', { ascending: false })
        .order('name', { ascending: true }),
      supabase.from('admin_users').select('user_id, email, admin_key'),
    ]);

    if (reqRes.error) {
      return {
        requests: [],
        notifications: [],
        tasks: [],
        directory: DEFAULT_ADMIN_DIRECTORY,
        ready: false,
        tasksReady: !taskRes.error,
        errorMessage: reqRes.error.message,
      };
    }

    const linkedByEmail = new Map<string, string>();
    const linkedByKey = new Map<string, string>();
    if (!usersRes.error && Array.isArray(usersRes.data)) {
      usersRes.data.forEach((u) => {
        const uid = String(u.user_id || '');
        const em = String(u.email || '').toLowerCase();
        const ak = typeof u.admin_key === 'string' ? u.admin_key : '';
        if (uid && em) linkedByEmail.set(em, uid);
        if (uid && ak) linkedByKey.set(ak, uid);
      });
    }

    const baseDir =
      !dirRes.error && Array.isArray(dirRes.data) && dirRes.data.length > 0
        ? dirRes.data.map(mapAdminDirectoryRow)
        : DEFAULT_ADMIN_DIRECTORY;

    const directory = baseDir.map((d) => ({
      ...d,
      linkedUserId: linkedByKey.get(d.adminKey) || linkedByEmail.get(d.email.toLowerCase()),
    }));

    return {
      requests: Array.isArray(reqRes.data) ? reqRes.data.map(mapServiceRequestRow) : [],
      notifications:
        !notifRes.error && Array.isArray(notifRes.data)
          ? notifRes.data.map(mapNotificationRow)
          : [],
      tasks:
        !taskRes.error && Array.isArray(taskRes.data)
          ? taskRes.data.map(mapAdminTaskRow)
          : [],
      directory,
      ready: true,
      tasksReady: !taskRes.error,
    };
  } catch (err) {
    return {
      requests: [],
      notifications: [],
      tasks: [],
      directory: DEFAULT_ADMIN_DIRECTORY,
      ready: false,
      tasksReady: false,
      errorMessage: err instanceof Error ? err.message : 'Unable to fetch requests.',
    };
  }
}

export async function markRequestAsRead(
  request: ServiceRequestRecord,
  adminUser: AdminAuthUser,
): Promise<void> {
  if (!supabase) return;
  const nowIso = new Date().toISOString();
  const isAssigned = request.assignedAdmin === adminUser.adminKey;

  const updates: Record<string, boolean> = {};
  if (adminUser.isSuperadmin && !request.readBySuperadmin) {
    updates.read_by_superadmin = true;
  }
  if (isAssigned && !request.readByAdmin) {
    updates.read_by_admin = true;
  }

  const tasks: PromiseLike<unknown>[] = [];
  if (Object.keys(updates).length > 0) {
    tasks.push(supabase.from('service_requests').update(updates).eq('id', request.id));
  }
  tasks.push(
    supabase
      .from('admin_notifications')
      .update({ is_read: true, read_at: nowIso })
      .eq('request_id', request.id)
      .eq('recipient_admin', adminUser.adminKey),
  );
  await Promise.all(tasks);
}

export async function setNotificationReadState(
  notif: AdminNotificationRecord,
  request: ServiceRequestRecord | undefined,
  adminUser: AdminAuthUser,
  nextRead: boolean,
  task?: AdminTaskRecord,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const nowIso = nextRead ? new Date().toISOString() : null;
  const { error } = await supabase
    .from('admin_notifications')
    .update({ is_read: nextRead, read_at: nowIso })
    .eq('id', notif.id);
  if (error) throw new Error('Unable to update notification read status.');

  if (request) {
    const reqUpdates: Record<string, boolean> = {};
    if (notif.recipientAdmin === request.assignedAdmin && request.readByAdmin !== nextRead) {
      reqUpdates.read_by_admin = nextRead;
    }
    if (adminUser.isSuperadmin && notif.recipientAdmin === adminUser.adminKey && request.readBySuperadmin !== nextRead) {
      reqUpdates.read_by_superadmin = nextRead;
    }
    if (Object.keys(reqUpdates).length > 0) {
      await supabase.from('service_requests').update(reqUpdates).eq('id', request.id);
    }
  }

  if (task && notif.recipientAdmin === task.assignedTo && task.isRead !== nextRead) {
    await supabase
      .from('admin_tasks')
      .update({ is_read: nextRead, read_at: nowIso })
      .eq('id', task.id);
  }
}

export async function markAllNotificationsRead(adminUser: AdminAuthUser): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const nowIso = new Date().toISOString();

  if (adminUser.isSuperadmin) {
    await Promise.all([
      supabase.from('admin_notifications').update({ is_read: true, read_at: nowIso }).eq('is_read', false),
      supabase.from('service_requests').update({ read_by_superadmin: true }).eq('read_by_superadmin', false),
      supabase.from('admin_tasks').update({ is_read: true, read_at: nowIso }).eq('assigned_to', adminUser.adminKey).eq('is_read', false),
    ]);
    return;
  }

  await Promise.all([
    supabase
      .from('admin_notifications')
      .update({ is_read: true, read_at: nowIso })
      .eq('recipient_admin', adminUser.adminKey)
      .eq('is_read', false),
    supabase
      .from('service_requests')
      .update({ read_by_admin: true })
      .eq('assigned_admin', adminUser.adminKey)
      .eq('read_by_admin', false),
    supabase
      .from('admin_tasks')
      .update({ is_read: true, read_at: nowIso })
      .eq('assigned_to', adminUser.adminKey)
      .eq('is_read', false),
  ]);
}

async function invokeNotifyEmailSafe(
  payload: Record<string, unknown>,
): Promise<{ delivered: boolean; reason?: string }> {
  if (!supabase) return { delivered: false, reason: 'Backend not configured.' };
  try {
    const { data, error } = await withTimeout(
      supabase.functions.invoke('notify-request', { body: payload }),
      4500,
      'Email notification request timed out.',
    );
    if (error) return { delivered: false, reason: error.message };
    if (data && typeof data === 'object' && (data as Record<string, unknown>).delivered === true) {
      return { delivered: true };
    }
    const reason =
      data && typeof data === 'object' && typeof (data as Record<string, unknown>).reason === 'string'
        ? String((data as Record<string, unknown>).reason)
        : 'Email provider not configured.';
    return { delivered: false, reason };
  } catch (err) {
    return {
      delivered: false,
      reason: err instanceof Error ? err.message : 'Email notification skipped.',
    };
  }
}

export async function updateServiceRequestStatus(
  requestId: string,
  status: RequestStatus,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('service_requests').update({ status }).eq('id', requestId);
  if (error) throw new Error('Unable to update request status.');
}

export async function assignServiceRequestAdmins(
  request: ServiceRequestRecord,
  nextPrimary: AdminKey,
  nextCcAdmins: AdminKey[],
): Promise<{ emailDelivered: boolean; emailReason?: string }> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const cleanCc = [...new Set(nextCcAdmins)].filter((k) => k && k !== nextPrimary);
  const primaryChanged = nextPrimary !== request.assignedAdmin;
  const newlyAddedCc = cleanCc.filter((k) => !request.ccAdmins.includes(k));

  const payload: Record<string, unknown> = {
    assigned_admin: nextPrimary,
    cc_admins: cleanCc,
  };
  if (primaryChanged) {
    payload.read_by_admin = false;
  }

  const { error } = await supabase
    .from('service_requests')
    .update(payload)
    .eq('id', request.id);
  if (error) throw new Error('Only Superadmin can assign service requests.');

  const notifyKeys = [
    ...(primaryChanged ? [nextPrimary] : []),
    ...newlyAddedCc,
  ];
  if (notifyKeys.length === 0) {
    return { emailDelivered: false };
  }
  const emailRes = await invokeNotifyEmailSafe({
    action: 'request_assigned',
    requestId: request.id,
    recipientKeys: notifyKeys,
    portalBaseUrl: window.location.origin,
  });
  return { emailDelivered: emailRes.delivered, emailReason: emailRes.reason };
}

export async function reassignServiceRequest(
  requestId: string,
  nextAdminKey: AdminKey,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase
    .from('service_requests')
    .update({ assigned_admin: nextAdminKey, read_by_admin: false })
    .eq('id', requestId);
  if (error) throw new Error('Only Superadmin can reassign service requests.');
}

export async function deleteServiceRequest(requestId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('service_requests').delete().eq('id', requestId);
  if (error) throw new Error('Unable to delete service request.');
}

export async function saveAdminTask(input: {
  id?: string;
  title: string;
  description: string;
  assignedTo: AdminKey;
  previousAssignedTo?: AdminKey;
  assignedBy: AdminKey;
  relatedRequestId?: string;
  priority: TaskPriority;
  status?: TaskStatus;
  dueDate?: string;
}): Promise<{ taskId: string; reassigned: boolean; emailDelivered: boolean; emailReason?: string }> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = {
    title: input.title.trim(),
    description: input.description.trim(),
    assigned_to: input.assignedTo,
    assigned_by: input.assignedBy,
    related_request_id: input.relatedRequestId || null,
    priority: input.priority,
    status: input.status || 'Pending',
    due_date: input.dueDate?.trim() || null,
    updated_at: new Date().toISOString(),
  };

  if (input.id) {
    const reassigned = Boolean(input.previousAssignedTo && input.previousAssignedTo !== input.assignedTo);
    const { error } = await supabase.from('admin_tasks').update(payload).eq('id', input.id);
    if (error) throw new Error(`Unable to update task: ${error.message}`);
    if (!reassigned) {
      return { taskId: input.id, reassigned: false, emailDelivered: false };
    }
    const emailRes = await invokeNotifyEmailSafe({
      action: 'task_reassigned',
      taskId: input.id,
      portalBaseUrl: window.location.origin,
    });
    return {
      taskId: input.id,
      reassigned: true,
      emailDelivered: emailRes.delivered,
      emailReason: emailRes.reason,
    };
  }

  const taskId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  const { error } = await supabase
    .from('admin_tasks')
    .insert({ id: taskId, ...payload, is_read: false });
  if (error) throw new Error(`Unable to assign task: ${error.message}`);

  const emailRes = await invokeNotifyEmailSafe({
    action: 'task_assigned',
    taskId,
    portalBaseUrl: window.location.origin,
  });
  return {
    taskId,
    reassigned: false,
    emailDelivered: emailRes.delivered,
    emailReason: emailRes.reason,
  };
}

export async function reassignAdminTask(
  task: AdminTaskRecord,
  nextAdminKey: AdminKey,
): Promise<{ reassigned: boolean; emailDelivered: boolean; emailReason?: string }> {
  if (!supabase) throw new Error('Supabase is not configured.');
  if (task.assignedTo === nextAdminKey) {
    return { reassigned: false, emailDelivered: false };
  }
  const { error } = await supabase
    .from('admin_tasks')
    .update({
      assigned_to: nextAdminKey,
      is_read: false,
      read_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', task.id);
  if (error) throw new Error(`Unable to reassign task: ${error.message}`);

  const emailRes = await invokeNotifyEmailSafe({
    action: 'task_reassigned',
    taskId: task.id,
    portalBaseUrl: window.location.origin,
  });
  return { reassigned: true, emailDelivered: emailRes.delivered, emailReason: emailRes.reason };
}

export async function updateAdminTaskProgress(
  taskId: string,
  updates: { status?: TaskStatus; isRead?: boolean; adminNotes?: string },
  assignedToKey?: AdminKey,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    updated_at: nowIso,
  };
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.adminNotes !== undefined) payload.admin_notes = updates.adminNotes;
  if (updates.isRead !== undefined) {
    payload.is_read = updates.isRead;
    payload.read_at = updates.isRead ? nowIso : null;
  }

  const { error } = await supabase.from('admin_tasks').update(payload).eq('id', taskId);
  if (error) throw new Error('Unable to update task.');

  if (updates.isRead !== undefined && assignedToKey) {
    await supabase
      .from('admin_notifications')
      .update({ is_read: updates.isRead, read_at: updates.isRead ? nowIso : null })
      .eq('task_id', taskId)
      .eq('recipient_admin', assignedToKey);
  }
}

export async function deleteAdminTask(taskId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('admin_tasks').delete().eq('id', taskId);
  if (error) throw new Error('Unable to delete task.');
}

export async function saveAdminDirectoryEntry(entry: AdminDirectoryEntry): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const cleanKey = entry.adminKey
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  if (cleanKey.length < 2) {
    throw new Error('Admin key must be at least 2 lowercase letters or numbers.');
  }
  const cleanEmail = entry.email.trim().toLowerCase();
  const payload = {
    admin_key: cleanKey,
    name: entry.name.trim(),
    role_title: entry.roleTitle.trim(),
    admin_role: entry.adminRole,
    email: cleanEmail,
    telegram: entry.telegram?.trim() || null,
    specialties: entry.specialties,
    superadmin_alert_mode: entry.superadminAlertMode || 'all',
    is_active: entry.isActive,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase
    .from('admin_directory')
    .upsert(payload, { onConflict: 'admin_key' });
  if (error) throw new Error(`Unable to save admin profile: ${error.message}`);

  if (entry.linkedUserId) {
    await supabase
      .from('admin_users')
      .update({
        admin_key: cleanKey,
        name: entry.name.trim(),
        role_title: entry.roleTitle.trim(),
        admin_role: entry.adminRole,
        email: cleanEmail,
        telegram: entry.telegram?.trim() || null,
        specialties: entry.specialties,
        is_active: entry.isActive,
      })
      .eq('user_id', entry.linkedUserId);
  }
}

export async function linkAdminAuthUser(
  userId: string,
  entry: AdminDirectoryEntry,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const cleanUid = userId.trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanUid)) {
    throw new Error('Enter a valid Supabase Auth User UUID.');
  }
  const { error } = await supabase.from('admin_users').upsert(
    {
      user_id: cleanUid,
      email: entry.email.trim().toLowerCase(),
      admin_key: entry.adminKey,
      name: entry.name.trim(),
      role_title: entry.roleTitle.trim(),
      admin_role: entry.adminRole,
      telegram: entry.telegram?.trim() || null,
      specialties: entry.specialties,
      is_active: entry.isActive,
    },
    { onConflict: 'user_id' },
  );
  if (error) throw new Error(`Unable to link Auth account: ${error.message}`);
}

export async function unlinkAdminAuthUser(userId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('admin_users').delete().eq('user_id', userId);
  if (error) throw new Error('Unable to unlink admin Auth account.');
}

export async function updateSuperadminAlertMode(mode: SuperadminAlertMode): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase
    .from('admin_directory')
    .update({ superadmin_alert_mode: mode, updated_at: new Date().toISOString() })
    .eq('admin_role', 'superadmin');
  if (error) throw new Error('Unable to update Superadmin alert preference.');
}

export async function triggerDailySummaryEmail(): Promise<{ delivered: boolean; count?: number; reason?: string }> {
  if (!supabase) return { delivered: false, reason: 'Backend not configured.' };
  try {
    const { data, error } = await supabase.functions.invoke('notify-request', {
      body: { action: 'daily_summary', portalBaseUrl: window.location.origin },
    });
    if (error) return { delivered: false, reason: error.message };
    const rec = (data || {}) as Record<string, unknown>;
    return {
      delivered: Boolean(rec.delivered),
      count: typeof rec.count === 'number' ? rec.count : undefined,
      reason: typeof rec.error === 'string' ? rec.error : typeof rec.reason === 'string' ? rec.reason : undefined,
    };
  } catch (err) {
    return { delivered: false, reason: err instanceof Error ? err.message : 'Unable to run daily summary.' };
  }
}

/** Subscribe to real-time INSERT/UPDATE/DELETE changes on requests & notifications (respects RLS). */
export function subscribeToAdminRequests(onChange: () => void): () => void {
  if (!supabase) return () => {};
  const client = supabase;
  const channel = client
    .channel(`ezon-admin-requests-${Date.now()}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'service_requests' },
      () => onChange(),
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'admin_notifications' },
      () => onChange(),
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'admin_tasks' },
      () => onChange(),
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
