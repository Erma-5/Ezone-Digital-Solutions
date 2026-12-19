import { Suspense, lazy, useCallback, useEffect, useState, type FormEvent } from 'react';
const AdminPortal = lazy(() => import('./components/AdminPortal'));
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
  PROCESS_PHASES,
  SERVICE_BUNDLES,
  SERVICE_SCOPES,
  SERVICES_FAQ,
  SV,
  TEAM,
  type AboutCms,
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
  type ServiceBundle,
  type ServiceItem,
  type TeamMember,
} from './data/siteData';
import { findAdminEntry } from './lib/requestRouting';
import {
  fetchSiteContent,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
  sendRequestEmailNotification,
  submitServiceRequest,
  verifyCurrentAdmin,
  type AdminAuthUser,
} from './lib/supabase';

function safeImgSrc(url?: string): string {
  const clean = sanitizeMediaUrl(url);
  if (!clean) return '';
  return clean.startsWith('/') ? encodeURI(clean) : clean;
}

const SERVICE_FILTERS = [
  'All Services',
  'Marketing & Social',
  'Media Production',
  'Web & Content',
] as const;

type ServiceFilter = (typeof SERVICE_FILTERS)[number];

function matchesServiceFilter(title: string, filter: ServiceFilter): boolean {
  if (filter === 'All Services') return true;
  const t = title.toLowerCase();
  if (filter === 'Marketing & Social') {
    return t.includes('marketing') || t.includes('social') || t.includes('advertising');
  }
  if (filter === 'Media Production') {
    return t.includes('video') || t.includes('photo') || t.includes('media') || t.includes('production');
  }
  return t.includes('web') || t.includes('e-commerce') || t.includes('content') || t.includes('software') || t.includes('design');
}

