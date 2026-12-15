import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_CONTACT,
  IN,
  PR,
  SV,
  TEAM,
  type ContactSettings,
  type InsightItem,
  type MessageOption,
  type ProjectIconKind,
  type ProjectItem,
  type ServiceItem,
  type TeamMember,
} from '../data/siteData';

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

export interface SiteContentBundle {
  projects: ProjectItem[];
  services: ServiceItem[];
  insights: InsightItem[];
  team: TeamMember[];
  contact: ContactSettings;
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
export async function uploadAdminMedia(file: File, folder: 'projects' | 'services' | 'team'): Promise<string> {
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
    displayOrder: typeof row.display_order === 'number' ? row.display_order : 0,
  };
}

function mapInsightRow(row: Record<string, unknown>): InsightItem {
  return {
    id: row.id ? String(row.id) : undefined,
    category: String(row.category || 'Business'),
    title: String(row.title || ''),
    description: String(row.description || ''),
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
  return {
    id: row.id ? String(row.id) : undefined,
    companyEmail: String(row.company_email || DEFAULT_CONTACT.companyEmail),
    phone: String(row.phone || DEFAULT_CONTACT.phone),
    location: String(row.location || DEFAULT_CONTACT.location),
    workingHours: String(row.working_hours || DEFAULT_CONTACT.workingHours),
    telegramUrl: sanitizeExternalUrl(String(row.telegram_url || '')) || DEFAULT_CONTACT.telegramUrl,
    telegramHandle: String(row.telegram_handle || DEFAULT_CONTACT.telegramHandle),
    tiktokUrl: sanitizeExternalUrl(String(row.tiktok_url || '')) || DEFAULT_CONTACT.tiktokUrl,
    tiktokHandle: String(row.tiktok_handle || DEFAULT_CONTACT.tiktokHandle),
  };
}

/** Load public site data from Supabase if configured and populated; fallback to bundled defaults safely. */
export async function fetchSiteContent(): Promise<SiteContentBundle> {
  const fallback: SiteContentBundle = {
    projects: PR,
    services: SV,
    insights: IN,
    team: TEAM,
    contact: DEFAULT_CONTACT,
    fromBackend: false,
  };

  if (!supabase) return fallback;

  try {
    const [projRes, svcRes, insRes, teamRes, cfgRes] = await Promise.all([
      supabase.from('projects').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
      supabase.from('services').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      supabase.from('insights').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
      supabase.from('team_members').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
      supabase.from('site_settings').select('*').limit(1).maybeSingle(),
    ]);

    return {
      projects: !projRes.error && projRes.data && projRes.data.length > 0 ? projRes.data.map(mapProjectRow) : PR,
      services: !svcRes.error && svcRes.data && svcRes.data.length > 0 ? svcRes.data.map(mapServiceRow) : SV,
      insights: !insRes.error && insRes.data && insRes.data.length > 0 ? insRes.data.map(mapInsightRow) : IN,
      team: !teamRes.error && teamRes.data && teamRes.data.length > 0 ? teamRes.data.map(mapTeamRow) : TEAM,
      contact: !cfgRes.error && cfgRes.data ? mapContactRow(cfgRes.data) : DEFAULT_CONTACT,
      fromBackend:
        !projRes.error || !svcRes.error || !insRes.error || !teamRes.error || !cfgRes.error,
    };
  } catch {
    return fallback;
  }
}

/** Verify current signed-in user exists in RLS-protected `public.admin_users`. */
export async function verifyCurrentAdmin(): Promise<{ email: string; userId: string } | null> {
  if (!supabase) return null;
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) return null;

  const { data: adminRow, error: adminErr } = await supabase
    .from('admin_users')
    .select('user_id, email')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (adminErr || !adminRow) return null;
  return {
    userId: String(adminRow.user_id),
    email: String(adminRow.email || userData.user.email || ''),
  };
}

export async function signInAdmin(email: string, password: string): Promise<{ email: string; userId: string }> {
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
    throw new Error('Access denied. This account is not registered as an EZON admin.');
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
  const payload = {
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
  const res = item.id
    ? await supabase.from('projects').update(payload).eq('id', item.id)
    : await supabase.from('projects').insert(payload);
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

export async function saveInsight(item: InsightItem): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const payload = {
    category: item.category.trim(),
    title: item.title.trim(),
    description: item.description.trim(),
    display_order: item.displayOrder ?? 0,
  };
  const res = item.id
    ? await supabase.from('insights').update(payload).eq('id', item.id)
    : await supabase.from('insights').insert(payload);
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
