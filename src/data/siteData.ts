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
  featured?: boolean;
  displayOrder?: number;
}

export interface InsightItem {
  id?: string;
  category: string;
  title: string;
  description: string;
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

export const DEFAULT_CONTACT: ContactSettings = {
  companyEmail: 'ermiasgesgis@gmail.com',
  phone: '+251964257718',
  location: 'Addis Ababa, Ethiopia',
  workingHours: 'Mon to Mon 24/7',
  telegramUrl: 'https://t.me/ezonedigitalsolutions',
  telegramHandle: '@ezonedigitalsolutions',
  tiktokUrl: 'https://www.tiktok.com/@ezon.digital.solutions',
  tiktokHandle: '@ezon.digital.solutions',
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

export const IN: InsightItem[] = [
  {
    category: 'Digital Marketing',
    title: 'Planning your first online ad campaign',
    description: 'Sample article. Replace with your own content on setting goals, budgets and measuring results.',
  },
  {
    category: 'Web',
    title: 'What makes a business website easy to use',
    description: 'Sample article. Replace with your own content on navigation, speed and mobile design.',
  },
  {
    category: 'Video',
    title: 'Preparing for a video shoot',
    description: 'Sample article. Replace with your own content on scripts, locations and shot lists.',
  },
  {
    category: 'Social Media',
    title: 'Building a simple content calendar',
    description: 'Sample article. Replace with your own content on planning posts around key dates.',
  },
  {
    category: 'Business',
    title: 'Choosing the right digital services for your stage',
    description: 'Sample article. Replace with your own content comparing priorities for new and established businesses.',
  },
  {
    category: 'Web',
    title: 'Getting an online store ready to sell',
    description: 'Sample article. Replace with your own content on products, payments and delivery.',
  },
];

export const VALS: [string, string][] = [
  ['Integrity', 'We are honest about what we can deliver.'],
  ['Craft', 'We care about the details.'],
  ['Collaboration', 'We work with clients, not just for them.'],
  ['Innovation', 'We try better ways of solving problems.'],
  ['Accountability', 'We own our work and follow through.'],
  ['Respect', 'We value every client and every idea.'],
];

export const TEAM: TeamMember[] = [
  {
    name: 'Ermias',
    role: 'Full-Stack Web Developer (Technical Assistant)',
    specialty: 'Website design and development • Frontend & backend development • E-commerce development',
    email: 'ermiasgesgis@gmail.com',
    tg: '@Orthopia_EG',
    photo: '/Images/Ermi.png',
    bio: 'Builds responsive websites, full-stack web applications, and e-commerce platforms.',
  },
  {
    name: 'Abdurahman',
    role: 'Marketing & Business Manager',
    specialty: 'Digital marketing and advertising • Business development • Client relations • Marketing strategy',
    email: 'abdu438801@gmail.com',
    tg: '@ilahi_y',
    photo: '/Images/abdurahman.jpg',
    bio: 'Leads digital marketing campaigns, business growth, and client partnerships.',
  },
  {
    name: 'Abel',
    role: 'Video Editor & Photographer',
    specialty: 'Video editing and production • Photography and videography • Promotional video creation',
    email: 'phetrosabel4@gmail.com',
    tg: '@GRACEFOR',
    photo: '/Images/Abel.jpg',
    bio: 'Produces promotional videos, commercial photography, and polished visual stories.',
  },
  {
    name: 'Fikadu',
    role: 'Social Media Manager',
    specialty: 'Social media account management • Content planning and scheduling • Audience engagement',
    email: 'fikaduindrias@gmail.com',
    tg: '@Fikading',
    photo: '/Images/Fikadu.jpg',
    bio: 'Manages social channels, content calendars, and active community engagement.',
  },
];