function HeroMesh({ idSuffix }: { idSuffix: string }) {
  const gradId = `meshCyan-${idSuffix}`;
  return (
    <svg className="about-mesh" viewBox="0 0 640 360" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1786E5" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#22D1EF" stopOpacity="0.85" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${gradId})`} strokeWidth="1.2">
        <path d="M120 310 L260 220 L410 265 L590 155" />
        <path d="M170 90 L320 140 L480 65 L620 120" />
        <path d="M210 190 L365 85 L520 195 L615 275" />
        <path d="M260 220 L320 140 L520 195" />
        <path d="M365 85 L410 265 L480 65" />
        <path d="M170 90 L210 190 L120 310" />
        <path d="M260 220 L350 325 L520 195" />
        <path d="M480 65 L590 155 L535 320" />
        <polygon points="320,140 480,65 520,195 410,265" fill="#1786E5" fillOpacity="0.08" />
        <polygon points="210,190 365,85 320,140 260,220" fill="#22D1EF" fillOpacity="0.06" />
      </g>
      <g fill="#22D1EF">
        <circle cx="260" cy="220" r="4" />
        <circle cx="320" cy="140" r="4.5" />
        <circle cx="410" cy="265" r="4" />
        <circle cx="480" cy="65" r="4.5" />
        <circle cx="520" cy="195" r="5" />
        <circle cx="590" cy="155" r="4" />
        <circle cx="365" cy="85" r="3.5" fill="#FFFFFF" />
        <circle cx="210" cy="190" r="3.5" fill="#FFFFFF" />
      </g>
    </svg>
  );
}

function CheckMark() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="#22D1EF" strokeOpacity="0.45" strokeWidth="1.6" />
      <path d="M8.5 12.2l2.3 2.3 4.7-4.8" />
    </svg>
  );
}

/** Small crisp SVG line icon for Mission, Vision, and Core Values cards. */
function AboutBadgeIcon({ kind, size = 22 }: { kind: string; size?: number }) {
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (kind) {
    case 'mission':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'vision':
      return (
        <svg {...props}>
          <path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 'Integrity':
      return (
        <svg {...props}>
          <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z" />
          <path d="M9.5 12l2 2 3.5-4" />
        </svg>
      );
    case 'Craft':
      return (
        <svg {...props}>
          <path d="M12 3l9 4.5-9 4.5-9-4.5L12 3z" />
          <path d="M3 12l9 4.5 9-4.5" />
          <path d="M3 16.5L12 21l9-4.5" />
        </svg>
      );
    case 'Collaboration':
      return (
        <svg {...props}>
          <circle cx="9" cy="8" r="3" />
          <circle cx="16.5" cy="9.5" r="2.5" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
          <path d="M15.5 19a4 4 0 0 1 5-3.2" />
        </svg>
      );
    case 'Innovation':
      return (
        <svg {...props}>
          <path d="M9 18h6M10 21h4" />
          <path d="M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.2 1.4 1.3 2.4h5c.1-1 .6-1.8 1.3-2.4A6 6 0 0 0 12 3z" />
        </svg>
      );
    case 'Accountability':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M8.5 12.2l2.3 2.3 4.7-4.8" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z" />
        </svg>
      );
  }
}

/** Crisp 56px white/cyan SVG line icons for project thumbnails. */
function ProjectIcon({ kind }: { kind: ProjectIconKind }) {
  const shared = {
    className: 'thumb-svg',
    width: 56,
    height: 56,
    viewBox: '0 0 56 56',
    fill: 'none',
    stroke: '#FFFFFF',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (kind) {
    case 'store':
      return (
        <svg {...shared}>
          <path d="M9 13h6.5l4 20.5a2 2 0 0 0 2 1.6h19a2 2 0 0 0 1.9-1.5L46 19.5H17" />
          <path d="M25 24.5h11.5M28 29.5h6.5" stroke="#22D1EF" />
          <circle cx="22.5" cy="42.5" r="2.8" stroke="#22D1EF" />
          <circle cx="39.5" cy="42.5" r="2.8" stroke="#22D1EF" />
        </svg>
      );
    case 'campaign':
      return (
        <svg {...shared}>
          <rect x="8" y="10" width="40" height="35" rx="5" />
          <path d="M8 19h40" />
          <path d="M16 35.5l8.5-8.5 5.5 5 10-10" stroke="#22D1EF" />
          <path d="M34 22h6v6" stroke="#22D1EF" />
          <circle cx="14" cy="14.5" r="1.2" fill="#22D1EF" stroke="none" />
          <circle cx="19" cy="14.5" r="1.2" fill="#FFFFFF" stroke="none" />
        </svg>
      );
    case 'video':
      return (
        <svg {...shared}>
          <rect x="7" y="11" width="42" height="28" rx="5" />
          <path d="M24 19l11.5 6.5L24 32V19z" stroke="#22D1EF" />
          <path d="M10 45h36" opacity=".45" />
          <path d="M10 45h19" stroke="#22D1EF" />
          <circle cx="29" cy="45" r="2.2" fill="#22D1EF" stroke="#FFFFFF" />
        </svg>
      );
    case 'photo':
      return (
        <svg {...shared}>
          <path d="M10 19.5a4 4 0 0 1 4-4h5l2.8-4h12.4l2.8 4h5a4 4 0 0 1 4 4v20.5a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V19.5z" />
          <circle cx="28" cy="29.5" r="8.2" stroke="#22D1EF" />
          <circle cx="28" cy="29.5" r="3" />
          <circle cx="39" cy="21" r="1.4" fill="#22D1EF" stroke="none" />
        </svg>
      );
    case 'social':
      return (
        <svg {...shared}>
          <rect x="15" y="7" width="26" height="42" rx="5" />
          <path d="M24 12h8" opacity=".6" />
          <rect x="20" y="18" width="16" height="12" rx="2.5" stroke="#22D1EF" />
          <path d="M20 36h10.5M20 41h16" stroke="#22D1EF" />
        </svg>
      );
    case 'web':
      return (
        <svg {...shared}>
          <rect x="8" y="10" width="40" height="36" rx="5" />
          <path d="M8 19h40" />
          <rect x="13" y="24" width="13" height="16" rx="2" stroke="#22D1EF" />
          <path d="M31 26h12M31 32h12M31 38h8" stroke="#22D1EF" />
        </svg>
      );
  }
}

/** Shared card layout for Featured Projects and Our Work grids. */
function ProjectCard({
  project,
  onViewDetails,
  showIndustry = false,
  activeTech = '',
}: {
  project: ProjectItem;
  onViewDetails: () => void;
  showIndustry?: boolean;
  activeTech?: string;
}) {
  const coverSrc = safeImgSrc(project.imageUrl);
  return (
    <article className="card proj-card">
      <div
        className={coverSrc ? 'thumb has-img' : 'thumb'}
        aria-hidden="true"
        onClick={showIndustry ? onViewDetails : undefined}
        style={showIndustry ? { cursor: 'pointer' } : undefined}
      >
        <span className="thumb-badge">{project.category}</span>
        {coverSrc ? (
          <img className="thumb-photo" src={coverSrc} alt={project.title} loading="lazy" />
        ) : (
          <ProjectIcon kind={project.icon} />
        )}
      </div>
      {showIndustry && project.industry && (
        <div className="pills" style={{ marginBottom: 6 }}>
          <span className="pill pill-ind">{project.industry}</span>
        </div>
      )}
      <h3 onClick={showIndustry ? onViewDetails : undefined} style={showIndustry ? { cursor: 'pointer' } : undefined}>
        {project.title}
      </h3>
      <p className="proj-desc">{project.description}</p>
      <div className="pills proj-tags">
        {project.tags.map((t) => {
          const isMatch = Boolean(activeTech && t.toLowerCase() === activeTech.toLowerCase());
          return (
            <span key={t} className={isMatch ? 'pill pill-match' : 'pill'}>
              {t}
            </span>
          );
        })}
      </div>
      <div className="card-link-row">
        <a
          className="card-link"
          href="#work"
          onClick={(e) => {
            e.preventDefault();
            onViewDetails();
          }}
        >
          View Project Details &rarr;
        </a>
      </div>
    </article>
  );
}

const INSIGHT_READ_WORDS_PER_MIN = 180;

function insightIconKind(category: string): ProjectIconKind {
  const c = category.toLowerCase();
  if (c.includes('marketing')) return 'campaign';
  if (c.includes('video')) return 'video';
  if (c.includes('photo')) return 'photo';
  if (c.includes('social')) return 'social';
  return 'web';
}

function insightServiceByCategory(category: string): string {
  const c = category.toLowerCase();
  if (c.includes('marketing')) return 'Digital Marketing & Advertising';
  if (c.includes('social')) return 'Social Media Management';
  if (c.includes('video')) return 'Video Editing & Production';
  if (c.includes('photo')) return 'Photography & Videography';
  if (c.includes('web') || c.includes('e-commerce')) return 'Web Development & E-commerce';
  if (c.includes('content')) return 'Content Creation';
  return 'Other / Not sure';
}

function insightTopics(article: InsightItem): string[] {
  if (article.tags && article.tags.length > 0) return article.tags;
  return [article.category];
}

function insightTimestamp(article: InsightItem, index: number): number {
  const raw = article.publishedAt || article.createdAt;
  if (raw) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return -(index + 1);
}

function insightDateLabel(article: InsightItem): string {
  const raw = article.publishedAt || article.createdAt;
  if (raw) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
  }
  return 'Editorial Guide';
}

function insightReadTime(article: InsightItem): string {
  if (article.readTime && article.readTime.trim()) return article.readTime.trim();
  const words = `${article.title} ${article.description} ${article.body || ''}`.trim().split(/\s+/).length;
  return `${Math.max(2, Math.ceil(words / INSIGHT_READ_WORDS_PER_MIN))} min read`;
}

function insightParagraphs(article: InsightItem): string[] {
  if (article.body && article.body.trim()) {
    return article.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
  }
  return [article.description];
}

function insightSlug(article: InsightItem): string {
  if (article.id) return article.id;
  return article.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

type RouteKey = 'home' | 'about' | 'services' | 'work' | 'process' | 'insights' | 'contact' | 'admin' | '404';

const T: Record<Exclude<RouteKey, '404'>, string> = {
  home: 'Home',
  about: 'About Us',
  services: 'Services',
  work: 'Our Work',
  process: 'Our Process',
  insights: 'Insights',
  contact: 'Contact Us',
  admin: 'Admin Portal',
};

const NAV_LINKS: [Exclude<RouteKey, '404' | 'admin'>, string][] = [
  ['home', 'Home'],
  ['about', 'About Us'],
  ['services', 'Services'],
  ['work', 'Our Work'],
  ['process', 'Our Process'],
  ['insights', 'Insights'],
  ['contact', 'Contact Us'],
];

const LOGO_SRC = '/Images/ezone-logo.png';

function EngagementIcon({ kind }: { kind: 'project' | 'retainer' | 'custom' }) {
  const props = {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (kind === 'retainer') {
    return (
      <svg {...props}>
        <path d="M21 12a9 9 0 0 1-15.5 6.3M3 12a9 9 0 0 1 15.5-6.3" />
        <path d="M18 3v4h-4M6 21v-4h4" />
      </svg>
    );
  }
  if (kind === 'custom') {
    return (
      <svg {...props}>
        <rect x="3" y="4" width="7" height="7" rx="1.5" />
        <rect x="14" y="4" width="7" height="7" rx="1.5" />
        <rect x="8.5" y="13.5" width="7" height="7" rx="1.5" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

/** Small crisp SVG line icons for client inputs and quality standards on Our Process. */
function ProcessBadgeIcon({ kind }: { kind: ProcessStandardItem['icon'] }) {
  const props = {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (kind) {
    case 'assets':
      return (
        <svg {...props}>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M8 14l2.5-2.5 2 2 3.5-4 2 2" />
          <circle cx="8.5" cy="9.5" r="1.1" />
        </svg>
      );
    case 'decision':
      return (
        <svg {...props}>
          <circle cx="9.5" cy="8" r="3.2" />
          <path d="M3.5 19a6 6 0 0 1 11-3.2" />
          <path d="M15.5 17.5l2 2 3.5-3.8" />
        </svg>
      );
    case 'feedback':
      return (
        <svg {...props}>
          <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-4.5 3v-3A2.5 2.5 0 0 1 4 14.5z" />
          <path d="M8.5 10.5l2 2 4.5-4.5" />
        </svg>
      );
    case 'goals':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 12l5.5-5.5" />
        </svg>
      );
    case 'scope':
      return (
        <svg {...props}>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M9 8h6M9 12h6M9 16h4" />
        </svg>
      );
    case 'reviews':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M8 12l2.5 2.5L16 9" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3.5" />
          <path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9" />
        </svg>
      );
  }
}

/** Clean SVG icons for Contact Us detail rows and social actions. */
function ContactBadgeIcon({ kind }: { kind: 'email' | 'phone' | 'telegram' | 'tiktok' | 'location' | 'hours' }) {
  const props = {
    width: 19,
    height: 19,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (kind) {
    case 'email':
      return (
        <svg {...props}>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M4 7l8 6 8-6" />
        </svg>
      );
    case 'phone':
      return (
        <svg {...props}>
          <path d="M5.5 4h3.2l1.6 4.2-2 1.8a14.5 14.5 0 0 0 5.7 5.7l1.8-2L20 15.3v3.2a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 4 5.6 1.5 1.5 0 0 1 5.5 4z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg {...props}>
          <path d="M21 4L3.5 11.2l5.7 2.1L18 7l-6.6 7.7v4.3l3.1-3.1 4.1 2.9L21 4z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg {...props}>
          <path d="M14 4v10.5a3.5 3.5 0 1 1-2.8-3.4" />
          <path d="M14 4c.8 2.4 2.6 4 5 4.2" />
        </svg>
      );
    case 'location':
      return (
        <svg {...props}>
          <path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 1 0-13 0c0 5.4 6.5 11 6.5 11z" />
          <circle cx="12" cy="10" r="2.3" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.2 2" />
        </svg>
      );
  }
}

/** Crisp icons for the 6 "Why Choose EZON?" cards on Home. */
function WhyBadgeIcon({ index }: { index: number }) {
  const props = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (index % 6) {
    case 0:
      return (
        <svg {...props}>
          <rect x="3" y="3" width="8" height="8" rx="1.8" />
          <rect x="13" y="3" width="8" height="8" rx="1.8" />
          <rect x="3" y="13" width="8" height="8" rx="1.8" />
          <rect x="13" y="13" width="8" height="8" rx="1.8" />
        </svg>
      );
    case 1:
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
        </svg>
      );
    case 2:
      return (
        <svg {...props}>
          <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
          <circle cx="15" cy="7" r="2" />
          <circle cx="9" cy="12" r="2" />
          <circle cx="17" cy="17" r="2" />
        </svg>
      );
    case 3:
      return (
        <svg {...props}>
          <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7.5a2.5 2.5 0 0 1-2.5 2.5H9l-4.5 3v-3A2.5 2.5 0 0 1 4 14z" />
          <path d="M8.5 10h7" />
        </svg>
      );
    case 4:
      return (
        <svg {...props}>
          <path d="M12 3l2.6 5.3 5.9.9-4.3 4.2 1 5.9L12 16.5 6.8 19.3l1-5.9L3.5 9.2l5.9-.9L12 3z" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
  }
}

function getRoute(): RouteKey {
  const raw = (window.location.hash.slice(1) || 'home').split('?')[0].replace(/^\/+/, '');
  return raw in T ? (raw as RouteKey) : '404';
}

function getHashQuery(): URLSearchParams {
  const raw = window.location.hash.slice(1);
  const qIndex = raw.indexOf('?');
  return new URLSearchParams(qIndex >= 0 ? raw.slice(qIndex + 1) : '');
}

const TIMELINE_OPTIONS = [
  'Flexible / Exploring',
  '2–4 weeks',
  '1–2 months',
  'Ongoing monthly',
];

export default function App() {
  const [route, setRoute] = useState<RouteKey>(getRoute);
  const [menuOpen, setMenuOpen] = useState(false);
  const [wf, setWf] = useState('All');
  const [workSearch, setWorkSearch] = useState('');
  const [workSort, setWorkSort] = useState<'Newest' | 'Category' | 'Featured'>('Newest');
  const [workTech, setWorkTech] = useState('');
  const [showAllTech, setShowAllTech] = useState(false);
  const [workLimit, setWorkLimit] = useState(6);
  const [inf, setInf] = useState('All');
  const [insightSearch, setInsightSearch] = useState('');
  const [insightSort, setInsightSort] = useState<'Newest' | 'Oldest' | 'Category'>('Newest');
  const [insightTopic, setInsightTopic] = useState('');
  const [showAllTopics, setShowAllTopics] = useState(false);
  const [insightLimit, setInsightLimit] = useState(6);
  const [selectedInsight, setSelectedInsight] = useState<InsightItem | null>(null);
  const [copiedInsightUrl, setCopiedInsightUrl] = useState(false);
  const [svf, setSvf] = useState<ServiceFilter>('All Services');
  const [activeProcessPhase, setActiveProcessPhase] = useState<ProcessStepItem['phase'] | ''>('');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [quoteServices, setQuoteServices] = useState<string[]>([]);
  const [quoteTimeline, setQuoteTimeline] = useState<string>(TIMELINE_OPTIONS[1]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [openContactFaq, setOpenContactFaq] = useState<number | null>(0);
  const [copiedContactField, setCopiedContactField] = useState<'email' | 'phone' | null>(null);

  const [projects, setProjects] = useState<ProjectItem[]>(PR);
  const [services, setServices] = useState<ServiceItem[]>(SV);
  const [bundles, setBundles] = useState<ServiceBundle[]>(SERVICE_BUNDLES);
  const [engagementModels, setEngagementModels] = useState<EngagementModel[]>(ENGAGEMENT_MODELS);
  const [servicesFaq, setServicesFaq] = useState<FaqItem[]>(SERVICES_FAQ);
  const [insights, setInsights] = useState<InsightItem[]>(IN);
  const [team, setTeam] = useState<TeamMember[]>(TEAM);
  const [contact, setContact] = useState<ContactSettings>(DEFAULT_CONTACT);
  const [homeCms, setHomeCms] = useState<HomeCms>(DEFAULT_HOME_CMS);
  const [aboutCms, setAboutCms] = useState<AboutCms>(DEFAULT_ABOUT_CMS);
  const [processCms, setProcessCms] = useState<ProcessCms>(DEFAULT_PROCESS_CMS);
  const [contactCms, setContactCms] = useState<ContactCms>(DEFAULT_CONTACT_CMS);
  const [siteContentReady, setSiteContentReady] = useState(false);
  const [fromBackend, setFromBackend] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminAuthUser | null>(null);

  const [nm, setNm] = useState('');
  const [em, setEm] = useState('');
  const [ph, setPh] = useState('');
  const [og, setOg] = useState('');
  const [svc, setSvc] = useState('');
  const [bd, setBd] = useState('');
  const [ms, setMs] = useState('');
  const [msgOpt, setMsgOpt] = useState('custom');
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hpf, setHpf] = useState('');
  const [errs, setErrs] = useState<{ nm?: string; em?: string; svc?: string; ms?: string; privacy?: string }>({});
  const [st, setSt] = useState<{
    type: 'ok' | 'bad' | 'timeout';
    url?: string;
    dbSaved?: boolean;
    delivered?: boolean;
    routedToName?: string;
    routedToEmail?: string;
  } | null>(null);

  const loadContent = useCallback(async () => {
    const bundle = await fetchSiteContent();
    setProjects(bundle.projects);
    setServices(bundle.services);
    setBundles(bundle.bundles);
    setEngagementModels(bundle.engagementModels);
    setServicesFaq(bundle.servicesFaq);
    setInsights(bundle.insights);
    setTeam(bundle.team);
    setContact(bundle.contact);
    setHomeCms(bundle.homeCms);
    setAboutCms(bundle.aboutCms);
    setProcessCms(bundle.processCms);
    setContactCms(bundle.contactCms);
    setSiteContentReady(bundle.siteContentReady);
    setFromBackend(bundle.fromBackend);
  }, []);

  useEffect(() => {
    void loadContent();
    void verifyCurrentAdmin().then((u) => setAdminUser(u));
  }, [loadContent]);

  useEffect(() => {
    const syncContactFromHash = () => {
      if (getRoute() !== 'contact') return;
      const params = getHashQuery();
      const rawStep = (params.get('step') || '').trim();
      const rawServices = (params.get('services') || '').trim();
      const rawBundle = (params.get('bundle') || '').trim();
      const rawTimeline = (params.get('timeline') || '').trim();

      if (rawStep === 'Initial Consultation') {
        setSvc('Initial Consultation');
        setMsgOpt('custom');
        setMs(
          'Hello EZON Digital Solutions,\n\nI would like to start at Step 1 (Initial Consultation) to discuss my project goals and next steps.',
        );
        return;
      }

      if (!rawServices && !rawBundle && !rawTimeline) return;

      const list = rawServices
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      if (!rawBundle && list.length === 1 && (list[0] === 'Initial Consultation' || services.some((s) => s.title === list[0]))) {
        setSvc(list[0]);
      } else {
        setSvc('Multiple / Not Sure Yet');
      }

      const lines: string[] = ['Hello EZON Digital Solutions,'];
      if (rawBundle) {
        lines.push(`I am interested in the ${rawBundle} bundle.`);
      }
      if (list.length > 0) {
        lines.push('Selected services:', ...list.map((name) => `- ${name}`));
      }
      if (rawTimeline) {
        lines.push(`Preferred timeline: ${rawTimeline}`);
      }
      lines.push('', 'Please share next steps and details on how we can begin.');
      setMsgOpt('custom');
      setMs(lines.join('\n'));
    };

    syncContactFromHash();
    const onHash = () => {
      const next = getRoute();
      setRoute(next);
      if (next !== 'process') setActiveProcessPhase('');
      setMenuOpen(false);
      syncContactFromHash();
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [services]);

  useEffect(() => {
    const title = route === '404' ? 'Page not found' : T[route];
    document.title = `${title} | EZON Digital Solutions`;
  }, [route]);

  useEffect(() => {
    if (route !== 'insights') return;
    const slug = (getHashQuery().get('article') || '').trim();
    if (!slug) return;
    const matched = insights.find((item) => insightSlug(item) === slug);
    if (matched) {
      setSelectedInsight(matched);
      setCopiedInsightUrl(false);
    }
  }, [route, insights]);

  useEffect(() => {
    if (!selectedProject && !selectedService && !selectedInsight) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedProject(null);
        setSelectedService(null);
        setSelectedInsight(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProject, selectedService, selectedInsight]);

  useEffect(() => {
    if (
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const cards = Array.from(document.querySelectorAll<HTMLElement>('#main .card'));
    if (cards.length === 0) return;
    const vh = window.innerHeight || 900;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          el.classList.add('is-visible');
          obs.unobserve(el);
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
    );
    cards.forEach((el, i) => {
      el.classList.remove('reveal', 'is-visible');
      const rect = el.getBoundingClientRect();
      if (rect.top < vh * 0.96) {
        el.classList.add('is-visible');
      } else {
        el.style.setProperty('--reveal-delay', `${(i % 4) * 55}ms`);
        el.classList.add('reveal');
        obs.observe(el);
      }
    });
    return () => obs.disconnect();
  }, [route, projects, services, bundles, engagementModels, servicesFaq, insights, team, homeCms, aboutCms, processCms, contactCms, wf, workSearch, workSort, workTech, workLimit, inf, insightSearch, insightSort, insightTopic, insightLimit, svf]);

  const coreWorkCats = ['All', 'Web', 'Marketing', 'Video', 'Photography', 'Social'];
  const workCats = [...new Set([...coreWorkCats, ...projects.map((p) => p.category)])];
  const coreInsightCats = ['All', 'Digital Marketing', 'Web', 'Video', 'Social Media', 'Business'];
  const insightCats = [...new Set([...coreInsightCats, ...insights.map((a) => a.category)])];
  const featuredProjects = projects.filter((p) => p.featured);
  const homeFeatured = (featuredProjects.length > 0 ? featuredProjects : projects).slice(0, 6);
  const safeTelegramUrl = sanitizeExternalUrl(contact.telegramUrl) || DEFAULT_CONTACT.telegramUrl;
  const safeTiktokUrl = sanitizeExternalUrl(contact.tiktokUrl) || DEFAULT_CONTACT.tiktokUrl;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSt(null);
    const v = { nm: nm.trim(), em: em.trim(), svc, ms: ms.trim() };
    const er = {
      nm: v.nm.length < 2 ? 'Enter your name.' : '',
      em: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.em) ? '' : 'Enter a valid email address.',
      svc: v.svc ? '' : 'Choose a service.',
      ms: v.ms.length < 10 ? 'Write at least 10 characters.' : '',
      privacy: agreePrivacy ? '' : 'Please agree to the privacy notice before sending.',
    };
    setErrs(er);
    if (er.nm || er.em || er.svc || er.ms || er.privacy) return;
    if (hpf) return;

    setSubmitting(true);

    // 1. Save to Supabase Postgres FIRST so DB triggers route & notify assigned admins regardless of email outcome.
    const dbRes = await submitServiceRequest({
      name: v.nm,
      email: v.em,
      phone: ph,
      organization: og,
      service: v.svc,
      budget: bd,
      message: v.ms,
    });

    const assignedEntry = findAdminEntry(dbRes.routing.assignedAdmin, DEFAULT_ADMIN_DIRECTORY);
    const superadminEmail = 'ermiasgesgis@gmail.com';
    const fallbackSuperEmail = (contact.companyEmail || superadminEmail).trim();
    const targetEmail = assignedEntry.email || fallbackSuperEmail;

    const ccEmails: string[] = [];
    dbRes.routing.ccAdmins.forEach((key) => {
      const ccAdmin = findAdminEntry(key, DEFAULT_ADMIN_DIRECTORY);
      if (ccAdmin.email && ccAdmin.email.toLowerCase() !== targetEmail.toLowerCase() && !ccEmails.includes(ccAdmin.email)) {
        ccEmails.push(ccAdmin.email);
      }
    });
    [fallbackSuperEmail, superadminEmail].forEach((extraEmail) => {
      if (
        extraEmail &&
        extraEmail.toLowerCase() !== targetEmail.toLowerCase() &&
        !ccEmails.some((e) => e.toLowerCase() === extraEmail.toLowerCase())
      ) {
        ccEmails.push(extraEmail);
      }
    });

    const adminPortalLink = `${window.location.origin}/#/admin?tab=requests&request=${encodeURIComponent(dbRes.requestId)}`;
    const body = `Name: ${v.nm}\nEmail: ${v.em}\nPhone: ${ph || '-'}\nOrganization: ${og || '-'}\nService: ${v.svc}\nBudget: ${bd || '-'}\nRouted To: ${assignedEntry.name}\n\nMessage:\n${v.ms}\n\nView Notification in Admin Portal:\n${adminPortalLink}`;
    const ccQuery = ccEmails.length > 0 ? `&cc=${encodeURIComponent(ccEmails.join(','))}` : '';
    const mailtoUrl = `mailto:${targetEmail}?subject=${encodeURIComponent(`New Request: ${v.svc} — ${v.nm}`)}${ccQuery}&body=${encodeURIComponent(body)}`;

    // 2. Attempt automated server-side email delivery next; failures never block the saved submission.
    const emailRes = dbRes.savedToDb
      ? await sendRequestEmailNotification(dbRes.requestId)
      : { delivered: false, reason: 'db_not_saved' };

    const resetSubmittedForm = () => {
      setNm('');
      setEm('');
      setPh('');
      setOg('');
      setBd('');
      setMs('');
      setMsgOpt('custom');
      setAgreePrivacy(false);
    };

    if (emailRes.delivered) {
      setSubmitting(false);
      setSt({
        type: 'ok',
        url: mailtoUrl,
        dbSaved: dbRes.savedToDb,
        delivered: true,
        routedToName: assignedEntry.name,
        routedToEmail: targetEmail,
      });
      if (dbRes.savedToDb) resetSubmittedForm();
      return;
    }

    if (emailRes.reason) {
      console.warn('[EZON email notification fallback]', emailRes.reason);
    }

    // 3. Reliable fallback mailto draft pre-addressed to the assigned admin with blur/visibility/timeout detection.
    let settled = false;

    const cleanup = () => {
      window.removeEventListener('blur', handleAppHandoff);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearTimeout(fallbackTimer);
    };

    const handleAppHandoff = () => {
      if (settled) return;
      settled = true;
      cleanup();
      setSubmitting(false);
      setSt({
        type: 'ok',
        url: mailtoUrl,
        dbSaved: dbRes.savedToDb,
        delivered: false,
        routedToName: assignedEntry.name,
        routedToEmail: targetEmail,
      });
      if (dbRes.savedToDb) resetSubmittedForm();
    };

    const handleVisibility = () => {
      if (document.hidden) handleAppHandoff();
    };

    const fallbackTimer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      setSubmitting(false);
      setSt({
        type: dbRes.savedToDb ? 'ok' : 'timeout',
        url: mailtoUrl,
        dbSaved: dbRes.savedToDb,
        delivered: false,
        routedToName: assignedEntry.name,
        routedToEmail: targetEmail,
      });
      if (dbRes.savedToDb) resetSubmittedForm();
    }, 1800);

    window.addEventListener('blur', handleAppHandoff);
    document.addEventListener('visibilitychange', handleVisibility);

    window.setTimeout(() => {
      try {
        window.location.href = mailtoUrl;
      } catch {
        if (!settled) {
          settled = true;
          cleanup();
          setSubmitting(false);
          setSt({
            type: dbRes.savedToDb ? 'ok' : 'bad',
            url: mailtoUrl,
            dbSaved: dbRes.savedToDb,
            delivered: false,
            routedToName: assignedEntry.name,
            routedToEmail: targetEmail,
          });
        }
      }
    }, 220);
  };

  return (
    <>
      <a
        href="#main"
        className="hp"
        style={{ top: -70, left: 8, background: '#fff', padding: 6, zIndex: 200 }}
        onFocus={(e) => {
          e.currentTarget.classList.remove('hp');
          e.currentTarget.style.top = '8px';
        }}
        onBlur={(e) => {
          e.currentTarget.classList.add('hp');
          e.currentTarget.style.top = '-70px';
        }}
      >
        Skip to content
      </a>

      <div className="top">
        <div className="wrap">
          <span>
            <a href={`mailto:${contact.companyEmail}`}>{contact.companyEmail}</a> &nbsp;|&nbsp; Ethiopia
          </span>
          <span className="tg">Innovating Today. Shaping Tomorrow.</span>
          <span>
            <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">Telegram</a>
          </span>
        </div>
      </div>

      <header>
        <div className="wrap">
          <a className="logo" href="#home" aria-label="EZON Digital Solutions home">
            <img src={LOGO_SRC} alt="EZON Digital Solutions" />
          </a>
          <nav aria-label="Main">
            <button
              className="burger"
              type="button"
              aria-expanded={menuOpen}
              aria-controls="nv"
              onClick={() => setMenuOpen((o) => !o)}
            >
              Menu
            </button>
            <ul id="nv" className={menuOpen ? 'open' : ''}>
              {NAV_LINKS.map(([key, label]) => (
                <li key={key}>
                  <a
                    className="l"
                    href={`#${key}`}
                    aria-current={route === key ? 'page' : undefined}
                  >
                    {label}
                  </a>
                </li>
              ))}
              <li>
                {route === 'contact' ? (
                  <button
                    type="button"
                    className="btn sm nav-quote-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setMenuOpen(false);
                      document.getElementById('contact-quote-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      window.setTimeout(() => {
                        document.getElementById('nm')?.focus({ preventScroll: true });
                      }, 320);
                    }}
                  >
                    Start a Request &darr;
                  </button>
                ) : (
                  <a className="btn sm" href="#contact">Start a Request</a>
                )}
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        {route === 'home' && (
          <div className="page">
            <section className="hero">
              <div className="hero-media">
                <img
                  src={safeImgSrc(homeCms.heroImageUrl) || '/hero-ezon.jpg'}
                  alt="EZON Digital Solutions team"
                  className="hero-photo"
                  loading="eager"
                  decoding="async"
                />
              </div>
              <div className="wrap">
                <div className="hero-copy">
                  <h1>{homeCms.heroHeadline}</h1>
                  <p className="tag">{homeCms.heroTagline}</p>
                  <p>{homeCms.heroDescription}</p>
                  <div className="row">
                    <a className="btn" href="#contact">{homeCms.heroPrimaryCta}</a>
                    <a className="btn o" href="#services">{homeCms.heroSecondaryCta}</a>
                  </div>
                </div>
              </div>
            </section>

            <section className="sec">
              <div className="wrap">
                <span className="eyebrow">What We Do</span>
                <h2>Our Services</h2>
                <p className="lead">Six core services that work together, so your brand looks and sounds consistent everywhere.</p>
                <div className="g g3">
                  {services.map((s) => {
                    const imgSrc = safeImgSrc(s.image);
                    return (
                      <article key={s.id || s.title} className="card">
                        {imgSrc && <img className="svc-cover" src={imgSrc} alt={s.title} loading="lazy" />}
                        <h3>{s.title}</h3>
                        <p>{s.summary}</p>
                      </article>
                    );
                  })}
                </div>
                <p style={{ marginTop: 28 }}><a className="btn o" href="#services">See all services</a></p>
              </div>
            </section>

            <section className="sec alt home-about-sec">
              <div className="wrap">
                <div className="home-about-top">
                  <div className="home-about-copy">
                    <span className="eyebrow">{homeCms.aboutEyebrow}</span>
                    <h2>{homeCms.aboutHeading}</h2>
                    <p className="home-about-tag">{homeCms.aboutTagline}</p>
                    <p>{homeCms.aboutParagraph1}</p>
                    <p className="home-about-note">{homeCms.aboutParagraph2}</p>
                    <div className="home-about-actions">
                      <a className="btn o" href="#about">{homeCms.aboutButtonLabel}</a>
                    </div>
                  </div>

                  <aside className="card home-about-panel" aria-label="EZON highlights">
                    <span className="home-panel-kicker">{homeCms.panelKicker}</span>
                    <h3>{homeCms.panelHeading}</h3>
                    <ul className="home-panel-list">
                      {homeCms.panelHighlights.map((item) => (
                        <li key={item.title}>
                          <CheckMark />
                          <div>
                            <strong>{item.title}</strong>
                            <span>{item.description}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="home-panel-tags">
                      {homeCms.panelTags.map((tag) => (
                        <span key={tag} className="about-tag">{tag}</span>
                      ))}
                    </div>
                  </aside>
                </div>

                <div className="home-why-block">
                  <div className="home-why-head">
                    <span className="eyebrow">{homeCms.whyEyebrow}</span>
                    <h2>{homeCms.whyHeading}</h2>
                    <p className="lead" style={{ marginBottom: 26 }}>{homeCms.whyLead}</p>
                  </div>
                  <div className="g g3 home-why-grid">
                    {homeCms.whyItems.map((item, idx) => (
                      <article key={item.title} className="card val-card why-card">
                        <div className="why-ico">
                          <WhyBadgeIcon index={idx} />
                        </div>
                        <h3>{item.title}</h3>
                        <p>{item.description}</p>
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="sec">
              <div className="wrap">
                <span className="eyebrow">Portfolio</span>
                <h2>Featured Projects</h2>
                <p className="lead">
                  Selected work delivered across web development, marketing, media, and creative production.
                </p>
                <div className="g g3">
                  {homeFeatured.map((p) => (
                    <ProjectCard key={p.id || p.title} project={p} onViewDetails={() => setSelectedProject(p)} />
                  ))}
                </div>
                <p style={{ marginTop: 28 }}>
                  <a className="btn o" href="#work" onClick={() => setWf('All')}>View all projects</a>
                </p>
              </div>
            </section>

            <section className="sec alt">
              <div className="wrap">
                <span className="eyebrow">{homeCms.miniProcessEyebrow}</span>
                <h2>{homeCms.miniProcessHeading}</h2>
                <p className="lead">{homeCms.miniProcessLead}</p>
                <div className="steps">
                  {homeCms.miniProcessSteps.map((step) => (
                    <div key={step.title} className="card step">
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="cta">
              <div className="wrap">
                <h2>{homeCms.ctaHeading}</h2>
                <p>{homeCms.ctaText}</p>
                <a className="btn" href="#contact">{homeCms.ctaButtonLabel}</a>
              </div>
            </section>
          </div>
        )}

        {route === 'about' && (
          <div className="page about-page">
            <div className="pg about-pg">
              <HeroMesh idSuffix="about" />
              <div className="wrap">
                <nav className="crumb" aria-label="Breadcrumb">
                  <a href="#home">Home</a>
                  <span aria-hidden="true">/</span>
                  <span aria-current="page">About Us</span>
                </nav>
                <h1>{aboutCms.heroHeading}</h1>
                <p>{aboutCms.heroParagraph1}</p>
                <p>{aboutCms.heroParagraph2}</p>
                <div className="about-tags" aria-label="Core capabilities">
                  {aboutCms.heroPills.map((label) => (
                    <span key={label} className="about-tag">{label}</span>
                  ))}
                </div>
              </div>
            </div>

            <section className="sec alt about-sec mv-sec">
              <div className="wrap">
                <span className="eyebrow">Mission &amp; Vision</span>
                <h2>Purpose &amp; Direction</h2>
                <div className="g g2" style={{ marginTop: 22 }}>
                  <article className="card mv-card">
                    <span className="mv-watermark" aria-hidden="true">
                      <AboutBadgeIcon kind="mission" size={126} />
                    </span>
                    <div className="about-ico">
                      <AboutBadgeIcon kind="mission" />
                    </div>
                    <h3>{aboutCms.missionTitle}</h3>
                    <p>{aboutCms.missionText}</p>
                    <p className="mv-impact">{aboutCms.missionImpact}</p>
                  </article>
                  <article className="card mv-card">
                    <span className="mv-watermark" aria-hidden="true">
                      <AboutBadgeIcon kind="vision" size={126} />
                    </span>
                    <div className="about-ico">
                      <AboutBadgeIcon kind="vision" />
                    </div>
                    <h3>{aboutCms.visionTitle}</h3>
                    <p>{aboutCms.visionText}</p>
                    <p className="mv-impact">{aboutCms.visionImpact}</p>
                  </article>
                </div>
              </div>
            </section>

            <section className="sec about-sec">
              <div className="wrap">
                <span className="eyebrow">{aboutCms.valuesEyebrow}</span>
                <h2>{aboutCms.valuesHeading}</h2>
                <div className="g g3" style={{ marginTop: 22 }}>
                  {aboutCms.values.map((v) => (
                    <article key={v.title} className="card val-card">
                      <div className="about-ico sm">
                        <AboutBadgeIcon kind={v.icon || v.title} />
                      </div>
                      <h3>{v.title}</h3>
                      <p>{v.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section className="sec alt about-sec">
              <div className="wrap">
                <span className="eyebrow">Leadership Team</span>
                <h2>Meet Our Team</h2>
                <p className="lead">The specialists behind EZON Digital Solutions.</p>
                <div className="g g4">
                  {team.map((m) => {
                    const photoSrc = safeImgSrc(m.photo);
                    const isAbel = m.name.trim().toLowerCase() === 'abel' || photoSrc.toLowerCase().includes('abel.');
                    return (
                      <article key={m.id || m.name} className="card team-card">
                        {photoSrc ? (
                          <div className="team-avatar-ring">
                            <img
                              className={isAbel ? 'team-avatar-img team-avatar-img--abel' : 'team-avatar-img'}
                              src={photoSrc}
                              alt={m.name}
                            />
                          </div>
                        ) : (
                          <div className="team-avatar-ring team-avatar-fallback" aria-hidden="true">
                            {m.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <h3 className="team-name">{m.name}</h3>
                        <p className="team-role">{m.role}</p>
                        <p className="team-skills">{m.specialty}</p>
                        <p className="team-bio">{m.bio}</p>
                        {(m.email || m.tg) && (
                          <div className="team-links">
                            {m.email && (
                              <a className="team-link" href={`mailto:${m.email}`}>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <rect x="3" y="5" width="18" height="14" rx="2" />
                                  <path d="M3 7l9 6 9-6" />
                                </svg>
                                <span>{m.email}</span>
                              </a>
                            )}
                            {m.tg && (
                              <a
                                className="team-link"
                                href={`https://t.me/${m.tg.replace(/^@/, '')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M21 4L3 11l6.5 2.5L18 7l-6.5 8.5V20l3.2-3.5L18 18.5 21 4z" />
                                </svg>
                                <span>{m.tg}</span>
                              </a>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {route === 'services' && (
          <div className="page">
            <div className="pg about-pg">
              <HeroMesh idSuffix="services" />
              <div className="wrap">
                <nav className="crumb" aria-label="Breadcrumb">
                  <a href="#home">Home</a>
                  <span aria-hidden="true">/</span>
                  <span aria-current="page">Services</span>
                </nav>
                <h1>Our Services</h1>
                <p>Everything you need to build and grow your digital presence.</p>
              </div>
            </div>
            <section className="sec">
              <div className="wrap">
                <span className="eyebrow">Service Catalog</span>
                <div className="filters" role="group" aria-label="Filter services" style={{ marginTop: 12, marginBottom: 20 }}>
                  {SERVICE_FILTERS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={svf === cat}
                      onClick={() => setSvf(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="trust-strip" role="list" aria-label="Service commitments">
                  {['Clear Scope', 'On-Time Delivery', 'Post-Launch Support'].map((item) => (
                    <span key={item} className="trust-item" role="listitem">
                      <CheckMark />
                      {item}
                    </span>
                  ))}
                </div>
                <div className="g g3">
                  {services
                    .filter((s) => matchesServiceFilter(s.title, svf))
                    .map((s) => {
                      const imgSrc = safeImgSrc(s.image);
                      return (
                        <article key={s.id || s.title} className="card svc-card">
                          {imgSrc && (
                            <div className="svc-media">
                              <img className="svc-cover" src={imgSrc} alt={s.title} loading="lazy" />
                            </div>
                          )}
                          <h3>{s.title}</h3>
                          <p className="svc-summary">{s.summary}</p>
                          <h4 className="svc-label">Benefits</h4>
                          <ul className="svc-list">
                            {s.benefits.map((b) => (
                              <li key={b}>
                                <CheckMark />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                          <h4 className="svc-label">What we offer</h4>
                          <ul className="svc-list svc-offerings">
                            {s.offerings.map((o) => (
                              <li key={o}>
                                <CheckMark />
                                <span>{o}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="svc-actions">
                            <a
                              className="btn sm"
                              href="#contact"
                              onClick={() => {
                                setSvc(s.title);
                                setMsgOpt('custom');
                                setMs('');
                              }}
                            >
                              Request this service
                            </a>
                            <button
                              type="button"
                              className="svc-scope-link"
                              onClick={() => setSelectedService(s)}
                            >
                              Full Scope &rarr;
                            </button>
                          </div>
                        </article>
                      );
                    })}
                </div>
              </div>
            </section>

            <section className="sec alt">
              <div className="wrap">
                <span className="eyebrow">Tailored Packages</span>
                <h2>Popular Service Bundles</h2>
                <p className="lead">
                  Ready-to-start combinations built for teams launching a brand, producing campaign visuals, or scaling monthly growth.
                </p>
                <div className="g g3">
                  {bundles.map((bundle) => {
                    const href = `#contact?bundle=${encodeURIComponent(bundle.title)}&services=${encodeURIComponent(bundle.included.join(', '))}`;
                    return (
                      <article key={bundle.id || bundle.title} className="card bundle-card">
                        <h3>{bundle.title}</h3>
                        <p className="svc-summary" style={{ marginBottom: 16 }}>{bundle.description}</p>
                        <div className="pills bundle-pills">
                          {bundle.included.map((inc) => (
                            <span key={inc} className="pill">{inc}</span>
                          ))}
                        </div>
                        <a className="btn sm" href={href}>
                          Request This Bundle
                        </a>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="sec">
              <div className="wrap">
                <span className="eyebrow">Engagement Models</span>
                <h2>Ways to Work With Us</h2>
                <p className="lead">Flexible collaboration structures matched to your scope, pace, and internal resources.</p>
                <div className="g g3">
                  {engagementModels.map((model) => (
                    <article key={model.id || model.title} className="card mv-card">
                      <div className="about-ico">
                        <EngagementIcon kind={model.icon} />
                      </div>
                      <h3>{model.title}</h3>
                      <p style={{ marginBottom: 14 }}>{model.description}</p>
                      <ul className="svc-list" style={{ marginTop: 'auto' }}>
                        {model.points.map((pt) => (
                          <li key={pt}>
                            <CheckMark />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section className="sec alt">
              <div className="wrap">
                <span className="eyebrow">Interactive Selector</span>
                <h2>Build Your Quote</h2>
                <p className="lead">Select one or more services and your preferred timeline to pre-fill the quote form.</p>
                <div className="card quote-builder">
                  <div className="quote-grid">
                    <div>
                      <span className="quote-group-label">1. Choose services</span>
                      <div className="quote-checks">
                        {services.map((s) => {
                          const checked = quoteServices.includes(s.title);
                          return (
                            <label key={s.id || s.title} className={checked ? 'quote-check is-checked' : 'quote-check'}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setQuoteServices((prev) => [...prev, s.title]);
                                  } else {
                                    setQuoteServices((prev) => prev.filter((item) => item !== s.title));
                                  }
                                }}
                              />
                              <span>{s.title}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                    <div className="quote-side">
                      <div>
                        <label htmlFor="quote-timeline">2. Preferred timeline</label>
                        <select
                          id="quote-timeline"
                          value={quoteTimeline}
                          onChange={(e) => setQuoteTimeline(e.target.value)}
                        >
                          {TIMELINE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>
                      <p className="quote-count">
                        {quoteServices.length === 0
                          ? 'No service selected yet — you can still continue with your timeline.'
                          : `${quoteServices.length} ${quoteServices.length === 1 ? 'service' : 'services'} selected for your quote request.`}
                      </p>
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => {
                          const params = new URLSearchParams();
                          if (quoteServices.length > 0) {
                            params.set('services', quoteServices.join(', '));
                          }
                          if (quoteTimeline) {
                            params.set('timeline', quoteTimeline);
                          }
                          const query = params.toString();
                          window.location.hash = query ? `#contact?${query}` : '#contact';
                        }}
                      >
                        Continue to Quote Form &rarr;
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="sec">
              <div className="wrap">
                <span className="eyebrow">Common Questions</span>
                <h2>Services FAQ</h2>
                <div className="faq-list" style={{ marginTop: 22 }}>
                  {servicesFaq.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <article key={item.id || item.question} className="faq-item">
                        <button
                          type="button"
                          className="faq-q"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                        >
                          <span>{item.question}</span>
                          <svg
                            className={isOpen ? 'faq-chev open' : 'faq-chev'}
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M6 9l6 6 6-6" />
                          </svg>
                        </button>
                        {isOpen && <p className="faq-a">{item.answer}</p>}
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="cta">
              <div className="wrap">
                <h2>Not Sure Which Service You Need?</h2>
                <p>Tell us your goal and we&apos;ll recommend the right starting point.</p>
                <a
                  className="btn"
                  href="#contact"
                  onClick={() => {
                    setSvc('Other / Not sure');
                    setMsgOpt('custom');
                    setMs('');
                  }}
                >
                  Get a Recommendation
                </a>
              </div>
            </section>
          </div>
        )}

        {route === 'work' && (() => {
          const spotlight = projects.find((p) => p.featured) || projects[0];
          const spotlightCover = spotlight ? safeImgSrc(spotlight.imageUrl) : '';
          const allTechTags = Array.from(new Set(projects.flatMap((p) => p.tags)));
          const q = workSearch.trim().toLowerCase();

          const filteredWork = projects
            .filter((p) => wf === 'All' || p.category === wf)
            .filter((p) => !workTech || p.tags.some((t) => t.toLowerCase() === workTech.toLowerCase()))
            .filter((p) => {
              if (!q) return true;
              const hay = `${p.title} ${p.description} ${p.category} ${p.industry || ''} ${p.service} ${p.tags.join(' ')}`.toLowerCase();
              return hay.includes(q);
            });

          const sortedWork = [...filteredWork].sort((a, b) => {
            if (workSort === 'Category') {
              return a.category.localeCompare(b.category) || a.title.localeCompare(b.title);
            }
            if (workSort === 'Featured') {
              return Number(Boolean(b.featured)) - Number(Boolean(a.featured));
            }
            return 0;
          });

          const visibleWork = sortedWork.slice(0, workLimit);
          const remainingCount = Math.max(0, sortedWork.length - visibleWork.length);

          const webCount = projects.filter((p) => p.category.toLowerCase() === 'web').length;
          const mediaCount = projects.filter((p) => ['video', 'photography'].includes(p.category.toLowerCase())).length;
          const marketingCount = projects.filter((p) => ['marketing', 'social'].includes(p.category.toLowerCase())).length;

          return (
            <div className="page work-page">
              <div className="pg about-pg">
                <HeroMesh idSuffix="work" />
                <div className="wrap">
                  <nav className="crumb" aria-label="Breadcrumb">
                    <a href="#home">Home</a>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page">Our Work</span>
                  </nav>
                  <h1>Our Work</h1>
                  <p>Projects across web development, digital marketing, photography, and creative production.</p>
                </div>
              </div>

              <section className="sec">
                <div className="wrap">
                  <div className="work-stats" aria-label="Portfolio summary">
                    <div className="work-stat">
                      <strong>{projects.length}</strong>
                      <span>Total Projects</span>
                    </div>
                    <div className="work-stat">
                      <strong>{webCount}</strong>
                      <span>Web Projects</span>
                    </div>
                    <div className="work-stat">
                      <strong>{mediaCount}</strong>
                      <span>Media Projects</span>
                    </div>
                    <div className="work-stat">
                      <strong>{marketingCount}</strong>
                      <span>Marketing &amp; Social</span>
                    </div>
                  </div>

                  {spotlight && (
                    <article className="card spotlight-card">
                      <div className={spotlightCover ? 'spotlight-media has-img' : 'spotlight-media'} aria-hidden="true">
                        <span className="thumb-badge">Featured &bull; {spotlight.category}</span>
                        {spotlightCover ? (
                          <img className="thumb-photo" src={spotlightCover} alt={spotlight.title} loading="lazy" />
                        ) : (
                          <ProjectIcon kind={spotlight.icon} />
                        )}
                      </div>
                      <div className="spotlight-body">
                        <div className="spotlight-meta">
                          <span className="eyebrow" style={{ marginBottom: 0 }}>Featured Spotlight</span>
                          {spotlight.industry && <span className="pill pill-ind">{spotlight.industry}</span>}
                        </div>
                        <h2>{spotlight.title}</h2>
                        <p>{spotlight.description}</p>
                        <ul className="svc-list spotlight-list">
                          {(spotlight.highlights.length > 0 ? spotlight.highlights.slice(0, 3) : spotlight.tags).map((item) => (
                            <li key={item}>
                              <CheckMark />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                        <div className="row" style={{ marginTop: 'auto' }}>
                          <button
                            type="button"
                            className="btn sm"
                            onClick={() => setSelectedProject(spotlight)}
                          >
                            View Case Study &rarr;
                          </button>
                        </div>
                      </div>
                    </article>
                  )}

                  <span className="eyebrow">Portfolio Explorer</span>
                  <div className="work-toolbar">
                    <div className="work-search-wrap">
                      <input
                        id="work-search"
                        type="search"
                        aria-label="Search projects"
                        placeholder="Search project title, tech, or industry..."
                        value={workSearch}
                        onChange={(e) => {
                          setWorkSearch(e.target.value);
                          setWorkLimit(6);
                        }}
                      />
                    </div>
                    <div>
                      <select
                        id="work-sort"
                        aria-label="Sort projects"
                        value={workSort}
                        onChange={(e) => {
                          setWorkSort(e.target.value as 'Newest' | 'Category' | 'Featured');
                          setWorkLimit(6);
                        }}
                      >
                        <option value="Newest">Sort: Newest</option>
                        <option value="Category">Sort: Category</option>
                        <option value="Featured">Sort: Featured</option>
                      </select>
                    </div>
                  </div>

                  <div className="filters" role="group" aria-label="Filter projects" style={{ marginBottom: 16 }}>
                    {workCats.map((cat) => {
                      const count = cat === 'All' ? projects.length : projects.filter((p) => p.category === cat).length;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={wf === cat}
                          onClick={() => {
                            setWf(cat);
                            setWorkLimit(6);
                          }}
                        >
                          {cat} ({count})
                        </button>
                      );
                    })}
                  </div>

                  {allTechTags.length > 0 && (() => {
                    const CAPABILITY_LIMIT = 6;
                    const baseTags = showAllTech ? allTechTags : allTechTags.slice(0, CAPABILITY_LIMIT);
                    const visibleTags =
                      !showAllTech && workTech && !baseTags.includes(workTech)
                        ? [...baseTags, workTech]
                        : baseTags;
                    const hasMore = allTechTags.length > CAPABILITY_LIMIT;
                    return (
                      <div className="tech-strip" role="group" aria-label="Technology and capabilities filter">
                        <div className="tech-head">
                          <span className="tech-label">Technology &amp; Capabilities:</span>
                          {hasMore && (
                            <button
                              type="button"
                              className="tech-toggle"
                              aria-expanded={showAllTech}
                              onClick={() => setShowAllTech((prev) => !prev)}
                            >
                              {showAllTech ? 'Show fewer' : `Show all capabilities (${allTechTags.length})`}
                            </button>
                          )}
                        </div>
                        <div className="tech-pills">
                          {visibleTags.map((tag) => {
                            const active = workTech === tag;
                            return (
                              <button
                                key={tag}
                                type="button"
                                className={active ? 'tech-pill is-active' : 'tech-pill'}
                                aria-pressed={active}
                                onClick={() => {
                                  setWorkTech(active ? '' : tag);
                                  setWorkLimit(6);
                                }}
                              >
                                {tag}
                              </button>
                            );
                          })}
                          {workTech && (
                            <button
                              type="button"
                              className="tech-clear"
                              onClick={() => {
                                setWorkTech('');
                                setWorkLimit(6);
                              }}
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {sortedWork.length === 0 ? (
                    <div className="card" style={{ textAlign: 'center', padding: '42px 24px', alignItems: 'center' }}>
                      <h3>No matching projects found</h3>
                      <p style={{ marginBottom: 16 }}>Try clearing your search or selecting another category or capability.</p>
                      <button
                        type="button"
                        className="btn o sm"
                        onClick={() => {
                          setWf('All');
                          setWorkSearch('');
                          setWorkTech('');
                          setWorkSort('Newest');
                          setWorkLimit(6);
                        }}
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="g g3">
                        {visibleWork.map((p) => (
                          <ProjectCard
                            key={p.id || p.title}
                            project={p}
                            showIndustry
                            activeTech={workTech}
                            onViewDetails={() => setSelectedProject(p)}
                          />
                        ))}
                      </div>
                      <div className="work-pager">
                        <span className="work-count">
                          Showing {visibleWork.length} of {sortedWork.length} {sortedWork.length === 1 ? 'project' : 'projects'}
                        </span>
                        <div className="row">
                          {remainingCount > 0 && (
                            <button
                              type="button"
                              className="btn o sm"
                              onClick={() => setWorkLimit((prev) => prev + 6)}
                            >
                              Load More Projects ({remainingCount} remaining)
                            </button>
                          )}
                          {workLimit > 6 && sortedWork.length > 6 && remainingCount === 0 && (
                            <button
                              type="button"
                              className="btn o sm"
                              onClick={() => setWorkLimit(6)}
                            >
                              Show Fewer
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </section>

              <section className="cta">
                <div className="wrap">
                  <h2>Have a Project in Mind? Let&apos;s Build Something Similar.</h2>
                  <p>Share your goals and our team will prepare a tailored plan and next steps.</p>
                  <a className="btn" href="#contact">Start Your Project</a>
                </div>
              </section>
            </div>
          );
        })()}

        {route === 'process' && (
          <div className="page process-page">
            <div className="pg about-pg">
              <HeroMesh idSuffix="process" />
              <div className="wrap">
                <nav className="crumb" aria-label="Breadcrumb">
                  <a href="#home">Home</a>
                  <span aria-hidden="true">/</span>
                  <span aria-current="page">Our Process</span>
                </nav>
                <span className="eyebrow">{processCms.heroEyebrow}</span>
                <h1>{processCms.heroHeading}</h1>
                <p>{processCms.heroLead}</p>
              </div>
            </div>

            <section className="sec proc-sec">
              <div className="wrap">
                <span className="eyebrow">{processCms.workflowEyebrow}</span>
                <h2>{processCms.workflowHeading}</h2>
                <p className="lead">{processCms.workflowLead}</p>

                <div className="proc-controls">
                  <div className="phase-strip" role="group" aria-label="Process phases">
                    {PROCESS_PHASES.map((phase) => {
                      const isActive = activeProcessPhase === phase.label;
                      const firstMatch = processCms.steps.find((s) => s.phase === phase.label);
                      const scrollTarget = firstMatch ? `process-step-${firstMatch.step}` : `process-step-${phase.targetStep}`;
                      return (
                        <button
                          key={phase.label}
                          type="button"
                          aria-pressed={isActive}
                          className={`phase-item${isActive ? ' is-active' : ''}`}
                          onClick={() => {
                            const nextPhase = isActive ? '' : phase.label;
                            setActiveProcessPhase(nextPhase);
                            if (nextPhase) {
                              document
                                .getElementById(scrollTarget)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }
                          }}
                        >
                          <span className="phase-dot" aria-hidden="true" />
                          <span>
                            <strong>{phase.label}</strong>{' '}
                            <span className="phase-steps">({phase.steps})</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <a
                    className="proc-quick-btn"
                    href="#contact?step=Initial%20Consultation"
                    onClick={() => {
                      setSvc('Initial Consultation');
                      setMsgOpt('custom');
                      setMs(
                        'Hello EZON Digital Solutions,\n\nI would like to start at Step 1 (Initial Consultation) to discuss my project goals and next steps.',
                      );
                    }}
                  >
                    <span>Start at Step 1 &mdash; Book Initial Consultation</span>
                    <span aria-hidden="true">&rarr;</span>
                  </a>
                </div>

                <ol className="proc-tl">
                  {processCms.steps.map((item, idx) => {
                    const stepNum = item.step || String(idx + 1).padStart(2, '0');
                    const isMatch = activeProcessPhase === item.phase;
                    return (
                      <li
                        key={`${stepNum}-${item.title}`}
                        id={`process-step-${stepNum}`}
                        className={`proc-item${isMatch ? ' is-phase-match' : ''}`}
                      >
                        <div className="proc-node" aria-hidden="true">
                          <span className="proc-badge">{stepNum}</span>
                        </div>
                        <article className="card proc-card">
                          <span className="proc-phase">{item.phase}</span>
                          <h3>{item.title}</h3>
                          <p className="proc-desc">{item.description}</p>
                          <div className="proc-receive">
                            <span className="proc-receive-label">What you receive</span>
                            <span className="pill proc-deliverable">
                              <CheckMark />
                              <span>{item.deliverable}</span>
                            </span>
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </section>

            <section className="sec alt">
              <div className="wrap">
                <span className="eyebrow">{processCms.clientInputsEyebrow}</span>
                <h2>{processCms.clientInputsHeading}</h2>
                <p className="lead">{processCms.clientInputsLead}</p>
                <div className="g g4">
                  {processCms.clientInputs.map((item) => (
                    <article key={item.title} className="card proc-need-card">
                      <div className="about-ico">
                        <ProcessBadgeIcon kind={item.icon} />
                      </div>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section className="sec">
              <div className="wrap">
                <span className="eyebrow">{processCms.standardsEyebrow}</span>
                <h2>{processCms.standardsHeading}</h2>
                <p className="lead">{processCms.standardsLead}</p>
                <div className="g g3" style={{ marginTop: 22 }}>
                  {processCms.standards.map((item) => (
                    <article key={item.title} className="card val-card">
                      <div className="about-ico sm">
                        <ProcessBadgeIcon kind={item.icon} />
                      </div>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <section className="cta">
              <div className="wrap">
                <h2>{processCms.ctaHeading}</h2>
                <p>{processCms.ctaText}</p>
                <a
                  className="btn"
                  href="#contact"
                  onClick={() => {
                    setSvc('Other / Not sure');
                    setMsgOpt('custom');
                    setMs(
                      'Hello EZON Digital Solutions, I would like to book an initial consultation to discuss my project goals and next steps.',
                    );
                  }}
                >
                  {processCms.ctaButtonLabel}
                </a>
              </div>
            </section>
          </div>
        )}

        {route === 'insights' && (() => {
          const spotlight = insights.find((a) => a.featured) || insights[0];
          const spotlightCover = spotlight ? safeImgSrc(spotlight.imageUrl) : '';
          const allTopicTags = Array.from(new Set(insights.flatMap((a) => insightTopics(a))));
          const q = insightSearch.trim().toLowerCase();

          const filteredInsights = insights
            .filter((a) => inf === 'All' || a.category === inf)
            .filter((a) => {
              if (!insightTopic) return true;
              return insightTopics(a).some((t) => t.toLowerCase() === insightTopic.toLowerCase());
            })
            .filter((a) => {
              if (!q) return true;
              const hay = `${a.title} ${a.description} ${a.body || ''} ${a.category} ${insightTopics(a).join(' ')}`.toLowerCase();
              return hay.includes(q);
            });

          const indexMap = new Map(insights.map((item, idx) => [item, idx]));
          const sortedInsights = [...filteredInsights].sort((a, b) => {
            const idxA = indexMap.get(a) ?? 0;
            const idxB = indexMap.get(b) ?? 0;
            if (insightSort === 'Category') {
              return a.category.localeCompare(b.category) || a.title.localeCompare(b.title);
            }
            const tA = insightTimestamp(a, idxA);
            const tB = insightTimestamp(b, idxB);
            return insightSort === 'Oldest' ? tA - tB : tB - tA;
          });

          const visibleInsights = sortedInsights.slice(0, insightLimit);
          const remainingInsights = Math.max(0, sortedInsights.length - visibleInsights.length);

          const openArticle = (article: InsightItem) => {
            setCopiedInsightUrl(false);
            setSelectedInsight(article);
          };

          const TOPIC_LIMIT = 8;
          const visibleTopics = showAllTopics
            ? allTopicTags
            : Array.from(
                new Set([
                  ...allTopicTags.slice(0, TOPIC_LIMIT),
                  ...(insightTopic && allTopicTags.includes(insightTopic) ? [insightTopic] : []),
                ]),
              );
          const hasExtraTopics = allTopicTags.length > TOPIC_LIMIT;

          return (
            <div className="page insights-page">
              <div className="pg about-pg">
                <HeroMesh idSuffix="insights" />
                <div className="wrap">
                  <nav className="crumb" aria-label="Breadcrumb">
                    <a href="#home">Home</a>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page">Insights</span>
                  </nav>
                  <span className="eyebrow">KNOWLEDGE HUB</span>
                  <h1>Insights &amp; Ideas</h1>
                  <p>Ideas and practical guidance on digital growth.</p>
                </div>
              </div>

              <section className="sec">
                <div className="wrap">
                  {spotlight && (
                    <article className="card ins-spotlight" aria-label="Featured article">
                      <div
                        className={spotlightCover ? 'thumb ins-thumb ins-spotlight-media has-img' : 'thumb ins-thumb ins-spotlight-media'}
                        onClick={() => openArticle(spotlight)}
                        style={{ cursor: 'pointer' }}
                      >
                        <span className="thumb-badge">Featured</span>
                        {spotlightCover ? (
                          <img className="thumb-photo" src={spotlightCover} alt={spotlight.title} />
                        ) : (
                          <ProjectIcon kind={insightIconKind(spotlight.category)} />
                        )}
                      </div>
                      <div className="ins-spotlight-body">
                        <div className="ins-meta">
                          <span className="pill">{spotlight.category}</span>
                          <span className="ins-meta-item">{insightDateLabel(spotlight)}</span>
                          <span className="ins-meta-sep" aria-hidden="true">&middot;</span>
                          <span className="ins-meta-item">{insightReadTime(spotlight)}</span>
                        </div>
                        <h2 onClick={() => openArticle(spotlight)} style={{ cursor: 'pointer' }}>
                          {spotlight.title}
                        </h2>
                        <p className="ins-excerpt">{spotlight.description}</p>
                        <div className="pills ins-tags">
                          {insightTopics(spotlight).slice(0, 4).map((t) => (
                            <span key={t} className="pill pill-ind">{t}</span>
                          ))}
                        </div>
                        <div className="ins-spotlight-cta">
                          <button type="button" className="btn sm" onClick={() => openArticle(spotlight)}>
                            Read Article &rarr;
                          </button>
                        </div>
                      </div>
                    </article>
                  )}

                  <span className="eyebrow">Articles &amp; Guides</span>
                  <h2>Explore Articles</h2>
                  <p className="lead">Filter by discipline, search topics, or open any article to read the full guide.</p>

                  <div className="filters" role="group" aria-label="Filter articles by category" style={{ marginBottom: 14 }}>
                    {insightCats.map((cat) => {
                      const count =
                        cat === 'All'
                          ? insights.length
                          : insights.filter((a) => a.category === cat).length;
                      return (
                        <button
                          key={cat}
                          type="button"
                          aria-pressed={inf === cat}
                          onClick={() => {
                            setInf(cat);
                            setInsightLimit(6);
                          }}
                        >
                          {cat} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <div className="work-toolbar">
                    <div className="work-search-wrap">
                      <input
                        type="search"
                        aria-label="Search articles"
                        placeholder="Search articles by title or topic..."
                        value={insightSearch}
                        onChange={(e) => {
                          setInsightSearch(e.target.value);
                          setInsightLimit(6);
                        }}
                      />
                    </div>
                    <select
                      aria-label="Sort articles"
                      value={insightSort}
                      onChange={(e) => setInsightSort(e.target.value as 'Newest' | 'Oldest' | 'Category')}
                    >
                      <option value="Newest">Sort: Newest</option>
                      <option value="Oldest">Sort: Oldest</option>
                      <option value="Category">Sort: Category</option>
                    </select>
                  </div>

                  {allTopicTags.length > 0 && (
                    <div className="tech-strip" aria-label="Filter articles by topic">
                      <div className="tech-head">
                        <span className="tech-label">Topics &amp; Focus Areas</span>
                        {hasExtraTopics && (
                          <button
                            type="button"
                            className="tech-toggle"
                            aria-expanded={showAllTopics}
                            onClick={() => setShowAllTopics((prev) => !prev)}
                          >
                            {showAllTopics ? 'Show fewer' : `Show all topics (${allTopicTags.length})`}
                          </button>
                        )}
                      </div>
                      <div className="tech-pills">
                        {visibleTopics.map((tag) => {
                          const active = insightTopic === tag;
                          return (
                            <button
                              key={tag}
                              type="button"
                              aria-pressed={active}
                              className={active ? 'tech-pill is-active' : 'tech-pill'}
                              onClick={() => {
                                setInsightTopic((prev) => (prev === tag ? '' : tag));
                                setInsightLimit(6);
                              }}
                            >
                              {tag}
                            </button>
                          );
                        })}
                        {(insightTopic || inf !== 'All' || insightSearch.trim()) && (
                          <button
                            type="button"
                            className="tech-clear"
                            onClick={() => {
                              setInf('All');
                              setInsightSearch('');
                              setInsightTopic('');
                              setInsightLimit(6);
                            }}
                          >
                            Clear filters
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {sortedInsights.length === 0 ? (
                    <div className="card" style={{ textAlign: 'center', padding: 36 }}>
                      <h3>No articles match your current filter</h3>
                      <p style={{ marginBottom: 16 }}>
                        Try clearing your search term, category, or topic filter to see all published articles.
                      </p>
                      <button
                        type="button"
                        className="btn sm"
                        style={{ margin: '0 auto' }}
                        onClick={() => {
                          setInf('All');
                          setInsightSearch('');
                          setInsightTopic('');
                          setInsightLimit(6);
                        }}
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="g g3">
                        {visibleInsights.map((a) => {
                          const coverSrc = safeImgSrc(a.imageUrl);
                          const topics = insightTopics(a);
                          return (
                            <article key={a.id || a.title} className="card ins-card">
                              <div
                                className={coverSrc ? 'thumb ins-thumb has-img' : 'thumb ins-thumb'}
                                onClick={() => openArticle(a)}
                                style={{ cursor: 'pointer' }}
                              >
                                <span className="thumb-badge">{a.category}</span>
                                {coverSrc ? (
                                  <img className="thumb-photo" src={coverSrc} alt={a.title} loading="lazy" />
                                ) : (
                                  <ProjectIcon kind={insightIconKind(a.category)} />
                                )}
                              </div>
                              <div className="ins-meta ins-card-meta">
                                <span className="ins-meta-item">{insightDateLabel(a)}</span>
                                <span className="ins-meta-sep" aria-hidden="true">&middot;</span>
                                <span className="ins-meta-item">{insightReadTime(a)}</span>
                              </div>
                              <h3 onClick={() => openArticle(a)} style={{ cursor: 'pointer' }}>
                                {a.title}
                              </h3>
                              <p className="ins-desc">{a.description}</p>
                              <div className="pills ins-tags">
                                {topics.map((t) => {
                                  const isMatch = Boolean(insightTopic && t.toLowerCase() === insightTopic.toLowerCase());
                                  return (
                                    <span key={t} className={isMatch ? 'pill pill-match' : 'pill'}>
                                      {t}
                                    </span>
                                  );
                                })}
                              </div>
                              <div className="card-link-row">
                                <button
                                  type="button"
                                  className="card-link card-link-btn"
                                  onClick={() => openArticle(a)}
                                >
                                  Read Article &rarr;
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>

                      <div className="work-pager">
                        <span className="work-count">
                          Showing {visibleInsights.length} of {sortedInsights.length} articles
                        </span>
                        <div className="row">
                          {remainingInsights > 0 && (
                            <button
                              type="button"
                              className="btn sm"
                              onClick={() => setInsightLimit((prev) => prev + 6)}
                            >
                              Load More ({Math.min(6, remainingInsights)})
                            </button>
                          )}
                          {visibleInsights.length > 6 && (
                            <button
                              type="button"
                              className="btn o sm"
                              onClick={() => setInsightLimit(6)}
                            >
                              Show Fewer
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </section>

              <section className="sec alt ins-discuss-sec">
                <div className="wrap">
                  <div className="card ins-discuss-card">
                    <div>
                      <span className="eyebrow">Ask EZON</span>
                      <h3>Have a topic you want us to cover or an idea to discuss?</h3>
                    </div>
                    <div className="row">
                      <a
                        className="btn sm"
                        href="#contact"
                        onClick={() => {
                          setSvc('Other / Not sure');
                          setMsgOpt('custom');
                          setMs(
                            'Hello EZON Digital Solutions,\n\nI would like to suggest an Insights topic or discuss a digital growth idea with your team.',
                          );
                        }}
                      >
                        Contact Us
                      </a>
                      <a
                        className="btn o sm"
                        href={safeTelegramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Telegram
                      </a>
                    </div>
                  </div>
                </div>
              </section>

              <section className="cta">
                <div className="wrap">
                  <h2>Want to Apply These Ideas to Your Business?</h2>
                  <p>Share your goals and our team will help turn practical strategy into real execution.</p>
                  <a className="btn" href="#contact">Start Your Project</a>
                </div>
              </section>
            </div>
          );
        })()}

        {route === 'contact' && (() => {
          const officialEmail = (contact.companyEmail || 'ermiasgesgis@gmail.com').trim();
          const officialPhone = (contact.phone || '+251964257718').trim();
          const displayHours =
            contact.workingHours.trim().toLowerCase() === 'mon to mon 24/7'
              ? '24/7 Support · Always Open'
              : contact.workingHours;

          const handleCopy = (field: 'email' | 'phone', value: string) => {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              void navigator.clipboard.writeText(value).then(() => {
                setCopiedContactField(field);
                window.setTimeout(() => {
                  setCopiedContactField((prev) => (prev === field ? null : prev));
                }, 2200);
              });
            }
          };

          return (
            <div className="page contact-page">
              <div className="pg about-pg">
                <HeroMesh idSuffix="contact" />
                <div className="wrap">
                  <nav className="crumb" aria-label="Breadcrumb">
                    <a href="#home">Home</a>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page">Contact Us</span>
                  </nav>
                  <span className="eyebrow">GET IN TOUCH</span>
                  <h1>Contact Us</h1>
                  <p>Tell us about your project. We read every message.</p>
                </div>
              </div>

              <section className="sec">
                <div className="wrap" style={{ marginBottom: 22 }}>
                  <span className="eyebrow">Start a Conversation</span>
                  <h2>Send Us Your Project Details</h2>
                </div>
                <div className="wrap ct-grid" style={{ alignItems: 'start' }}>
                  <div id="contact-quote-card" className="card">
                    <h3 style={{ fontSize: '1.35rem' }}>Request a Service or Quote</h3>
                    <form onSubmit={onSubmit} noValidate style={{ marginTop: 16 }}>
                      <div className="hp" aria-hidden="true">
                        <label>
                          Leave empty
                          <input value={hpf} onChange={(e) => setHpf(e.target.value)} tabIndex={-1} autoComplete="off" />
                        </label>
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="nm">Name *</label>
                          <input id="nm" value={nm} onChange={(e) => setNm(e.target.value)} autoComplete="name" required aria-invalid={!!errs.nm} />
                          <div className="err">{errs.nm}</div>
                        </div>
                        <div>
                          <label htmlFor="em">Email *</label>
                          <input id="em" type="email" value={em} onChange={(e) => setEm(e.target.value)} autoComplete="email" required aria-invalid={!!errs.em} />
                          <div className="err">{errs.em}</div>
                        </div>
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="ph">Phone (optional)</label>
                          <input id="ph" type="tel" value={ph} onChange={(e) => setPh(e.target.value)} autoComplete="tel" />
                        </div>
                        <div>
                          <label htmlFor="og">Organization (optional)</label>
                          <input id="og" value={og} onChange={(e) => setOg(e.target.value)} autoComplete="organization" />
                        </div>
                      </div>
                      <div className="f2">
                        <div>
                          <label htmlFor="svc">Service Required *</label>
                          <select
                            id="svc"
                            value={svc}
                            onChange={(e) => {
                              setSvc(e.target.value);
                              setMsgOpt('custom');
                              setMs('');
                            }}
                            required
                            aria-invalid={!!errs.svc}
                          >
                            <option value="">Select a service</option>
                            {services.map((s) => <option key={s.id || s.title} value={s.title}>{s.title}</option>)}
                            {svc === 'Initial Consultation' && (
                              <option value="Initial Consultation">Initial Consultation</option>
                            )}
                            <option value="Multiple / Not Sure Yet">Multiple / Not Sure Yet</option>
                            {svc === 'Other / Not sure' && (
                              <option value="Other / Not sure">Other / Not sure</option>
                            )}
                          </select>
                          <div className="err">{errs.svc}</div>
                        </div>
                        <div>
                          <label htmlFor="bd">Project Budget (optional)</label>
                          <select id="bd" value={bd} onChange={(e) => setBd(e.target.value)}>
                            <option value="">Prefer not to say</option>
                            <option>Under $500</option>
                            <option>$500 to $2,000</option>
                            <option>$2,000 to $5,000</option>
                            <option>$5,000 and above</option>
                            <option>Not sure yet</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label htmlFor="ms">Message *</label>
                        {(() => {
                          const activeSvc = services.find((s) => s.title === svc);
                          return (
                            <div className="msg-tpl-box">
                              <label htmlFor="mopt" className="msg-tpl-label">
                                Optional Message Template
                                <span className="msg-tpl-hint"> (helper draft — or type freely below)</span>
                              </label>
                              <select
                                id="mopt"
                                className="msg-tpl-select"
                                value={activeSvc ? msgOpt : 'custom'}
                                disabled={!activeSvc}
                                onChange={(e) => {
                                  if (!activeSvc) return;
                                  const idx = e.target.value;
                                  setMsgOpt(idx);
                                  if (idx === 'custom') {
                                    setMs('');
                                  } else {
                                    setMs(activeSvc.messageOptions[Number(idx)]?.text || activeSvc.defaultMessage || '');
                                  }
                                }}
                              >
                                {activeSvc ? (
                                  <>
                                    {activeSvc.messageOptions.length > 0 ? (
                                      activeSvc.messageOptions.map((opt, i) => (
                                        <option key={opt.label} value={String(i)}>{opt.label}</option>
                                      ))
                                    ) : (
                                      activeSvc.defaultMessage && (
                                        <option value="0">Standard Inquiry – {activeSvc.title}</option>
                                      )
                                    )}
                                    <option value="custom">Write my own message</option>
                                  </>
                                ) : (
                                  <option value="custom">Choose a service above to pick a template</option>
                                )}
                              </select>
                            </div>
                          );
                        })()}
                        <textarea
                          id="ms"
                          rows={5}
                          value={ms}
                          placeholder="Tell us about your project, timeline, and goals..."
                          onChange={(e) => {
                            setMs(e.target.value);
                            setMsgOpt('custom');
                          }}
                          required
                          aria-invalid={!!errs.ms}
                        />
                        <div className="err">{errs.ms}</div>
                      </div>

                      <div>
                        <label className={`privacy-check${errs.privacy ? ' has-err' : ''}`}>
                          <input
                            id="privacy"
                            type="checkbox"
                            checked={agreePrivacy}
                            onChange={(e) => {
                              setAgreePrivacy(e.target.checked);
                              if (e.target.checked && errs.privacy) {
                                setErrs((prev) => ({ ...prev, privacy: '' }));
                              }
                            }}
                            required
                            aria-invalid={!!errs.privacy}
                            aria-describedby="privacy-err"
                          />
                          <span>
                            I agree that EZON Digital Solutions may use the details submitted here solely to respond to my inquiry. We never sell or share your information. *
                          </span>
                        </label>
                        <div id="privacy-err" className="err">{errs.privacy}</div>
                      </div>

                      <div>
                        <button className="btn ct-submit-btn" type="submit" disabled={submitting}>
                          {submitting && <span className="btn-spin" aria-hidden="true" />}
                          <span>{submitting ? 'Submitting & Routing Request...' : 'Send Message'}</span>
                        </button>
                      </div>

                      {st?.type === 'ok' && (
                        <div id="st" role="status" aria-live="polite">
                          {st.dbSaved ? (
                            <>
                              <strong>Request submitted &amp; routed to {st.routedToName || 'our team'}:</strong>{' '}
                              {st.delivered
                                ? 'Your inquiry has been saved and an email notification was sent automatically.'
                                : 'Your inquiry has been saved to our Admin Portal and assigned internally.'}{' '}
                              If you also want to message directly,{' '}
                              <a href={st.url}>open an email draft to {st.routedToEmail || officialEmail}</a> or reach us on{' '}
                              <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">Telegram</a>.
                            </>
                          ) : (
                            <>
                              <strong>Email draft ready:</strong> Your email client is opening with your inquiry to{' '}
                              <strong>{st.routedToEmail || officialEmail}</strong>. If nothing appeared,{' '}
                              <a href={st.url}>open your email draft here</a> or message us on{' '}
                              <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">Telegram</a>.
                            </>
                          )}
                        </div>
                      )}
                      {st?.type === 'timeout' && (
                        <div id="st" className="warn" role="status" aria-live="polite">
                          <strong>Email app did not respond automatically:</strong>{' '}
                          <a href={st.url}>Click here to open your draft to {st.routedToEmail || officialEmail}</a>, copy our address above, or reach us directly on{' '}
                          <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">Telegram</a>.
                        </div>
                      )}
                      {st?.type === 'bad' && (
                        <div id="st" className="bad" role="status" aria-live="polite">
                          <strong>Unable to launch email app:</strong> Email us directly at{' '}
                          <a href={st.url || `mailto:${st.routedToEmail || officialEmail}`}>{st.routedToEmail || officialEmail}</a> or use{' '}
                          <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">Telegram</a>.
                        </div>
                      )}
                    </form>
                  </div>

                  <div className="ct-side">
                    <div className="card">
                      <h3>Contact Details</h3>
                      <ul className="ct-list">
                        <li className="ct-row">
                          <span className="ct-ico"><ContactBadgeIcon kind="email" /></span>
                          <div className="ct-row-body">
                            <span className="ct-row-label">Email</span>
                            <a className="ct-row-val" href={`mailto:${officialEmail}`}>{officialEmail}</a>
                          </div>
                          <button
                            type="button"
                            className={`ct-copy-btn${copiedContactField === 'email' ? ' is-copied' : ''}`}
                            aria-label="Copy email address"
                            onClick={() => handleCopy('email', officialEmail)}
                          >
                            {copiedContactField === 'email' ? 'Copied!' : 'Copy'}
                          </button>
                        </li>
                        <li className="ct-row">
                          <span className="ct-ico"><ContactBadgeIcon kind="phone" /></span>
                          <div className="ct-row-body">
                            <span className="ct-row-label">Phone</span>
                            <a className="ct-row-val" href={`tel:${officialPhone.replace(/\s+/g, '')}`}>{officialPhone}</a>
                          </div>
                          <button
                            type="button"
                            className={`ct-copy-btn${copiedContactField === 'phone' ? ' is-copied' : ''}`}
                            aria-label="Copy phone number"
                            onClick={() => handleCopy('phone', officialPhone)}
                          >
                            {copiedContactField === 'phone' ? 'Copied!' : 'Copy'}
                          </button>
                        </li>
                        <li className="ct-row">
                          <span className="ct-ico"><ContactBadgeIcon kind="telegram" /></span>
                          <div className="ct-row-body">
                            <span className="ct-row-label">Telegram</span>
                            <a className="ct-row-val" href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">
                              {safeTelegramUrl}
                            </a>
                          </div>
                        </li>
                        <li className="ct-row">
                          <span className="ct-ico"><ContactBadgeIcon kind="tiktok" /></span>
                          <div className="ct-row-body">
                            <span className="ct-row-label">TikTok</span>
                            <a className="ct-row-val" href={safeTiktokUrl} target="_blank" rel="noopener noreferrer">
                              {contact.tiktokHandle}
                            </a>
                          </div>
                        </li>
                        <li className="ct-row">
                          <span className="ct-ico"><ContactBadgeIcon kind="location" /></span>
                          <div className="ct-row-body">
                            <span className="ct-row-label">Location</span>
                            <span className="ct-row-val ct-row-text">{contact.location}</span>
                          </div>
                        </li>
                        <li className="ct-row">
                          <span className="ct-ico"><ContactBadgeIcon kind="hours" /></span>
                          <div className="ct-row-body">
                            <span className="ct-row-label">Working Hours</span>
                            <span className="ct-row-val ct-row-text">{displayHours}</span>
                          </div>
                        </li>
                      </ul>
                    </div>

                    <div className="card ct-tg-card">
                      <div className="ct-card-head">
                        <span className="about-ico sm" style={{ marginBottom: 0 }}>
                          <ContactBadgeIcon kind="telegram" />
                        </span>
                        <div>
                          <h3>Reach Us on Telegram</h3>
                          <p style={{ fontSize: '.9rem' }}>Prefer direct chat? Connect with our team in seconds.</p>
                        </div>
                      </div>
                      <div className="row" style={{ marginTop: 14 }}>
                        <a
                          className="btn sm ct-social-btn"
                          href={safeTelegramUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span aria-hidden="true">✈️</span> Open Telegram
                        </a>
                        <a
                          className="btn o sm ct-social-btn"
                          href={safeTiktokUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span aria-hidden="true">🎵</span> TikTok
                        </a>
                      </div>
                    </div>

                    <div className="card ct-next-card">
                      <h3>{contactCms.nextHeading}</h3>
                      <ol className="ct-next-list">
                        {contactCms.nextSteps.map((step, idx) => (
                          <li key={step.title}>
                            <span className="ct-next-num" aria-hidden="true">{idx + 1}</span>
                            <div>
                              <strong>{step.title}</strong>
                              <span>{step.description}</span>
                            </div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>
              </section>

              <section className="sec alt">
                <div className="wrap">
                  <span className="eyebrow">{contactCms.faqEyebrow}</span>
                  <h2>{contactCms.faqHeading}</h2>
                  <p className="lead">{contactCms.faqLead}</p>
                  <div className="faq-list">
                    {contactCms.faq.map((item, idx) => {
                      const isOpen = openContactFaq === idx;
                      return (
                        <article key={item.question} className="faq-item">
                          <button
                            type="button"
                            className="faq-q"
                            aria-expanded={isOpen}
                            onClick={() => setOpenContactFaq(isOpen ? null : idx)}
                          >
                            <span>{item.question}</span>
                            <svg
                              className={isOpen ? 'faq-chev open' : 'faq-chev'}
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M6 9l6 6 6-6" />
                            </svg>
                          </button>
                          {isOpen && <p className="faq-a">{item.answer}</p>}
                        </article>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          );
        })()}

        {route === 'admin' && (() => {
          const q = getHashQuery();
          const initialTab = q.get('tab') || undefined;
          const initialRequestId = q.get('request') || undefined;
          const initialTaskId = q.get('task') || undefined;
          return (
            <Suspense
              fallback={
                <div className="sec">
                  <div className="wrap">
                    <p>Loading admin portal...</p>
                  </div>
                </div>
              }
            >
              <AdminPortal
                adminUser={adminUser}
                onAdminAuthChange={setAdminUser}
                initialTab={initialTab}
                initialRequestId={initialRequestId}
                initialTaskId={initialTaskId}
                projects={projects}
                services={services}
                bundles={bundles}
                engagementModels={engagementModels}
                servicesFaq={servicesFaq}
                insights={insights}
                team={team}
                contact={contact}
                homeCms={homeCms}
                aboutCms={aboutCms}
                processCms={processCms}
                contactCms={contactCms}
                siteContentReady={siteContentReady}
                fromBackend={fromBackend}
                onReloadContent={loadContent}
              />
            </Suspense>
          );
        })()}

        {route === '404' && (
          <div className="page">
            <div className="nf wrap">
              <h1>404</h1>
              <h2 style={{ margin: '8px 0 12px' }}>Page not found</h2>
              <p style={{ marginBottom: 22 }}>The page you are looking for does not exist or has moved.</p>
              <a className="btn" href="#home">Back to Home</a>
            </div>
          </div>
        )}
      </main>

      {selectedProject && (() => {
        const liveHref = sanitizeExternalUrl(selectedProject.liveUrl);
        const caseHref = sanitizeExternalUrl(selectedProject.caseStudyUrl);
        const projectCover = safeImgSrc(selectedProject.imageUrl);
        return (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedProject(null);
            }}
          >
            <div className="modal project-modal">
              <div className="modal-top">
                <div className="pills" style={{ marginBottom: 0 }}>
                  <span className="pill">{selectedProject.category}</span>
                  {selectedProject.industry && <span className="pill pill-ind">{selectedProject.industry}</span>}
                </div>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Close project details"
                  onClick={() => setSelectedProject(null)}
                >
                  &times;
                </button>
              </div>
              <div className={projectCover ? 'thumb has-img' : 'thumb'} aria-hidden="true">
                <span className="thumb-badge">{selectedProject.category}</span>
                {projectCover ? (
                  <img
                    className="thumb-photo"
                    src={projectCover}
                    alt={selectedProject.title}
                  />
                ) : (
                  <ProjectIcon kind={selectedProject.icon} />
                )}
              </div>
              <h3 id="project-modal-title">{selectedProject.title}</h3>
              <h4>Overview</h4>
              <p>{selectedProject.description}</p>
              <h4>Scope &amp; Deliverables</h4>
              <ul className="svc-list" style={{ marginBottom: 14 }}>
                {selectedProject.highlights.map((item) => (
                  <li key={item}>
                    <CheckMark />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <h4>Tech Stack &amp; Tools</h4>
              <div className="pills">
                {selectedProject.tags.map((t) => (
                  <span key={t} className="pill">{t}</span>
                ))}
              </div>
              <div className="row" style={{ marginTop: 18 }}>
                <a
                  className="btn sm"
                  href="#contact"
                  onClick={() => {
                    setSvc(selectedProject.service);
                    setMsgOpt('custom');
                    setMs('');
                    setSelectedProject(null);
                  }}
                >
                  Request a Similar Project
                </a>
                {liveHref && (
                  <a className="btn o sm" href={liveHref} target="_blank" rel="noopener noreferrer">
                    Live Preview &rarr;
                  </a>
                )}
                {caseHref && (
                  <a className="btn o sm" href={caseHref} target="_blank" rel="noopener noreferrer">
                    Case Study &rarr;
                  </a>
                )}
                <button type="button" className="btn o sm" onClick={() => setSelectedProject(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {selectedService && (() => {
        const fallbackScope = SERVICE_SCOPES[selectedService.title];
        const idealFor =
          selectedService.idealFor ||
          fallbackScope?.idealFor ||
          'Organizations looking for dependable, end-to-end delivery tailored to their business goals.';
        const deliverables =
          selectedService.scopeDeliverables && selectedService.scopeDeliverables.length > 0
            ? selectedService.scopeDeliverables
            : fallbackScope?.deliverables ||
              (selectedService.offerings.length > 0 ? selectedService.offerings : ['Custom scope & execution']);
        const timeline =
          selectedService.timeline ||
          fallbackScope?.timeline ||
          '1–4 weeks depending on scope (editable upon consultation)';
        const coverSrc = safeImgSrc(selectedService.image);
        return (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedService(null);
            }}
          >
            <div className="modal project-modal">
              <div className="modal-top">
                <span className="pill">Full Scope</span>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Close service scope"
                  onClick={() => setSelectedService(null)}
                >
                  &times;
                </button>
              </div>
              {coverSrc && (
                <div className="svc-media" style={{ marginBottom: 14 }}>
                  <img className="svc-cover" src={coverSrc} alt={selectedService.title} />
                </div>
              )}
              <h3 id="service-modal-title">{selectedService.title}</h3>
              <p>{selectedService.summary}</p>
              <h4>Ideal For</h4>
              <p style={{ fontSize: '.93rem', marginBottom: 10 }}>{idealFor}</p>
              <h4>Key Deliverables</h4>
              <ul className="svc-list" style={{ marginBottom: 14 }}>
                {deliverables.map((item) => (
                  <li key={item}>
                    <CheckMark />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <h4>Typical Timeline</h4>
              <p className="pill">{timeline}</p>
              <div className="row" style={{ marginTop: 18 }}>
                <a
                  className="btn sm"
                  href="#contact"
                  onClick={() => {
                    setSvc(selectedService.title);
                    setMsgOpt('custom');
                    setMs('');
                    setSelectedService(null);
                  }}
                >
                  Request This Service
                </a>
                <button type="button" className="btn o sm" onClick={() => setSelectedService(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {selectedInsight && (() => {
        const coverSrc = safeImgSrc(selectedInsight.imageUrl);
        const topics = insightTopics(selectedInsight);
        const paragraphs = insightParagraphs(selectedInsight);
        const articleUrl = `${window.location.origin}${window.location.pathname}#insights?article=${encodeURIComponent(insightSlug(selectedInsight))}`;
        const tgShareHref = sanitizeExternalUrl(
          `https://t.me/share/url?url=${encodeURIComponent(articleUrl)}&text=${encodeURIComponent(selectedInsight.title)}`,
        );

        const handleCopyLink = () => {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            void navigator.clipboard
              .writeText(articleUrl)
              .then(() => {
                setCopiedInsightUrl(true);
                window.setTimeout(() => setCopiedInsightUrl(false), 2500);
              })
              .catch(() => {
                setCopiedInsightUrl(false);
              });
          }
        };

        return (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="insight-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedInsight(null);
            }}
          >
            <div className="modal project-modal ins-modal">
              <div className="modal-top">
                <div className="ins-meta" style={{ marginBottom: 0 }}>
                  <span className="pill">{selectedInsight.category}</span>
                  <span className="ins-meta-item">{insightDateLabel(selectedInsight)}</span>
                  <span className="ins-meta-sep" aria-hidden="true">&middot;</span>
                  <span className="ins-meta-item">{insightReadTime(selectedInsight)}</span>
                </div>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Close article"
                  onClick={() => setSelectedInsight(null)}
                >
                  &times;
                </button>
              </div>
              <div className={coverSrc ? 'thumb ins-thumb ins-modal-cover has-img' : 'thumb ins-thumb ins-modal-cover'} aria-hidden="true">
                <span className="thumb-badge">{selectedInsight.category}</span>
                {coverSrc ? (
                  <img className="thumb-photo" src={coverSrc} alt={selectedInsight.title} />
                ) : (
                  <ProjectIcon kind={insightIconKind(selectedInsight.category)} />
                )}
              </div>
              <h3 id="insight-modal-title">{selectedInsight.title}</h3>
              <div className="ins-modal-body">
                {paragraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
              <h4>Topics</h4>
              <div className="pills">
                {topics.map((t) => (
                  <span key={t} className="pill">{t}</span>
                ))}
              </div>
              <div className="ins-modal-actions">
                <a
                  className="btn sm"
                  href="#contact"
                  onClick={() => {
                    setSvc(insightServiceByCategory(selectedInsight.category));
                    setMsgOpt('custom');
                    setMs(
                      `Hello EZON Digital Solutions,\n\nI just read "${selectedInsight.title}" in your Insights section and would like to discuss this topic for our business.`,
                    );
                    setSelectedInsight(null);
                  }}
                >
                  Discuss This Topic
                </a>
                <div className="ins-share-group">
                  <button type="button" className="btn o sm" onClick={handleCopyLink}>
                    {copiedInsightUrl ? 'Link Copied!' : 'Copy Link'}
                  </button>
                  {tgShareHref && (
                    <a
                      className="btn o sm"
                      href={tgShareHref}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Telegram
                    </a>
                  )}
                  <button type="button" className="btn o sm" onClick={() => setSelectedInsight(null)}>
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <footer>
        <div className="wrap">
          <div className="fg">
            <div>
              <img className="footer-logo" src={LOGO_SRC} alt="EZON Digital Solutions" />
              <p>Innovating Today. Shaping Tomorrow.</p>
            </div>
            <div>
              <h4>Navigate</h4>
              <ul>
                {NAV_LINKS.map(([key, label]) => (
                  <li key={key}><a href={`#${key}`}>{label}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Services</h4>
              <ul>
                {services.map((s) => (
                  <li key={s.id || s.title}><a href="#services">{s.title}</a></li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Contact</h4>
              <ul>
                <li><a href={`mailto:${contact.companyEmail}`}>{contact.companyEmail}</a></li>
                <li><a href={`tel:${contact.phone.replace(/\s+/g, '')}`}>{contact.phone}</a></li>
                <li>{contact.location}</li>
                <li>
                  <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span aria-hidden="true">✈️</span> Telegram
                  </a>
                </li>
                <li>
                  <a href={safeTiktokUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span aria-hidden="true">🎵</span> TikTok
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="copy">
            &copy; {new Date().getFullYear()} EZON Digital Solutions. All rights reserved.
          </div>
        </div>
      </footer>
    </>
  );
}
