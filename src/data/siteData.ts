export interface MessageOption {
  label: string;
  text: string;
}

export interface ServiceItem {
  id?: string;
  icon: string;
  title: string;
  summary: string;
  benefits: string[];
  offerings: string[];
  defaultMessage: string;
  messageOptions: MessageOption[];
  image?: string;
  idealFor?: string;
  scopeDeliverables?: string[];
  timeline?: string;
  displayOrder?: number;
}

export type ProjectIconKind = 'store' | 'campaign' | 'video' | 'photo' | 'social' | 'web';

export interface ProjectItem {
  id?: string;
  category: string;
  icon: ProjectIconKind;
  title: string;
  description: string;
  tags: string[];
  service: string;
  highlights: string[];
  imageUrl?: string;
  industry?: string;
  liveUrl?: string;
  caseStudyUrl?: string;
  createdAt?: string;
  featured?: boolean;
  displayOrder?: number;
}

export interface InsightItem {
  id?: string;
  category: string;
  title: string;
  description: string;
  body?: string;
  imageUrl?: string;
  tags?: string[];
  publishedAt?: string;
  readTime?: string;
  featured?: boolean;
  createdAt?: string;
  displayOrder?: number;
}

export interface TeamMember {
  id?: string;
  name: string;
  role: string;
  specialty: string;
  email?: string;
  tg?: string;
  photo?: string;
  bio: string;
  displayOrder?: number;
}

export interface ContactSettings {
  id?: string;
  companyEmail: string;
  phone: string;
  location: string;
  workingHours: string;
  telegramUrl: string;
  telegramHandle: string;
  tiktokUrl: string;
  tiktokHandle: string;
}

export interface ServiceBundle {
  id?: string;
  title: string;
  description: string;
  included: string[];
  displayOrder?: number;
}

export interface EngagementModel {
  id?: string;
  icon: 'project' | 'retainer' | 'custom';
  title: string;
  description: string;
  points: string[];
  displayOrder?: number;
}

export interface ServiceScopeDetail {
  idealFor: string;
  deliverables: string[];
  timeline: string;
}

export interface FaqItem {
  id?: string;
  question: string;
  answer: string;
  displayOrder?: number;
}

export interface ProcessStepItem {
  step: string;
  phase: 'Discover' | 'Plan' | 'Build' | 'Launch & Care';
  title: string;
  description: string;
  deliverable: string;
}

export interface ProcessPhaseItem {
  label: ProcessStepItem['phase'];
  steps: string;
  targetStep: string;
}

export interface ProcessStandardItem {
  icon: 'assets' | 'decision' | 'feedback' | 'goals' | 'scope' | 'reviews' | 'support';
  title: string;
  description: string;
}

export interface TitleDescItem {
  title: string;
  description: string;
}

export interface CoreValueItem {
  icon: string;
  title: string;
  description: string;
}

export interface HomeCms {
  heroHeadline: string;
  heroTagline: string;
  heroDescription: string;
  heroImageUrl: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  aboutEyebrow: string;
  aboutHeading: string;
  aboutTagline: string;
  aboutParagraph1: string;
  aboutParagraph2: string;
  aboutButtonLabel: string;
  panelKicker: string;
  panelHeading: string;
  panelHighlights: TitleDescItem[];
  panelTags: string[];
  whyEyebrow: string;
  whyHeading: string;
  whyLead: string;
  whyItems: TitleDescItem[];
  miniProcessEyebrow: string;
  miniProcessHeading: string;
  miniProcessLead: string;
  miniProcessSteps: TitleDescItem[];
  ctaHeading: string;
  ctaText: string;
  ctaButtonLabel: string;
}

export interface AboutCms {
  heroHeading: string;
  heroParagraph1: string;
  heroParagraph2: string;
  heroPills: string[];
  missionTitle: string;
  missionText: string;
  missionImpact: string;
  visionTitle: string;
  visionText: string;
  visionImpact: string;
  valuesEyebrow: string;
  valuesHeading: string;
  values: CoreValueItem[];
}

export interface ProcessCms {
  heroEyebrow: string;
  heroHeading: string;
  heroLead: string;
  workflowEyebrow: string;
  workflowHeading: string;
  workflowLead: string;
  steps: ProcessStepItem[];
  clientInputsEyebrow: string;
  clientInputsHeading: string;
  clientInputsLead: string;
  clientInputs: ProcessStandardItem[];
  standardsEyebrow: string;
  standardsHeading: string;
  standardsLead: string;
  standards: ProcessStandardItem[];
  ctaHeading: string;
  ctaText: string;
  ctaButtonLabel: string;
}

export interface ContactCms {
  nextHeading: string;
  nextSteps: TitleDescItem[];
  faqEyebrow: string;
  faqHeading: string;
  faqLead: string;
  faq: FaqItem[];
}

export type AdminKey = 'ermias' | 'abdurahman' | 'abel' | 'fikadu' | string;
export type AdminRole = 'superadmin' | 'admin';
export type RequestStatus = 'New' | 'In Review' | 'Contacted' | 'Closed';
export type SuperadminAlertMode = 'all' | 'daily';

export interface AdminDirectoryEntry {
  adminKey: AdminKey;
  name: string;
  roleTitle: string;
  adminRole: AdminRole;
  email: string;
  telegram?: string;
  specialties: string[];
  superadminAlertMode?: SuperadminAlertMode;
  isActive: boolean;
  linkedUserId?: string;
}

export interface ServiceRequestRecord {
  id: string;
  createdAt: string;
  updatedAt?: string;
  name: string;
  email: string;
  phone?: string;
  organization?: string;
  service: string;
  budget?: string;
  message: string;
  assignedAdmin: AdminKey;
  ccAdmins: AdminKey[];
  status: RequestStatus;
  readByAdmin: boolean;
  readBySuperadmin: boolean;
  emailStatus?: string;
}

