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
      ('Ermias', 'Full-Stack Web Developer (Technical Assistant)', 'Website design and development • Frontend & backend development • E-commerce development', 'ermiasgesgis@gmail.com', '@Orthopia_EG', '/Images/Ermi.png', 'Designs and develops responsive websites, custom web apps, and e-commerce platforms.', 1),
      ('Abdurahman', 'Marketing & Business Manager', 'Digital marketing and advertising • Business development • Client relations • Marketing strategy', 'abdu438801@gmail.com', '@ilahi_y', '/Images/abdurahman.jpg', 'Leads digital marketing campaigns, business growth, and client partnerships.', 2),
      ('Abel', 'Video Editor & Photographer', 'Video editing and production • Photography and videography • Promotional video creation', 'phetrosabel4@gmail.com', '@GRACEFOR', '/Images/Abel.jpg', 'Produces promotional videos, commercial photography, and polished visual stories.', 3),
      ('Fikadu', 'Social Media Manager', 'Social media account management • Content planning and scheduling • Audience engagement', 'fikaduindrias@gmail.com', '@Fikading', '/Images/Fikadu.jpg', 'Manages social channels, content calendars, and active community engagement.', 4);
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
END $$;
