-- EZON Digital Solutions – Initial Seed Data (safe to re-run; only seeds empty tables)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.projects) THEN
    INSERT INTO public.projects (category, icon, title, description, tags, service, highlights, is_featured, display_order)
    VALUES
      (
        'Web',
        'store',
        'Online Store',
        'Responsive e-commerce storefront with product catalogs, cart, and checkout flow.',
        ARRAY['HTML/CSS/JS', 'Responsive design', 'Payments-ready layout'],
        'Web Development & E-commerce',
        ARRAY[
          'Filterable product catalog with clear pricing and variant selectors',
          'Streamlined cart drawer and mobile-first checkout steps',
          'SEO-friendly page structure ready for local and international payments'
        ],
        true,
        1
      ),
      (
        'Marketing',
        'campaign',
        'Product Launch Campaign',
        'Multi-channel campaign strategy with targeted ad creatives and a reporting dashboard.',
        ARRAY['Ad creative', 'Analytics', 'Email'],
        'Digital Marketing & Advertising',
        ARRAY[
          'Targeted social and search ad creative tailored to audience segments',
          'Email launch sequence built to convert initial interest into inquiries',
          'Campaign performance dashboard tracking reach, clicks, and lead ROI'
        ],
        true,
        2
      ),
      (
        'Video',
        'video',
        'Brand Promo Video',
        '60-second promotional video edit crafted with custom motion graphics and color grading.',
        ARRAY['Editing', 'Motion graphics', 'Color grading'],
        'Video Editing & Production',
        ARRAY[
          'Hook-driven 60-second storyboard paced for web and social feeds',
          'Branded motion graphics, lower thirds, and clean typography titles',
          'Color-graded master plus vertical and widescreen export formats'
        ],
        true,
        3
      ),
      (
        'Photography',
        'photo',
        'Product Photo Set',
        'Commercial product photography and retouched gallery layout built for web and print.',
        ARRAY['Studio lighting', 'Retouching'],
        'Photography & Videography',
        ARRAY[
          'Controlled studio lighting setup highlighting textures and packaging',
          'High-resolution hero stills alongside detail and lifestyle angles',
          'Color-accurate retouching prepared for e-commerce and print'
        ],
        false,
        4
      ),
      (
        'Social',
        'social',
        'Social Media Month',
        'One-month multi-platform content calendar with tailored visual posts and copywriting.',
        ARRAY['Design', 'Scheduling', 'Copywriting'],
        'Social Media Management',
        ARRAY[
          '30-day multi-platform content calendar with balanced campaign themes',
          'Consistent visual templates aligned with brand color and typography',
          'Audience-focused captions, hashtags, and scheduled publishing plan'
        ],
        false,
        5
      ),
      (
        'Web',
        'web',
        'Corporate Website',
        'Modern multi-page company website structured around services, team, and inquiries.',
        ARRAY['Responsive design', 'SEO basics', 'Accessibility'],
        'Web Development & E-commerce',
        ARRAY[
          'Clear corporate architecture covering services, team, and inquiries',
          'Accessible keyboard navigation and fast loading across mobile devices',
          'Structured metadata and semantic headings for search visibility'
        ],
        false,
        6
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.services) THEN
    INSERT INTO public.services (icon, title, summary, benefits, offerings, default_message, message_options, image_url, display_order)
    VALUES
      (
        '📣',
        'Digital Marketing & Advertising',
        'Targeted campaigns built to drive measurable growth.',
        ARRAY['Precise audience targeting', 'Clear ROI tracking', 'Higher-quality leads'],
        ARRAY['Campaign strategy', 'Paid social & search ads', 'Email marketing', 'Analytics & reporting'],
        'Hello EZONE Digital Solutions, I am interested in your Digital Marketing & Advertising services. Please share details about your campaign strategies, pricing packages, and next steps.',
        '[{"label":"Option 1 – Professional Business Inquiry","text":"Hello EZONE Digital Solutions, I am interested in your Digital Marketing & Advertising services. I would like to strengthen my brand''s online presence, reach the right target audience, and generate meaningful business results. Please share details about your campaign strategies, advertising solutions, pricing packages, and the next steps to get started."},{"label":"Option 2 – Growth & Lead Generation","text":"Hello EZONE Digital Solutions, I am looking for professional digital marketing support to increase my business visibility, attract potential customers, and generate quality leads. I would appreciate more information about your marketing approach, available advertising platforms, campaign management services, pricing, and how we can work together."}]'::jsonb,
        '/Images/Digital Marketing & Advertising.png',
        1
      ),
      (
        '💬',
        'Social Media Management',
        'Consistent, on-brand social presence and community growth.',
        ARRAY['Consistent posting', 'Unified brand voice', 'Stronger audience engagement'],
        ARRAY['Content calendars', 'Post design & scheduling', 'Community management', 'Monthly reports'],
        'Hello EZONE Digital Solutions, I am interested in your Social Media Management services. Please share details about your management process and pricing.',
        '[{"label":"Option 1 – Professional Account Management","text":"Hello EZONE Digital Solutions, I am interested in your Social Media Management services. I would like to establish a consistent and professional presence across social media platforms, improve audience engagement, and strengthen my brand identity. Please share details about your account management process, content planning, posting schedules, pricing, and next steps."}]'::jsonb,
        '/Images/Social Media Management.png',
        2
      ),
      (
        '🎬',
        'Video Editing & Production',
        'Polished video edits that capture attention and convert.',
        ARRAY['Crisp storytelling', 'Web & social-ready formats', 'Fast turnaround'],
        ARRAY['Video editing & color grading', 'Motion graphics', 'Promo & explainer videos', 'Social reels'],
        'Hello EZONE Digital Solutions, I am interested in your Video Editing & Production services. Please share details about your packages and timelines.',
        '[{"label":"Option 1 – Professional Video Production","text":"Hello EZONE Digital Solutions, I am interested in your Video Editing & Production services. I need high-quality, professionally edited videos that communicate my ideas effectively and represent my brand. Please share details about your production process, editing capabilities, available packages, pricing, and estimated delivery timelines."}]'::jsonb,
        '/Images/Video Editing & Production.png',
        3
      ),
      (
        '📷',
        'Photography & Videography',
        'Original visual production for brands, products, and events.',
        ARRAY['Authentic brand visuals', 'Ready for web & print', 'Studio or on-location'],
        ARRAY['Product & portrait shoots', 'Event coverage', 'Corporate video', 'Retouching & editing'],
        'Hello EZONE Digital Solutions, I am interested in your Photography & Videography services. Please share details about booking and packages.',
        '[{"label":"Option 1 – Professional Photography","text":"Hello EZONE Digital Solutions, I am interested in your Photography & Videography services. I am looking for high-quality visual content to showcase my business, products, services, or brand identity professionally. Please share details about your photography options, available equipment and production services, pricing packages, and booking process."}]'::jsonb,
        '/Images/Photography & Videography.png',
        4
      ),
      (
        '💻',
        'Web Development & E-commerce',
        'Fast, responsive websites and online stores built to scale.',
        ARRAY['Mobile-first speed', 'SEO-ready structure', 'Easy content updates'],
        ARRAY['Corporate websites', 'E-commerce stores', 'Landing pages', 'Hosting & maintenance'],
        'Hello EZONE Digital Solutions, I am interested in developing a professional website or e-commerce store. Please share details and next steps.',
        '[{"label":"Option 1 – Business Website Development","text":"Hello EZONE Digital Solutions, I am interested in developing a professional website for my business. I need a modern, responsive, user-friendly website that communicates my brand identity, presents my services, and helps me connect with potential customers. Please share details about your development process, available features, pricing, estimated timeline, and the next steps."}]'::jsonb,
        '/Images/Web Development & E-commerce.png',
        5
      ),
      (
        '✍️',
        'Content Creation',
        'Clear copy and visuals tailored to your brand.',
        ARRAY['Consistent brand tone', 'Multi-channel assets', 'Reusable content'],
        ARRAY['Website & ad copy', 'Blog articles', 'Graphics & infographics', 'Brand messaging'],
        'Hello EZONE Digital Solutions, I am interested in your Content Creation services. Please share details about packages and workflows.',
        '[{"label":"Option 1 – Professional Content Development","text":"Hello EZONE Digital Solutions, I am interested in your Content Creation services. I need creative, engaging, and professionally developed content that communicates my brand message and connects with my target audience. Please share details about your content development process, available formats, creative solutions, pricing packages, and next steps."}]'::jsonb,
        '/Images/Content Creation.png',
        6
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.insights) THEN
    INSERT INTO public.insights (category, title, description, display_order)
    VALUES
      ('Digital Marketing', 'Planning your first online ad campaign', 'Practical steps on setting goals, budgets, and measuring campaign results.', 1),
      ('Web', 'What makes a business website easy to use', 'Key principles behind clear navigation, loading speed, and mobile usability.', 2),
      ('Video', 'Preparing for a video shoot', 'How scripts, locations, and shot lists keep production smooth and on budget.', 3),
      ('Social Media', 'Building a simple content calendar', 'Structuring consistent social posts around business milestones and campaigns.', 4),
      ('Business', 'Choosing the right digital services for your stage', 'Comparing high-impact priorities for growing organizations.', 5),
      ('Web', 'Getting an online store ready to sell', 'Preparing product photography, catalogs, and checkout flows before launch.', 6);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.team_members) THEN
    INSERT INTO public.team_members (name, role, specialty, email, telegram, photo_url, bio, display_order)
    VALUES
      ('Ermias', 'Full-Stack Web Developer (Technical Assistant)', 'Website design • Frontend & backend • E-commerce', 'ermiasgesgis@gmail.com', '@Orthopia_EG', '/Images/Ermi.png', 'Builds responsive websites, full-stack web applications, and e-commerce platforms.', 1),
      ('Abdurahman', 'Marketing & Business Manager', 'Digital marketing • Business development • Client strategy', 'abdu438801@gmail.com', '@ilahi_y', '/Images/abdurahman.jpg', 'Leads digital marketing campaigns, business growth, and client partnerships.', 2),
      ('Abel', 'Video Editor & Photographer', 'Video production • Photography • Promotional media', 'phetrosabel4@gmail.com', '@GRACEFOR', '/Images/Abel.jpg', 'Produces promotional videos, commercial photography, and polished visual stories.', 3),
      ('Fikadu', 'Social Media Manager', 'Social management • Content planning • Audience growth', 'fikaduindrias@gmail.com', '@Fikading', '/Images/Fikadu.jpg', 'Manages social channels, content calendars, and active community engagement.', 4);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.site_settings) THEN
    INSERT INTO public.site_settings (company_email, phone, location, working_hours, telegram_url, telegram_handle, tiktok_url, tiktok_handle)
    VALUES (
      'ermiasgesgis@gmail.com',
      '+251964257718',
      'Addis Ababa, Ethiopia',
      'Mon to Mon 24/7',
      'https://t.me/ezonedigitalsolutions',
      '@ezonedigitalsolutions',
      'https://www.tiktok.com/@ezon.digital.solutions',
      '@ezon.digital.solutions'
    );
  END IF;

  -- Backfill Full Scope details onto existing seeded services only if not yet populated
  UPDATE public.services SET
    ideal_for = 'Businesses seeking targeted reach, quality leads, and clear visibility into ad performance.',
    scope_deliverables = ARRAY['Audience research and campaign channel plan', 'Ad copy and creative variations for paid social or search', 'Conversion tracking setup and periodic performance summaries'],
    typical_timeline = '1–2 weeks for campaign setup; ongoing optimization weekly or monthly'
  WHERE title = 'Digital Marketing & Advertising' AND ideal_for IS NULL;

  UPDATE public.services SET
    ideal_for = 'Brands wanting a cohesive voice, reliable posting cadence, and stronger audience engagement.',
    scope_deliverables = ARRAY['Monthly content calendar aligned with your business priorities', 'On-brand post graphics, captions, and scheduled publishing', 'Inbox/comment engagement guidelines and monthly insights summary'],
    typical_timeline = 'Ongoing monthly cycle (onboarding and first calendar prepared in ~1 week)'
  WHERE title = 'Social Media Management' AND ideal_for IS NULL;

  UPDATE public.services SET
    ideal_for = 'Teams turning raw footage or product concepts into sharp promotional, social, or explainer videos.',
    scope_deliverables = ARRAY['Edited story cut with pacing, sound balance, and color grading', 'Custom lower thirds, motion graphics, and branded title cards', 'Web widescreen (16:9) and vertical reel (9:16) exports'],
    typical_timeline = '5–10 business days depending on footage length and motion complexity'
  WHERE title = 'Video Editing & Production' AND ideal_for IS NULL;

  UPDATE public.services SET
    ideal_for = 'Companies needing authentic product imagery, team portraits, corporate coverage, or brand reels.',
    scope_deliverables = ARRAY['Pre-shoot creative brief and organized shot list', 'Studio or on-location photo and raw video capture session', 'High-resolution color-corrected images and clean video selects'],
    typical_timeline = '1–2 days on location; edited gallery and selects delivered in 5–7 business days'
  WHERE title = 'Photography & Videography' AND ideal_for IS NULL;

  UPDATE public.services SET
    ideal_for = 'Organizations launching a modern company site, landing page, or scalable online storefront.',
    scope_deliverables = ARRAY['Responsive mobile-first UI structured for clarity and SEO', 'Product catalog, inquiry flows, or CMS management integration', 'Cross-browser QA, deployment setup, and handover documentation'],
    typical_timeline = '2–6 weeks depending on pages, custom features, and content readiness'
  WHERE title = 'Web Development & E-commerce' AND ideal_for IS NULL;

  UPDATE public.services SET
    ideal_for = 'Teams refreshing website copy, campaign messaging, articles, and branded visual assets.',
    scope_deliverables = ARRAY['Structured website, landing-page, or campaign copy drafts', 'Branded social graphics, infographics, or editorial blog posts', 'Editorial revision pass aligned with your tone of voice'],
    typical_timeline = '1–2 weeks per content batch or ongoing weekly production'
  WHERE title = 'Content Creation' AND ideal_for IS NULL;

  -- Backfill industry tags onto existing seeded projects only if not yet populated
  UPDATE public.projects SET industry = 'E-commerce' WHERE title = 'Online Store' AND industry IS NULL;
  UPDATE public.projects SET industry = 'Retail' WHERE title IN ('Product Launch Campaign', 'Product Photo Set') AND industry IS NULL;
  UPDATE public.projects SET industry = 'Corporate' WHERE title IN ('Brand Promo Video', 'Corporate Website') AND industry IS NULL;
  UPDATE public.projects SET industry = 'Consumer Brand' WHERE title = 'Social Media Month' AND industry IS NULL;

  IF NOT EXISTS (SELECT 1 FROM public.service_bundles) THEN
    INSERT INTO public.service_bundles (title, description, included, display_order)
    VALUES
      ('Brand Launch Kit', 'A unified starting package uniting your website foundation, brand messaging, and active social channels.', ARRAY['Web Development & E-commerce', 'Content Creation', 'Social Media Management'], 1),
      ('Media Production Pack', 'On-location visual shoots paired with edited promotional videos ready for web and social campaigns.', ARRAY['Photography & Videography', 'Video Editing & Production'], 2),
      ('Growth Retainer', 'Continuous campaign management, fresh creative assets, and structured social publishing for growing brands.', ARRAY['Digital Marketing & Advertising', 'Social Media Management', 'Content Creation'], 3);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.engagement_models) THEN
    INSERT INTO public.engagement_models (icon, title, description, points, display_order)
    VALUES
      ('project', 'One-Time Project', 'Structured delivery for launches, websites, or campaign shoots with agreed milestones and clean handover.', ARRAY['Defined deliverables & scope', 'Dedicated production timeline'], 1),
      ('retainer', 'Monthly Retainer', 'Consistent ongoing support across social channels, paid campaigns, content creation, and site updates.', ARRAY['Predictable monthly workflow', 'Regular review & reporting'], 2),
      ('custom', 'Custom Multi-Service Scope', 'A combined roadmap uniting software, creative media, and digital marketing around your priorities.', ARRAY['Flexible phased rollout', 'Single coordinated EZON team'], 3);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.services_faq) THEN
    INSERT INTO public.services_faq (question, answer, display_order)
    VALUES
      ('Can we combine multiple services into one project?', 'Yes. Combining services—such as web development, content creation, media production, and marketing—keeps your brand visually consistent and reduces turnaround time between teams.', 1),
      ('Do you work with international clients outside Ethiopia?', 'Yes. We support clients both locally in Ethiopia and internationally using structured remote check-ins, shared milestone reviews, and responsive online communication.', 2),
      ('How are quotes prepared before work starts?', 'Once you share your goals and selected services, we review the requirements and send a clear written proposal covering deliverables, realistic timeline stages, and transparent options.', 3),
      ('What kind of post-launch support do you offer?', 'Every project concludes with guided handover and essential support, with optional monthly maintenance, content updates, or ongoing marketing retainers whenever you want us to stay involved.', 4);
  END IF;
END $$;