export type NotificationKind =
  | 'new_request'
  | 'request_assigned'
  | 'request_status_changed'
  | 'task_assigned'
  | 'task_reassigned'
  | 'task_status_changed'
  | 'admin_linked'
  | 'admin_unlinked';

export interface AdminNotificationRecord {
  id: string;
  requestId?: string;
  taskId?: string;
  recipientAdmin: AdminKey;
  notificationRole: 'assigned' | 'cc' | 'superadmin_copy';
  notificationType: NotificationKind;
  title: string;
  preview: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export type TaskPriority = 'Low' | 'Medium' | 'High';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface AdminTaskRecord {
  id: string;
  title: string;
  description: string;
  assignedTo: AdminKey;
  assignedBy: AdminKey;
  relatedRequestId?: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  isRead: boolean;
  readAt?: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export const DEFAULT_ADMIN_DIRECTORY: AdminDirectoryEntry[] = [
  {
    adminKey: 'ermias',
    name: 'Ermias Gesgis',
    roleTitle: 'Full-Stack Web Developer (Technical Assistant)',
    adminRole: 'superadmin',
    email: 'ermiasgesgis@gmail.com',
    telegram: '@Orthopia_EG',
    specialties: [
      'Website design and development',
      'Frontend and backend development',
      'E-commerce development',
      'Software & custom web applications',
    ],
    superadminAlertMode: 'all',
    isActive: true,
  },
  {
    adminKey: 'abdurahman',
    name: 'Abdurahman',
    roleTitle: 'Marketing & Business Manager',
    adminRole: 'admin',
    email: 'abdu438801@gmail.com',
    telegram: '@ilahi_y',
    specialties: [
      'Digital marketing and advertising',
      'Business development',
      'Client relations and management',
      'Marketing strategy',
    ],
    superadminAlertMode: 'all',
    isActive: true,
  },
  {
    adminKey: 'abel',
    name: 'Abel',
    roleTitle: 'Video Editor & Photographer',
    adminRole: 'admin',
    email: 'phetrosabel4@gmail.com',
    telegram: '@GRACEFOR',
    specialties: [
      'Video editing and production',
      'Photography and videography',
      'Promotional video creation',
    ],
    superadminAlertMode: 'all',
    isActive: true,
  },
  {
    adminKey: 'fikadu',
    name: 'Fikadu',
    roleTitle: 'Social Media Manager',
    adminRole: 'admin',
    email: 'fikaduindrias@gmail.com',
    telegram: '@Fikading',
    specialties: [
      'Social media account management',
      'Content planning and scheduling',
      'Audience engagement',
    ],
    superadminAlertMode: 'all',
    isActive: true,
  },
];

export const DEFAULT_CONTACT: ContactSettings = {
  companyEmail: 'ermiasgesgis@gmail.com',
  phone: '+251964257718',
  location: 'Addis Ababa, Ethiopia',
  workingHours: '24/7 Support · Always Open',
  telegramUrl: 'https://t.me/ezonedigitalsolutions',
  telegramHandle: '@ezonedigitalsolutions',
  tiktokUrl: 'https://www.tiktok.com/@ezon.digitalsolutions',
  tiktokHandle: '@ezon.digitalsolutions',
};

export const SV: ServiceItem[] = [
  {
    icon: '📣',
    title: 'Digital Marketing & Advertising',
    image: '/Images/Digital Marketing & Advertising.png',
    summary: 'Targeted campaigns built to drive measurable growth.',
    benefits: ['Precise audience targeting', 'Clear ROI tracking', 'Higher-quality leads'],
    offerings: ['Campaign strategy', 'Paid social & search ads', 'Email marketing', 'Analytics & reporting'],
    defaultMessage: "Hello EZONE Digital Solutions, I am interested in your Digital Marketing & Advertising services. I would like to strengthen my brand's online presence, reach the right target audience, and generate meaningful business results. Please share details about your campaign strategies, advertising solutions, pricing packages, and the next steps to get started.",
    messageOptions: [
      {
        label: 'Option 1 – Professional Business Inquiry',
        text: "Hello EZONE Digital Solutions, I am interested in your Digital Marketing & Advertising services. I would like to strengthen my brand's online presence, reach the right target audience, and generate meaningful business results. Please share details about your campaign strategies, advertising solutions, pricing packages, and the next steps to get started.",
      },
      {
        label: 'Option 2 – Growth & Lead Generation',
        text: 'Hello EZONE Digital Solutions, I am looking for professional digital marketing support to increase my business visibility, attract potential customers, and generate quality leads. I would appreciate more information about your marketing approach, available advertising platforms, campaign management services, pricing, and how we can work together.',
      },
      {
        label: 'Option 3 – Complete Marketing Campaign',
        text: 'Hello EZONE Digital Solutions, I would like to discuss a digital marketing campaign for my business. I am interested in strategic campaign planning, audience targeting, paid advertising, performance tracking, and continuous optimization. Could you please provide information about your service packages, expected deliverables, pricing, and project initiation process?',
      },
    ],
  },
  {
    icon: '💬',
    title: 'Social Media Management',
    image: '/Images/Social Media Management.png',
    summary: 'Consistent, on-brand social presence and community growth.',
    benefits: ['Consistent posting', 'Unified brand voice', 'Stronger audience engagement'],
    offerings: ['Content calendars', 'Post design & scheduling', 'Community management', 'Monthly reports'],
    defaultMessage: 'Hello EZONE Digital Solutions, I am interested in your Social Media Management services. I would like to establish a consistent and professional presence across social media platforms, improve audience engagement, and strengthen my brand identity. Please share details about your account management process, content planning, posting schedules, pricing, and next steps.',
    messageOptions: [
      {
        label: 'Option 1 – Professional Account Management',
        text: 'Hello EZONE Digital Solutions, I am interested in your Social Media Management services. I would like to establish a consistent and professional presence across social media platforms, improve audience engagement, and strengthen my brand identity. Please share details about your account management process, content planning, posting schedules, pricing, and next steps.',
      },
      {
        label: 'Option 2 – Brand Growth & Engagement',
        text: "Hello EZONE Digital Solutions, I am looking for a professional team to manage and grow my business's social media presence. My goal is to reach the right audience, build an engaged community, and maintain consistent, high-quality content. Could you please explain your management strategies, available packages, reporting process, and pricing?",
      },
      {
        label: 'Option 3 – Complete Social Media Strategy',
        text: 'Hello EZONE Digital Solutions, I would like to develop a comprehensive social media strategy for my business. I am interested in content calendars, creative post designs, scheduled publishing, community management, audience growth, and performance analysis. Please provide details about your services, deliverables, pricing options, and how we can begin.',
      },
    ],
  },
  {
    icon: '🎬',
    title: 'Video Editing & Production',
    image: '/Images/Video Editing & Production.png',
    summary: 'Polished video edits that capture attention and convert.',
    benefits: ['Crisp storytelling', 'Web & social-ready formats', 'Fast turnaround'],
    offerings: ['Video editing & color grading', 'Motion graphics', 'Promo & explainer videos', 'Social reels'],
    defaultMessage: 'Hello EZONE Digital Solutions, I am interested in your Video Editing & Production services. I need high-quality, professionally edited videos that communicate my ideas effectively and represent my brand. Please share details about your production process, editing capabilities, available packages, pricing, and estimated delivery timelines.',
    messageOptions: [
      {
        label: 'Option 1 – Professional Video Production',
        text: 'Hello EZONE Digital Solutions, I am interested in your Video Editing & Production services. I need high-quality, professionally edited videos that communicate my ideas effectively and represent my brand. Please share details about your production process, editing capabilities, available packages, pricing, and estimated delivery timelines.',
      },
      {
        label: 'Option 2 – Promotional & Business Videos',
        text: 'Hello EZONE Digital Solutions, I am looking to create engaging promotional videos for my business, products, or services. I am interested in professional editing, motion graphics, visual storytelling, and platform-ready video formats. Could you please provide information about your creative approach, production options, pricing, and project requirements?',
      },
      {
        label: 'Option 3 – Creative Video Content',
        text: 'Hello EZONE Digital Solutions, I would like to collaborate with your team on producing creative and engaging video content for digital platforms. My requirements may include video editing, transitions, color grading, motion graphics, and promotional or explainer videos. Please share your service packages, project workflow, pricing, and the next steps.',
      },
    ],
  },
  {
    icon: '📷',
    title: 'Photography & Videography',
    image: '/Images/Photography & Videography.png',
    summary: 'Original visual production for brands, products, and events.',
    benefits: ['Authentic brand visuals', 'Ready for web & print', 'Studio or on-location'],
    offerings: ['Product & portrait shoots', 'Event coverage', 'Corporate video', 'Retouching & editing'],
    defaultMessage: 'Hello EZONE Digital Solutions, I am interested in your Photography & Videography services. I am looking for high-quality visual content to showcase my business, products, services, or brand identity professionally. Please share details about your photography options, available equipment and production services, pricing packages, and booking process.',
    messageOptions: [
      {
        label: 'Option 1 – Professional Photography',
        text: 'Hello EZONE Digital Solutions, I am interested in your Photography & Videography services. I am looking for high-quality visual content to showcase my business, products, services, or brand identity professionally. Please share details about your photography options, available equipment and production services, pricing packages, and booking process.',
      },
      {
        label: 'Option 2 – Product & Brand Photography',
        text: "Hello EZONE Digital Solutions, I would like to create professional photographs and videos that highlight my products and strengthen my brand's visual identity. I am interested in product photography, creative brand visuals, promotional videos, and professional editing. Could you please provide details about your creative process, available packages, pricing, and delivery timelines?",
      },
      {
        label: 'Option 3 – Event & Corporate Coverage',
        text: 'Hello EZONE Digital Solutions, I am looking for professional photography and videography services for an upcoming corporate event or special occasion. I would like comprehensive visual coverage, high-quality photographs, professionally edited videos, and timely delivery. Please share your available packages, coverage options, pricing, and booking requirements.',
      },
    ],
  },
  {
    icon: '💻',
    title: 'Web Development & E-commerce',
    image: '/Images/Web Development & E-commerce.png',
    summary: 'Fast, responsive websites and online stores built to scale.',
    benefits: ['Mobile-first speed', 'SEO-ready structure', 'Easy content updates'],
    offerings: ['Corporate websites', 'E-commerce stores', 'Landing pages', 'Hosting & maintenance'],
    defaultMessage: 'Hello EZONE Digital Solutions, I am interested in developing a professional website for my business. I need a modern, responsive, user-friendly website that communicates my brand identity, presents my services, and helps me connect with potential customers. Please share details about your development process, available features, pricing, estimated timeline, and the next steps.',
    messageOptions: [
      {
        label: 'Option 1 – Business Website Development',
        text: 'Hello EZONE Digital Solutions, I am interested in developing a professional website for my business. I need a modern, responsive, user-friendly website that communicates my brand identity, presents my services, and helps me connect with potential customers. Please share details about your development process, available features, pricing, estimated timeline, and the next steps.',
      },
      {
        label: 'Option 2 – E-commerce Development',
        text: 'Hello EZONE Digital Solutions, I would like to develop an e-commerce platform for my business to showcase products, manage online orders, and provide customers with a convenient shopping experience. I am interested in product management, payment integration, order management, and a secure, responsive design. Could you please explain your development solutions, pricing packages, and project requirements?',
      },
      {
        label: 'Option 3 – Custom Web Application',
        text: "Hello EZONE Digital Solutions, I am looking for a customized web-based solution to improve my organization's operations and business processes. I would like to discuss the development of a scalable application with features tailored to my specific requirements. Please provide information about your technical consultation, development approach, estimated costs, maintenance options, and project timeline.",
      },
    ],
  },
  {
    icon: '✍️',
    title: 'Content Creation',
    image: '/Images/Content Creation.png',
    summary: 'Clear copy and visuals tailored to your brand.',
    benefits: ['Consistent brand tone', 'Multi-channel assets', 'Reusable content'],
    offerings: ['Website & ad copy', 'Blog articles', 'Graphics & infographics', 'Brand messaging'],
    defaultMessage: 'Hello EZONE Digital Solutions, I am interested in your Content Creation services. I need creative, engaging, and professionally developed content that communicates my brand message and connects with my target audience. Please share details about your content development process, available formats, creative solutions, pricing packages, and next steps.',
    messageOptions: [
      {
        label: 'Option 1 – Professional Content Development',
        text: 'Hello EZONE Digital Solutions, I am interested in your Content Creation services. I need creative, engaging, and professionally developed content that communicates my brand message and connects with my target audience. Please share details about your content development process, available formats, creative solutions, pricing packages, and next steps.',
      },
      {
        label: 'Option 2 – Brand Communication & Storytelling',
        text: 'Hello EZONE Digital Solutions, I would like to develop high-quality content that strengthens my brand identity and communicates the value of my products or services. I am interested in creative copywriting, visual content, promotional materials, and brand-focused storytelling. Could you please explain how your team can support my content strategy, along with your available packages and pricing?',
      },
      {
        label: 'Option 3 – Digital Content Strategy',
        text: 'Hello EZONE Digital Solutions, I am looking for professional content creation support to maintain a consistent and effective presence across my digital platforms. I would like assistance with content planning, creative graphics, captions, promotional materials, and audience-focused messaging. Please provide details about your creative workflow, deliverables, pricing, and how we can get started.',
      },
    ],
  },
];

export const WHY: [string, string][] = [
  ['Everything in one place', 'Marketing, media and web under one team.'],
  ['Local insight, global standards', 'Experience of the Ethiopian market with international quality.'],
  ['Tailored solutions', 'Plans built around your goals, not a template.'],
  ['Clear communication', 'Plain language, regular updates, no surprises.'],
  ['Quality-focused craft', 'Careful attention to detail in every deliverable.'],
  ['Support after launch', 'We stay available once the work goes live.'],
];

export const PR: ProjectItem[] = [
  {
    category: 'Web',
    icon: 'store',
    title: 'Online Store',
    industry: 'E-commerce',
    description: 'Responsive e-commerce storefront with product catalogs, cart, and checkout flow.',
    tags: ['HTML/CSS/JS', 'Responsive design', 'Payments-ready layout'],
    service: 'Web Development & E-commerce',
    featured: true,
    highlights: [
      'Filterable product catalog with clear pricing and variant selectors',
      'Streamlined cart drawer and mobile-first checkout steps',
      'SEO-friendly page structure ready for local and international payments',
    ],
  },
  {
    category: 'Marketing',
    icon: 'campaign',
    title: 'Product Launch Campaign',
    industry: 'Retail',
    description: 'Multi-channel campaign strategy with targeted ad creatives and a reporting dashboard.',
    tags: ['Ad creative', 'Analytics', 'Email'],
    service: 'Digital Marketing & Advertising',
    featured: true,
    highlights: [
      'Targeted social and search ad creative tailored to audience segments',
      'Email launch sequence built to convert initial interest into inquiries',
      'Campaign performance dashboard tracking reach, clicks, and lead ROI',
    ],
  },
  {
    category: 'Video',
    icon: 'video',
    title: 'Brand Promo Video',
    industry: 'Corporate',
    description: '60-second promotional video edit crafted with custom motion graphics and color grading.',
    tags: ['Editing', 'Motion graphics', 'Color grading'],
    service: 'Video Editing & Production',
    featured: true,
    highlights: [
      'Hook-driven 60-second storyboard paced for web and social feeds',
      'Branded motion graphics, lower thirds, and clean typography titles',
      'Color-graded master plus vertical and widescreen export formats',
    ],
  },
  {
    category: 'Photography',
    icon: 'photo',
    title: 'Product Photo Set',
    industry: 'Retail',
    description: 'Commercial product photography and retouched gallery layout built for web and print.',
    tags: ['Studio lighting', 'Retouching'],
    service: 'Photography & Videography',
    featured: false,
    highlights: [
      'Controlled studio lighting setup highlighting textures and packaging',
      'High-resolution hero stills alongside detail and lifestyle angles',
      'Color-accurate retouching prepared for e-commerce and print',
    ],
  },
  {
    category: 'Social',
    icon: 'social',
    title: 'Social Media Month',
    industry: 'Consumer Brand',
    description: 'One-month multi-platform content calendar with tailored visual posts and copywriting.',
    tags: ['Design', 'Scheduling', 'Copywriting'],
    service: 'Social Media Management',
    featured: false,
    highlights: [
      '30-day multi-platform content calendar with balanced campaign themes',
      'Consistent visual templates aligned with brand color and typography',
      'Audience-focused captions, hashtags, and scheduled publishing plan',
    ],
  },
  {
    category: 'Web',
    icon: 'web',
    title: 'Corporate Website',
    industry: 'Corporate',
    description: 'Modern multi-page company website structured around services, team, and inquiries.',
    tags: ['Responsive design', 'SEO basics', 'Accessibility'],
    service: 'Web Development & E-commerce',
    featured: false,
    highlights: [
      'Clear corporate architecture covering services, team, and inquiries',
      'Accessible keyboard navigation and fast loading across mobile devices',
      'Structured metadata and semantic headings for search visibility',
    ],
  },
];

export const PS: [string, string][] = [
  ['Initial Consultation', 'We learn about your business, goals and audience.'],
  ['Requirements & Proposal', 'We define scope, timeline and cost in a written proposal.'],
  ['Strategy & Planning', 'We agree on direction, deliverables and milestones.'],
  ['Design & Creation', 'We design, shoot, write or build the agreed work.'],
  ['Review & Feedback', 'You review progress and we refine it together.'],
  ['Launch & Delivery', 'We publish or hand over the final work and files.'],
  ['Maintenance & Ongoing Support', 'We keep things updated, secure and performing.'],
];

const PROCESS_META: Array<{
  phase: ProcessStepItem['phase'];
  deliverable: string;
}> = [
  { phase: 'Discover', deliverable: 'Discovery Notes' },
  { phase: 'Discover', deliverable: 'Written Scope & Quote' },
  { phase: 'Plan', deliverable: 'Roadmap & Milestones' },
  { phase: 'Build', deliverable: 'Drafts / Staging Preview' },
  { phase: 'Build', deliverable: 'Refined Final Version' },
  { phase: 'Launch & Care', deliverable: 'Launch Checklist & Handover' },
  { phase: 'Launch & Care', deliverable: 'Support & Maintenance Plan' },
];

export const PROCESS_PHASES: ProcessPhaseItem[] = [
  { label: 'Discover', steps: 'Steps 1–2', targetStep: '01' },
  { label: 'Plan', steps: 'Step 3', targetStep: '03' },
  { label: 'Build', steps: 'Steps 4–5', targetStep: '04' },
  { label: 'Launch & Care', steps: 'Steps 6–7', targetStep: '06' },
];

export const PROCESS_STEPS: ProcessStepItem[] = PS.map(([title, description], index) => ({
  step: String(index + 1).padStart(2, '0'),
  phase: PROCESS_META[index]?.phase ?? 'Build',
  title,
  description,
  deliverable: PROCESS_META[index]?.deliverable ?? 'Project Deliverable',
}));

export const PROCESS_CLIENT_INPUTS: ProcessStandardItem[] = [
  {
    icon: 'assets',
    title: 'Brand assets & access',
    description: 'Logos, brand references, existing content, and platform or hosting access.',
  },
  {
    icon: 'decision',
    title: 'Decision-maker availability',
    description: 'A primary contact to confirm directions and approve each milestone.',
  },
  {
    icon: 'feedback',
    title: 'Milestone feedback',
    description: 'Clear, consolidated review notes at each checkpoint to keep momentum steady.',
  },
  {
    icon: 'goals',
    title: 'Clear project goals',
    description: 'What success looks like for your business, audience, and priorities.',
  },
];

export const PROCESS_STANDARDS: ProcessStandardItem[] = [
  {
    icon: 'scope',
    title: 'Written Scope',
    description:
      'Every project begins with a clear written summary covering deliverables, responsibilities, and agreed stages before production starts.',
  },
  {
    icon: 'reviews',
    title: 'Milestone Reviews',
    description:
      'Structured review points let your team inspect drafts or staging previews early and share focused feedback before moving forward.',
  },
  {
    icon: 'support',
    title: 'Post-Launch Support',
    description:
      'Once work goes live or is handed over, we provide practical walkthroughs and ongoing maintenance options as your needs grow.',
  },
];

export const IN: InsightItem[] = [
  {
    category: 'Digital Marketing',
    title: 'Planning your first online ad campaign',
    description:
      'A practical guide to setting realistic campaign goals, structuring daily ad budgets, and measuring meaningful leads instead of vanity clicks.',
    tags: ['Paid Ads', 'Lead Generation', 'Analytics', 'Targeting'],
    publishedAt: '2026-12-10',
    readTime: '4 min read',
    featured: true,
    body: [
      'Before launching sponsored ads, decide on the single business outcome you want to drive—whether that is direct WhatsApp or Telegram inquiries, website quote requests, or product orders.',
      'Start with two focused audience segments rather than dozens of narrow ad sets. Give each campaign clear creative variations—one direct value headline and one benefit-led visual—and ensure your landing destination loads cleanly on mobile.',
      'Track cost per qualified conversation alongside reach and impressions. Reviewing performance weekly lets you shift budget toward ads that produce real customer conversations.',
    ].join('\n\n'),
  },
  {
    category: 'Web',
    title: 'What makes a business website easy to use',
    description:
      'Key principles behind clear page navigation, fast mobile performance, scannable copy, and conversion paths that help visitors act quickly.',
    tags: ['UX Design', 'Web Performance', 'Mobile First', 'Conversion'],
    publishedAt: '2026-12-04',
    readTime: '5 min read',
    body: [
      'Visitors decide within seconds whether your organization offers what they need. Putting your core services, clear location context, and direct contact paths near the top removes friction immediately.',
      'Keep navigation labels straightforward and consistent across desktop and mobile. Group supporting details cleanly into scannable headings, short paragraphs, and balanced visual cards rather than dense walls of text.',
      'Finally, test every form, button link, and image across common mobile screens. Fast loading speeds and clean contrast turn casual visitors into confident inquiries.',
    ].join('\n\n'),
  },
  {
    category: 'Video',
    title: 'Preparing for a brand video shoot',
    description:
      'How pre-production scripts, location scouting, lighting checklists, and structured shot lists keep shoots efficient and on schedule.',
    tags: ['Video Production', 'Scripting', 'Pre-Production', 'Visuals'],
    publishedAt: '2026-11-26',
    readTime: '4 min read',
    body: [
      'Great video editing starts before a camera ever turns on. Writing a concise one-page brief outlining the key message, target audience, and final aspect ratios avoids missing essential footage on shoot day.',
      'Prepare a timed shot list pairing every spoken line or key product benefit with specific b-roll frames, clean audio spaces, and uncluttered backgrounds that complement your brand palette.',
      'Confirm wardrobe, props, and speaker availability one day prior so production flows calmly and post-production can focus on storytelling, pacing, and motion graphics.',
    ].join('\n\n'),
  },
  {
    category: 'Social Media',
    title: 'Building a sustainable monthly content calendar',
    description:
      'Structuring balanced weekly content pillars across education, behind-the-scenes proof, and timely offers without burning out your team.',
    tags: ['Content Strategy', 'Social Media', 'Brand Voice', 'Consistency'],
    publishedAt: '2026-11-18',
    readTime: '4 min read',
    body: [
      'Posting consistently becomes far simpler when you plan around three or four repeatable content pillars: educational tips, real project work, client-focused answers, and clear service invitations.',
      'Batch copywriting, graphic design, and short-form video exports on a weekly or biweekly rhythm. Leaving one flexible slot per week allows timely updates without breaking your overall cadence.',
      'Track saves, shares, and meaningful direct replies alongside follower growth so every month builds deeper trust with your audience.',
    ].join('\n\n'),
  },
  {
    category: 'Business',
    title: 'Choosing the right digital services for your stage',
    description:
      'Comparing foundational digital priorities—from brand positioning and company websites to ongoing campaigns—based on where your business stands today.',
    tags: ['Digital Strategy', 'Growth Planning', 'Consulting'],
    publishedAt: '2026-11-09',
    readTime: '5 min read',
    body: [
      'Every organization benefits from digital visibility, yet sequencing your investments correctly saves both time and budget. Launching paid ads before your website, social profile, or inquiry channel is ready creates leaky funnels.',
      'If you are establishing market presence, prioritize clear messaging, consistent visual identity, and a responsive landing destination first. Once your offer and inquiry flow are solid, layer on targeted advertising and structured content calendars.',
      'Working from a written multi-stage roadmap keeps internal teams aligned and prevents scattered one-off tools that do not connect cleanly.',
    ].join('\n\n'),
  },
  {
    category: 'Web',
    title: 'Getting an online store ready for real customers',
    description:
      'A pre-launch checklist covering high-resolution product photos, structured categories, transparent delivery policies, and friction-free checkout flows.',
    tags: ['E-commerce', 'Product Catalog', 'Checkout UX', 'Web'],
    publishedAt: '2026-10-30',
    readTime: '4 min read',
    body: [
      'Online shoppers rely completely on product presentation and clarity to buy with confidence. Consistent product framing, accurate sizing or specification details, and clear pricing belong above the fold.',
      'Organize categories the way customers browse rather than how internal inventory spreadsheets are named. Keep search and category filters fast so shoppers reach relevant items in two clicks or fewer.',
      'Before launch, place test orders end-to-end across mobile data connections to verify notifications, delivery expectations, and direct support contacts work without hiccups.',
    ].join('\n\n'),
  },
];

export const VALS: [string, string][] = [
  ['Integrity', 'We are honest about what we can deliver.'],
  ['Craft', 'We care about the details and finish every deliverable cleanly.'],
  ['Collaboration', 'We work with clients, not just for them.'],
  ['Innovation', 'We try better ways of solving problems.'],
  ['Accountability', 'We own our work, communicate early, and follow through.'],
  ['Respect', 'We value every client, every idea, and every deadline.'],
];

export const TEAM: TeamMember[] = [
  {
    name: 'Ermias',
    role: 'Full-Stack Web Developer (Technical Assistant)',
    specialty: 'Website design • Frontend & backend • E-commerce',
    email: 'ermiasgesgis@gmail.com',
    tg: '@Orthopia_EG',
    photo: '/Images/Ermi.png',
    bio: 'Builds responsive websites, full-stack web applications, and e-commerce platforms.',
  },
  {
    name: 'Abdurahman',
    role: 'Marketing & Business Manager',
    specialty: 'Digital marketing • Business development • Client strategy',
    email: 'abdu438801@gmail.com',
    tg: '@ilahi_y',
    photo: '/Images/abdurahman.jpg',
    bio: 'Leads digital marketing campaigns, business growth, and client partnerships.',
  },
  {
    name: 'Abel',
    role: 'Video Editor & Photographer',
    specialty: 'Video production • Photography • Promotional media',
    email: 'phetrosabel4@gmail.com',
    tg: '@GRACEFOR',
    photo: '/Images/Abel.jpg',
    bio: 'Produces promotional videos, commercial photography, and polished visual stories.',
  },
  {
    name: 'Fikadu',
    role: 'Social Media Manager',
    specialty: 'Social management • Content planning • Audience growth',
    email: 'fikaduindrias@gmail.com',
    tg: '@Fikading',
    photo: '/Images/Fikadu.jpg',
    bio: 'Manages social channels, content calendars, and active community engagement.',
  },
];

export const SERVICE_BUNDLES: ServiceBundle[] = [
  {
    title: 'Brand Launch Kit',
    description:
      'A unified starting package uniting your website foundation, brand messaging, and active social channels.',
    included: ['Web Development & E-commerce', 'Content Creation', 'Social Media Management'],
  },
  {
    title: 'Media Production Pack',
    description:
      'On-location visual shoots paired with edited promotional videos ready for web and social campaigns.',
    included: ['Photography & Videography', 'Video Editing & Production'],
  },
  {
    title: 'Growth Retainer',
    description:
      'Continuous campaign management, fresh creative assets, and structured social publishing for growing brands.',
    included: ['Digital Marketing & Advertising', 'Social Media Management', 'Content Creation'],
  },
];

export const ENGAGEMENT_MODELS: EngagementModel[] = [
  {
    icon: 'project',
    title: 'One-Time Project',
    description:
      'Structured delivery for launches, websites, or campaign shoots with agreed milestones and clean handover.',
    points: ['Defined deliverables & scope', 'Dedicated production timeline'],
  },
  {
    icon: 'retainer',
    title: 'Monthly Retainer',
    description:
      'Consistent ongoing support across social channels, paid campaigns, content creation, and site updates.',
    points: ['Predictable monthly workflow', 'Regular review & reporting'],
  },
  {
    icon: 'custom',
    title: 'Custom Multi-Service Scope',
    description:
      'A combined roadmap uniting software, creative media, and digital marketing around your priorities.',
    points: ['Flexible phased rollout', 'Single coordinated EZON team'],
  },
];

export const SERVICE_SCOPES: Record<string, ServiceScopeDetail> = {
  'Digital Marketing & Advertising': {
    idealFor: 'Businesses seeking targeted reach, quality leads, and clear visibility into ad performance.',
    deliverables: [
      'Audience research and campaign channel plan',
      'Ad copy and creative variations for paid social or search',
      'Conversion tracking setup and periodic performance summaries',
    ],
    timeline: '1–2 weeks for campaign setup; ongoing optimization weekly or monthly',
  },
  'Social Media Management': {
    idealFor: 'Brands wanting a cohesive voice, reliable posting cadence, and stronger audience engagement.',
    deliverables: [
      'Monthly content calendar aligned with your business priorities',
      'On-brand post graphics, captions, and scheduled publishing',
      'Inbox/comment engagement guidelines and monthly insights summary',
    ],
    timeline: 'Ongoing monthly cycle (onboarding and first calendar prepared in ~1 week)',
  },
  'Video Editing & Production': {
    idealFor: 'Teams turning raw footage or product concepts into sharp promotional, social, or explainer videos.',
    deliverables: [
      'Edited story cut with pacing, sound balance, and color grading',
      'Custom lower thirds, motion graphics, and branded title cards',
      'Web widescreen (16:9) and vertical reel (9:16) exports',
    ],
    timeline: '5–10 business days depending on footage length and motion complexity',
  },
  'Photography & Videography': {
    idealFor: 'Companies needing authentic product imagery, team portraits, corporate coverage, or brand reels.',
    deliverables: [
      'Pre-shoot creative brief and organized shot list',
      'Studio or on-location photo and raw video capture session',
      'High-resolution color-corrected images and clean video selects',
    ],
    timeline: '1–2 days on location; edited gallery and selects delivered in 5–7 business days',
  },
  'Web Development & E-commerce': {
    idealFor: 'Organizations launching a modern company site, landing page, or scalable online storefront.',
    deliverables: [
      'Responsive mobile-first UI structured for clarity and SEO',
      'Product catalog, inquiry flows, or CMS management integration',
      'Cross-browser QA, deployment setup, and handover documentation',
    ],
    timeline: '2–6 weeks depending on pages, custom features, and content readiness',
  },
  'Content Creation': {
    idealFor: 'Teams refreshing website copy, campaign messaging, articles, and branded visual assets.',
    deliverables: [
      'Structured website, landing-page, or campaign copy drafts',
      'Branded social graphics, infographics, or editorial blog posts',
      'Editorial revision pass aligned with your tone of voice',
    ],
    timeline: '1–2 weeks per content batch or ongoing weekly production',
  },
};

export const SERVICES_FAQ: FaqItem[] = [
  {
    question: 'Can we combine multiple services into one project?',
    answer:
      'Yes. Combining services—such as web development, content creation, media production, and marketing—keeps your brand visually consistent and reduces turnaround time between teams.',
  },
  {
    question: 'Do you work with international clients outside Ethiopia?',
    answer:
      'Yes. We support clients both locally in Ethiopia and internationally using structured remote check-ins, shared milestone reviews, and responsive online communication.',
  },
  {
    question: 'How are quotes prepared before work starts?',
    answer:
      'Once you share your goals and selected services, we review the requirements and send a clear written proposal covering deliverables, realistic timeline stages, and transparent options.',
  },
  {
    question: 'What kind of post-launch support do you offer?',
    answer:
      'Every project concludes with guided handover and essential support, with optional monthly maintenance, content updates, or ongoing marketing retainers whenever you want us to stay involved.',
  },
];

export const CONTACT_FAQ: FaqItem[] = [
  {
    question: 'How quickly do you respond to new inquiries?',
    answer:
      'We review every request as soon as it arrives and aim to reply the same business day by email or Telegram with clear next steps.',
  },
  {
    question: 'Do you work with international or remote clients?',
    answer:
      'Yes. Although our team is based in Addis Ababa, Ethiopia, we partner with businesses and organizations anywhere using video calls, staging links, and milestone check-ins.',
  },
  {
    question: 'Can we combine multiple services in one request?',
    answer:
      'Yes. Many clients combine Web Development, Content Creation, Media Production, and Digital Marketing in one coordinated scope—mention the mix you need in your message.',
  },
  {
    question: 'How are quotes prepared after I send this form?',
    answer:
      'After reviewing your goals and any follow-up details from a short discovery call, we prepare a clear written scope covering deliverables, timeline stages, and pricing options.',
  },
];

export const DEFAULT_HOME_CMS: HomeCms = {
  heroHeadline: 'EZON',
  heroTagline: 'Innovating Today. Shaping Tomorrow.',
  heroDescription:
    'EZON Digital Solutions helps businesses in Ethiopia and beyond grow through innovative software, digital marketing, creative media, and technology solutions.',
  heroImageUrl: '/hero-ezon.jpg',
  heroPrimaryCta: "Let's Work Together",
  heroSecondaryCta: 'Explore Our Services',
  aboutEyebrow: 'Who We Are',
  aboutHeading: 'About EZON',
  aboutTagline: 'Technology Meets Possibility.',
  aboutParagraph1:
    'EZON Digital Solutions is a digital agency serving clients in Ethiopia and internationally. We combine strategy, creative production and technology to help organizations of every size show up clearly and grow online.',
  aboutParagraph2:
    'Our approach is simple: listen first, plan carefully, build with care, and stay available after launch.',
  aboutButtonLabel: 'Learn more about us',
  panelKicker: 'Unified Digital Partner',
  panelHeading: 'Strategy, Media & Code Under One Roof',
  panelHighlights: [
    {
      title: 'Integrated Disciplines',
      description: 'Web, software, digital marketing, and creative media built by one coordinated team.',
    },
    {
      title: 'Ethiopia & Global Scope',
      description: 'Local market understanding paired with modern engineering and production quality.',
    },
    {
      title: 'End-to-End Continuity',
      description: 'Clear milestone reviews from discovery through launch and ongoing support.',
    },
  ],
  panelTags: ['Web & Software', 'Marketing & Social', 'Video & Content'],
  whyEyebrow: 'Our Advantage',
  whyHeading: 'Why Choose EZON?',
  whyLead: 'Practical advantages that keep every deliverable cohesive, transparent, and built for growth.',
  whyItems: WHY.map(([title, description]) => ({ title, description })),
  miniProcessEyebrow: 'How We Work',
  miniProcessHeading: 'Our Working Process',
  miniProcessLead: 'A clear path from first conversation to finished work.',
  miniProcessSteps: [
    { title: 'Discover', description: 'We listen and learn about your goals.' },
    { title: 'Plan', description: 'We shape strategy, scope and timeline.' },
    { title: 'Build', description: 'We create and refine the work with you.' },
    { title: 'Deliver', description: 'We launch and support you afterwards.' },
  ],
  ctaHeading: "Have an Idea? Let's Build It Together.",
  ctaText: 'Tell us what you are working on and we will reply with next steps.',
  ctaButtonLabel: 'Start Your Project',
};

export const DEFAULT_ABOUT_CMS: AboutCms = {
  heroHeading: 'Who We Are',
  heroParagraph1:
    'EZON Digital Solutions is a technology and creative digital agency delivering software development, website design, IT training, and consultancy.',
  heroParagraph2:
    'From digital marketing and social media management to video production, photography, e-commerce, and content creation, we build connected solutions under one roof.',
  heroPills: ['Software', 'IT Training & Consultancy', 'Digital Marketing', 'Media Production', 'Web & E-Commerce'],
  missionTitle: 'Our Mission',
  missionText: 'To help businesses and organizations communicate clearly and grow through well-crafted digital work.',
  missionImpact: 'Measurable clarity across software, media, and digital growth.',
  visionTitle: 'Our Vision',
  visionText: 'To be a trusted digital partner from Ethiopia for clients across the world.',
  visionImpact: 'Long-term partnerships built for local and global scale.',
  valuesEyebrow: 'Core Values',
  valuesHeading: 'Principles That Guide Us',
  values: VALS.map(([title, description]) => ({ icon: title, title, description })),
};

export const DEFAULT_PROCESS_CMS: ProcessCms = {
  heroEyebrow: 'HOW WE WORK',
  heroHeading: 'Our Process',
  heroLead: 'Seven steps from first conversation to ongoing support.',
  workflowEyebrow: 'Step-by-Step Workflow',
  workflowHeading: 'Seven Stages From Idea to Support',
  workflowLead: 'Follow each stage from discovery to ongoing support, with a tangible deliverable at each step.',
  steps: PROCESS_STEPS,
  clientInputsEyebrow: 'Client Readiness',
  clientInputsHeading: 'What We Need From You',
  clientInputsLead: 'Four straightforward inputs from your team help keep every phase moving smoothly.',
  clientInputs: PROCESS_CLIENT_INPUTS,
  standardsEyebrow: 'Working Standards',
  standardsHeading: 'Quality & Communication Standards',
  standardsLead: 'Consistent practices that keep scope clear, feedback structured, and launches supported.',
  standards: PROCESS_STANDARDS,
  ctaHeading: 'Ready to Start at Step One?',
  ctaText: 'Book an initial consultation — no obligation.',
  ctaButtonLabel: 'Book a Consultation',
};

export const DEFAULT_CONTACT_CMS: ContactCms = {
  nextHeading: 'What Happens Next?',
  nextSteps: [
    {
      title: 'We review your request',
      description: 'We read your goals, selected service, and budget notes carefully.',
    },
    {
      title: 'Quick discovery call',
      description: 'We clarify priorities and answer key questions on a brief call or chat.',
    },
    {
      title: 'Written scope & quote',
      description: 'You receive clear deliverables, milestones, and transparent options.',
    },
  ],
  faqEyebrow: 'Common Questions',
  faqHeading: 'Contact & Inquiry FAQ',
  faqLead: 'Quick answers before you reach out.',
  faq: CONTACT_FAQ,
};
