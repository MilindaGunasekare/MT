const { getDb } = require('./database');
const env = require('../config/env');

const PACKAGE_CATEGORIES = [
  'International Tour Packages',
  'Customized Tour Packages',
  'Honeymoon Packages',
  'Group Tours',
  'Family Holiday Packages',
  'Adventure & Experience Tours',
  'Other Packages',
];

const INQUIRY_STATUSES = [
  'New',
  'Contacted',
  'In Progress',
  'Quotation Sent',
  'Awaiting Customer Response',
  'Confirmed',
  'Cancelled',
  'Closed',
];

const BLOG_CATEGORIES = [
  'Travel Tips',
  'Destination Guides',
  'Visa Information',
  'Travel Preparation',
  'Holiday Inspiration',
  'Travel Advice',
  'Tourism News',
];

function seedDatabase() {
  const db = getDb();

  // 1. Seed Site Settings (only insert if missing so owner updates are preserved)
  const defaultSettings = {
    company_name: 'Milvora Travels & Tours',
    tagline: 'Travel Beyond Boundaries',
    logo_url: '',
    logo_is_placeholder: '1',
    founder_photo_url: '/images/founder-placeholder.svg',
    hero_image_url: '/images/hero-luxury.jpg',
    telephone_primary: '+94 701 300 123',
    telephone_secondary: '+94 74 222 4467',
    whatsapp_number: '+94 75 910 5859',
    whatsapp_url: 'https://wa.me/94759105859',
    email_primary: 'milvoratravelsinternational@gmail.com',
    office_address: '244, Nuwara Eliya Road, Keppetipola, Badulla, Sri Lanka',
    google_maps_url: 'https://maps.app.goo.gl/q9qToctjya3vm6Yg8',
    business_hours: '24/7 Online Customer Support',
    facebook_url: 'https://www.facebook.com/share/1BKXXu7xKS/?mibextid=wwXIfr',
    instagram_url: '',
    tiktok_url: '',
    supported_currencies: 'LKR,USD',
    default_currency: 'USD',
    payment_instructions:
      'Manual Bank Transfer Arrangement Only: Full payment instructions and official bank account details will be provided directly by our travel consultants along with your confirmed quotation. Please do not share card details online.',
    ga_measurement_id: env.GA_MEASUREMENT_ID || '',
    smtp_host: env.SMTP.host || '',
    smtp_port: String(env.SMTP.port || 587),
    smtp_user: env.SMTP.user || '',
    admin_notification_email: env.SMTP.adminEmail || 'milvoratravelsinternational@gmail.com',
    meta_title_suffix: 'Milvora Travels & Tours | Travel Beyond Boundaries',
    meta_description_default:
      'Milvora Travels & Tours is a trusted international travel agency in Sri Lanka offering personalized holiday packages, flight ticketing, hotel reservations, visa guidance, and dedicated 24/7 customer support.',
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)'
  );
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, String(v));
  }

  // 2. Seed Site Content Sections
  const defaultContent = [
    {
      section_key: 'home_hero',
      title: 'Curated Journeys. Trusted Care. Travel Beyond Boundaries.',
      subtitle:
        'A trusted Sri Lankan and international travel agency delivering personalized holiday experiences, flight ticketing, accommodation, and visa guidance with genuine care.',
      body: 'Whether planning a romantic honeymoon, a family getaway, an international group expedition, or seamless corporate travel, Milvora Travels & Tours crafts every itinerary around your expectations and budget.',
      cta_text: 'Explore Packages',
      cta_link: '/packages',
    },
    {
      section_key: 'home_about',
      title: 'Personalized Travel Solutions Built on Trust & Care',
      subtitle: 'Welcome to Milvora Travels & Tours',
      body: 'At Milvora Travels & Tours, we believe extraordinary travel should be accessible, transparent, and deeply personal. Headquartered in Keppetipola, Badulla, Sri Lanka with 24/7 online customer support, we guide individual travellers, couples, families, groups, and corporate clients from initial consultation to safe return.',
      cta_text: 'Discover Our Story',
      cta_link: '/about',
    },
    {
      section_key: 'founder_profile',
      title: 'MILINDA GUNASEKARE',
      subtitle: 'Founder & Managing Director',
      body: JSON.stringify({
        background:
          'Holds a Special Degree in Travel and Tourism Management from Rajarata University of Sri Lanka, with over five years of experience in the travel and tourism industry. Also brings professional experience as a Government Teacher, combining educational expertise with industry knowledge and a passion for delivering exceptional travel experiences.',
        message:
          "At Milvora Travels & Tours, we believe that travel is for everyone. Our mission is to make meaningful travel experiences accessible to all, regardless of budget or background.\n\nWe create personalized journeys around each traveller's preferences, expectations and budget, while delivering exceptional service built on trust, care and lasting relationships.\n\nOur commitment is simple: to treat every traveller like family and make every journey an experience worth remembering.",
      }),
      cta_text: 'Read Full Founder Profile',
      cta_link: '/founder',
    },
    {
      section_key: 'vision_mission_values',
      title: 'Vision, Mission & Core Values',
      subtitle: 'The Principles Guiding Every Journey',
      body: JSON.stringify({
        vision:
          'To become a globally recognized and trusted travel brand, making extraordinary travel experiences accessible to everyone and inspiring people to explore the world without boundaries.',
        mission:
          "To create exceptional and personalized travel experiences for everyone, regardless of budget or background, through affordable travel solutions, premium services and trustworthy customer care. We strive to understand every traveller's needs, exceed expectations and build lasting relationships through journeys that inspire, connect and create unforgettable memories.",
        values: [
          {
            title: 'Accessibility',
            description: 'Travel opportunities for everyone.',
          },
          {
            title: 'Personalization',
            description: 'Every journey designed around individual needs.',
          },
          {
            title: 'Trust',
            description: 'Honest, reliable and transparent service.',
          },
          {
            title: 'Excellence',
            description: 'Premium experiences and exceptional customer care.',
          },
        ],
      }),
      cta_text: 'Consult With Us',
      cta_link: '/inquire',
    },
    {
      section_key: 'destinations_intro',
      title: 'Confirmed Outbound Destinations',
      subtitle: 'Explore Our Eight Curated International Destinations',
      body: 'Explore our carefully selected international holiday destinations, featuring personalized tour packages, accommodation and travel arrangements tailored to your preferences and budget.',
      cta_text: 'Plan Your Destination',
      cta_link: '/inquire',
    },
    {
      section_key: 'why_choose_milvora',
      title: 'Why Travellers Trust Milvora',
      subtitle: 'Thoughtful Guidance at Every Step',
      body: JSON.stringify([
        {
          title: 'Personalized Travel Planning',
          description:
            'Every itinerary is tailored around your schedule, travel style, and budget—never one-size-fits-all.',
        },
        {
          title: 'Accessible Travel Solutions',
          description:
            'Meaningful international holiday opportunities designed to remain attainable without sacrificing care.',
        },
        {
          title: 'Professional Travel Assistance',
          description:
            'Dedicated support covering flights, hotels, airport transfers, visas, and travel insurance guidance.',
        },
        {
          title: 'Transparent & Honest Guidance',
          description:
            'Clear quotations with no hidden commitments—bookings are confirmed only after your full review.',
        },
        {
          title: '24/7 Online Customer Support',
          description:
            'Direct communication via WhatsApp, telephone, and email before, during, and after your trip.',
        },
      ]),
      cta_text: 'Start Your Inquiry',
      cta_link: '/inquire',
    },
    {
      section_key: 'policy_privacy',
      title: 'Privacy Policy (Draft for Owner Review)',
      subtitle: 'How Milvora Travels & Tours Handles Your Personal Information',
      body: `DRAFT POLICY NOTICE: This Privacy Policy is a professional draft prepared for Milvora Travels & Tours and should be reviewed and approved by the company owner against applicable Sri Lankan and international data protection requirements before commercial launch.

1. Information We Collect
When you submit a travel inquiry or contact request, we collect only the details necessary to prepare a personalized travel quotation and communicate with you: your full name, email address, telephone / WhatsApp number, preferred destination or package, travel dates, traveller counts, estimated budget, and any special travel requirements you choose to provide.

2. How We Use Your Information
Your information is used strictly to:
- Respond to your travel inquiries and prepare tailored quotations.
- Coordinate travel consultation via WhatsApp, telephone, or email.
- Process confirmed travel arrangements once you approve a quotation.
We do not sell, rent, or trade customer inquiry details to third parties.

3. Payment Security
Milvora Travels & Tours currently arranges payments manually via bank transfer after quotation agreement. We do not collect or store credit or debit card details on this website.

4. Data Retention & Access Requests
[Owner confirmation required regarding exact retention duration.] You may request access to, correction of, or deletion of your inquiry data at any time by contacting milvoratravelsinternational@gmail.com or calling +94 701 300 123.

5. Analytics & Cookies
Website analytics (such as Google Analytics 4, when configured) are activated only in accordance with your cookie preferences.`,
      cta_text: 'Contact Us',
      cta_link: '/contact',
    },
    {
      section_key: 'policy_terms',
      title: 'Terms & Conditions (Draft for Owner Review)',
      subtitle: 'General Website Usage & Agency Terms',
      body: `DRAFT POLICY NOTICE: These Terms & Conditions are a draft template prepared for review and final approval by the owner of Milvora Travels & Tours before publication.

1. Scope of Services
Milvora Travels & Tours provides travel consultation, flight ticketing, outbound tour package coordination, hotel reservations, visa guidance, ground transportation, airport transfers, travel insurance assistance, and corporate travel planning.

2. Information Accuracy & Quotations
Package descriptions, destinations, and illustrative travel imagery on this website are provided for planning guidance. Exact pricing, flight availability, hotel allocation, and itinerary schedules are confirmed only through a formal written quotation issued by Milvora Travels & Tours.

3. Manual Inquiry & Confirmation Process
Submitting an online inquiry form on this website does not create an automatic booking, reservation, or ticket issuance. Bookings are confirmed manually only after our team contacts you, issues an official quotation, and receives your agreement and confirmed payment arrangement.

4. Intellectual Property & Visuals
Brand assets and editorial content belong to Milvora Travels & Tours. Illustrative promotional destination visuals are not represented as actual customer photographs or third-party endorsements.

5. Governing Law
[Owner confirmation required regarding specific jurisdiction and dispute resolution clauses under the laws of Sri Lanka.]`,
      cta_text: 'Enquire Now',
      cta_link: '/inquire',
    },
    {
      section_key: 'policy_booking',
      title: 'Booking Terms & Conditions (Draft for Owner Review)',
      subtitle: 'Inquiry, Quotation & Manual Confirmation Procedure',
      body: `DRAFT POLICY NOTICE: These Booking Terms & Conditions require formal review and confirmation by the owner of Milvora Travels & Tours prior to live launch.

1. Non-Binding Online Inquiries
All online inquiry submissions are requests for personalized consultation and quotation. No seats, rooms, or tour slots are held or guaranteed automatically upon form submission.

2. Quotations & Currency
Quotations may be issued in Sri Lankan Rupees (LKR) or United States Dollars (USD) as agreed. Packages listed as "Price on Request" are custom-priced based on travel dates, airline fares, accommodation standards, and traveller numbers.

3. Payment Method
Payments are currently processed manually via Bank Transfer according to instructions supplied directly by Milvora Travels & Tours alongside your formal quotation. [Owner to confirm deposit percentages, balance due timelines, and official bank account rules.]

4. Passports, Visas & Travel Documentation
Travellers are responsible for ensuring passports carry sufficient validity and meeting destination entry requirements. While Milvora Travels & Tours provides visa application guidance and support, visa issuance remains at the sole discretion of the respective embassy or immigration authority.

5. Supplier Conditions
Airlines, hotels, and ground operators maintain their own terms of carriage and service, which apply to confirmed bookings and will be communicated during quotation.`,
      cta_text: 'Request a Quotation',
      cta_link: '/inquire',
    },
    {
      section_key: 'policy_cancellation',
      title: 'Cancellation & Refund Policy (Draft for Owner Review)',
      subtitle: 'Transparent Guidance Pending Official Owner Schedule',
      body: `DRAFT POLICY NOTICE: Specific cancellation deadlines, administrative charges, and supplier refund schedules must be defined and approved by the owner of Milvora Travels & Tours before going live. No standardized penalty percentages are assumed here.

1. General Principle
Because international travel arrangements involve airlines, hotels, visa authorities, and destination partners with varying fare rules, cancellation and refund eligibility depend on the specific terms communicated in your approved quotation.

2. Requesting a Cancellation or Date Change
To request a modification or cancellation of a confirmed booking, please contact Milvora Travels & Tours immediately via telephone (+94 701 300 123), WhatsApp (+94 75 910 5859), or email (milvoratravelsinternational@gmail.com).

3. Supplier & Airline Terms
[Owner to confirm exact company cancellation notice windows, non-refundable deposit rules, airline fare rules, and refund processing timeframes.]

4. Exceptional Circumstances
We encourage travellers to discuss travel protection options under our Travel Insurance Assistance service prior to confirming any international booking.`,
      cta_text: 'Speak With Our Team',
      cta_link: '/contact',
    },
    {
      section_key: 'policy_cookie',
      title: 'Cookie Policy (Draft for Owner Review)',
      subtitle: 'Essential & Optional Analytics Cookies',
      body: `DRAFT POLICY NOTICE: This Cookie Policy is a draft prepared for owner review prior to live operation.

1. Essential Cookies
Our website uses strictly necessary session and security cookies (including language preference and CSRF protection tokens) so forms, navigation, and administrative protections operate securely.

2. Analytics Cookies (Google Analytics 4)
Optional analytics cookies are used only when a valid Google Analytics 4 Measurement ID is configured by the administrator and you choose to accept analytics cookies via our cookie consent banner.

3. Managing Your Preferences
You may accept or decline optional analytics cookies at any time using the cookie consent control, or clear cookies through your browser settings.`,
      cta_text: 'Back to Home',
      cta_link: '/',
    },
    {
      section_key: 'careers_page',
      title: 'Careers & Opportunities at Milvora',
      subtitle: 'Join Our Growing Travel & Tourism Team',
      body: `At Milvora Travels & Tours, we are building a service-driven international travel brand rooted in integrity, hospitality, and personal care. As we expand our operations from Sri Lanka to travellers worldwide, we welcome expressions of interest from dedicated professionals in travel consultation, reservations & ticketing, tour operations, visa support, and customer care.\n\nIf you share our belief that travel should be accessible, personalized, and trustworthy, we invite you to reach out using our online inquiry or contact channels with your background and area of interest.`,
      cta_text: 'Express Interest',
      cta_link: '/contact',
    },
  ];

  const insertContent = db.prepare(
    'INSERT OR IGNORE INTO site_content (section_key, title, subtitle, body, cta_text, cta_link) VALUES (?, ?, ?, ?, ?, ?)'
  );
  for (const c of defaultContent) {
    insertContent.run(c.section_key, c.title, c.subtitle, c.body, c.cta_text, c.cta_link);
  }

  // 3. Seed 12 Approved Services
  const serviceCount = db.prepare('SELECT COUNT(*) as c FROM services').get().c;
  if (serviceCount === 0) {
    const servicesList = [
      {
        slug: 'flight-ticketing',
        title: 'Flight Ticketing',
        short_description: 'Domestic & International Air Tickets.',
        full_description:
          'Reliable guidance and reservation support for domestic and international air tickets, tailored around your preferred airlines, transit convenience, baggage requirements, and travel budget.',
        icon_name: 'plane',
        sort_order: 1,
      },
      {
        slug: 'international-tour-packages',
        title: 'International Tour Packages',
        short_description: 'Outbound Holiday Packages.',
        full_description:
          'Thoughtfully arranged outbound holiday packages across our confirmed international destinations, combining comfortable stays, guided sightseeing, and seamless logistics.',
        icon_name: 'globe',
        sort_order: 2,
      },
      {
        slug: 'hotel-reservations',
        title: 'Hotel Reservations',
        short_description: 'Hotels & Accommodation Worldwide.',
        full_description:
          'Handpicked hotel and resort accommodation options worldwide—from comfortable boutique stays to luxury beachfront sanctuaries—selected around your location preferences and budget.',
        icon_name: 'building',
        sort_order: 3,
      },
      {
        slug: 'visa-assistance',
        title: 'Visa Assistance',
        short_description: 'Visa Application Guidance & Support.',
        full_description:
          'Clear, organized visa application guidance and document checklist support to help you prepare accurate submissions for your international journey.',
        icon_name: 'passport',
        sort_order: 4,
      },
      {
        slug: 'transportation-services',
        title: 'Transportation Services',
        short_description: 'Private Transfers & Ground Transportation.',
        full_description:
          'Dependable private transfers and ground transportation arranged for comfortable inter-city travel, sightseeing excursions, and group logistics.',
        icon_name: 'car',
        sort_order: 5,
      },
      {
        slug: 'airport-transfers',
        title: 'Airport Transfers',
        short_description: 'Airport Pickup & Drop-off.',
        full_description:
          'Timely, stress-free airport pickup and drop-off arrangements coordinated with your flight arrival and departure schedule.',
        icon_name: 'luggage',
        sort_order: 6,
      },
      {
        slug: 'customized-tour-packages',
        title: 'Customized Tour Packages',
        short_description: 'Personalized Travel Planning.',
        full_description:
          'Bespoke holiday itineraries designed exclusively around your travel dates, interests, pace, accommodation preferences, and budget.',
        icon_name: 'sliders',
        sort_order: 7,
      },
      {
        slug: 'honeymoon-packages',
        title: 'Honeymoon Packages',
        short_description: 'Romantic Holiday Experiences.',
        full_description:
          'Intimate, memorable romantic getaways crafted for couples and honeymooners, balancing serene luxury, scenic retreats, and attentive care.',
        icon_name: 'heart',
        sort_order: 8,
      },
      {
        slug: 'group-tours',
        title: 'Group Tours',
        short_description: 'Family, Friends & Group Travel.',
        full_description:
          'Well-coordinated travel experiences for families, friends, community organizations, and special interest groups looking to explore together comfortably.',
        icon_name: 'users',
        sort_order: 9,
      },
      {
        slug: 'travel-insurance-assistance',
        title: 'Travel Insurance Assistance',
        short_description: 'Travel Protection Options.',
        full_description:
          'Guidance on selecting suitable travel protection options so you can embark on your international journey with greater peace of mind.',
        icon_name: 'shield',
        sort_order: 10,
      },
      {
        slug: 'corporate-travel-management',
        title: 'Corporate Travel Management',
        short_description: 'Business Travel Arrangements.',
        full_description:
          'Organized business travel coordination including flights, executive accommodation, transfers, and itinerary support for corporate travellers.',
        icon_name: 'briefcase',
        sort_order: 11,
      },
      {
        slug: 'travel-consultation',
        title: 'Travel Consultation',
        short_description: 'Expert Travel Guidance.',
        full_description:
          'Get expert guidance to plan your perfect journey. From destination selection and travel budgeting to itinerary planning and essential travel arrangements, we help you make informed decisions for a smooth and memorable travel experience.',
        icon_name: 'compass',
        sort_order: 12,
      },
    ];

    const insertService = db.prepare(
      'INSERT INTO services (slug, title, short_description, full_description, icon_name, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    for (const s of servicesList) {
      insertService.run(s.slug, s.title, s.short_description, s.full_description, s.icon_name, s.sort_order);
    }
  }

  // 4. Seed ONLY the 8 Confirmed Outbound Destinations
  const destCount = db.prepare('SELECT COUNT(*) as c FROM destinations').get().c;
  if (destCount === 0) {
    const destList = [
      {
        slug: 'thailand',
        name: 'Thailand',
        country_label: 'Southeast Asia',
        tagline: 'Golden Temples, Tropical Islands & Vibrant Cityscapes',
        description:
          'From the cultural landmarks and floating markets of Bangkok to the emerald limestone bays of Phuket and Krabi, Thailand blends warm hospitality, coastal beauty, and accessible holiday value.',
        highlights: ['Bangkok Grand Palace & Chao Phraya River', 'Phuket & Krabi Island Excursions', 'Chiang Mai Heritage & Markets', 'Tailored Family & Couple Stays'],
        best_time: 'November to April (varies by coast)',
        image_url: '/images/dest-thailand.jpg',
        sort_order: 1,
      },
      {
        slug: 'malaysia',
        name: 'Malaysia',
        country_label: 'Southeast Asia',
        tagline: 'Cosmopolitan Skylines, Cool Highlands & Island Retreats',
        description:
          'Experience the iconic skyline of Kuala Lumpur, the misty resorts of Genting and Cameron Highlands, historic Melaka, and tranquil island coastlines—ideal for families and multi-generation trips.',
        highlights: ['Kuala Lumpur & Petronas Towers', 'Genting Highlands & Batu Caves', 'Langkawi Island & Penang Heritage', 'Family-Friendly Resorts & Shopping'],
        best_time: 'Year-round regional travel',
        image_url: '/images/dest-malaysia.jpg',
        sort_order: 2,
      },
      {
        slug: 'singapore',
        name: 'Singapore',
        country_label: 'Southeast Asia',
        tagline: 'Futuristic Gardens, Waterfront Luxury & Family Wonders',
        description:
          'A seamless, clean, and exhilarating city-state offering world-class waterfront architecture at Marina Bay, Sentosa Island attractions, botanical marvels, and refined dining.',
        highlights: ['Marina Bay Sands & Gardens by the Bay', 'Sentosa Island Entertainment', 'Cultural Precincts & River Cruises', 'Seamless Airport & Hotel Transfers'],
        best_time: 'Year-round urban destination',
        image_url: '/images/dest-singapore.jpg',
        sort_order: 3,
      },
      {
        slug: 'dubai-uae',
        name: 'Dubai / UAE',
        country_label: 'Middle East',
        tagline: 'Architectural Marvels, Desert Horizons & Luxury Hospitality',
        description:
          'Discover record-setting skylines, golden desert safari evenings, luxury marina cruises, and world-renowned shopping and family attractions across Dubai and the United Arab Emirates.',
        highlights: ['Burj Khalifa & Downtown Dubai', 'Evening Desert Safari & Cultural Dining', 'Dubai Marina & Palm Jumeirah', 'Abu Dhabi Heritage Landmarks'],
        best_time: 'October to April',
        image_url: '/images/dest-dubai.jpg',
        sort_order: 4,
      },
      {
        slug: 'vietnam',
        name: 'Vietnam',
        country_label: 'Southeast Asia',
        tagline: 'Emerald Bays, Lantern-Lit Old Towns & Rich Heritage',
        description:
          'Journey through the timeless karst waters of Ha Long Bay, Hanoi’s historic quarters, the lantern charm of Hoi An, and vibrant Ho Chi Minh City with thoughtfully paced itineraries.',
        highlights: ['Ha Long Bay Cruise Experiences', 'Hanoi Old Quarter & Cultural Tours', 'Da Nang Golden Bridge & Hoi An', 'Authentic Culinary & Scenic Trails'],
        best_time: 'February to April & September to November',
        image_url: '/images/dest-vietnam.jpg',
        sort_order: 5,
      },
      {
        slug: 'maldives',
        name: 'Maldives',
        country_label: 'Indian Ocean',
        tagline: 'Overwater Sanctuaries, Coral Lagoons & Serene Privacy',
        description:
          'Just a short flight from Sri Lanka, the Maldives offers luminous turquoise lagoons, bespoke resort islands, and tranquil overwater stays perfect for honeymoons and luxury escapes.',
        highlights: ['Overwater & Beachfront Villa Stays', 'Private Sunset Lagoon Experiences', 'Snorkeling & Marine Reef Excursions', 'Speedboat & Seaplane Transfer Planning'],
        best_time: 'November to April (and year-round resort escapes)',
        image_url: '/images/dest-maldives.jpg',
        sort_order: 6,
      },
      {
        slug: 'indonesia-bali',
        name: 'Indonesia / Bali',
        country_label: 'Southeast Asia',
        tagline: 'Sacred Terraces, Island Villas & Tropical Serenity',
        description:
          'Immerse yourself in Bali’s lush emerald rice terraces, spiritual coastal temples, private pool villas in Ubud, and dramatic ocean sunsets in Uluwatu and Nusa Penida.',
        highlights: ['Ubud Rice Terraces & Private Villas', 'Uluwatu Cliffside Sunset Temples', 'Nusa Penida Coastal Scenery', 'Honeymoon & Wellness Retreats'],
        best_time: 'April to October',
        image_url: '/images/dest-bali.jpg',
        sort_order: 7,
      },
      {
        slug: 'india',
        name: 'India',
        country_label: 'South Asia',
        tagline: 'Royal Palaces, Sacred Heritage & Himalayan Horizons',
        description:
          'Explore India’s extraordinary diversity—from the Golden Triangle’s royal forts and the tranquil lakes of Udaipur to scenic northern hill stations and rich cultural pilgrimages.',
        highlights: ['Delhi, Agra & Jaipur Heritage Circuit', 'Udaipur Lake Palaces & Rajasthan', 'Scenic Hill Station Retreats', 'Customized Cultural & Pilgrimage Routes'],
        best_time: 'October to March (varies by region)',
        image_url: '/images/dest-india.jpg',
        sort_order: 8,
      },
    ];

    const insertDest = db.prepare(
      'INSERT INTO destinations (slug, name, country_label, tagline, description, highlights_json, best_time, image_url, is_featured, is_active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)'
    );
    for (const d of destList) {
      insertDest.run(
        d.slug,
        d.name,
        d.country_label,
        d.tagline,
        d.description,
        JSON.stringify(d.highlights),
        d.best_time,
        d.image_url,
        d.sort_order
      );
    }
  }

  // 5. Seed Sample Published Tour Packages across all 7 categories (STRICTLY Price on Request — no invented prices!)
  const pkgCount = db.prepare('SELECT COUNT(*) as c FROM packages').get().c;
  if (pkgCount === 0) {
    const destRows = db.prepare('SELECT id, slug FROM destinations').all();
    const destMap = Object.fromEntries(destRows.map((d) => [d.slug, d.id]));

    const packagesList = [
      {
        slug: 'maldives-serene-island-honeymoon',
        title: 'Maldives Overwater Honeymoon Escape',
        destination_id: destMap['maldives'],
        category: 'Honeymoon Packages',
        short_description:
          'A romantic bespoke island retreat featuring tranquil lagoon views, private transfers, and personalized couple arrangements.',
        full_description:
          'Crafted for couples seeking quiet luxury close to home, this Maldives honeymoon itinerary pairs peaceful beachfront or overwater accommodation with coordinated airport speedboat transfers and romantic sunset experiences. All accommodation tiers and dates are customized to your exact preferences and budget.',
        main_image: '/images/dest-maldives.jpg',
        gallery: ['/images/dest-maldives.jpg', '/images/exp-honeymoon.jpg', '/images/exp-luxury-stay.jpg'],
        duration: '4 Days / 3 Nights (Flexible)',
        itinerary: [
          { day: 'Day 1', title: 'Arrival & Island Transfer', detail: 'Arrival at Velana International Airport, meet-and-greet assistance, and scheduled transfer to your resort.' },
          { day: 'Day 2', title: 'Lagoon Leisure & Sunset Moment', detail: 'Relax along the coral lagoon with optional spa, snorkeling, or private candlelit dining arrangements.' },
          { day: 'Day 3', title: 'Ocean Excursion & Resort Relaxation', detail: 'Enjoy water activities or quiet villa time tailored around your pace.' },
          { day: 'Day 4', title: 'Departure', detail: 'Checkout and coordinated return transfer to Male International Airport.' },
        ],
        inclusions: ['Accommodation tailored to your selected tier', 'Daily breakfast or meal plan per quotation', 'Coordinated airport-resort transfers', 'Personalized Milvora travel support'],
        exclusions: ['International airfare (can be added upon request)', 'Travel insurance (assistance available)', 'Personal expenses & optional excursions'],
        available_dates: 'Flexible year-round departures upon request',
        important_notes: 'Final pricing depends on selected resort category, meal plan, and travel dates. Contact us for a custom quotation in LKR or USD.',
        is_featured: 1,
      },
      {
        slug: 'thailand-bangkok-phuket-discovery',
        title: 'Thailand Cultural & Coastal Discovery',
        destination_id: destMap['thailand'],
        category: 'International Tour Packages',
        short_description:
          'Combine Bangkok’s iconic temples and riverfront charm with the emerald coastal islands of Southern Thailand.',
        full_description:
          'An engaging international holiday combining urban exploration in Bangkok with serene coastal relaxation in Phuket or Krabi. Ideal for travellers wanting cultural landmarks, vibrant local cuisine, and island scenery in one seamless itinerary.',
        main_image: '/images/dest-thailand.jpg',
        gallery: ['/images/dest-thailand.jpg', '/images/exp-luxury-stay.jpg'],
        duration: '6 Days / 5 Nights (Customizable)',
        itinerary: [
          { day: 'Day 1', title: 'Arrival in Bangkok', detail: 'Airport pickup and private transfer to your Bangkok hotel.' },
          { day: 'Day 2', title: 'Bangkok Heritage & Riverfront', detail: 'Guided exploration of cultural temples and evening Chao Phraya riverfront ambiance.' },
          { day: 'Day 3', title: 'Flight to Phuket / Krabi', detail: 'Domestic flight connection and check-in at your coastal resort.' },
          { day: 'Day 4', title: 'Island Hopping & Emerald Bays', detail: 'Scenic full-day island excursion across limestone karsts and turquoise waters.' },
          { day: 'Day 5', title: 'Leisure & Local Markets', detail: 'Free time for coastal relaxation, wellness, or shopping.' },
          { day: 'Day 6', title: 'Departure', detail: 'Private airport drop-off for your return flight.' },
        ],
        inclusions: ['Selected hotel accommodation', 'Daily breakfast', 'Airport transfers', 'Guided city & island sightseeing per final itinerary'],
        exclusions: ['International & domestic flights unless included in quotation', 'Visa fees where applicable', 'Personal meals & shopping'],
        available_dates: 'Available for custom dates throughout the year',
        important_notes: 'Quotations are prepared individually in LKR or USD based on group size and preferred hotel star rating.',
        is_featured: 1,
      },
      {
        slug: 'dubai-skyline-desert-family-holiday',
        title: 'Dubai Skyline & Desert Family Retreat',
        destination_id: destMap['dubai-uae'],
        category: 'Family Holiday Packages',
        short_description:
          'A balanced family holiday combining Dubai’s iconic skyline, marina cruises, and an unforgettable desert safari.',
        full_description:
          'Designed with families in mind, this itinerary blends comfortable central accommodation, city sightseeing, gentle adventure on the desert dunes, and optional theme park or aquarium experiences.',
        main_image: '/images/dest-dubai.jpg',
        gallery: ['/images/dest-dubai.jpg', '/images/exp-luxury-stay.jpg'],
        duration: '5 Days / 4 Nights (Customizable)',
        itinerary: [
          { day: 'Day 1', title: 'Arrival in Dubai', detail: 'Warm arrival assistance and private transfer to your family hotel.' },
          { day: 'Day 2', title: 'Dubai City & Downtown Landmarks', detail: 'Explore historic creeks, modern boulevards, and Downtown Dubai.' },
          { day: 'Day 3', title: 'Desert Safari & Evening Hospitality', detail: 'Late afternoon desert excursion with sunset views and traditional camp dinner.' },
          { day: 'Day 4', title: 'Marina Cruise & Leisure', detail: 'Flexible day for family attractions followed by an evening marina dhow cruise.' },
          { day: 'Day 5', title: 'Departure', detail: 'Transfer to Dubai International Airport.' },
        ],
        inclusions: ['Family accommodation', 'Daily breakfast', 'Return airport transfers', 'Desert safari experience & city tour per final quotation'],
        exclusions: ['Air tickets & UAE visa charges (arranged on request)', 'Optional attraction tickets', 'Tourism dirham & personal expenses'],
        available_dates: 'Recommended October to April; custom departures year-round',
        important_notes: 'Visa guidance and flight ticketing can be bundled into a single family quotation.',
        is_featured: 1,
      },
      {
        slug: 'singapore-malaysia-twin-city-group-tour',
        title: 'Singapore & Kuala Lumpur Twin-City Explorer',
        destination_id: destMap['singapore'],
        category: 'Group Tours',
        short_description:
          'Explore two iconic Southeast Asian hubs in one smooth itinerary crafted for families, friends, and group departures.',
        full_description:
          'Ideal for groups of friends, extended families, and corporate teams, this twin-city journey pairs Singapore’s waterfront gardens with Kuala Lumpur’s skyline and highland retreats.',
        main_image: '/images/dest-singapore.jpg',
        gallery: ['/images/dest-singapore.jpg', '/images/dest-malaysia.jpg'],
        duration: '7 Days / 6 Nights (Customizable)',
        itinerary: [
          { day: 'Day 1-3', title: 'Singapore Highlights', detail: 'Marina Bay waterfront, Gardens by the Bay, and Sentosa leisure experiences.' },
          { day: 'Day 4', title: 'Coach / Flight to Kuala Lumpur', detail: 'Seamless cross-border transfer to Malaysia’s vibrant capital.' },
          { day: 'Day 5-6', title: 'Kuala Lumpur & Genting Highlands', detail: 'City sightseeing, Batu Caves, Petronas Towers photo stops, and cool highland vistas.' },
          { day: 'Day 7', title: 'Departure', detail: 'Group airport transfer for return flight.' },
        ],
        inclusions: ['Hotel stays in both cities', 'Private coach / ground transfers', 'Sightseeing coordination', 'Visa guidance support'],
        exclusions: ['Airfares unless requested', 'Visa processing fees', 'Lunches, dinners & personal expenses'],
        available_dates: 'Custom group dates upon request',
        important_notes: 'Group quotations vary according to total traveller count and preferred travel window.',
        is_featured: 1,
      },
      {
        slug: 'vietnam-halong-heritage-adventure',
        title: 'Vietnam Heritage & Ha Long Bay Cruise',
        destination_id: destMap['vietnam'],
        category: 'Adventure & Experience Tours',
        short_description:
          'Discover Hanoi’s historic charm, misty limestone peaks of Ha Long Bay, and Vietnam’s scenic cultural heartlands.',
        full_description:
          'An enriching experiential journey through Vietnam’s timeless landscapes and cultural heritage, balancing guided city walks with a memorable overnight or day cruise across Ha Long Bay.',
        main_image: '/images/dest-vietnam.jpg',
        gallery: ['/images/dest-vietnam.jpg', '/images/exp-cultural.jpg'],
        duration: '6 Days / 5 Nights (Customizable)',
        itinerary: [
          { day: 'Day 1', title: 'Arrival in Hanoi', detail: 'Private airport pickup and Old Quarter orientation.' },
          { day: 'Day 2', title: 'Hanoi Cultural Exploration', detail: 'Guided heritage trail and local culinary highlights.' },
          { day: 'Day 3-4', title: 'Ha Long Bay Scenic Cruise', detail: 'Cruise among towering limestone karsts and tranquil emerald coves.' },
          { day: 'Day 5', title: 'Ninh Binh or Central Coast Option', detail: 'Customizable scenic extension tailored to your interests.' },
          { day: 'Day 6', title: 'Departure', detail: 'Transfer to Hanoi International Airport.' },
        ],
        inclusions: ['Boutique hotels & cruise cabin per itinerary', 'Private ground transfers', 'Guided excursions'],
        exclusions: ['International flights & e-visa fees', 'Personal gratuities & travel insurance'],
        available_dates: 'Flexible departures upon inquiry',
        important_notes: 'Customizable for couples, small groups, or solo travellers.',
        is_featured: 0,
      },
      {
        slug: 'bali-bespoke-sanctuary-custom-tour',
        title: 'Bali Private Sanctuary & Cultural Retreat',
        destination_id: destMap['indonesia-bali'],
        category: 'Customized Tour Packages',
        short_description:
          'Fully personalized Bali itinerary blending Ubud’s lush terraces, coastal temples, and serene villa hospitality.',
        full_description:
          'Designed entirely around your pace and travel style, this customizable Bali journey pairs cultural discovery in Ubud with dramatic ocean cliffs in Uluwatu and private chauffeur-guided sightseeing.',
        main_image: '/images/dest-bali.jpg',
        gallery: ['/images/dest-bali.jpg', '/images/exp-honeymoon.jpg'],
        duration: '5 Days / 4 Nights (Flexible)',
        itinerary: [
          { day: 'Day 1', title: 'Arrival in Bali & Ubud Transfer', detail: 'Airport welcome and transfer to your tranquil Ubud retreat.' },
          { day: 'Day 2', title: 'Rice Terraces & Sacred Springs', detail: 'Explore emerald terraces, artisan villages, and cultural temples.' },
          { day: 'Day 3', title: 'Coastal Transition & Uluwatu', detail: 'Move toward Bali’s southern coastline for oceanfront sunset views.' },
          { day: 'Day 4', title: 'Island Exploration or Wellness Day', detail: 'Optional Nusa Penida excursion or spa relaxation.' },
          { day: 'Day 5', title: 'Departure', detail: 'Airport drop-off in Denpasar.' },
        ],
        inclusions: ['Private accommodation & breakfast', 'Private air-conditioned vehicle with driver', 'Airport pickup & drop-off'],
        exclusions: ['Air tickets & visa-on-arrival fees', 'Personal activities & meals not listed'],
        available_dates: 'Year-round custom planning',
        important_notes: 'Every detail—hotel category, pool villa upgrade, and activity pace—is adjusted to your budget.',
        is_featured: 1,
      },
      {
        slug: 'india-royal-heritage-pilgrimage-custom',
        title: 'India Royal Heritage & Cultural Tailored Journey',
        destination_id: destMap['india'],
        category: 'Other Packages',
        short_description:
          'Bespoke cultural, royal palace, or spiritual heritage itineraries across India tailored to your group or family.',
        full_description:
          'Whether exploring the historic palaces of Rajasthan, the classic Golden Triangle, or custom cultural and pilgrimage circuits, Milvora Travels & Tours organizes comfortable stays, guided transport, and visa guidance for a smooth journey across India.',
        main_image: '/images/dest-india.jpg',
        gallery: ['/images/dest-india.jpg', '/images/exp-cultural.jpg'],
        duration: 'Custom Duration',
        itinerary: [
          { day: 'Day 1', title: 'Arrival & Welcome', detail: 'Airport reception and transfer to your heritage or city hotel.' },
          { day: 'Day 2-4', title: 'Heritage Circuits & Guided Landmarks', detail: 'Curated historical, cultural, or spiritual visits tailored to your selected region.' },
          { day: 'Final Day', title: 'Return Transfer', detail: 'Coordinated drop-off at the airport for your return flight.' },
        ],
        inclusions: ['Tailored accommodation & breakfast', 'Private vehicle & driver', 'Airport assistance'],
        exclusions: ['Flights & e-visa fees', 'Monument entry tickets unless specified'],
        available_dates: 'Custom dates year-round',
        important_notes: 'Ideal for senior-friendly family travel, cultural groups, or bespoke heritage tours.',
        is_featured: 0,
      },
    ];

    const insertPkg = db.prepare(`
      INSERT INTO packages (
        slug, title, destination_id, category, short_description, full_description,
        main_image, gallery_json, duration, itinerary_json, inclusions_json, exclusions_json,
        available_dates, price_amount, currency, price_on_request, important_notes, is_featured, is_published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'USD', 1, ?, ?, 1)
    `);

    for (const p of packagesList) {
      insertPkg.run(
        p.slug,
        p.title,
        p.destination_id || null,
        p.category,
        p.short_description,
        p.full_description,
        p.main_image,
        JSON.stringify(p.gallery),
        p.duration,
        JSON.stringify(p.itinerary),
        JSON.stringify(p.inclusions),
        JSON.stringify(p.exclusions),
        p.available_dates,
        p.important_notes,
        p.is_featured
      );
    }
  }

  // 6. Seed Staff & Team (Founder + 5 Clearly Marked Editable Position Placeholders — NO invented names!)
  const staffCount = db.prepare('SELECT COUNT(*) as c FROM staff_members').get().c;
  if (staffCount === 0) {
    const staffList = [
      {
        name: 'MILINDA GUNASEKARE',
        designation: 'Founder & Managing Director',
        is_placeholder: 0,
        photo_url: '/images/founder-placeholder.svg',
        bio: 'Holds a Special Degree in Travel and Tourism Management from Rajarata University of Sri Lanka, with over five years of experience in the travel and tourism industry. Also brings professional experience as a Government Teacher.',
        contact_number: '+94 701 300 123',
        email: 'milvoratravelsinternational@gmail.com',
        sort_order: 1,
      },
      {
        name: 'Position Placeholder — To Be Assigned',
        designation: 'Travel Consultant',
        is_placeholder: 1,
        photo_url: '',
        bio: 'Editable team profile placeholder. Genuine consultant details and photograph will be updated by the company administrator.',
        contact_number: '',
        email: '',
        sort_order: 2,
      },
      {
        name: 'Position Placeholder — To Be Assigned',
        designation: 'Tour Operations Executive',
        is_placeholder: 1,
        photo_url: '',
        bio: 'Editable team profile placeholder. Genuine operations executive details will be updated by the company administrator.',
        contact_number: '',
        email: '',
        sort_order: 3,
      },
      {
        name: 'Position Placeholder — To Be Assigned',
        designation: 'Customer Support Executive',
        is_placeholder: 1,
        photo_url: '',
        bio: 'Editable team profile placeholder. Genuine customer support profile will be updated by the company administrator.',
        contact_number: '',
        email: '',
        sort_order: 4,
      },
      {
        name: 'Position Placeholder — To Be Assigned',
        designation: 'Visa Assistance Officer',
        is_placeholder: 1,
        photo_url: '',
        bio: 'Editable team profile placeholder. Genuine visa officer profile will be updated by the company administrator.',
        contact_number: '',
        email: '',
        sort_order: 5,
      },
      {
        name: 'Position Placeholder — To Be Assigned',
        designation: 'Reservations & Ticketing Officer',
        is_placeholder: 1,
        photo_url: '',
        bio: 'Editable team profile placeholder. Genuine ticketing officer profile will be updated by the company administrator.',
        contact_number: '',
        email: '',
        sort_order: 6,
      },
    ];

    const insertStaff = db.prepare(
      'INSERT INTO staff_members (name, designation, is_placeholder, photo_url, bio, contact_number, email, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    for (const m of staffList) {
      insertStaff.run(
        m.name,
        m.designation,
        m.is_placeholder,
        m.photo_url,
        m.bio,
        m.contact_number,
        m.email,
        m.sort_order
      );
    }
  }

  // 7. Seed Illustrative Gallery Items (never claimed as real customer photos!)
  const galleryCount = db.prepare('SELECT COUNT(*) as c FROM gallery_items').get().c;
  if (galleryCount === 0) {
    const galleryList = [
      {
        title: 'Twilight Infinity Resort Experience',
        category: 'Luxury Stays',
        media_type: 'image',
        media_url: '/images/hero-luxury.jpg',
        caption: 'Illustrative promotional visual showcasing luxury coastal hospitality style. Real company trip photos will be added by the owner.',
        sort_order: 1,
      },
      {
        title: 'Maldives Lagoon Villas',
        category: 'Beach & Islands',
        media_type: 'image',
        media_url: '/images/dest-maldives.jpg',
        caption: 'Illustrative destination artwork representing Maldives overwater resort experiences.',
        sort_order: 2,
      },
      {
        title: 'Thailand Phang Nga Karsts',
        category: 'Destinations',
        media_type: 'image',
        media_url: '/images/dest-thailand.jpg',
        caption: 'Illustrative destination visual representing Southern Thailand island journeys.',
        sort_order: 3,
      },
      {
        title: 'Singapore Marina Bay Waterfront',
        category: 'Destinations',
        media_type: 'image',
        media_url: '/images/dest-singapore.jpg',
        caption: 'Illustrative twilight visual showcasing Singapore city escapes.',
        sort_order: 4,
      },
      {
        title: 'Dubai Golden Horizon',
        category: 'Destinations',
        media_type: 'image',
        media_url: '/images/dest-dubai.jpg',
        caption: 'Illustrative architectural skyline visual representing Dubai / UAE holidays.',
        sort_order: 5,
      },
      {
        title: 'Ha Long Bay Morning Mist',
        category: 'Destinations',
        media_type: 'image',
        media_url: '/images/dest-vietnam.jpg',
        caption: 'Illustrative cruise visual representing Vietnam scenic bays.',
        sort_order: 6,
      },
      {
        title: 'Bali Sacred Terraces & Temples',
        category: 'Cultural & Heritage',
        media_type: 'image',
        media_url: '/images/dest-bali.jpg',
        caption: 'Illustrative scenic artwork representing Indonesia / Bali heritage retreats.',
        sort_order: 7,
      },
      {
        title: 'Private Oceanfront Suite Terrace',
        category: 'Luxury Stays',
        media_type: 'image',
        media_url: '/images/exp-luxury-stay.jpg',
        caption: 'Illustrative accommodation showcase for luxury holiday planning.',
        sort_order: 8,
      },
      {
        title: 'Candlelit Beachfront Honeymoon Pavilion',
        category: 'Honeymoon & Romance',
        media_type: 'image',
        media_url: '/images/exp-honeymoon.jpg',
        caption: 'Illustrative honeymoon ambiance visual for romantic getaway planning.',
        sort_order: 9,
      },
      {
        title: 'Kuala Lumpur Skyline at Dusk',
        category: 'Destinations',
        media_type: 'image',
        media_url: '/images/dest-malaysia.jpg',
        caption: 'Illustrative city skyline visual representing Malaysia holiday itineraries.',
        sort_order: 10,
      },
      {
        title: 'Udaipur Royal Lake Palace',
        category: 'Cultural & Heritage',
        media_type: 'image',
        media_url: '/images/dest-india.jpg',
        caption: 'Illustrative heritage palace visual representing India cultural journeys.',
        sort_order: 11,
      },
      {
        title: 'Private Yacht Island Horizon',
        category: 'Beach & Islands',
        media_type: 'image',
        media_url: '/images/exp-island-escape.jpg',
        caption: 'Illustrative ocean cruise showcase representing private island experiences.',
        sort_order: 12,
      },
      {
        title: 'Golden Hour Mountain Heritage Archway',
        category: 'Cultural & Heritage',
        media_type: 'image',
        media_url: '/images/exp-cultural.jpg',
        caption: 'Illustrative scenic heritage expedition visual.',
        sort_order: 13,
      },
    ];

    const insertGal = db.prepare(
      'INSERT INTO gallery_items (title, category, media_type, media_url, thumbnail_url, caption, is_illustrative, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    );
    for (const g of galleryList) {
      insertGal.run(g.title, g.category, g.media_type, g.media_url, g.media_url, g.caption, g.sort_order);
    }
  }

  // Upgrade legacy fallback SVG visual references to the newly generated JPG assets if still untouched
  const svgUpgrades = [
    ['/images/dest-malaysia.svg', '/images/dest-malaysia.jpg'],
    ['/images/dest-india.svg', '/images/dest-india.jpg'],
    ['/images/exp-cultural.svg', '/images/exp-cultural.jpg'],
    ['/images/exp-island-escape.svg', '/images/exp-island-escape.jpg'],
  ];
  for (const [oldPath, newPath] of svgUpgrades) {
    db.prepare('UPDATE destinations SET image_url = ? WHERE image_url = ?').run(newPath, oldPath);
    db.prepare('UPDATE packages SET main_image = ? WHERE main_image = ?').run(newPath, oldPath);
    db.prepare("UPDATE packages SET gallery_json = replace(gallery_json, ?, ?) WHERE gallery_json LIKE ?").run(oldPath, newPath, `%${oldPath}%`);
  }
  // Ensure new gallery visuals exist if DB was seeded earlier with 9 items
  const existingGalUrls = new Set(db.prepare('SELECT media_url FROM gallery_items').all().map((r) => r.media_url));
  const extraGallery = [
    ['Kuala Lumpur Skyline at Dusk', 'Destinations', '/images/dest-malaysia.jpg', 'Illustrative city skyline visual representing Malaysia holiday itineraries.', 10],
    ['Udaipur Royal Lake Palace', 'Cultural & Heritage', '/images/dest-india.jpg', 'Illustrative heritage palace visual representing India cultural journeys.', 11],
    ['Private Yacht Island Horizon', 'Beach & Islands', '/images/exp-island-escape.jpg', 'Illustrative ocean cruise showcase representing private island experiences.', 12],
    ['Golden Hour Mountain Heritage Archway', 'Cultural & Heritage', '/images/exp-cultural.jpg', 'Illustrative scenic heritage expedition visual.', 13],
  ];
  const insertExtraGal = db.prepare(
    'INSERT INTO gallery_items (title, category, media_type, media_url, thumbnail_url, caption, is_illustrative, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
  );
  for (const [title, cat, url, caption, order] of extraGallery) {
    if (!existingGalUrls.has(url)) {
      insertExtraGal.run(title, cat, 'image', url, url, caption, order);
    }
  }

  // 8. Seed Helpful Editorial Travel Preparation Guides (no fabricated news or unverified visa rules)
  const blogCount = db.prepare('SELECT COUNT(*) as c FROM blog_posts').get().c;
  if (blogCount === 0) {
    const posts = [
      {
        slug: 'how-to-plan-a-personalized-international-holiday-on-your-budget',
        title: 'How to Plan a Personalized International Holiday Around Your Budget',
        category: 'Travel Tips',
        excerpt:
          'Practical steps for aligning travel dates, destination selection, flight options, and accommodation comfort without unnecessary stress.',
        content: `Planning an international trip begins with clarity around three core pillars: your preferred travel window, the experiences that matter most to your companions, and a realistic total budget.\n\n1. Start With Travel Priorities\nDecide whether your trip is primarily focused on relaxation, family attractions, cultural discovery, or honeymoon privacy. Sharing those priorities during an initial travel consultation allows us to recommend the right destination and pace.\n\n2. Compare Shoulder vs. Peak Seasons\nAdjusting travel dates by even a few weeks can significantly influence airfare and hotel availability while offering quieter sightseeing.\n\n3. Bundle Transfers & Key Logistics Early\nCoordinating airport pickup, hotel location, and ground transfers alongside flight ticketing saves unexpected local costs and ensures peace of mind from arrival.\n\nReady to explore tailored options? Submit an online inquiry with your preferred dates and estimated budget—our team will prepare a custom quotation with zero obligation.`,
        featured_image: '/images/exp-luxury-stay.jpg',
      },
      {
        slug: 'essential-pre-departure-checklist-for-international-travellers',
        title: 'Essential Pre-Departure Checklist for Smooth International Travel',
        category: 'Travel Preparation',
        excerpt:
          'From passport validity checks to transfer confirmations and travel insurance, prepare calmly before your flight departs.',
        content: `A smooth international journey starts well before arriving at the airport. Keep these core preparation checks in mind before every outbound trip:\n\n• Passport Validity: Many destinations require at least six months of passport validity beyond your planned return date. Always verify your passport expiry early.\n• Visa & Entry Requirements: Requirements vary by nationality and destination and are subject to official embassy updates. Contact our Visa Assistance desk for current checklist guidance.\n• Flight & Hotel Confirmations: Keep digital and printed copies of confirmed tickets, hotel vouchers, and airport transfer contact numbers.\n• Travel Protection: Ask our team about Travel Insurance Assistance so unexpected medical or schedule disruptions are properly considered.\n\nOur 24/7 online customer support remains reachable on WhatsApp (+94 75 910 5859) throughout your preparation.`,
        featured_image: '/images/dest-singapore.jpg',
      },
      {
        slug: 'choosing-between-maldives-bali-and-thailand-for-your-getaway',
        title: 'Choosing Between Maldives, Bali & Thailand for Your Next Escape',
        category: 'Holiday Inspiration',
        excerpt:
          'Comparing island serenity, cultural terraces, and vibrant coastal adventures across three beloved outbound destinations.',
        content: `Deciding between the Maldives, Indonesia (Bali), and Thailand depends on the rhythm you want for your holiday:\n\n• Maldives: Unmatched for tranquil lagoon privacy, short flight proximity from Sri Lanka, and pure overwater or beachfront relaxation—especially popular for honeymoons and milestone retreats.\n• Indonesia / Bali: Ideal if you love lush green hills in Ubud, dramatic coastal temples, private villa living, and a rich cultural atmosphere.\n• Thailand: Perfect for travellers seeking variety—combining Bangkok’s bustling markets and riverfront temples with Southern Thailand’s dramatic limestone islands.\n\nStill unsure which matches your dates and budget? Speak with Milvora’s Travel Consultation team for honest, tailored recommendations.`,
        featured_image: '/images/dest-bali.jpg',
      },
    ];

    const insertPost = db.prepare(
      'INSERT INTO blog_posts (slug, title, category, excerpt, content, featured_image, is_published) VALUES (?, ?, ?, ?, ?, ?, 1)'
    );
    for (const p of posts) {
      insertPost.run(p.slug, p.title, p.category, p.excerpt, p.content, p.featured_image);
    }
  }

  // 9. Seed FAQs
  const faqCount = db.prepare('SELECT COUNT(*) as c FROM faqs').get().c;
  if (faqCount === 0) {
    const faqsList = [
      {
        question: 'How does the online inquiry and booking process work?',
        answer:
          'When you submit an online inquiry, it is saved securely and reviewed by our travel specialists. We contact you via WhatsApp, telephone, or email to clarify preferences, prepare a customized quotation in LKR or USD, and confirm your booking manually only after your agreement.',
        category: 'Booking Process',
        sort_order: 1,
      },
      {
        question: 'Why do some tour packages display "Price on Request"?',
        answer:
          'Airfares, hotel rates, and seasonal demand vary depending on your travel dates, group size, and room preferences. Packages marked "Price on Request" are quoted transparently and accurately for your exact travel window rather than displaying estimates.',
        category: 'Pricing & Currency',
        sort_order: 2,
      },
      {
        question: 'Which currencies and payment methods do you support?',
        answer:
          'We support quotations in both Sri Lankan Rupees (LKR) and United States Dollars (USD). Payments are currently arranged manually via Bank Transfer after you review and approve your official quotation. We do not process online card payments at this stage.',
        category: 'Pricing & Currency',
        sort_order: 3,
      },
      {
        question: 'Which international destinations does Milvora Travels & Tours currently offer?',
        answer:
          'Our confirmed outbound destinations are Thailand, Malaysia, Singapore, Dubai / UAE, Vietnam, Maldives, Indonesia / Bali, and India. Contact us for tailored packages across any of these destinations.',
        category: 'Destinations',
        sort_order: 4,
      },
      {
        question: 'Can you customize a tour package around my family or budget?',
        answer:
          'Yes. Personalization and accessibility are core values at Milvora Travels & Tours. Whether you are travelling solo, as a couple, with family, or in a group, we design itineraries around your expectations and budget.',
        category: 'Packages & Services',
        sort_order: 5,
      },
      {
        question: 'Do you assist with flight tickets, hotels, and visas separately?',
        answer:
          'Yes. You may enquire individually for domestic or international flight ticketing, worldwide hotel reservations, visa application guidance, airport transfers, travel insurance assistance, or corporate travel management.',
        category: 'Packages & Services',
        sort_order: 6,
      },
      {
        question: 'How can I reach Milvora Travels & Tours quickly?',
        answer:
          'We provide 24/7 online customer support. Reach us on WhatsApp at +94 75 910 5859, call +94 701 300 123 or +94 74 222 4467, email milvoratravelsinternational@gmail.com, or visit our office at 244, Nuwara Eliya Road, Keppetipola, Badulla, Sri Lanka.',
        category: 'Support',
        sort_order: 7,
      },
    ];

    const insertFaq = db.prepare(
      'INSERT INTO faqs (question, answer, category, sort_order) VALUES (?, ?, ?, ?)'
    );
    for (const f of faqsList) {
      insertFaq.run(f.question, f.answer, f.category, f.sort_order);
    }
  }
}

module.exports = {
  seedDatabase,
  PACKAGE_CATEGORIES,
  INQUIRY_STATUSES,
  BLOG_CATEGORIES,
};
