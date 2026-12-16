export const DEFAULT_SLIDERS = [
  {
    heading: 'Enhance Your',
    subheading: 'Natural Beauty',
    description:
      'Experience premium beauty and care services tailored to your unique style. We blend artistry with expertise to bring out your inner glow.',
    image: '/assets/sliders/1.jpg',
  },
  {
    heading: 'Glow With',
    subheading: 'Confidence',
    description:
      'Discover treatments designed to rejuvenate your skin and elevate your confidence with every visit.',
    image: '/assets/sliders/2.jpg',
  },
  {
    heading: 'Indulge in',
    subheading: 'Pure Relaxation',
    description:
      'Step into a calm, luxurious space where every treatment is crafted to refresh your body and mind.',
    image: '/assets/sliders/3.jpg',
  },
  {
    heading: 'Expert Care',
    subheading: 'You Can Trust',
    description:
      'Our skilled professionals use advanced techniques and premium products to deliver exceptional results.',
    image: '/assets/sliders/4.jpg',
  },
  {
    heading: 'Reveal Your',
    subheading: 'Best Self',
    description:
      'From subtle enhancements to complete transformations, we help you look and feel your absolute best.',
    image: '/assets/sliders/5.jpg',
  },
];

export const DEFAULT_WORKS = [
  { path: '/assets/works/1.jpg' },
  { path: '/assets/works/2.jpg' },
  { path: '/assets/works/3.jpg' },
  { path: '/assets/works/4.jpg' },
  { path: '/assets/works/5.jpg' },
  { path: '/assets/works/6.jpg' },
  { path: '/assets/works/7.jpg' },
  { path: '/assets/works/8.jpg' },
];

export const DEFAULT_TESTIMONIALS = [
  {
    name: 'Chelsea G',
    words:
      'Lovely salon with friendly, welcoming staff. I had a great experience and will definitely be coming back.',
    path: '/assets/testimonials/1.jpeg',
    rating: 5,
  },
  {
    name: 'Amanda F',
    words:
      'Very professional and relaxing experience. From the moment I walked in, I felt welcomed and cared for.',
    path: '/assets/testimonials/4.jpg',
    rating: 5,
  },
  {
    name: 'Melanie C',
    words:
      "A very calm, professional and relaxing service. I can't wait to come back! Sabina is a lovely lady and puts you at ease.",
    path: '/assets/testimonials/3.jpg',
    rating: 5,
  },
  {
    name: 'Ann-marie B',
    words:
      'Great treatment Divya made me feel relaxed and looked after, will definitely book again',
    path: '/assets/testimonials/2.jpg',
    rating: 5,
  },
];

export const DEFAULT_SITE_INFO = {
  salonName: 'Blossoms Beauty & Care',
  about: {
    eyebrow: 'OUR STORY',
    heading: 'Dedicated to Your Radiance.',
    paragraph1:
      'Located in the heart of New Castle, Stoke on Trent, Blossoms Beauty & Care is a sanctuary for those seeking refined aesthetic treatments. Our philosophy is simple: enhance what makes you unique.',
    paragraph2:
      'With years of expertise in cosmetology and skincare, our team uses only premium products and advanced techniques to ensure you leave feeling confident, refreshed, and truly blossoming.',
    stats: [
      { value: '10+', label: 'YEARS OF EXPERIENCE' },
      { value: '1K+', label: 'HAPPY CLIENTS' },
    ],
  },
  contact: {
    headingPrefix: 'Ready to Reveal',
    headingHighlight: 'Your Best Self?',
    description:
      "Book your appointment today and let our experts pamper you. Whether it's a routine touch-up or a complete makeover, we're here for you.",
    address: '201 Newcastle Street, Stoke-on-Trent, ST6 3QW',
    phone: '+44 7555838379',
    email: 'hello@blossomsbeauty.co.uk',
    hours: 'Tue - Sun: 10:00 AM - 5:00 PM',
  },
};

