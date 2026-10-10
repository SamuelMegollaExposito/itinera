import type { ActivityCategory, CollaboratorRole, TripVisibility } from '@prisma/client';

/**
 * Curated demo content. Every coordinate points to the real place and every
 * cover image is a real Unsplash photo, so the product looks alive on first run.
 */

const unsplash = (id: string, width = 1600): string =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=80`;

export const DEMO_PASSWORD = 'Password123!';

export interface SeedUser {
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  homeCity: string;
}

export interface SeedActivity {
  title: string;
  category: ActivityCategory;
  startTime?: string;
  endTime?: string;
  locationName: string;
  latitude: number;
  longitude: number;
  estimatedCost: number;
  actualCost?: number;
  notes?: string;
}

export interface SeedDay {
  title: string;
  notes?: string;
  activities: SeedActivity[];
}

export interface SeedTrip {
  key: string;
  owner: string;
  title: string;
  summary: string;
  destination: string;
  country: string;
  coverImageUrl: string;
  startDate: string;
  targetBudget: number;
  visibility: TripVisibility;
  tags: string[];
  days: SeedDay[];
  collaborators?: { username: string; role: Exclude<CollaboratorRole, 'OWNER'> }[];
}

/** Compact activity factory to keep the dataset readable. */
function act(
  title: string,
  category: ActivityCategory,
  time: [string, string?],
  place: [string, number, number],
  cost: [number, number?],
  notes?: string,
): SeedActivity {
  return {
    title,
    category,
    startTime: time[0],
    endTime: time[1],
    locationName: place[0],
    latitude: place[1],
    longitude: place[2],
    estimatedCost: cost[0],
    actualCost: cost[1],
    notes,
  };
}

export const seedUsers: SeedUser[] = [
  {
    username: 'maya',
    email: 'maya@itinera.dev',
    displayName: 'Maya Chen',
    avatarUrl: unsplash('1494790108377-be9c29b29330', 256),
    bio: 'Product designer chasing good light and better coffee. Lisbon is home.',
    homeCity: 'Lisbon',
  },
  {
    username: 'leo',
    email: 'leo@itinera.dev',
    displayName: 'Leo Martins',
    avatarUrl: unsplash('1507003211169-0a1dd7228f2d', 256),
    bio: 'Weekend tripper. I fork good itineraries and make them cheaper.',
    homeCity: 'Porto',
  },
  {
    username: 'sofia',
    email: 'sofia@itinera.dev',
    displayName: 'Sofía Hernández',
    avatarUrl: unsplash('1438761681033-6461ffad8d80', 256),
    bio: 'Born in La Laguna. Volcano hikes, ocean swims and long lunches.',
    homeCity: 'San Cristóbal de La Laguna',
  },
  {
    username: 'kenji',
    email: 'kenji@itinera.dev',
    displayName: 'Kenji Watanabe',
    avatarUrl: unsplash('1500648767791-00dcc994a43e', 256),
    bio: 'Osaka native writing slow-travel guides to Japan.',
    homeCity: 'Osaka',
  },
  {
    username: 'amara',
    email: 'amara@itinera.dev',
    displayName: 'Amara Okafor',
    avatarUrl: unsplash('1534528741775-53994a69daeb', 256),
    bio: 'Food-first traveller. If there is a market, I am in it.',
    homeCity: 'London',
  },
  {
    username: 'jonas',
    email: 'jonas@itinera.dev',
    displayName: 'Jonas Berg',
    avatarUrl: unsplash('1472099645785-5658abf4ff4e', 256),
    bio: 'Landscape photographer. Cold places, warm jackets.',
    homeCity: 'Oslo',
  },
];

/** follower → following edges of the social graph. */
export const seedFollows: [string, string][] = [
  ['maya', 'kenji'],
  ['maya', 'sofia'],
  ['maya', 'amara'],
  ['leo', 'maya'],
  ['leo', 'sofia'],
  ['leo', 'jonas'],
  ['sofia', 'maya'],
  ['sofia', 'jonas'],
  ['kenji', 'maya'],
  ['kenji', 'amara'],
  ['amara', 'kenji'],
  ['amara', 'maya'],
  ['amara', 'sofia'],
  ['jonas', 'sofia'],
  ['jonas', 'kenji'],
];

export const seedTrips: SeedTrip[] = [
  {
    key: 'tokyo',
    owner: 'kenji',
    title: 'Neon & Neighbourhoods: 4 Days in Tokyo',
    summary:
      'A first-timer friendly loop through Shinjuku, Asakusa, Harajuku and Tsukiji, balancing icons with backstreet food.',
    destination: 'Tokyo',
    country: 'Japan',
    coverImageUrl: unsplash('1540959733332-eab4deabeeaf'),
    startDate: '2026-04-02',
    targetBudget: 2600,
    visibility: 'PUBLIC',
    tags: ['city', 'food', 'culture'],
    days: [
      {
        title: 'Arrival, Shinjuku & Shibuya',
        activities: [
          act(
            'Flight into Haneda',
            'FLIGHTS',
            ['09:40'],
            ['Haneda Airport (HND)', 35.5494, 139.7798],
            [850, 812],
          ),
          act(
            'Check in at Hotel Gracery Shinjuku',
            'ACCOMMODATION',
            ['14:00'],
            ['Hotel Gracery Shinjuku', 35.6948, 139.7017],
            [640, 640],
            '4 nights, Godzilla terrace included.',
          ),
          act(
            'Sunset at Shibuya Sky',
            'ACTIVITIES',
            ['17:30', '19:00'],
            ['Shibuya Sky', 35.6585, 139.7023],
            [18, 18],
            'Book the sunset slot two weeks ahead.',
          ),
          act(
            'Yakitori in Omoide Yokocho',
            'FOOD',
            ['20:00'],
            ['Omoide Yokocho', 35.693, 139.6995],
            [35, 41],
          ),
        ],
      },
      {
        title: 'Old Tokyo: Asakusa & Ueno',
        activities: [
          act(
            '72h Tokyo Subway Ticket',
            'TRANSPORT',
            ['08:30'],
            ['Asakusa Station', 35.7106, 139.7977],
            [10, 10],
          ),
          act(
            'Sensō-ji at opening time',
            'ACTIVITIES',
            ['09:00', '10:30'],
            ['Sensō-ji Temple', 35.7148, 139.7967],
            [0, 0],
          ),
          act(
            'Street food on Ameya-Yokochō',
            'FOOD',
            ['12:30'],
            ['Ameya-Yokochō', 35.7101, 139.7745],
            [25, 22],
          ),
          act(
            'Tokyo National Museum',
            'ACTIVITIES',
            ['14:30', '17:00'],
            ['Ueno Park', 35.7188, 139.7765],
            [7, 7],
          ),
        ],
      },
      {
        title: 'Harajuku, Meiji Jingu & teamLab',
        activities: [
          act(
            'Forest walk to Meiji Jingu',
            'ACTIVITIES',
            ['09:00'],
            ['Meiji Jingu', 35.6764, 139.6993],
            [0, 0],
          ),
          act(
            'Crepes on Takeshita Street',
            'FOOD',
            ['11:00'],
            ['Takeshita Street', 35.6717, 139.7031],
            [8, 9],
          ),
          act(
            'teamLab Planets',
            'ACTIVITIES',
            ['15:00', '17:00'],
            ['teamLab Planets Toyosu', 35.6491, 139.7898],
            [32, 32],
            'Wear shorts: you walk through water.',
          ),
          act(
            'Ramen at Ichiran Shibuya',
            'FOOD',
            ['20:00'],
            ['Ichiran Shibuya', 35.6604, 139.7017],
            [14, 14],
          ),
        ],
      },
      {
        title: 'Tsukiji breakfast & Ginza',
        activities: [
          act(
            'Sushi breakfast at Tsukiji Outer Market',
            'FOOD',
            ['08:00'],
            ['Tsukiji Outer Market', 35.6654, 139.7707],
            [30, 36],
          ),
          act('Ginza gallery stroll', 'ACTIVITIES', ['11:00'], ['Ginza', 35.6717, 139.765], [0, 0]),
          act(
            'Keikyu line to Haneda',
            'TRANSPORT',
            ['16:00'],
            ['Shinagawa Station', 35.6284, 139.7387],
            [6, 6],
          ),
        ],
      },
    ],
  },
  {
    key: 'kyoto',
    owner: 'kenji',
    title: 'Temples, Tea and Quiet Gardens in Kyoto',
    summary:
      'Three slow days in Kyoto: torii tunnels at dawn, bamboo groves, a real tea ceremony and a ryokan night in Gion.',
    destination: 'Kyoto',
    country: 'Japan',
    coverImageUrl: unsplash('1493976040374-85c8e12f0c0e'),
    startDate: '2026-04-06',
    targetBudget: 1300,
    visibility: 'PUBLIC',
    tags: ['culture', 'slow travel', 'temples'],
    days: [
      {
        title: 'Shinkansen, Fushimi Inari & Pontochō',
        activities: [
          act(
            'Shinkansen Tokyo → Kyoto',
            'TRANSPORT',
            ['08:00'],
            ['Kyoto Station', 34.9858, 135.7588],
            [95],
          ),
          act(
            'Ryokan in Gion',
            'ACCOMMODATION',
            ['15:00'],
            ['Gion District', 35.0037, 135.7788],
            [420],
          ),
          act(
            'Fushimi Inari torii trail',
            'ACTIVITIES',
            ['11:30', '14:00'],
            ['Fushimi Inari Taisha', 34.9671, 135.7727],
            [0],
          ),
          act(
            'Kaiseki dinner in Pontochō',
            'FOOD',
            ['19:30'],
            ['Pontochō Alley', 35.005, 135.7708],
            [45],
          ),
        ],
      },
      {
        title: 'Arashiyama & the Golden Pavilion',
        activities: [
          act(
            'Arashiyama Bamboo Grove',
            'ACTIVITIES',
            ['07:30'],
            ['Arashiyama Bamboo Grove', 35.017, 135.6713],
            [0],
          ),
          act('Tenryū-ji gardens', 'ACTIVITIES', ['09:00'], ['Tenryū-ji', 35.0157, 135.6738], [5]),
          act('Yudofu lunch', 'FOOD', ['12:00'], ['Arashiyama', 35.0129, 135.6725], [30]),
          act('Kinkaku-ji', 'ACTIVITIES', ['15:00'], ['Kinkaku-ji', 35.0394, 135.7292], [3]),
        ],
      },
      {
        title: 'Higashiyama & Nishiki Market',
        activities: [
          act(
            'Kiyomizu-dera at opening',
            'ACTIVITIES',
            ['06:30'],
            ['Kiyomizu-dera', 34.9949, 135.785],
            [3],
          ),
          act(
            'Tea ceremony',
            'ACTIVITIES',
            ['10:00', '11:00'],
            ['Higashiyama', 34.9978, 135.7808],
            [35],
          ),
          act(
            'Grazing at Nishiki Market',
            'FOOD',
            ['13:00'],
            ['Nishiki Market', 35.005, 135.7649],
            [20],
          ),
        ],
      },
    ],
  },
  {
    key: 'lisbon',
    owner: 'maya',
    title: 'Lisbon Long Weekend: Trams, Tiles and Pastéis',
    summary:
      'A local’s three-day Lisbon: miradouros at golden hour, Belém classics, LX Factory and a proper fado night in Alfama.',
    destination: 'Lisbon',
    country: 'Portugal',
    coverImageUrl: unsplash('1585208798174-6cedd86e019a'),
    startDate: '2026-05-15',
    targetBudget: 900,
    visibility: 'PUBLIC',
    tags: ['city', 'food', 'weekend'],
    days: [
      {
        title: 'Chiado, Tram 28 & a miradouro sunset',
        activities: [
          act(
            'Flight into Lisbon',
            'FLIGHTS',
            ['10:15'],
            ['Humberto Delgado Airport (LIS)', 38.7742, -9.1342],
            [180, 164],
          ),
          act(
            'Boutique hotel in Chiado',
            'ACCOMMODATION',
            ['14:00'],
            ['Chiado', 38.7105, -9.142],
            [390, 390],
            '3 nights.',
          ),
          act(
            'Tram 28 from Martim Moniz',
            'TRANSPORT',
            ['16:00'],
            ['Martim Moniz', 38.7167, -9.1357],
            [3, 3],
            'Board at the first stop to get a seat.',
          ),
          act(
            'Sunset at Miradouro da Senhora do Monte',
            'ACTIVITIES',
            ['19:00'],
            ['Miradouro da Senhora do Monte', 38.7193, -9.1328],
            [0, 0],
          ),
          act(
            'Dinner on Rua das Flores',
            'FOOD',
            ['21:00'],
            ['Rua das Flores', 38.7096, -9.1435],
            [40, 46],
          ),
        ],
      },
      {
        title: 'Belém & LX Factory',
        activities: [
          act(
            'Jerónimos Monastery',
            'ACTIVITIES',
            ['10:00'],
            ['Jerónimos Monastery', 38.6979, -9.2068],
            [10, 10],
          ),
          act(
            'Pastéis de Belém',
            'FOOD',
            ['11:30'],
            ['Pastéis de Belém', 38.6975, -9.2032],
            [6, 7],
          ),
          act('Belém Tower', 'ACTIVITIES', ['12:30'], ['Belém Tower', 38.6916, -9.216], [10, 10]),
          act(
            'LX Factory browsing',
            'ACTIVITIES',
            ['16:00'],
            ['LX Factory', 38.7037, -9.1785],
            [0, 18],
          ),
          act(
            'Time Out Market dinner',
            'FOOD',
            ['20:00'],
            ['Time Out Market', 38.7069, -9.1459],
            [30, 34],
          ),
        ],
      },
      {
        title: 'Alfama & Fado',
        activities: [
          act(
            'São Jorge Castle',
            'ACTIVITIES',
            ['10:00'],
            ['Castelo de São Jorge', 38.7139, -9.1335],
            [15, 15],
          ),
          act('Petiscos lunch in Alfama', 'FOOD', ['13:30'], ['Alfama', 38.7115, -9.13], [25, 21]),
          act('Fado night', 'ACTIVITIES', ['21:00'], ['Clube de Fado', 38.7106, -9.1291], [45, 50]),
        ],
      },
    ],
  },
  {
    key: 'tenerife',
    owner: 'sofia',
    title: 'Tenerife Beyond the Beach: Teide, Anaga and Masca',
    summary:
      'Four days across Tenerife’s wild side: a cable car up Spain’s highest peak, laurel forests in Anaga and the cliffs of Los Gigantes.',
    destination: 'Tenerife',
    country: 'Spain',
    coverImageUrl: unsplash('1605182054023-17d71f44aa11'),
    startDate: '2026-06-10',
    targetBudget: 1100,
    visibility: 'PUBLIC',
    tags: ['nature', 'hiking', 'islands'],
    days: [
      {
        title: 'La Laguna old town',
        activities: [
          act(
            'Flight into Tenerife North',
            'FLIGHTS',
            ['11:00'],
            ['Tenerife North Airport (TFN)', 28.4827, -16.3415],
            [140, 128],
          ),
          act(
            'Rental car (4 days)',
            'TRANSPORT',
            ['12:00'],
            ['Tenerife North Airport (TFN)', 28.4827, -16.3415],
            [120, 134],
          ),
          act(
            'Rural house in La Laguna',
            'ACCOMMODATION',
            ['13:30'],
            ['San Cristóbal de La Laguna', 28.4874, -16.3159],
            [360, 360],
          ),
          act(
            'UNESCO old town walk',
            'ACTIVITIES',
            ['17:00'],
            ['Plaza del Adelantado', 28.488, -16.315],
            [0, 0],
          ),
          act('Tapas crawl', 'FOOD', ['20:30'], ['Calle La Herradura', 28.489, -16.3165], [25, 31]),
        ],
      },
      {
        title: 'Teide National Park',
        activities: [
          act(
            'Teide cable car',
            'ACTIVITIES',
            ['09:00', '11:30'],
            ['Teleférico del Teide', 28.2557, -16.6155],
            [41, 41],
            'Summit permit is free but books out weeks ahead.',
          ),
          act(
            'Roques de García loop',
            'ACTIVITIES',
            ['12:00', '13:30'],
            ['Roques de García', 28.2216, -16.629],
            [0, 0],
          ),
          act(
            'Lunch at the Parador',
            'FOOD',
            ['14:00'],
            ['Parador de Las Cañadas del Teide', 28.2229, -16.6263],
            [30, 27],
          ),
        ],
      },
      {
        title: 'Anaga Rural Park',
        activities: [
          act(
            'Cruz del Carmen viewpoint',
            'ACTIVITIES',
            ['09:30'],
            ['Cruz del Carmen', 28.5313, -16.2804],
            [0, 0],
          ),
          act(
            'Benijo beach',
            'ACTIVITIES',
            ['12:00'],
            ['Playa de Benijo', 28.5737, -16.1883],
            [0, 0],
          ),
          act(
            'Fresh fish in Almáciga',
            'FOOD',
            ['14:00'],
            ['Almáciga', 28.5726, -16.1995],
            [28, 33],
          ),
        ],
      },
      {
        title: 'Masca & Los Gigantes',
        activities: [
          act('Masca village', 'ACTIVITIES', ['09:00'], ['Masca', 28.3043, -16.8417], [0, 0]),
          act(
            'Boat trip under the cliffs',
            'ACTIVITIES',
            ['12:00', '15:00'],
            ['Puerto de Los Gigantes', 28.2454, -16.842],
            [35, 35],
            'Pilot whales are common here.',
          ),
          act(
            'Natural pools of Garachico',
            'ACTIVITIES',
            ['16:30'],
            ['El Caletón, Garachico', 28.3735, -16.7647],
            [0, 0],
          ),
          act(
            'Dinner in Puerto de la Cruz',
            'FOOD',
            ['20:30'],
            ['Puerto de la Cruz', 28.417, -16.547],
            [32, 38],
          ),
        ],
      },
    ],
  },
  {
    key: 'reykjavik',
    owner: 'jonas',
    title: 'Reykjavik & the Golden Circle in Winter',
    summary:
      'Four winter days from Reykjavik: Golden Circle classics, the black sands of the south coast and a geothermal lagoon under the aurora.',
    destination: 'Reykjavik',
    country: 'Iceland',
    coverImageUrl: unsplash('1531366936337-7c912a4589a7'),
    startDate: '2026-02-12',
    targetBudget: 2400,
    visibility: 'PUBLIC',
    tags: ['nature', 'winter', 'road trip'],
    days: [
      {
        title: 'Arrival & downtown Reykjavik',
        activities: [
          act(
            'Flight into Keflavík',
            'FLIGHTS',
            ['12:30'],
            ['Keflavík Airport (KEF)', 63.985, -22.6056],
            [420, 455],
          ),
          act(
            'Flybus to the city',
            'TRANSPORT',
            ['14:00'],
            ['BSÍ Bus Terminal', 64.1379, -21.9353],
            [35, 35],
          ),
          act(
            'Hotel downtown',
            'ACCOMMODATION',
            ['15:30'],
            ['Laugavegur', 64.1466, -21.9333],
            [760, 790],
          ),
          act(
            'Hallgrímskirkja tower',
            'ACTIVITIES',
            ['16:30'],
            ['Hallgrímskirkja', 64.1417, -21.9266],
            [10, 10],
          ),
          act(
            'The famous hot dog stand',
            'FOOD',
            ['19:00'],
            ['Bæjarins Beztu Pylsur', 64.1488, -21.9387],
            [6, 6],
          ),
        ],
      },
      {
        title: 'Golden Circle',
        activities: [
          act(
            '4x4 rental pickup',
            'TRANSPORT',
            ['08:30'],
            ['Reykjavik', 64.1355, -21.8954],
            [180, 205],
          ),
          act(
            'Þingvellir National Park',
            'ACTIVITIES',
            ['10:00'],
            ['Þingvellir', 64.2559, -21.1299],
            [7, 7],
          ),
          act(
            'Tomato soup lunch at Friðheimar',
            'FOOD',
            ['12:30'],
            ['Friðheimar', 64.1736, -20.441],
            [32, 32],
          ),
          act(
            'Geysir geothermal area',
            'ACTIVITIES',
            ['14:00'],
            ['Geysir', 64.3104, -20.3024],
            [0, 0],
          ),
          act(
            'Gullfoss waterfall',
            'ACTIVITIES',
            ['15:00'],
            ['Gullfoss', 64.3271, -20.1199],
            [0, 0],
          ),
        ],
      },
      {
        title: 'South Coast',
        activities: [
          act(
            'Seljalandsfoss',
            'ACTIVITIES',
            ['10:00'],
            ['Seljalandsfoss', 63.6156, -19.9886],
            [7, 7],
          ),
          act('Skógafoss', 'ACTIVITIES', ['11:30'], ['Skógafoss', 63.5321, -19.5114], [0, 0]),
          act(
            'Reynisfjara black sand beach',
            'ACTIVITIES',
            ['13:30'],
            ['Reynisfjara', 63.4045, -19.0446],
            [0, 0],
            'Never turn your back on the sneaker waves.',
          ),
        ],
      },
      {
        title: 'Lagoon & farewell dinner',
        activities: [
          act(
            'Sky Lagoon ritual',
            'ACTIVITIES',
            ['11:00', '13:30'],
            ['Sky Lagoon', 64.1161, -21.9558],
            [85, 85],
          ),
          act('Harpa concert hall', 'ACTIVITIES', ['16:00'], ['Harpa', 64.1504, -21.9326], [0, 0]),
          act(
            'Dinner at Grillmarkaðurinn',
            'FOOD',
            ['20:00'],
            ['Grillmarkaðurinn', 64.1478, -21.9393],
            [75, 92],
          ),
        ],
      },
    ],
  },
  {
    key: 'rome',
    owner: 'amara',
    title: 'Rome in 3 Days: Ancient Wonders & Trattorias',
    summary:
      'The essential Rome, paced for humans: the Colosseum, the Vatican before the crowds and the best cacio e pepe in Trastevere.',
    destination: 'Rome',
    country: 'Italy',
    coverImageUrl: unsplash('1552832230-c0197dd311b5'),
    startDate: '2026-09-18',
    targetBudget: 1300,
    visibility: 'PUBLIC',
    tags: ['history', 'food', 'city'],
    days: [
      {
        title: 'Colosseum & Trastevere',
        activities: [
          act(
            'Flight into Fiumicino',
            'FLIGHTS',
            ['09:00'],
            ['Fiumicino Airport (FCO)', 41.8003, 12.2389],
            [160, 149],
          ),
          act(
            'Hotel in Monti',
            'ACCOMMODATION',
            ['13:00'],
            ['Monti', 41.8952, 12.4925],
            [420, 465],
          ),
          act(
            'Colosseum & Roman Forum',
            'ACTIVITIES',
            ['15:00', '18:00'],
            ['Colosseum', 41.8902, 12.4922],
            [18, 24],
          ),
          act(
            'Cacio e pepe in Trastevere',
            'FOOD',
            ['20:30'],
            ['Trastevere', 41.888, 12.4776],
            [40, 52],
          ),
        ],
      },
      {
        title: 'Vatican day',
        activities: [
          act(
            'Vatican Museums & Sistine Chapel',
            'ACTIVITIES',
            ['08:00', '11:30'],
            ['Vatican Museums', 41.9065, 12.4536],
            [20, 20],
          ),
          act(
            "St. Peter's Basilica",
            'ACTIVITIES',
            ['12:00'],
            ["St. Peter's Basilica", 41.9022, 12.4539],
            [0, 0],
          ),
          act('Pizza al taglio', 'FOOD', ['13:30'], ['Prati', 41.9077, 12.4466], [12, 14]),
          act(
            "Castel Sant'Angelo",
            'ACTIVITIES',
            ['16:00'],
            ["Castel Sant'Angelo", 41.9031, 12.4663],
            [16, 16],
          ),
        ],
      },
      {
        title: 'Pantheon, Trevi & gelato',
        activities: [
          act('Pantheon', 'ACTIVITIES', ['09:00'], ['Pantheon', 41.8986, 12.4769], [5, 5]),
          act(
            'Trevi Fountain',
            'ACTIVITIES',
            ['10:00'],
            ['Trevi Fountain', 41.9009, 12.4833],
            [0, 0],
          ),
          act('Gelato at Giolitti', 'FOOD', ['11:00'], ['Giolitti', 41.901, 12.478], [5, 6]),
          act(
            'Leonardo Express to FCO',
            'TRANSPORT',
            ['15:00'],
            ['Roma Termini', 41.901, 12.5016],
            [14, 14],
          ),
        ],
      },
    ],
  },
  {
    key: 'marrakech',
    owner: 'amara',
    title: 'Marrakech: Souks, Riads and the Atlas',
    summary:
      'Three sensory days: the madness of Jemaa el-Fnaa, Majorelle blues, a proper hammam and a day trip into the Atlas Mountains.',
    destination: 'Marrakech',
    country: 'Morocco',
    coverImageUrl: unsplash('1597212618440-806262de4f6b'),
    startDate: '2026-11-06',
    targetBudget: 950,
    visibility: 'PUBLIC',
    tags: ['markets', 'food', 'mountains'],
    days: [
      {
        title: 'Riad life & Jemaa el-Fnaa',
        activities: [
          act(
            'Flight into Marrakech Menara',
            'FLIGHTS',
            ['11:00'],
            ['Marrakech Menara Airport (RAK)', 31.6069, -8.0363],
            [120],
          ),
          act(
            'Riad in the Medina',
            'ACCOMMODATION',
            ['14:00'],
            ['Medina', 31.6295, -7.9811],
            [270],
          ),
          act(
            'Jemaa el-Fnaa at dusk',
            'ACTIVITIES',
            ['18:00'],
            ['Jemaa el-Fnaa', 31.6258, -7.9891],
            [0],
          ),
          act('Food stalls dinner', 'FOOD', ['20:00'], ['Jemaa el-Fnaa', 31.6255, -7.9885], [12]),
        ],
      },
      {
        title: 'Gardens, palaces & hammam',
        activities: [
          act(
            'Jardin Majorelle',
            'ACTIVITIES',
            ['08:30'],
            ['Jardin Majorelle', 31.6417, -8.0033],
            [16],
          ),
          act('Bahia Palace', 'ACTIVITIES', ['11:00'], ['Bahia Palace', 31.6216, -7.9831], [7]),
          act(
            'Getting lost in the souks',
            'ACTIVITIES',
            ['13:00'],
            ['Souk Semmarine', 31.631, -7.987],
            [0],
          ),
          act(
            'Traditional hammam',
            'ACTIVITIES',
            ['17:00', '18:30'],
            ['Les Bains de Marrakech', 31.6205, -7.9935],
            [35],
          ),
        ],
      },
      {
        title: 'Atlas Mountains day trip',
        activities: [
          act('Grand taxi to Imlil', 'TRANSPORT', ['08:00'], ['Imlil', 31.1371, -7.9195], [40]),
          act(
            'Guided valley hike',
            'ACTIVITIES',
            ['10:00', '14:00'],
            ['Imlil Valley', 31.1335, -7.92],
            [60],
          ),
          act('Lunch in a Berber house', 'FOOD', ['14:30'], ['Imlil', 31.135, -7.918], [15]),
          act('Rooftop dinner', 'FOOD', ['20:30'], ['Rahba Kedima', 31.6299, -7.9861], [30]),
        ],
      },
    ],
  },
  {
    key: 'venice',
    owner: 'sofia',
    title: 'Venice Weekend with Friends',
    summary:
      'Private planning space for our Venice weekend. Cicchetti, islands and one (shared) gondola.',
    destination: 'Venice',
    country: 'Italy',
    coverImageUrl: unsplash('1523906834658-6e24ef2386f9'),
    startDate: '2027-03-20',
    targetBudget: 700,
    visibility: 'PRIVATE',
    tags: ['friends', 'weekend'],
    collaborators: [
      { username: 'maya', role: 'EDITOR' },
      { username: 'leo', role: 'VIEWER' },
    ],
    days: [
      {
        title: 'Rialto & cicchetti',
        activities: [
          act(
            'Flight into Venice Marco Polo',
            'FLIGHTS',
            ['10:00'],
            ['Venice Marco Polo Airport (VCE)', 45.5053, 12.3519],
            [130],
          ),
          act(
            'Apartment in Cannaregio',
            'ACCOMMODATION',
            ['14:00'],
            ['Cannaregio', 45.4445, 12.329],
            [300],
          ),
          act('Rialto Bridge', 'ACTIVITIES', ['17:00'], ['Rialto Bridge', 45.438, 12.3359], [0]),
          act('Cicchetti crawl', 'FOOD', ['19:30'], ['Cantina Do Spade', 45.4395, 12.3341], [25]),
        ],
      },
      {
        title: "St. Mark's & Burano",
        activities: [
          act(
            "St. Mark's Basilica",
            'ACTIVITIES',
            ['09:00'],
            ["St. Mark's Basilica", 45.4345, 12.3397],
            [3],
          ),
          act("Doge's Palace", 'ACTIVITIES', ['10:30'], ["Doge's Palace", 45.4337, 12.3404], [30]),
          act('Vaporetto to Burano', 'TRANSPORT', ['14:00'], ['Burano', 45.4853, 12.417], [25]),
          act(
            'Shared gondola ride',
            'ACTIVITIES',
            ['18:30'],
            ['Grand Canal', 45.4371, 12.3326],
            [30],
          ),
        ],
      },
    ],
  },
];

/** Social activity on public trips. */
export const seedLikes: [string, string][] = [
  ['maya', 'tokyo'],
  ['leo', 'tokyo'],
  ['sofia', 'tokyo'],
  ['amara', 'tokyo'],
  ['jonas', 'tokyo'],
  ['maya', 'kyoto'],
  ['amara', 'kyoto'],
  ['leo', 'lisbon'],
  ['sofia', 'lisbon'],
  ['kenji', 'lisbon'],
  ['amara', 'lisbon'],
  ['maya', 'tenerife'],
  ['leo', 'tenerife'],
  ['jonas', 'tenerife'],
  ['sofia', 'reykjavik'],
  ['kenji', 'reykjavik'],
  ['maya', 'reykjavik'],
  ['maya', 'rome'],
  ['kenji', 'rome'],
  ['leo', 'marrakech'],
];

export const seedFavorites: [string, string][] = [
  ['maya', 'tokyo'],
  ['leo', 'tenerife'],
  ['sofia', 'reykjavik'],
  ['amara', 'kyoto'],
  ['jonas', 'tenerife'],
];

export const seedComments: { author: string; trip: string; body: string }[] = [
  {
    author: 'maya',
    trip: 'tokyo',
    body: 'Saved for April! Is the Shibuya Sky sunset slot worth the premium?',
  },
  {
    author: 'kenji',
    trip: 'tokyo',
    body: 'Absolutely. Go up 30 minutes before sunset and stay for the city lights.',
  },
  {
    author: 'amara',
    trip: 'tokyo',
    body: 'Tsukiji breakfast was the highlight of my trip. Great call.',
  },
  {
    author: 'sofia',
    trip: 'lisbon',
    body: 'Senhora do Monte at sunset is unbeatable. Obrigada for this!',
  },
  {
    author: 'leo',
    trip: 'lisbon',
    body: 'Forked it and swapped the hotel for a guesthouse to save a bit.',
  },
  {
    author: 'jonas',
    trip: 'tenerife',
    body: 'Adding Anaga to my list. How muddy is the Cruz del Carmen trail in June?',
  },
  {
    author: 'sofia',
    trip: 'tenerife',
    body: 'Dry in June! Bring layers for Teide though, it gets cold up there.',
  },
  {
    author: 'kenji',
    trip: 'reykjavik',
    body: 'Incredible photos. Did you catch the aurora from the city?',
  },
  {
    author: 'jonas',
    trip: 'reykjavik',
    body: 'Twice, from Grótta lighthouse. Check the aurora forecast daily.',
  },
  { author: 'kenji', trip: 'rome', body: 'Vatican at 8am is the only sane way to do it.' },
];

/** `[forker, sourceTripKey, newTitle]` - forks are created through the same deep-copy logic as the API. */
export const seedForks: [string, string, string][] = [
  ['leo', 'lisbon', "Lisbon on a Budget (Leo's fork)"],
];
