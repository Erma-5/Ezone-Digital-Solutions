import { Suspense, lazy, useCallback, useEffect, useState, type FormEvent } from 'react';
const AdminPortal = lazy(() => import('./components/AdminPortal'));
import {
  DEFAULT_CONTACT,
  IN,
  PR,
  PS,
  SV,
  TEAM,
  VALS,
  WHY,
  type ContactSettings,
  type InsightItem,
  type ProjectIconKind,
  type ProjectItem,
  type ServiceItem,
  type TeamMember,
} from './data/siteData';
import {
  fetchSiteContent,
  sanitizeExternalUrl,
  sanitizeMediaUrl,
  verifyCurrentAdmin,
} from './lib/supabase';

function safeImgSrc(url?: string): string {
  const clean = sanitizeMediaUrl(url);
  if (!clean) return '';
  return clean.startsWith('/') ? encodeURI(clean) : clean;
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
function ProjectCard({ project, onViewDetails }: { project: ProjectItem; onViewDetails: () => void }) {
  const coverSrc = safeImgSrc(project.imageUrl);
  return (
    <article className="card proj-card">
      <div className={coverSrc ? 'thumb has-img' : 'thumb'} aria-hidden="true">
        <span className="thumb-badge">{project.category}</span>
        {coverSrc ? (
          <img className="thumb-photo" src={coverSrc} alt={project.title} loading="lazy" />
        ) : (
          <ProjectIcon kind={project.icon} />
        )}
      </div>
      <h3>{project.title}</h3>
      <p className="proj-desc">{project.description}</p>
      <div className="pills proj-tags">
        {project.tags.map((t) => (
          <span key={t} className="pill">{t}</span>
        ))}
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

function getRoute(): RouteKey {
  const h = window.location.hash.slice(1) || 'home';
  return h in T ? (h as RouteKey) : '404';
}

export default function App() {
  const [route, setRoute] = useState<RouteKey>(getRoute);
  const [menuOpen, setMenuOpen] = useState(false);
  const [wf, setWf] = useState('All');
  const [inf, setInf] = useState('All');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  const [projects, setProjects] = useState<ProjectItem[]>(PR);
  const [services, setServices] = useState<ServiceItem[]>(SV);
  const [insights, setInsights] = useState<InsightItem[]>(IN);
  const [team, setTeam] = useState<TeamMember[]>(TEAM);
  const [contact, setContact] = useState<ContactSettings>(DEFAULT_CONTACT);
  const [fromBackend, setFromBackend] = useState(false);
  const [adminUser, setAdminUser] = useState<{ email: string; userId: string } | null>(null);

  const [nm, setNm] = useState('');
  const [em, setEm] = useState('');
  const [ph, setPh] = useState('');
  const [og, setOg] = useState('');
  const [svc, setSvc] = useState('');
  const [bd, setBd] = useState('');
  const [ms, setMs] = useState('');
  const [msgOpt, setMsgOpt] = useState('custom');
  const [hpf, setHpf] = useState('');
  const [errs, setErrs] = useState<{ nm?: string; em?: string; svc?: string; ms?: string }>({});
  const [st, setSt] = useState<{ type: 'ok' | 'bad'; url?: string } | null>(null);

  const loadContent = useCallback(async () => {
    const bundle = await fetchSiteContent();
    setProjects(bundle.projects);
    setServices(bundle.services);
    setInsights(bundle.insights);
    setTeam(bundle.team);
    setContact(bundle.contact);
    setFromBackend(bundle.fromBackend);
  }, []);

  useEffect(() => {
    void loadContent();
    void verifyCurrentAdmin().then((u) => setAdminUser(u));
  }, [loadContent]);

  useEffect(() => {
    const onHash = () => {
      setRoute(getRoute());
      setMenuOpen(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const title = route === '404' ? 'Page not found' : T[route];
    document.title = `${title} | EZON Digital Solutions`;
  }, [route]);

  useEffect(() => {
    if (!selectedProject) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedProject(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProject]);

  const workCats = ['All', ...new Set(projects.map((p) => p.category))];
  const insightCats = ['All', ...new Set(insights.map((a) => a.category))];
  const featuredProjects = projects.filter((p) => p.featured);
  const homeFeatured = (featuredProjects.length > 0 ? featuredProjects : projects).slice(0, 6);
  const safeTelegramUrl = sanitizeExternalUrl(contact.telegramUrl) || DEFAULT_CONTACT.telegramUrl;
  const safeTiktokUrl = sanitizeExternalUrl(contact.tiktokUrl) || DEFAULT_CONTACT.tiktokUrl;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSt(null);
    const v = { nm: nm.trim(), em: em.trim(), svc, ms: ms.trim() };
    const er = {
      nm: v.nm.length < 2 ? 'Enter your name.' : '',
      em: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.em) ? '' : 'Enter a valid email address.',
      svc: v.svc ? '' : 'Choose a service.',
      ms: v.ms.length < 10 ? 'Write at least 10 characters.' : '',
    };
    setErrs(er);
    if (er.nm || er.em || er.svc || er.ms) return;
    if (hpf) return;

    const body = `Name: ${v.nm}\nEmail: ${v.em}\nPhone: ${ph || '-'}\nOrganization: ${og || '-'}\nService: ${v.svc}\nBudget: ${bd || '-'}\n\nMessage:\n${v.ms}`;
    const url = `mailto:${contact.companyEmail}?subject=${encodeURIComponent(`Quote request: ${v.svc}`)}&body=${encodeURIComponent(body)}`;
    try {
      window.location.href = url;
      setSt({ type: 'ok', url });
    } catch {
      setSt({ type: 'bad' });
    }
  };

  return (
    <>
      <a
        href="#main"
        className="hp"
        style={{ top: -70, left: 8, background: '#fff', padding: 6, zIndex: 99 }}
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
                <a className="btn sm" href="#contact">Get a Quote</a>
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
                  src="/hero-ezon.jpg"
                  alt="EZON Digital Solutions team"
                  className="hero-photo"
                  loading="eager"
                  decoding="async"
                />
              </div>
              <div className="wrap">
                <div className="hero-copy">
                  <h1>EZON</h1>
                  <p className="tag">Innovating Today. Shaping Tomorrow.</p>
                  <p>
                    EZON Digital Solutions helps businesses in Ethiopia and beyond grow through innovative software, digital marketing, creative media, and technology solutions.
                  </p>
                  <div className="row">
                    <a className="btn" href="#contact">Let&apos;s Work Together</a>
                    <a className="btn o" href="#services">Explore Our Services</a>
                  </div>
                </div>
              </div>
            </section>

            <section className="sec">
              <div className="wrap">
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

            <section className="sec alt">
              <div className="wrap g g2" style={{ alignItems: 'start' }}>
                <div>
                  <h2>About EZON</h2>
                  <p style={{ color: 'var(--s)', fontWeight: 600, marginBottom: 12 }}>Technology Meets Possibility.</p>
                  <p>EZON Digital Solutions is a digital agency serving clients in Ethiopia and internationally. We combine strategy, creative production and technology to help organizations of every size show up clearly and grow online.</p>
                  <p style={{ margin: '14px 0 22px' }}>Our approach is simple: listen first, plan carefully, build with care, and stay available after launch.</p>
                  <a className="btn o" href="#about">Learn more about us</a>
                </div>
                <div>
                  <h2 style={{ fontSize: '1.5rem' }}>Why Choose EZON?</h2>
                  <div className="g" style={{ marginTop: 16 }}>
                    {WHY.map(([title, desc]) => (
                      <div key={title} className="card" style={{ padding: '16px 20px' }}>
                        <h3 style={{ fontSize: '1rem', marginBottom: 2 }}>{title}</h3>
                        <p style={{ fontSize: '.9rem' }}>{desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="sec">
              <div className="wrap">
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
                <h2>Our Working Process</h2>
                <p className="lead">A clear path from first conversation to finished work.</p>
                <div className="steps">
                  {[
                    ['Discover', 'We listen and learn about your goals.'],
                    ['Plan', 'We shape strategy, scope and timeline.'],
                    ['Build', 'We create and refine the work with you.'],
                    ['Deliver', 'We launch and support you afterwards.'],
                  ].map(([title, desc]) => (
                    <div key={title} className="card step">
                      <h3>{title}</h3>
                      <p>{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="cta">
              <div className="wrap">
                <h2>Have an Idea? Let&apos;s Build It Together.</h2>
                <p>Tell us what you are working on and we will reply with next steps.</p>
                <a className="btn" href="#contact">Start Your Project</a>
              </div>
            </section>
          </div>
        )}

        {route === 'about' && (
          <div className="page">
            <div className="pg">
              <div className="wrap">
                <h1>Who We Are?</h1>
                <p>
                  EZON Digital Solutions is a company working on Software Development, Website Design, Information Technology training and consultancy, Digital Marketing &amp; Advertising, Social Media Management, Video Editing &amp; Production, Photography &amp; Videography, Web Development &amp; E-commerce, Content Creation, and many other IT-related works.
                </p>
              </div>
            </div>
            <section className="sec">
              <div className="wrap g g2">
                <div className="card">
                  <h3>Our Mission</h3>
                  <p>To help businesses and organizations communicate clearly and grow through well-crafted digital work.</p>
                </div>
                <div className="card">
                  <h3>Our Vision</h3>
                  <p>To be a trusted digital partner from Ethiopia for clients across the world.</p>
                </div>
              </div>
            </section>
            <section className="sec alt">
              <div className="wrap">
                <h2>Core Values</h2>
                <div className="g g3" style={{ marginTop: 20 }}>
                  {VALS.map(([title, desc]) => (
                    <div key={title} className="card">
                      <h3>{title}</h3>
                      <p>{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
            <section className="sec">
              <div className="wrap">
                <h2>Our Team</h2>
                <p className="lead">Meet the people behind EZON Digital Solutions.</p>
                <div className="g g4">
                  {team.map((m) => {
                    const photoSrc = safeImgSrc(m.photo);
                    return (
                      <div key={m.id || m.name} className="card">
                        {photoSrc ? (
                          <img
                            src={photoSrc}
                            alt={m.name}
                            style={{
                              width: 110,
                              height: 110,
                              objectFit: 'cover',
                              objectPosition: 'top',
                              borderRadius: '50%',
                              marginBottom: 14,
                              border: '3px solid var(--a)',
                              boxShadow: '0 6px 16px rgba(9,91,159,.18)',
                            }}
                          />
                        ) : (
                          <div className="thumb" style={{ height: 120, marginBottom: 14 }} aria-hidden="true">👤</div>
                        )}
                        <h3>{m.name}</h3>
                        <p style={{ color: 'var(--s)', fontWeight: 600, marginBottom: 4 }}>{m.role}</p>
                        <p style={{ fontSize: '.88rem', marginBottom: 10 }}>{m.specialty}</p>
                        <p style={{ marginBottom: 12 }}>{m.bio}</p>
                        {(m.email || m.tg) && (
                          <p style={{ fontSize: '.88rem' }}>
                            {m.email && (
                              <>
                                <strong>Email:</strong> <a href={`mailto:${m.email}`}>{m.email}</a>
                                {m.tg && <br />}
                              </>
                            )}
                            {m.tg && (
                              <>
                                <strong>Telegram:</strong>{' '}
                                <a href={`https://t.me/${m.tg.replace(/^@/, '')}`} target="_blank" rel="noopener noreferrer">
                                  {m.tg}
                                </a>
                              </>
                            )}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {route === 'services' && (
          <div className="page">
            <div className="pg">
              <div className="wrap">
                <h1>Our Services</h1>
                <p>Everything you need to build and grow your digital presence.</p>
              </div>
            </div>
            <section className="sec">
              <div className="wrap">
                <div className="g g4">
                  {services.map((s) => {
                    const imgSrc = safeImgSrc(s.image);
                    return (
                      <article key={s.id || s.title} className="card">
                        {imgSrc && <img className="svc-cover" src={imgSrc} alt={s.title} loading="lazy" />}
                        <h3>{s.title}</h3>
                        <p>{s.summary}</p>
                        <h4 style={{ marginTop: 12, fontSize: '.9rem' }}>Benefits</h4>
                        <ul>{s.benefits.map((b) => <li key={b}>{b}</li>)}</ul>
                        <h4 style={{ fontSize: '.9rem' }}>What we offer</h4>
                        <ul>{s.offerings.map((o) => <li key={o}>{o}</li>)}</ul>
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
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {route === 'work' && (
          <div className="page">
            <div className="pg">
              <div className="wrap">
                <h1>Our Work</h1>
                <p>Projects across web development, digital marketing, photography, and creative production.</p>
              </div>
            </div>
            <section className="sec">
              <div className="wrap">
                <div className="filters" role="group" aria-label="Filter projects">
                  {workCats.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={wf === cat}
                      onClick={() => setWf(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="g g3">
                  {projects.filter((p) => wf === 'All' || p.category === wf).map((p) => (
                    <ProjectCard key={p.id || p.title} project={p} onViewDetails={() => setSelectedProject(p)} />
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {route === 'process' && (
          <div className="page">
            <div className="pg">
              <div className="wrap">
                <h1>Our Process</h1>
                <p>Seven steps from first conversation to ongoing support.</p>
              </div>
            </div>
            <section className="sec">
              <div className="wrap">
                <div className="tl steps">
                  {PS.map(([title, desc]) => (
                    <div key={title} className="card step">
                      <h3>{title}</h3>
                      <p>{desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {route === 'insights' && (
          <div className="page">
            <div className="pg">
              <div className="wrap">
                <h1>Insights</h1>
                <p>Ideas and practical guidance on digital growth.</p>
              </div>
            </div>
            <section className="sec">
              <div className="wrap">
                {!fromBackend && (
                  <p className="lead">
                    <span className="pill w">Placeholder articles</span> This section is ready for your blog or CMS content. Replace the sample entries with real articles.
                  </p>
                )}
                <div className="filters" role="group" aria-label="Filter articles">
                  {insightCats.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={inf === cat}
                      onClick={() => setInf(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="g g3">
                  {insights.filter((a) => inf === 'All' || a.category === inf).map((a) => (
                    <article key={a.id || a.title} className="card">
                      <span className="pill">{a.category}</span>
                      {!a.id && <span className="pill w">Placeholder</span>}
                      <h3 style={{ marginTop: 6 }}>{a.title}</h3>
                      <p>{a.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {route === 'contact' && (
          <div className="page">
            <div className="pg">
              <div className="wrap">
                <h1>Contact Us</h1>
                <p>Tell us about your project. We read every message.</p>
              </div>
            </div>
            <section className="sec">
              <div className="wrap g g2" style={{ alignItems: 'start' }}>
                <div className="card">
                  <h2 style={{ fontSize: '1.4rem' }}>Request a Service or Quote</h2>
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
                          <option value="Other / Not sure">Other / Not sure</option>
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
                          <select
                            id="mopt"
                            aria-label="Choose a message template"
                            style={{ marginBottom: 10 }}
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
                              <option value="custom">Select a service above to choose a template (or write below)</option>
                            )}
                          </select>
                        );
                      })()}
                      <textarea
                        id="ms"
                        rows={5}
                        value={ms}
                        onChange={(e) => {
                          setMs(e.target.value);
                          setMsgOpt('custom');
                        }}
                        required
                        aria-invalid={!!errs.ms}
                      />
                      <div className="err">{errs.ms}</div>
                    </div>
                    <p style={{ fontSize: '.82rem' }}>
                      Privacy notice: we use the details you provide only to respond to your request. We do not sell or share your information.
                    </p>
                    <div>
                      <button className="btn" type="submit">Send Message</button>
                    </div>
                    {st?.type === 'ok' && (
                      <div id="st" role="status" aria-live="polite">
                        Your email app should open with your message ready to send to {contact.companyEmail}. If nothing opens,{' '}
                        <a href={st.url}>click here</a> or message us on{' '}
                        <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">Telegram</a>.
                      </div>
                    )}
                    {st?.type === 'bad' && (
                      <div id="st" className="bad" role="status" aria-live="polite">
                        We could not open your email app. Email us directly at {contact.companyEmail} or use{' '}
                        <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">Telegram</a>.
                      </div>
                    )}
                  </form>
                </div>

                <div className="g">
                  <div className="card">
                    <h3>Contact details</h3>
                    <p><strong>TikTok:</strong> <a href={safeTiktokUrl} target="_blank" rel="noopener noreferrer">{contact.tiktokHandle}</a></p>
                    <p><strong>Telegram:</strong> <a href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">{contact.telegramHandle}</a></p>
                    <p><strong>Email:</strong> <a href={`mailto:${contact.companyEmail}`}>{contact.companyEmail}</a></p>
                    <p><strong>Phone:</strong> <a href={`tel:${contact.phone.replace(/\s+/g, '')}`}>{contact.phone}</a></p>
                    <p><strong>Location:</strong> {contact.location}</p>
                    <p><strong>Working Hours:</strong> {contact.workingHours}</p>
                  </div>
                  <div className="card">
                    <h3>Reach us on Telegram</h3>
                    <p style={{ marginBottom: 14 }}>Prefer chat? Join our Telegram channel.</p>
                    <a className="btn sm" href={safeTelegramUrl} target="_blank" rel="noopener noreferrer">Open Telegram</a>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {route === 'admin' && (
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
              projects={projects}
              services={services}
              insights={insights}
              team={team}
              contact={contact}
              fromBackend={fromBackend}
              onReloadContent={loadContent}
            />
          </Suspense>
        )}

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

      {selectedProject && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedProject(null);
          }}
        >
          <div className="modal">
            <div className="modal-top">
              <span className="pill">{selectedProject.category}</span>
              <button
                type="button"
                className="modal-close"
                aria-label="Close project details"
                onClick={() => setSelectedProject(null)}
              >
                &times;
              </button>
            </div>
            <div className={safeImgSrc(selectedProject.imageUrl) ? 'thumb has-img' : 'thumb'} aria-hidden="true">
              <span className="thumb-badge">{selectedProject.category}</span>
              {safeImgSrc(selectedProject.imageUrl) ? (
                <img
                  className="thumb-photo"
                  src={safeImgSrc(selectedProject.imageUrl)}
                  alt={selectedProject.title}
                />
              ) : (
                <ProjectIcon kind={selectedProject.icon} />
              )}
            </div>
            <h3 id="project-modal-title">{selectedProject.title}</h3>
            <p>{selectedProject.description}</p>
            <h4>Key Deliverables</h4>
            <ul className="modal-list">
              {selectedProject.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="pills">
              {selectedProject.tags.map((t) => (
                <span key={t} className="pill">{t}</span>
              ))}
            </div>
            <div className="row" style={{ marginTop: 16 }}>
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
                Request Similar Project
              </a>
              <button type="button" className="btn o sm" onClick={() => setSelectedProject(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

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