export const DEFAULT_AVAILABILITY = [
  {
    date: '2026-12-19',
    timezone: 'Europe/London',
    staffId: 'staff-001',
    slots: [
      {
        id: 'slot-20261219-1000',
        start: '2026-12-19T10:00:00+00:00',
        end: '2026-12-19T10:30:00+00:00',
        status: 'available',
      },
      {
        id: 'slot-20261219-1100',
        start: '2026-12-19T11:00:00+00:00',
        end: '2026-12-19T11:30:00+00:00',
        status: 'booked',
      },
      {
        id: 'slot-20261219-1200',
        start: '2026-12-19T12:00:00+00:00',
        end: '2026-12-19T12:30:00+00:00',
        status: 'available',
      },
    ],
  },
  {
    date: '2026-12-20',
    timezone: 'Europe/London',
    staffId: 'staff-001',
    slots: [
      {
        id: 'slot-20261220-1000',
        start: '2026-12-20T10:00:00+00:00',
        end: '2026-12-20T10:30:00+00:00',
        status: 'available',
      },
      {
        id: 'slot-20261220-1400',
        start: '2026-12-20T14:00:00+00:00',
        end: '2026-12-20T14:30:00+00:00',
        status: 'available',
      },
    ],
  },
];

export const DEFAULT_BOOKINGS = [
  {
    referenceCode: 'BK-1042',
    customerName: 'Sophie Turner',
    email: 'sophie.turner@example.co.uk',
    phone: '+44 7700 900123',
    date: '2026-12-17',
    time: '10:00',
    duration: '1 hr 15 min',
    services: [
      {
        name: 'Lash Lift + Tint — Patch test required before first treatment',
        price: '£30',
      },
    ],
    total: '£30',
    staff: 'Sabina',
    status: 'pending',
    notes: 'First-time client — patch test completed on Dec 14.',
  },
  {
    referenceCode: 'BK-1041',
    customerName: 'Amelia Clarke',
    email: 'amelia.clarke@example.co.uk',
    phone: '+44 7700 900456',
    date: '2026-12-17',
    time: '12:00',
    duration: '1 hr 30 min',
    services: [
      { name: 'Gel Nail Manicure with BIAB', price: '£30' },
      { name: 'Eyebrows + Forehead', price: '£7' },
    ],
    total: '£37',
    staff: 'Divya',
    status: 'confirmed',
    notes: 'Prefers nude pink BIAB shade.',
  },
  {
    referenceCode: 'BK-1040',
    customerName: 'Hannah Bennett',
    email: 'hannah.b@example.co.uk',
    phone: '+44 7700 900789',
    date: '2026-12-18',
    time: '11:00',
    duration: '1 hour',
    services: [{ name: 'Swedish Full Body Massage Therapy', price: '£55' }],
    total: '£55',
    staff: 'Sabina',
    status: 'confirmed',
    notes: 'Focus on upper shoulders and lower back.',
  },
  {
    referenceCode: 'BK-1039',
    customerName: 'Priya Patel',
    email: 'priya.patel@example.co.uk',
    phone: '+44 7700 900321',
    date: '2026-12-18',
    time: '14:00',
    duration: '3 hours',
    services: [{ name: 'Pamper Me Package', price: '£120' }],
    total: '£120',
    staff: 'Divya',
    status: 'pending',
    notes: 'Birthday treat booking.',
  },
  {
    referenceCode: 'BK-1038',
    customerName: 'Charlotte Davies',
    email: 'charlotte.d@example.co.uk',
    phone: '+44 7700 900654',
    date: '2026-12-15',
    time: '15:00',
    duration: '1 hr',
    services: [{ name: 'Holistic Aromatic Facial', price: '£45' }],
    total: '£45',
    staff: 'Sabina',
    status: 'completed',
    notes: 'Sensitive skin — used calming chamomile oil.',
  },
  {
    referenceCode: 'BK-1037',
    customerName: 'Lucy Evans',
    email: 'lucy.evans@example.co.uk',
    phone: '+44 7700 900987',
    date: '2026-12-14',
    time: '13:00',
    duration: '30 min',
    services: [{ name: 'Pedicure with Polish', price: '£35' }],
    total: '£35',
    staff: 'Divya',
    status: 'cancelled',
    notes: 'Client asked to cancel due to travel.',
  },
];
