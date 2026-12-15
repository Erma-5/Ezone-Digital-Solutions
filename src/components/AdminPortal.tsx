import { useEffect, useState, type FormEvent } from 'react';
import type {
  ContactSettings,
  InsightItem,
  ProjectIconKind,
  ProjectItem,
  ServiceItem,
  TeamMember,
} from '../data/siteData';
import {
  deleteInsight,
  deleteProject,
  deleteService,
  deleteTeamMember,
  isSupabaseConfigured,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
  saveContactSettings,
  saveInsight,
  saveProject,
  saveService,
  saveTeamMember,
  signInAdmin,
  signOutAdmin,
  uploadAdminMedia,
} from '../lib/supabase';

type AdminTab = 'projects' | 'services' | 'insights' | 'team' | 'contact';

interface AdminPortalProps {
  adminUser: { email: string; userId: string } | null;
  onAdminAuthChange: (user: { email: string; userId: string } | null) => void;
  projects: ProjectItem[];
  services: ServiceItem[];
  insights: InsightItem[];
  team: TeamMember[];
  contact: ContactSettings;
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

export default function AdminPortal({
  adminUser,
  onAdminAuthChange,
  projects,
  services,
  insights,
  team,
  contact,
  fromBackend,
  onReloadContent,
}: AdminPortalProps) {
  const [tab, setTab] = useState<AdminTab>('projects');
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
    displayOrder: services.length + 1,
  });
  const [svcForm, setSvcForm] = useState<ServiceItem>(emptyService);
  const [svcBenefitsText, setSvcBenefitsText] = useState('');
  const [svcOfferingsText, setSvcOfferingsText] = useState('');

  // Insight form state
  const emptyInsight = (): InsightItem => ({
    category: 'Digital Marketing',
    title: '',
    description: '',
    displayOrder: insights.length + 1,
  });
  const [insForm, setInsForm] = useState<InsightItem>(emptyInsight);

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

  useEffect(() => {
    setContactForm(contact);
  }, [contact]);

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
    folder: 'projects' | 'services' | 'team',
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

  return (
    <div className="page">
      <div className="pg">
        <div className="wrap admin-head">
          <div>
            <h1>EZON Admin Portal</h1>
            <p>Signed in as {maskEmail(adminUser.email)}</p>
          </div>
          <div className="row">
            <a className="btn o sm admin-head-btn" href="#home">View Live Site</a>
            <button type="button" className="btn sm" onClick={handleLogout}>
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <section className="sec">
        <div className="wrap">
          {!fromBackend && (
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

          <div className="filters" role="tablist" aria-label="Admin content sections">
            {(
              [
                ['projects', `Projects (${projects.length})`],
                ['services', `Services (${services.length})`],
                ['insights', `Insights (${insights.length})`],
                ['team', `Team (${team.length})`],
                ['contact', 'Contact Details'],
              ] as [AdminTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                aria-pressed={tab === key}
                onClick={() => {
                  setTab(key);
                  setStatus(null);
                  setConfirmDeleteKey(null);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'projects' && (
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
                    void runAction(async () => {
                      await saveProject({
                        ...projForm,
                        imageUrl: safeImg,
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

          {tab === 'services' && (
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
                      });
                      setSvcForm(emptyService());
                      setSvcBenefitsText('');
                      setSvcOfferingsText('');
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
                            setSvcForm(s);
                            setSvcBenefitsText(s.benefits.join('\n'));
                            setSvcOfferingsText(s.offerings.join('\n'));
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

          {tab === 'insights' && (
            <div className="admin-grid">
              <div className="card">
                <h3>{insForm.id ? 'Edit Article' : 'Add Insight Article'}</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!insForm.title.trim() || insForm.description.trim().length < 5) {
                      setStatus({ type: 'bad', text: 'Enter an article title and description.' });
                      return;
                    }
                    void runAction(async () => {
                      await saveInsight(insForm);
                      setInsForm(emptyInsight());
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
                  <div>
                    <label htmlFor="i-desc">Summary / Excerpt *</label>
                    <textarea
                      id="i-desc"
                      rows={4}
                      value={insForm.description}
                      onChange={(e) => setInsForm({ ...insForm, description: e.target.value })}
                      required
                    />
                  </div>
                  <div className="row">
                    <button className="btn sm" type="submit" disabled={busy}>
                      {busy ? 'Saving...' : insForm.id ? 'Update Article' : 'Publish Article'}
                    </button>
                    {insForm.id && (
                      <button type="button" className="btn o sm" onClick={() => setInsForm(emptyInsight())}>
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
                            {!a.id && <span className="pill w">Default fallback</span>}
                          </div>
                          <h3>{a.title}</h3>
                        </div>
                        <ItemActions
                          itemKey={key}
                          id={a.id}
                          confirmDeleteKey={confirmDeleteKey}
                          busy={busy}
                          onEdit={() => setInsForm(a)}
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

          {tab === 'team' && (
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

          {tab === 'contact' && (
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
        </div>
      </section>
    </div>
  );
}
