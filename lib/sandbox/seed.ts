import {
  Booking,
  Coupon,
  Faq,
  KycSubmission,
  Message,
  Payout,
  Property,
  PropertyType,
  Review,
  Room,
  SupportTicket,
  Thread,
  User,
  AppNotification,
} from '../../types';
import { addDays, todayISO, toISODate, parseISODate, computeQuote } from '../pricingSeedHelpers';

const CDN = 'https://cdn.stocksnap.io/img-thumbs/960w/';
const img = (...ids: string[]) => ids.map((id) => `${CDN}${id}`);

export const DEMO_PASSWORD = 'demo1234';

const AVATARS = img(
  'W6GFOSFAXA.jpg', '6N8ZMJNQU6.jpg', '3WMJWQPS9L.jpg', 'NAQDACNUFE.jpg', 'XAL3MIM3OC.jpg',
  'YANJF5SZTU.jpg', '3LMPSCJQGQ.jpg', '6QXAIH13O6.jpg', 'A92FDFKT0F.jpg', 'IVZBYWKEFM.jpg',
  '7BQNRHB6EX.jpg', 'RQV7KR0AAW.jpg', 'OGBFDCHPEZ.jpg', 'KVJUCEE9JY.jpg', 'TJHZP9PY4F.jpg',
  '7RKWHUXLMQ.jpg', 'LFTEMAVW1O.jpg', 'HIZNJOUVSY.jpg', 'HQLFQ0FSK0.jpg',
);

export const HOST = {
  ananya: 'u_host_ananya',
  vikram: 'u_host_vikram',
  meera: 'u_host_meera',
  arjun: 'u_host_arjun',
  kavita: 'u_host_kavita',
  rohan: 'u_host_rohan',
  dharamshala: 'u_host_dharamshala',
};
export const CUSTOMER = {
  aarav: 'u_cust_aarav',
  diya: 'u_cust_diya',
  kabir: 'u_cust_kabir',
  neha: 'u_cust_neha',
  sam: 'u_cust_sam',
};

const now = new Date();
const iso = (d: Date) => d.toISOString();
const daysAgo = (n: number) => iso(new Date(now.getTime() - n * 86400000));
const monthsAgo = (n: number, day = 12) => {
  const d = new Date(now.getFullYear(), now.getMonth() - n, day, 10, 0, 0);
  return d;
};

const defaultPrefs = { bookingUpdates: true, messages: true, offers: true, push: true };

export const SEED_USERS: User[] = [
  {
    id: HOST.ananya, name: 'Ananya Rao', email: 'ananya@stayfinder.demo', phone: '+91 98201 44120',
    avatar: AVATARS[0], role: 'host', city: 'Candolim, Goa', verified: true, createdAt: daysAgo(720),
    bio: 'Architect turned host. I restore old Goan houses and rent them to slow travellers.',
    languages: ['English', 'Hindi', 'Konkani'], notificationPrefs: defaultPrefs,
    hostProfile: {
      kycStatus: 'verified', kycSubmittedAt: daysAgo(700), kycReviewedAt: daysAgo(698),
      superhost: true, responseRate: 99, responseTime: 'within an hour', joinedAt: daysAgo(720),
      payoutMethod: { type: 'bank', accountHolder: 'Ananya Rao', accountLast4: '4412', ifsc: 'HDFC0000412', verified: true },
      payoutVerified: true,
    },
  },
  {
    id: HOST.vikram, name: 'Vikramjit Singh', email: 'vikram@stayfinder.demo', phone: '+91 98112 73019',
    avatar: AVATARS[6], role: 'host', city: 'Manali, Himachal', verified: true, createdAt: daysAgo(610),
    bio: 'Third-generation orchardist. My family runs two mountain lodges in the Kullu valley.',
    languages: ['English', 'Hindi', 'Pahari'], notificationPrefs: defaultPrefs,
    hostProfile: {
      kycStatus: 'verified', kycSubmittedAt: daysAgo(600), kycReviewedAt: daysAgo(599),
      superhost: true, responseRate: 97, responseTime: 'within 2 hours', joinedAt: daysAgo(610),
      payoutMethod: { type: 'bank', accountHolder: 'Vikramjit Singh', accountLast4: '9087', ifsc: 'SBIN0002140', verified: true },
      payoutVerified: true,
    },
  },
  {
    id: HOST.dharamshala, name: 'Neelam Thakur', email: 'neelam@stayfinder.demo', phone: '+91 94180 31542',
    avatar: AVATARS[2], role: 'host', city: 'Dharamshala, Himachal', verified: true, createdAt: daysAgo(420),
    bio: 'Local host helping travellers find quiet, thoughtful stays around McLeod Ganj and Dharamshala.',
    languages: ['English', 'Hindi', 'Pahari'], notificationPrefs: defaultPrefs,
    hostProfile: {
      kycStatus: 'verified', kycSubmittedAt: daysAgo(410), kycReviewedAt: daysAgo(408),
      superhost: true, responseRate: 99, responseTime: 'within an hour', joinedAt: daysAgo(420),
      payoutMethod: { type: 'bank', accountHolder: 'Neelam Thakur', accountLast4: '3154', ifsc: 'SBIN0000301', verified: true },
      payoutVerified: true,
    },
  },
  {
    id: HOST.meera, name: 'Meera Nair', email: 'meera@stayfinder.demo', phone: '+91 94470 22183',
    avatar: AVATARS[3], role: 'host', city: 'Fort Kochi, Kerala', verified: true, createdAt: daysAgo(540),
    bio: 'I host backwater stays and a small heritage loft in Fort Kochi.',
    languages: ['English', 'Malayalam'], notificationPrefs: defaultPrefs,
    hostProfile: {
      kycStatus: 'verified', kycSubmittedAt: daysAgo(530), kycReviewedAt: daysAgo(528),
      superhost: false, responseRate: 95, responseTime: 'within 3 hours', joinedAt: daysAgo(540),
      payoutMethod: { type: 'upi', upiId: 'meeranair@okicici', verified: true },
      payoutVerified: true,
    },
  },
  {
    id: HOST.arjun, name: 'Arjun Rathore', email: 'arjun@stayfinder.demo', phone: '+91 94140 55821',
    avatar: AVATARS[9], role: 'host', city: 'Udaipur, Rajasthan', verified: true, createdAt: daysAgo(480),
    bio: 'Caretaker of a 200-year-old haveli. Happy to arrange desert dinners and lake walks.',
    languages: ['English', 'Hindi', 'Marwari'], notificationPrefs: defaultPrefs,
    hostProfile: {
      kycStatus: 'verified', kycSubmittedAt: daysAgo(470), kycReviewedAt: daysAgo(468),
      superhost: true, responseRate: 98, responseTime: 'within an hour', joinedAt: daysAgo(480),
      payoutMethod: { type: 'bank', accountHolder: 'Arjun Rathore', accountLast4: '3310', ifsc: 'ICIC0000019', verified: true },
      payoutVerified: true,
    },
  },
  {
    id: HOST.kavita, name: 'Kavita Deshmukh', email: 'kavita@stayfinder.demo', phone: '+91 98230 61490',
    avatar: AVATARS[11], role: 'host', city: 'Lonavala, Maharashtra', verified: true, createdAt: daysAgo(400),
    bio: 'Weekend homes in the Sahyadris. I keep the kitchens stocked with local produce.',
    languages: ['English', 'Marathi', 'Hindi'], notificationPrefs: defaultPrefs,
    hostProfile: {
      kycStatus: 'verified', kycSubmittedAt: daysAgo(395), kycReviewedAt: daysAgo(392),
      superhost: false, responseRate: 92, responseTime: 'within 4 hours', joinedAt: daysAgo(400),
      payoutMethod: { type: 'bank', accountHolder: 'Kavita Deshmukh', accountLast4: '7721', ifsc: 'MAHB0000312', verified: true },
      payoutVerified: true,
    },
  },
  {
    id: HOST.rohan, name: 'Rohan Mehta', email: 'rohan@stayfinder.demo', phone: '+91 98204 19033',
    avatar: AVATARS[7], role: 'host', city: 'Bandra, Mumbai', verified: true, createdAt: daysAgo(330),
    bio: 'I manage a small portfolio of design-led apartments in Mumbai and Coorg.',
    languages: ['English', 'Hindi'], notificationPrefs: defaultPrefs,
    hostProfile: {
      kycStatus: 'verified', kycSubmittedAt: daysAgo(325), kycReviewedAt: daysAgo(322),
      superhost: false, responseRate: 94, responseTime: 'within 2 hours', joinedAt: daysAgo(330),
      payoutMethod: { type: 'bank', accountHolder: 'Rohan Mehta', accountLast4: '1198', ifsc: 'UTIB0000004', verified: true },
      payoutVerified: true,
    },
  },
  {
    id: CUSTOMER.aarav, name: 'Aarav Sharma', email: 'aarav@stayfinder.demo', phone: '+91 98190 77123',
    avatar: AVATARS[8], role: 'customer', city: 'Bengaluru', verified: true, createdAt: daysAgo(300),
    bio: 'Product designer. Always looking for quiet places with good light and better coffee.',
    languages: ['English', 'Hindi'], notificationPrefs: defaultPrefs,
  },
  {
    id: CUSTOMER.diya, name: 'Diya Menon', email: 'diya@stayfinder.demo', avatar: AVATARS[4],
    role: 'customer', city: 'Chennai', verified: true, createdAt: daysAgo(260), notificationPrefs: defaultPrefs,
  },
  {
    id: CUSTOMER.kabir, name: 'Kabir Verma', email: 'kabir@stayfinder.demo', avatar: AVATARS[10],
    role: 'customer', city: 'Delhi', verified: true, createdAt: daysAgo(210), notificationPrefs: defaultPrefs,
  },
  {
    id: CUSTOMER.neha, name: 'Neha Kulkarni', email: 'neha@stayfinder.demo', avatar: AVATARS[12],
    role: 'customer', city: 'Pune', verified: true, createdAt: daysAgo(180), notificationPrefs: defaultPrefs,
  },
  {
    id: CUSTOMER.sam, name: 'Samarth Joshi', email: 'sam@stayfinder.demo', avatar: AVATARS[13],
    role: 'customer', city: 'Hyderabad', verified: true, createdAt: daysAgo(150), notificationPrefs: defaultPrefs,
  },
];

interface PropSeed {
  id: string;
  hostId: string;
  title: string;
  type: PropertyType;
  city: string;
  state: string;
  address: string;
  lat: number;
  lng: number;
  images: string[];
  description: string;
  amenities: string[];
  rating: number;
  reviewCount: number;
  policy: Property['cancellationPolicy'];
  rules: string[];
  instantBook: boolean;
  featured: boolean;
  rooms: Array<{
    name: string; desc: string; bed: Room['bedType']; beds: number; guests: number; size: number;
    price: number; cleaning: number; units: number; images: string[]; amenities: string[];
  }>;
}

const ROOM_IMG = {
  classic: img('12B5400E80.jpg', 'XWI13131WH.jpg', '6KJ12UWOKQ.jpg'),
  bright: img('9R85GU3I2P.jpg', 'XVTMPEYKEE.jpg', 'HIH67XC5G0.jpg'),
  warm: img('NNZ04PGNFD.jpg', 'ORRHZ1VULX.jpg', 'OJLOIYVJ9B.jpg'),
  suite: img('9E448HXUQL.jpg', 'QCNTAJYHGG.jpg', 'NF6P1OX124.jpg'),
  loft: img('UJCTKDCTXC.jpg', 'TQNWBTLHLY.jpg', 'BI0P6D3WL9.jpg'),
  bath: img('D3901L7G93.jpg', '7MEPFLTQWM.jpg', 'QSX4WH8BDB.jpg'),
};

const PROP_SEEDS: PropSeed[] = [
  {
    id: 'p_dharamshala_cloudline', hostId: HOST.dharamshala, title: 'Cloudline Homestay', type: 'homestay',
    city: 'Dharamshala', state: 'Himachal Pradesh', address: 'Bhagsu Road, McLeod Ganj, Dharamshala 176219',
    lat: 32.2425, lng: 76.3212,
    images: img('JJE5DPU0U9.jpg', 'FWO7Y49Q5M.jpg', '5MS973PNB4.jpg', '93B4A12AD0.jpg', 'HJAYJG4OLY.jpg'),
    description:
      'A warm mountain homestay above Bhagsu with a sunny terrace, valley views and a host who knows the best walking routes. Start your morning with local tea, then walk to Bhagsunag waterfall or McLeod Ganj market.',
    amenities: ['wifi', 'parking', 'breakfast', 'mountain_view', 'terrace', 'hot_water', 'workspace', 'power_backup'],
    rating: 4.96, reviewCount: 238, policy: 'flexible', instantBook: true, featured: true,
    rules: ['No loud music after 10 PM', 'Please remove shoes indoors', 'Respect the quiet mountain neighbourhood'],
    rooms: [
      { name: 'Valley Room', desc: 'A bright room with a balcony facing the Dhauladhar range.', bed: 'queen', beds: 1, guests: 2, size: 360, price: 340000, cleaning: 25000, units: 2, images: ROOM_IMG.bright, amenities: ['wifi', 'hot_water', 'mountain_view'] },
      { name: 'Family Suite', desc: 'Two bedrooms, a sitting area and a private terrace.', bed: 'king', beds: 2, guests: 4, size: 780, price: 590000, cleaning: 40000, units: 1, images: ROOM_IMG.suite, amenities: ['wifi', 'hot_water', 'breakfast', 'terrace'] },
    ],
  },
  {
    id: 'p_mcleod_cedar', hostId: HOST.dharamshala, title: 'Cedar & Sky Cottage', type: 'cottage',
    city: 'McLeod Ganj', state: 'Himachal Pradesh', address: 'Jogiwara Road, McLeod Ganj, Dharamshala 176219',
    lat: 32.2445, lng: 76.3235,
    images: img('12B5400E80.jpg', 'XWI13131WH.jpg', '6KJ12UWOKQ.jpg', '3SNCXN2Z1B.jpg', 'EB72124BB3.jpg'),
    description:
      'A cedar cottage tucked into a quiet lane near Jogiwara Road. The garden is made for slow mornings, while the Tibetan market, cafés and temple circuit are a short walk away.',
    amenities: ['wifi', 'parking', 'kitchen', 'garden', 'terrace', 'mountain_view', 'hot_water', 'bonfire'],
    rating: 4.91, reviewCount: 164, policy: 'moderate', instantBook: true, featured: true,
    rules: ['Bonfires only in the garden pit', 'No smoking indoors', 'Quiet hours after 10 PM'],
    rooms: [
      { name: 'Garden Room', desc: 'A cosy room with direct access to the cottage garden.', bed: 'queen', beds: 1, guests: 2, size: 340, price: 380000, cleaning: 28000, units: 2, images: ROOM_IMG.classic, amenities: ['wifi', 'hot_water', 'garden'] },
      { name: 'Entire Cottage', desc: 'Two bedrooms, a kitchen and a private garden terrace.', bed: 'king', beds: 2, guests: 5, size: 1250, price: 720000, cleaning: 50000, units: 1, images: ROOM_IMG.loft, amenities: ['wifi', 'kitchen', 'hot_water', 'garden', 'bonfire'] },
    ],
  },
  {
    id: 'p_dharamshala_sidhbari', hostId: HOST.dharamshala, title: 'Sidhbari Orchard House', type: 'farmhouse',
    city: 'Dharamshala', state: 'Himachal Pradesh', address: 'Sidhbari Road, Dharamshala 176057',
    lat: 32.1658, lng: 76.3546,
    images: img('X9ACLGGT5Q.jpg', 'ID8Y0UFQXP.jpg', '4B5743BFCF.jpg', '36UBBAQB99.jpg', 'TO5DLKJXRC.jpg'),
    description:
      'A peaceful orchard home in Sidhbari with wide Dhauladhar views, a kitchen for long stays and a shaded lawn. It is well placed for temple visits, village walks and a slower side of Dharamshala.',
    amenities: ['wifi', 'parking', 'kitchen', 'garden', 'mountain_view', 'terrace', 'hot_water', 'workspace', 'power_backup'],
    rating: 4.89, reviewCount: 129, policy: 'flexible', instantBook: false, featured: true,
    rules: ['No loud parties', 'Keep gates closed for the orchard animals', 'Long stays are welcome'],
    rooms: [
      { name: 'Orchard Room', desc: 'A peaceful room with a garden-facing window.', bed: 'double', beds: 1, guests: 2, size: 400, price: 300000, cleaning: 22000, units: 2, images: ROOM_IMG.warm, amenities: ['wifi', 'hot_water', 'garden'] },
      { name: 'Orchard Family Home', desc: 'Three bedrooms, a full kitchen and a lawn for the whole family.', bed: 'king', beds: 3, guests: 7, size: 1800, price: 650000, cleaning: 45000, units: 1, images: ROOM_IMG.classic, amenities: ['wifi', 'kitchen', 'hot_water', 'garden', 'workspace'] },
    ],
  },
  {
    id: 'p_goa_solitude', hostId: HOST.ananya, title: 'Casa Solitude', type: 'villa',
    city: 'Candolim', state: 'Goa', address: 'Lane 4, Monteiro Vaddo, Candolim, Goa 403515',
    lat: 15.5186, lng: 73.7626,
    images: img('8512A55AD8.jpg', 'O9A8PR1TEY.jpg', 'CQKQCT0EUW.jpg', 'CPFJYMYEQH.jpg', 'CLD6T4J9VZ.jpg', '9E448HXUQL.jpg', 'HQ87QXHCZ6.jpg', '3LDSWGHW9F.jpg'),
    description:
      'A restored 1960s Goan villa wrapped around a frangipani courtyard, five minutes from Candolim beach. Original red-oxide floors, a 12-metre lap pool and a kitchen that actually gets used. Breakfast is laid out on the verandah each morning.',
    amenities: ['wifi', 'pool', 'ac', 'parking', 'kitchen', 'workspace', 'breakfast', 'garden', 'terrace', 'hot_water', 'power_backup', 'security'],
    rating: 4.92, reviewCount: 148, policy: 'flexible', instantBook: true, featured: true,
    rules: ['No parties or events', 'Quiet hours after 10 PM', 'No smoking indoors', 'Pets welcome on request'],
    rooms: [
      { name: 'Garden Suite', desc: 'Opens onto the frangipani courtyard with a private sit-out.', bed: 'king', beds: 1, guests: 2, size: 480, price: 680000, cleaning: 45000, units: 2, images: ROOM_IMG.warm, amenities: ['wifi', 'ac', 'hot_water', 'workspace'] },
      { name: 'Pool Villa Suite', desc: 'Direct pool access, outdoor rain shower and a day bed.', bed: 'king', beds: 1, guests: 3, size: 620, price: 940000, cleaning: 60000, units: 1, images: ROOM_IMG.suite, amenities: ['wifi', 'ac', 'hot_water', 'sea_view'] },
      { name: 'Whole Villa · 3 BHK', desc: 'The entire house, pool and garden, with a caretaker on call.', bed: 'king', beds: 3, guests: 8, size: 2400, price: 1850000, cleaning: 180000, units: 1, images: ROOM_IMG.classic, amenities: ['wifi', 'pool', 'ac', 'kitchen', 'parking'] },
    ],
  },
  {
    id: 'p_alleppey_tide', hostId: HOST.meera, title: 'Tidewater Houseboat', type: 'houseboat',
    city: 'Alleppey', state: 'Kerala', address: 'Punnamada Jetty Road, Alappuzha, Kerala 688006',
    lat: 9.4981, lng: 76.3388,
    images: img('Q2LVDBS8L6.jpg', '3YHJO88KBM.jpg', 'NNZ04PGNFD.jpg', 'OJLOIYVJ9B.jpg', 'ORRHZ1VULX.jpg'),
    description:
      'A hand-stitched kettuvallam moored on a quiet stretch of the backwaters. Two decks, a shaded dining lounge and a crew of three who cook Kuttanadan food on board. Wake up to kingfishers and the sound of oars.',
    amenities: ['wifi', 'breakfast', 'hot_water', 'boat_access', 'terrace', 'power_backup'],
    rating: 4.86, reviewCount: 96, policy: 'moderate', instantBook: false, featured: true,
    rules: ['Check-in before sunset for the cruise', 'No plastic bottles on board', 'Children must wear life jackets'],
    rooms: [
      { name: 'Upper Deck Suite', desc: 'Panoramic windows, a queen bed and a private sun deck.', bed: 'queen', beds: 1, guests: 2, size: 320, price: 520000, cleaning: 30000, units: 2, images: ROOM_IMG.warm, amenities: ['wifi', 'hot_water', 'breakfast'] },
      { name: 'Private Kettuvallam', desc: 'The whole boat for your group, crew and meals included.', bed: 'double', beds: 3, guests: 6, size: 1400, price: 1400000, cleaning: 90000, units: 1, images: ROOM_IMG.classic, amenities: ['wifi', 'hot_water', 'breakfast', 'boat_access'] },
    ],
  },
  {
    id: 'p_manali_mistwood', hostId: HOST.vikram, title: 'Mistwood Chalet', type: 'chalet',
    city: 'Manali', state: 'Himachal Pradesh', address: 'Village Naggar, Kullu, Himachal 175130',
    lat: 32.2432, lng: 77.1892,
    images: img('JJE5DPU0U9.jpg', 'FWO7Y49Q5M.jpg', '5MS973PNB4.jpg', '93B4A12AD0.jpg', 'HJAYJG4OLY.jpg', '9R85GU3I2P.jpg'),
    description:
      'A deodar-and-stone chalet above the Beas valley with an apple orchard below. Wood stove in the living room, heated beds, and a deck that catches the first sun on the ridge. Snow is a five-minute walk away from December to March.',
    amenities: ['wifi', 'parking', 'kitchen', 'fireplace', 'mountain_view', 'terrace', 'hot_water', 'workspace', 'power_backup'],
    rating: 4.94, reviewCount: 211, policy: 'moderate', instantBook: true, featured: true,
    rules: ['No loud music outdoors', 'Bonfires only in the designated pit', 'Please carry your own snow gear'],
    rooms: [
      { name: 'Attic Loft', desc: 'Sloped timber ceiling, skylight and a reading nook.', bed: 'queen', beds: 1, guests: 2, size: 380, price: 460000, cleaning: 35000, units: 2, images: ROOM_IMG.loft, amenities: ['wifi', 'hot_water', 'fireplace'] },
      { name: 'Valley View Room', desc: 'Floor-to-ceiling glass facing the orchard and the river.', bed: 'king', beds: 1, guests: 3, size: 450, price: 580000, cleaning: 40000, units: 2, images: ROOM_IMG.bright, amenities: ['wifi', 'hot_water', 'mountain_view'] },
    ],
  },
  {
    id: 'p_udaipur_noor', hostId: HOST.arjun, title: 'Haveli Noor', type: 'heritage',
    city: 'Udaipur', state: 'Rajasthan', address: 'Gangaur Ghat Marg, Old City, Udaipur 313001',
    lat: 24.5854, lng: 73.7125,
    images: img('9BD03FCFFA.jpg', 'DL8VN5KQP3.jpg', '88090E9B00.jpg', 'O26JPVIGMA.jpg', 'NLS7MTPBNY.jpg', 'NHQO7AETD7.jpg'),
    description:
      'A 200-year-old haveli two lanes from Gangaur Ghat. Frescoed walls, a cool central courtyard with a tulsi planter, and a rooftop that looks over the lake. Breakfast is served on the terrace with the Aravallis in the distance.',
    amenities: ['wifi', 'ac', 'breakfast', 'terrace', 'hot_water', 'power_backup', 'workspace'],
    rating: 4.88, reviewCount: 173, policy: 'strict', instantBook: false, featured: true,
    rules: ['Respect the heritage structure — no nails or tape on walls', 'Quiet hours after 10:30 PM', 'No outside guests after 9 PM'],
    rooms: [
      { name: 'Jharokha Room', desc: 'A bay window over the lane, hand-painted ceiling.', bed: 'queen', beds: 1, guests: 2, size: 360, price: 540000, cleaning: 30000, units: 3, images: ROOM_IMG.warm, amenities: ['wifi', 'ac', 'hot_water'] },
      { name: 'Courtyard Suite', desc: 'Opens to the inner courtyard with a marble bath.', bed: 'king', beds: 1, guests: 3, size: 560, price: 790000, cleaning: 45000, units: 1, images: ROOM_IMG.suite, amenities: ['wifi', 'ac', 'hot_water', 'breakfast'] },
    ],
  },
  {
    id: 'p_munnar_tearidge', hostId: HOST.meera, title: 'Tea Ridge Bungalow', type: 'homestay',
    city: 'Munnar', state: 'Kerala', address: 'Bison Valley Road, Munnar, Kerala 685612',
    lat: 10.0889, lng: 77.0595,
    images: img('3SNCXN2Z1B.jpg', 'EB72124BB3.jpg', 'ZIU3AC46X4.jpg', 'REEJPBUW2D.jpg', '6SMA09U7Y8.jpg', '5TH4V09NKF.jpg'),
    description:
      'A planter’s bungalow from the 1930s set inside a working tea estate. Wrap-around verandah, deep armchairs and a cook who makes the best appams in the valley. Walk the estate trails before breakfast or just watch the mist roll in.',
    amenities: ['wifi', 'parking', 'breakfast', 'garden', 'terrace', 'mountain_view', 'hot_water', 'power_backup'],
    rating: 4.79, reviewCount: 84, policy: 'flexible', instantBook: true, featured: false,
    rules: ['No smoking on the estate', 'Stay on marked trails', 'Do not pick tea leaves'],
    rooms: [
      { name: 'Planter’s Room', desc: 'Tall windows, teak floors and a four-poster bed.', bed: 'queen', beds: 1, guests: 2, size: 400, price: 420000, cleaning: 25000, units: 2, images: ROOM_IMG.classic, amenities: ['wifi', 'hot_water', 'breakfast'] },
      { name: 'Verandah Suite', desc: 'Corner suite with a private sit-out over the valley.', bed: 'king', beds: 1, guests: 3, size: 540, price: 610000, cleaning: 35000, units: 1, images: ROOM_IMG.bright, amenities: ['wifi', 'hot_water', 'mountain_view', 'breakfast'] },
    ],
  },
  {
    id: 'p_coorg_cedar', hostId: HOST.rohan, title: 'Cedar & Stone Cottage', type: 'cottage',
    city: 'Coorg', state: 'Karnataka', address: 'Kakabe, Madikeri, Karnataka 571201',
    lat: 12.4244, lng: 75.7382,
    images: img('1ZNKBBEU4O.jpg', '8DOWLFD52E.jpg', 'XQEEEWL3SO.jpg', 'T7AVUVCYR0.jpg', '62DB16AB14.jpg', 'XWI13131WH.jpg'),
    description:
      'A laterite-and-cedar cottage in the middle of a 40-acre coffee and pepper estate. A stream runs past the porch, the estate trail starts at the gate, and the kitchen is stocked with estate-grown coffee. Ideal for a week of doing nothing.',
    amenities: ['wifi', 'parking', 'kitchen', 'garden', 'terrace', 'mountain_view', 'hot_water', 'bonfire', 'pet_friendly'],
    rating: 4.85, reviewCount: 127, policy: 'flexible', instantBook: true, featured: true,
    rules: ['Pets welcome (fenced garden)', 'No loud parties', 'Estate trails close at 6 PM'],
    rooms: [
      { name: 'Coffee Estate Room', desc: 'Timber beams, a window seat and estate views.', bed: 'queen', beds: 1, guests: 2, size: 380, price: 390000, cleaning: 25000, units: 2, images: ROOM_IMG.loft, amenities: ['wifi', 'hot_water', 'garden'] },
      { name: 'Entire Cottage', desc: 'Two bedrooms, a full kitchen and the whole verandah.', bed: 'king', beds: 2, guests: 5, size: 1500, price: 820000, cleaning: 60000, units: 1, images: ROOM_IMG.classic, amenities: ['wifi', 'kitchen', 'hot_water', 'bonfire'] },
    ],
  },
  {
    id: 'p_rishikesh_ganga', hostId: HOST.vikram, title: 'Ganga View Retreat', type: 'homestay',
    city: 'Rishikesh', state: 'Uttarakhand', address: 'Laxman Jhula Road, Tapovan, Rishikesh 249192',
    lat: 30.0869, lng: 78.2676,
    images: img('X8NGXYOPAL.jpg', 'ICATKNDZPO.jpg', '2UJWXEQUR7.jpg', 'C2T1SICGPF.jpg', 'ID8Y0UFQXP.jpg'),
    description:
      'A quiet guesthouse above the Ganga with a yoga deck, an open kitchen and a library of well-thumbed paperbacks. Morning walks to the ghats, evening chai on the terrace, and the river a constant soundtrack.',
    amenities: ['wifi', 'breakfast', 'terrace', 'mountain_view', 'hot_water', 'workspace', 'power_backup'],
    rating: 4.74, reviewCount: 69, policy: 'flexible', instantBook: true, featured: false,
    rules: ['No alcohol on the premises', 'Silence on the yoga deck', 'Shoes off indoors'],
    rooms: [
      { name: 'Ganga Room', desc: 'River-facing balcony, bamboo furniture, morning sun.', bed: 'double', beds: 1, guests: 2, size: 300, price: 340000, cleaning: 20000, units: 3, images: ROOM_IMG.bright, amenities: ['wifi', 'hot_water', 'breakfast'] },
      { name: 'Ashram Suite', desc: 'Corner suite with a meditation nook and a writing desk.', bed: 'king', beds: 1, guests: 3, size: 480, price: 490000, cleaning: 30000, units: 1, images: ROOM_IMG.warm, amenities: ['wifi', 'hot_water', 'workspace', 'breakfast'] },
    ],
  },
  {
    id: 'p_jaipur_pink', hostId: HOST.arjun, title: 'The Pink City Haveli', type: 'heritage',
    city: 'Jaipur', state: 'Rajasthan', address: 'Bani Park, Jaipur, Rajasthan 302016',
    lat: 26.9124, lng: 75.7873,
    images: img('NHQO7AETD7.jpg', 'KW0QIAHMX6.jpg', '6YHBJ5XPXZ.jpg', 'IEDDWBM614.jpg', 'CVKAHN8Z0X.jpg', 'O26JPVIGMA.jpg'),
    description:
      'A townhouse haveli in Bani Park with scalloped arches, lime-plaster walls and a courtyard garden full of bougainvillea. Ten minutes from the old city, with a rooftop for winter evenings.',
    amenities: ['wifi', 'ac', 'parking', 'breakfast', 'garden', 'terrace', 'hot_water', 'power_backup', 'security'],
    rating: 4.81, reviewCount: 112, policy: 'moderate', instantBook: false, featured: false,
    rules: ['No smoking indoors', 'Quiet hours after 10 PM', 'Outside guests by prior notice'],
    rooms: [
      { name: 'Shekhawati Room', desc: 'Painted arches and a jali window that filters the light.', bed: 'queen', beds: 1, guests: 2, size: 340, price: 480000, cleaning: 30000, units: 3, images: ROOM_IMG.warm, amenities: ['wifi', 'ac', 'hot_water'] },
      { name: 'Diwan Suite', desc: 'Large suite with a sitting room and a private terrace.', bed: 'king', beds: 1, guests: 4, size: 700, price: 720000, cleaning: 45000, units: 1, images: ROOM_IMG.suite, amenities: ['wifi', 'ac', 'hot_water', 'terrace', 'breakfast'] },
    ],
  },
  {
    id: 'p_wayanad_banyan', hostId: HOST.meera, title: 'Banyan Treehouse', type: 'treehouse',
    city: 'Wayanad', state: 'Kerala', address: 'Meppadi, Wayanad, Kerala 673577',
    lat: 11.6854, lng: 76.132,
    images: img('X9ACLGGT5Q.jpg', 'ID8Y0UFQXP.jpg', '4B5743BFCF.jpg', '36UBBAQB99.jpg', 'TO5DLKJXRC.jpg'),
    description:
      'Two bamboo-and-teak cabins built into a 90-year-old banyan, 30 feet above the forest floor. A rope bridge links the cabins, and the deck is the best bird-watching spot in the district. Bring binoculars and a book.',
    amenities: ['wifi', 'parking', 'breakfast', 'terrace', 'mountain_view', 'hot_water', 'bonfire'],
    rating: 4.9, reviewCount: 58, policy: 'strict', instantBook: false, featured: true,
    rules: ['Children under 8 not permitted', 'No plastic on the deck', 'Torch provided — use it after dusk'],
    rooms: [
      { name: 'Canopy Nest', desc: 'One level up, with a net deck for stargazing.', bed: 'queen', beds: 1, guests: 2, size: 300, price: 560000, cleaning: 35000, units: 1, images: ROOM_IMG.loft, amenities: ['wifi', 'hot_water', 'breakfast'] },
      { name: 'Banyan Loft', desc: 'The larger cabin with a wrap-around balcony.', bed: 'king', beds: 1, guests: 3, size: 420, price: 680000, cleaning: 40000, units: 1, images: ROOM_IMG.bright, amenities: ['wifi', 'hot_water', 'breakfast', 'mountain_view'] },
    ],
  },
  {
    id: 'p_lonavala_serenity', hostId: HOST.kavita, title: 'Serenity Pool Villa', type: 'villa',
    city: 'Lonavala', state: 'Maharashtra', address: ' Tungarli Road, Lonavala, Maharashtra 410401',
    lat: 18.7546, lng: 73.4062,
    images: img('EOJGDNY4X7.jpg', 'X7LJKLF766.jpg', 'G0PR3YBRZV.jpg', 'SRFWO7WMPK.jpg', '3HC5EH2ITW.jpg', '3XNPT6JRE0.jpg', '8JQITZ05LX.jpg'),
    description:
      'A four-bedroom contemporary villa in a gated Tungarli enclave with an infinity pool, a deck with a wood-fired oven and a media room. Two hours from Mumbai and Pune — built for long weekends with the whole gang.',
    amenities: ['wifi', 'pool', 'ac', 'parking', 'kitchen', 'terrace', 'mountain_view', 'hot_water', 'gym', 'security', 'power_backup', 'ev_charging'],
    rating: 4.87, reviewCount: 93, policy: 'moderate', instantBook: true, featured: true,
    rules: ['No loud music after 10 PM', 'Pool closes at 11 PM', 'Max 10 guests including visitors'],
    rooms: [
      { name: 'Pool Suite', desc: 'Ground-floor suite that opens onto the deck.', bed: 'king', beds: 1, guests: 3, size: 520, price: 890000, cleaning: 55000, units: 2, images: ROOM_IMG.suite, amenities: ['wifi', 'ac', 'hot_water', 'pool'] },
      { name: 'Entire 4 BHK Villa', desc: 'All four bedrooms, the pool, deck and media room.', bed: 'king', beds: 4, guests: 10, size: 4200, price: 2100000, cleaning: 220000, units: 1, images: ROOM_IMG.classic, amenities: ['wifi', 'pool', 'ac', 'kitchen', 'parking', 'gym'] },
    ],
  },
  {
    id: 'p_kochi_loft', hostId: HOST.meera, title: 'Old Harbour Loft', type: 'apartment',
    city: 'Fort Kochi', state: 'Kerala', address: 'Princess Street, Fort Kochi, Kochi 682001',
    lat: 9.9658, lng: 76.2421,
    images: img('6DC285B76C.jpg', 'TTSZNHYKJD.jpg', '29PH3DAQ7C.jpg', 'EGXWIV409M.jpg', 'APBDJIC32G.jpg', 'IZQN4O2E8X.jpg'),
    description:
      'A sunlit loft above a 19th-century spice warehouse on Princess Street. Teak beams, terrazzo floors, a proper kitchen and a balcony over the street. Walk to the Chinese fishing nets, the cafés and the ferry.',
    amenities: ['wifi', 'ac', 'kitchen', 'workspace', 'terrace', 'hot_water', 'washer', 'power_backup'],
    rating: 4.83, reviewCount: 141, policy: 'flexible', instantBook: true, featured: false,
    rules: ['No smoking', 'Quiet hours after 10 PM', 'Long stays welcome'],
    rooms: [
      { name: 'Harbour Studio', desc: 'Open-plan studio with a work desk and a Juliet balcony.', bed: 'queen', beds: 1, guests: 2, size: 420, price: 440000, cleaning: 30000, units: 2, images: ROOM_IMG.loft, amenities: ['wifi', 'ac', 'hot_water', 'workspace'] },
      { name: 'Loft Suite', desc: 'Duplex with a mezzanine bedroom and a full kitchen.', bed: 'king', beds: 1, guests: 4, size: 780, price: 620000, cleaning: 45000, units: 1, images: ROOM_IMG.bright, amenities: ['wifi', 'ac', 'kitchen', 'hot_water', 'washer'] },
    ],
  },
  {
    id: 'p_jaisalmer_dunes', hostId: HOST.arjun, title: 'Desert Dunes Camp', type: 'camp',
    city: 'Jaisalmer', state: 'Rajasthan', address: 'Sam Road, Jaisalmer, Rajasthan 345001',
    lat: 26.9157, lng: 70.9083,
    images: img('GUYV05GAYJ.jpg', 'D2INGQN2HP.jpg', '2X9RCLYPE4.jpg', 'NLS7MTPBNY.jpg', 'DJFEUF4EV6.jpg'),
    description:
      'A small tented camp on a private dune ridge, forty minutes from Jaisalmer fort. Ten canvas tents with proper beds and en-suite bathrooms, a bonfire circle and a resident folk musician. Camel and jeep safaris leave at dawn.',
    amenities: ['wifi', 'parking', 'breakfast', 'hot_water', 'bonfire', 'power_backup'],
    rating: 4.77, reviewCount: 64, policy: 'strict', instantBook: false, featured: false,
    rules: ['Camp gates close at 11 PM', 'No single-use plastic', 'Drones not permitted'],
    rooms: [
      { name: 'Swiss Tent', desc: 'Canvas tent with a double bed and an attached bath.', bed: 'double', beds: 1, guests: 2, size: 300, price: 590000, cleaning: 30000, units: 4, images: ROOM_IMG.warm, amenities: ['wifi', 'hot_water', 'breakfast'] },
      { name: 'Royal Tent', desc: 'Larger tent with a sitting area and a private dune view.', bed: 'king', beds: 1, guests: 3, size: 480, price: 840000, cleaning: 40000, units: 2, images: ROOM_IMG.suite, amenities: ['wifi', 'hot_water', 'breakfast', 'bonfire'] },
    ],
  },
  {
    id: 'p_nainital_pinewood', hostId: HOST.vikram, title: 'Pinewood Lodge', type: 'cottage',
    city: 'Nainital', state: 'Uttarakhand', address: 'Ayarpatta, Nainital, Uttarakhand 263001',
    lat: 29.3803, lng: 79.4636,
    images: img('LVA4XLPNYA.jpg', 'WI6FAC7DYM.jpg', '6DR6N5PUPJ.jpg', 'YEGQTFQR7R.jpg', 'BDTCYG6RYC.jpg', '12B5400E80.jpg'),
    description:
      'A red-roofed lodge tucked into the pines above Naini lake. Wood-panelled rooms, a fireplace in the lounge, and a deck that looks straight at the lake. Walk down to the mall road or stay in with the board games.',
    amenities: ['wifi', 'parking', 'kitchen', 'fireplace', 'mountain_view', 'terrace', 'hot_water', 'garden'],
    rating: 4.8, reviewCount: 88, policy: 'moderate', instantBook: true, featured: false,
    rules: ['No bonfires in summer', 'Quiet hours after 10 PM', 'Please carry a light jacket'],
    rooms: [
      { name: 'Lake View Room', desc: 'Big windows over the lake and the pines.', bed: 'queen', beds: 1, guests: 2, size: 340, price: 470000, cleaning: 30000, units: 3, images: ROOM_IMG.bright, amenities: ['wifi', 'hot_water', 'mountain_view'] },
      { name: 'Family Suite', desc: 'Two rooms joined by a sitting area.', bed: 'king', beds: 2, guests: 5, size: 720, price: 690000, cleaning: 45000, units: 1, images: ROOM_IMG.classic, amenities: ['wifi', 'hot_water', 'fireplace', 'kitchen'] },
    ],
  },
  {
    id: 'p_varkala_azure', hostId: HOST.ananya, title: 'Azure Cliff Villa', type: 'villa',
    city: 'Varkala', state: 'Kerala', address: 'North Cliff, Varkala, Kerala 695141',
    lat: 8.7379, lng: 76.7163,
    images: img('ISJPOX8JCR.jpg', '7XEX5NOW5M.jpg', '9RH6AAYIDP.jpg', 'AUG3VWTCBT.jpg', 'SY36EEYR2L.jpg', 'DULFWH1DHX.jpg'),
    description:
      'A whitewashed villa on the north cliff with a lawn that runs to the edge and the Arabian Sea beyond. Four airy bedrooms, a courtyard pool and a café that does the best cold brew in Varkala. Yoga shalas are a two-minute walk.',
    amenities: ['wifi', 'pool', 'ac', 'parking', 'kitchen', 'sea_view', 'garden', 'terrace', 'hot_water', 'breakfast'],
    rating: 4.9, reviewCount: 74, policy: 'flexible', instantBook: true, featured: true,
    rules: ['Cliff edge — supervise children', 'No glass near the pool', 'Quiet hours after 10:30 PM'],
    rooms: [
      { name: 'Cliff Room', desc: 'Sea-facing room with a balcony over the lawn.', bed: 'queen', beds: 1, guests: 2, size: 360, price: 430000, cleaning: 30000, units: 3, images: ROOM_IMG.bright, amenities: ['wifi', 'ac', 'hot_water', 'sea_view'] },
      { name: 'Ocean Terrace Suite', desc: 'Top-floor suite with a private terrace and a day bed.', bed: 'king', beds: 1, guests: 3, size: 560, price: 640000, cleaning: 40000, units: 1, images: ROOM_IMG.suite, amenities: ['wifi', 'ac', 'hot_water', 'sea_view', 'breakfast'] },
    ],
  },
  {
    id: 'p_nashik_orchard', hostId: HOST.kavita, title: 'Orchard Farmhouse', type: 'farmhouse',
    city: 'Nashik', state: 'Maharashtra', address: 'Igatpuri Road, Nashik, Maharashtra 422003',
    lat: 19.9975, lng: 73.7898,
    images: img('REEJPBUW2D.jpg', 'ZIU3AC46X4.jpg', '5TH4V09NKF.jpg', 'RRHZANVQZM.jpg', 'DJFEUF4EV6.jpg', 'CLD6T4J9VZ.jpg'),
    description:
      'A four-acre farmhouse with a mango and grape orchard, a mud oven and a long dining table under a pergola. The farmhouse kitchen cooks with produce from the plot. Great for families, small offsites and long lazy lunches.',
    amenities: ['wifi', 'parking', 'kitchen', 'garden', 'terrace', 'hot_water', 'bonfire', 'pet_friendly', 'power_backup'],
    rating: 4.76, reviewCount: 52, policy: 'flexible', instantBook: true, featured: false,
    rules: ['Pets welcome', 'No loud music outdoors after 9 PM', 'Kitchen is self-service, cook on call'],
    rooms: [
      { name: 'Vineyard Room', desc: 'Opens to the orchard with a charpai on the porch.', bed: 'double', beds: 1, guests: 2, size: 340, price: 370000, cleaning: 25000, units: 2, images: ROOM_IMG.warm, amenities: ['wifi', 'hot_water', 'garden'] },
      { name: 'Entire Farmhouse', desc: 'Three bedrooms, the orchard and the pergola kitchen.', bed: 'king', beds: 3, guests: 8, size: 2600, price: 1150000, cleaning: 90000, units: 1, images: ROOM_IMG.classic, amenities: ['wifi', 'kitchen', 'hot_water', 'garden', 'bonfire'] },
    ],
  },
  {
    id: 'p_mumbai_skyline', hostId: HOST.rohan, title: 'Skyline Penthouse', type: 'apartment',
    city: 'Mumbai', state: 'Maharashtra', address: 'Pali Hill, Bandra West, Mumbai 400050',
    lat: 19.0596, lng: 72.8295,
    images: img('TTSZNHYKJD.jpg', 'MI902J0X1H.jpg', 'IZQN4O2E8X.jpg', 'KLXLJSBKJI.jpg', 'TQNWBTLHLY.jpg', 'VTNNBQLDPH.jpg'),
    description:
      'A two-bedroom penthouse on Pali Hill with a wrap-around terrace and skyline views from the 22nd floor. Fully equipped kitchen, fast fibre, a proper work desk and a building pool. Cafés, galleries and the sea link are minutes away.',
    amenities: ['wifi', 'ac', 'pool', 'parking', 'kitchen', 'workspace', 'terrace', 'hot_water', 'washer', 'gym', 'security', 'power_backup'],
    rating: 4.82, reviewCount: 119, policy: 'moderate', instantBook: true, featured: false,
    rules: ['No parties', 'Building quiet hours after 10 PM', 'ID required for security check-in'],
    rooms: [
      { name: 'City View Suite', desc: 'Master suite with skyline views and an en-suite bath.', bed: 'king', beds: 1, guests: 2, size: 520, price: 980000, cleaning: 60000, units: 1, images: ROOM_IMG.suite, amenities: ['wifi', 'ac', 'hot_water', 'workspace'] },
      { name: 'Entire Penthouse · 2 BHK', desc: 'Both bedrooms, the terrace and the kitchen.', bed: 'king', beds: 2, guests: 4, size: 1900, price: 1900000, cleaning: 120000, units: 1, images: ROOM_IMG.loft, amenities: ['wifi', 'ac', 'kitchen', 'hot_water', 'washer', 'pool'] },
    ],
  },
];

const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

export const SEED_PROPERTIES: Property[] = PROP_SEEDS.map((p, idx) => {
  const rooms: Room[] = p.rooms.map((r, ri) => ({
    id: `r_${p.id.slice(2)}_${ri + 1}`,
    propertyId: p.id,
    name: r.name,
    description: r.desc,
    bedType: r.bed,
    bedCount: r.beds,
    maxGuests: r.guests,
    sizeSqFt: r.size,
    images: r.images,
    amenities: r.amenities,
    basePrice: r.price,
    cleaningFee: r.cleaning,
    totalUnits: r.units,
    minNights: 1,
    isActive: true,
  }));
  return {
    id: p.id,
    hostId: p.hostId,
    title: p.title,
    slug: slugify(`${p.title}-${p.city}`),
    type: p.type,
    description: p.description,
    city: p.city,
    state: p.state,
    country: 'India',
    address: p.address,
    location: { lat: p.lat, lng: p.lng },
    images: p.images,
    amenities: p.amenities,
    rating: p.rating,
    reviewCount: p.reviewCount,
    cancellationPolicy: p.policy,
    houseRules: p.rules,
    checkInTime: '2:00 PM',
    checkOutTime: '11:00 AM',
    minNights: 1,
    maxNights: 28,
    instantBook: p.instantBook,
    featured: p.featured,
    isPublished: true,
    approvalStatus: 'approved',
    createdAt: daysAgo(300 - idx * 9),
    basePrice: Math.min(...rooms.map((r) => r.basePrice)),
    rooms,
  };
});

export const SEED_ROOMS: Room[] = SEED_PROPERTIES.flatMap((p) => p.rooms ?? []);

/* ------------------------------- reviews -------------------------------- */

const REVIEW_TEXT = [
  'Exactly as described, and the photos do not do the light justice. We ended up extending by two nights.',
  'Spotless, quiet and thoughtfully designed. The host responded within minutes whenever we needed anything.',
  'Great location for walking everywhere. The kitchen had everything we needed to cook a couple of proper meals.',
  'The bed was the most comfortable we have slept in on this trip. Wi-Fi was fast enough for a work call.',
  'A genuinely special place. Small touches — the local recommendations, the hand-written note — made it.',
  'Lovely stay overall. Check-in was smooth and the neighbourhood felt safe and welcoming.',
  'We travelled with our dog and the garden was a dream. Would happily come back in a different season.',
  'Beautiful property, though the road in is narrow. Bring a small car if you can. Worth it once you arrive.',
];

const REVIEW_AUTHORS = [CUSTOMER.diya, CUSTOMER.kabir, CUSTOMER.neha, CUSTOMER.sam, CUSTOMER.aarav];

export const SEED_REVIEWS: Review[] = SEED_PROPERTIES.flatMap((p, pi) =>
  [0, 1, 2].map((k) => {
    const authorId = REVIEW_AUTHORS[(pi + k) % REVIEW_AUTHORS.length];
    const author = SEED_USERS.find((u) => u.id === authorId)!;
    const created = new Date(now.getTime() - (40 + pi * 7 + k * 23) * 86400000);
    return {
      id: `rev_${p.id}_${k}`,
      bookingId: `bk_seed_${p.id}_${k}`,
      propertyId: p.id,
      author: { id: author.id, name: author.name, avatar: author.avatar, city: author.city, verified: true },
      rating: k === 2 && pi % 3 === 0 ? 4 : 5,
      comment: REVIEW_TEXT[(pi * 3 + k) % REVIEW_TEXT.length],
      createdAt: created.toISOString(),
      stayMonth: `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`,
      hostReply:
        k === 0
          ? { text: 'Thank you for staying with us — it was a pleasure hosting you. Come back soon!', at: new Date(created.getTime() + 86400000).toISOString() }
          : undefined,
    };
  }),
);

/* ------------------------------- coupons -------------------------------- */

const inDays = (n: number) => new Date(now.getTime() + n * 86400000).toISOString();

export const SEED_COUPONS: Coupon[] = [
  {
    code: 'WELCOME10', title: '10% off your first stay', description: 'New to StayFinder? Save 10% (up to ₹1,500) on your first booking.',
    type: 'percent', value: 10, maxDiscount: 150000, minOrder: 300000, firstBookingOnly: true,
    expiresAt: inDays(90), active: true,
  },
  {
    code: 'STAY500', title: 'Flat ₹500 off', description: 'Save ₹500 on any booking worth ₹4,000 or more.',
    type: 'flat', value: 50000, minOrder: 400000, expiresAt: inDays(45), active: true,
  },
  {
    code: 'MONSOON15', title: '15% off coastal stays', description: 'Goa and Kerala properties, 15% off up to ₹2,500.',
    type: 'percent', value: 15, maxDiscount: 250000, minOrder: 500000,
    applicableCities: ['Candolim', 'Alleppey', 'Munnar', 'Fort Kochi', 'Varkala', 'Wayanad'],
    expiresAt: inDays(120), active: true,
  },
  {
    code: 'LONGSTAY20', title: '20% off 7+ nights', description: 'Stay a week or longer and save 20%, up to ₹5,000.',
    type: 'percent', value: 20, maxDiscount: 500000, minNights: 7, minOrder: 1200000,
    expiresAt: inDays(150), active: true,
  },
];

/* ------------------------------- bookings ------------------------------- */

function mkBooking(args: {
  id: string; propertyId: string; roomIdx: number; customerId: string;
  checkIn: string; nights: number; units?: number; guests?: number;
  status: Booking['status']; paymentStatus: Booking['paymentStatus'];
  createdAt: string; holdExpiresAt?: string; reviewed?: boolean; coupon?: string; discount?: number;
}): Booking {
  const property = SEED_PROPERTIES.find((p) => p.id === args.propertyId)!;
  const room = (property.rooms ?? [])[args.roomIdx];
  const customer = SEED_USERS.find((u) => u.id === args.customerId)!;
  const host = SEED_USERS.find((u) => u.id === property.hostId)!;
  const checkOut = addDays(args.checkIn, args.nights);
  const pricing = computeQuote({
    nightlyRate: room.basePrice, nights: args.nights, units: args.units ?? 1,
    cleaningFee: room.cleaningFee, discount: args.discount ?? 0, couponCode: args.coupon,
  });
  const events: Booking['timeline'] = [{ at: args.createdAt, label: 'Booking requested', actor: 'customer' }];
  if (args.paymentStatus !== 'unpaid') {
    events.push({ at: new Date(new Date(args.createdAt).getTime() + 240000).toISOString(), label: 'Payment verified', actor: 'gateway' });
  }
  if (args.status === 'confirmed' || args.status === 'completed') {
    events.push({ at: new Date(new Date(args.createdAt).getTime() + 3600000).toISOString(), label: 'Host accepted', actor: 'host' });
  }
  return {
    id: args.id,
    code: `SF-${args.id.slice(-5).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`,
    propertyId: property.id,
    property: {
      id: property.id, title: property.title, city: property.city, state: property.state,
      images: property.images.slice(0, 3), type: property.type, cancellationPolicy: property.cancellationPolicy,
      checkInTime: property.checkInTime, checkOutTime: property.checkOutTime, location: property.location,
    },
    roomId: room.id,
    room: { id: room.id, name: room.name, bedType: room.bedType, bedCount: room.bedCount, maxGuests: room.maxGuests, images: room.images },
    customerId: customer.id,
    customer: { id: customer.id, name: customer.name, avatar: customer.avatar, city: customer.city, verified: true },
    hostId: host.id,
    host: { id: host.id, name: host.name, avatar: host.avatar, city: host.city, verified: true, superhost: host.hostProfile?.superhost },
    checkIn: args.checkIn,
    checkOut,
    nights: args.nights,
    guests: args.guests ?? 2,
    units: args.units ?? 1,
    pricing,
    status: args.status,
    paymentStatus: args.paymentStatus,
    razorpayOrderId: args.paymentStatus === 'unpaid' ? undefined : `order_seed_${args.id.slice(-6)}`,
    razorpayPaymentId: args.paymentStatus === 'unpaid' ? undefined : `pay_seed_${args.id.slice(-6)}`,
    holdExpiresAt: args.holdExpiresAt,
    checkInCode: args.status === 'confirmed' || args.status === 'completed' ? `${1000 + (args.id.charCodeAt(args.id.length - 1) % 8999)}` : undefined,
    timeline: events,
    createdAt: args.createdAt,
    isSimulated: true,
    reviewed: args.reviewed,
  };
}

const today = todayISO();

function buildBookings(): Booking[] {
  const list: Booking[] = [];
  // --- Aarav (demo customer) ---
  list.push(
    mkBooking({
      id: 'bk_aarav_goa', propertyId: 'p_goa_solitude', roomIdx: 1, customerId: CUSTOMER.aarav,
      checkIn: addDays(today, 18), nights: 3, guests: 2, status: 'confirmed', paymentStatus: 'captured',
      createdAt: daysAgo(12),
    }),
    mkBooking({
      id: 'bk_aarav_hold', propertyId: 'p_manali_mistwood', roomIdx: 0, customerId: CUSTOMER.aarav,
      checkIn: addDays(today, 40), nights: 2, guests: 2, status: 'hold', paymentStatus: 'unpaid',
      createdAt: new Date(now.getTime() - 5 * 60000).toISOString(),
      holdExpiresAt: new Date(now.getTime() + 10 * 60000).toISOString(),
    }),
    mkBooking({
      id: 'bk_aarav_coorg', propertyId: 'p_coorg_cedar', roomIdx: 0, customerId: CUSTOMER.aarav,
      checkIn: addDays(today, -46), nights: 3, guests: 2, status: 'completed', paymentStatus: 'captured',
      createdAt: daysAgo(60), reviewed: false,
    }),
    mkBooking({
      id: 'bk_aarav_kochi', propertyId: 'p_kochi_loft', roomIdx: 0, customerId: CUSTOMER.aarav,
      checkIn: addDays(today, -120), nights: 2, guests: 2, status: 'completed', paymentStatus: 'captured',
      createdAt: daysAgo(130), reviewed: true,
    }),
    mkBooking({
      id: 'bk_aarav_cancel', propertyId: 'p_udaipur_noor', roomIdx: 0, customerId: CUSTOMER.aarav,
      checkIn: addDays(today, -20), nights: 2, guests: 2, status: 'cancelled', paymentStatus: 'refunded',
      createdAt: daysAgo(35),
    }),
  );
  // --- pending requests for the demo host (Ananya) ---
  list.push(
    mkBooking({
      id: 'bk_req_diya', propertyId: 'p_goa_solitude', roomIdx: 0, customerId: CUSTOMER.diya,
      checkIn: addDays(today, 9), nights: 4, guests: 2, status: 'payment_verified', paymentStatus: 'captured',
      createdAt: daysAgo(1), discount: 48000, coupon: 'STAY500',
    }),
    mkBooking({
      id: 'bk_req_kabir', propertyId: 'p_varkala_azure', roomIdx: 1, customerId: CUSTOMER.kabir,
      checkIn: addDays(today, 14), nights: 3, guests: 2, status: 'payment_verified', paymentStatus: 'captured',
      createdAt: new Date(now.getTime() - 4 * 3600000).toISOString(),
    }),
    mkBooking({
      id: 'bk_conf_neha', propertyId: 'p_varkala_azure', roomIdx: 0, customerId: CUSTOMER.neha,
      checkIn: addDays(today, 5), nights: 2, guests: 2, status: 'confirmed', paymentStatus: 'captured',
      createdAt: daysAgo(6),
    }),
  );
  // --- historical bookings for host earnings (Ananya) over the last 6 months ---
  const history: Array<[number, string, number, number, string]> = [
    [0, 'p_goa_solitude', 1, 3, CUSTOMER.sam], [0, 'p_varkala_azure', 0, 2, CUSTOMER.diya],
    [1, 'p_goa_solitude', 0, 4, CUSTOMER.kabir], [1, 'p_goa_solitude', 1, 2, CUSTOMER.neha],
    [1, 'p_varkala_azure', 1, 3, CUSTOMER.sam], [2, 'p_goa_solitude', 0, 5, CUSTOMER.sam],
    [2, 'p_varkala_azure', 0, 2, CUSTOMER.kabir], [3, 'p_goa_solitude', 1, 4, CUSTOMER.diya],
    [3, 'p_goa_solitude', 0, 2, CUSTOMER.neha], [4, 'p_varkala_azure', 1, 3, CUSTOMER.sam],
    [4, 'p_goa_solitude', 0, 3, CUSTOMER.kabir], [5, 'p_goa_solitude', 1, 2, CUSTOMER.diya],
    [5, 'p_varkala_azure', 0, 4, CUSTOMER.neha],
  ];
  history.forEach(([m, prop, roomIdx, nights, cust], i) => {
    const d = monthsAgo(m, 6 + (i % 18));
    const checkIn = toISODate(new Date(d.getFullYear(), d.getMonth(), Math.min(27, 4 + ((i * 3) % 20))));
    const created = new Date(d.getTime() - 6 * 86400000).toISOString();
    list.push(
      mkBooking({
        id: `bk_hist_${i}`, propertyId: prop, roomIdx, customerId: cust, checkIn, nights,
        status: 'completed', paymentStatus: 'captured', createdAt: created, reviewed: i % 2 === 0,
      }),
    );
  });
  // cancel the one cancelled booking properly
  const cancelled = list.find((b) => b.id === 'bk_aarav_cancel');
  if (cancelled) {
    cancelled.cancellation = {
      at: daysAgo(33), by: 'customer', reason: 'Dates changed',
      refundPercent: 100, refundAmount: cancelled.pricing.total, refundStatus: 'processed', refundId: 'rfnd_seed_1',
    };
    cancelled.timeline.push({ at: daysAgo(33), label: 'Cancelled by guest', actor: 'customer', note: 'Dates changed' });
    cancelled.timeline.push({ at: daysAgo(32), label: 'Refund processed', actor: 'gateway', note: 'Full refund issued to the original payment method' });
  }
  return list;
}

export const SEED_BOOKINGS: Booking[] = buildBookings();

/* ----------------------------- availability ----------------------------- */

export const SEED_BLOCKED: Record<string, string[]> = {
  r_goa_solitude_1: [addDays(today, 3), addDays(today, 4), addDays(today, 12)],
  r_goa_solitude_2: [addDays(today, 25), addDays(today, 26), addDays(today, 27)],
  r_manali_mistwood_1: [addDays(today, 6), addDays(today, 7)],
  r_varkala_azure_2: [addDays(today, 2), addDays(today, 3)],
  r_udaipur_noor_1: [addDays(today, 8), addDays(today, 9), addDays(today, 10)],
};

export const SEED_PRICES: Record<string, Record<string, number>> = {
  r_goa_solitude_1: { [addDays(today, 5)]: 790000, [addDays(today, 6)]: 790000 },
  r_manali_mistwood_1: { [addDays(today, 9)]: 560000 },
};

/* -------------------------------- payouts ------------------------------- */

export const SEED_PAYOUTS: Payout[] = [
  { id: 'po_1', hostId: HOST.ananya, amount: 1482000, status: 'paid', periodFrom: monthsAgo(5, 1).toISOString().slice(0, 10), periodTo: monthsAgo(5, 28).toISOString().slice(0, 10), bookingCount: 3, createdAt: monthsAgo(5, 28).toISOString(), paidAt: monthsAgo(5, 29).toISOString(), reference: 'NEFT/SF88213' },
  { id: 'po_2', hostId: HOST.ananya, amount: 2115000, status: 'paid', periodFrom: monthsAgo(4, 1).toISOString().slice(0, 10), periodTo: monthsAgo(4, 28).toISOString().slice(0, 10), bookingCount: 3, createdAt: monthsAgo(4, 28).toISOString(), paidAt: monthsAgo(4, 29).toISOString(), reference: 'NEFT/SF90441' },
  { id: 'po_3', hostId: HOST.ananya, amount: 1873000, status: 'paid', periodFrom: monthsAgo(3, 1).toISOString().slice(0, 10), periodTo: monthsAgo(3, 28).toISOString().slice(0, 10), bookingCount: 2, createdAt: monthsAgo(3, 28).toISOString(), paidAt: monthsAgo(3, 29).toISOString(), reference: 'NEFT/SF92770' },
  { id: 'po_4', hostId: HOST.ananya, amount: 1640000, status: 'processing', periodFrom: monthsAgo(1, 1).toISOString().slice(0, 10), periodTo: monthsAgo(1, 28).toISOString().slice(0, 10), bookingCount: 3, createdAt: daysAgo(3) },
];

/* ---------------------------------- kyc --------------------------------- */

export const SEED_KYC: KycSubmission[] = [
  {
    id: 'kyc_ananya', userId: HOST.ananya, legalName: 'Ananya Rao', documentType: 'passport',
    documentNumberMasked: '••••••4821', documentFrontUri: AVATARS[0], status: 'verified',
    submittedAt: daysAgo(700), reviewedAt: daysAgo(698), simulated: true,
  },
];

/* -------------------------------- messages ------------------------------ */

export const SEED_THREADS: Thread[] = [
  {
    id: 'th_aarav_ananya', propertyId: 'p_goa_solitude', propertyTitle: 'Casa Solitude', propertyImage: SEED_PROPERTIES[0].images[0],
    participants: [
      { id: CUSTOMER.aarav, name: 'Aarav Sharma', avatar: AVATARS[8], verified: true },
      { id: HOST.ananya, name: 'Ananya Rao', avatar: AVATARS[0], city: 'Candolim, Goa', verified: true, superhost: true },
    ],
    unreadCount: 1, updatedAt: new Date(now.getTime() - 40 * 60000).toISOString(),
  },
  {
    id: 'th_diya_ananya', propertyId: 'p_goa_solitude', propertyTitle: 'Casa Solitude', propertyImage: SEED_PROPERTIES[0].images[0],
    participants: [
      { id: CUSTOMER.diya, name: 'Diya Menon', avatar: AVATARS[4], city: 'Chennai', verified: true },
      { id: HOST.ananya, name: 'Ananya Rao', avatar: AVATARS[0], city: 'Candolim, Goa', verified: true, superhost: true },
    ],
    unreadCount: 2, updatedAt: new Date(now.getTime() - 2 * 3600000).toISOString(),
  },
];

export const SEED_MESSAGES: Message[] = [
  { id: 'm1', threadId: 'th_aarav_ananya', senderId: CUSTOMER.aarav, text: 'Hi Ananya! We land at 11 AM on the 4th — is an early check-in possible?', createdAt: new Date(now.getTime() - 5 * 3600000).toISOString(), read: true },
  { id: 'm2', threadId: 'th_aarav_ananya', senderId: HOST.ananya, text: 'Hi Aarav! Yes, the Pool Villa Suite should be ready by 12:30. I will have the pool towels out.', createdAt: new Date(now.getTime() - 4 * 3600000).toISOString(), read: true },
  { id: 'm3', threadId: 'th_aarav_ananya', senderId: CUSTOMER.aarav, text: 'Perfect, thank you. Also — any good coffee nearby?', createdAt: new Date(now.getTime() - 45 * 60000).toISOString(), read: true },
  { id: 'm4', threadId: 'th_aarav_ananya', senderId: HOST.ananya, text: 'Confeitaria 31 is a 6-minute walk. Their poee is dangerous.', createdAt: new Date(now.getTime() - 40 * 60000).toISOString(), read: false },
  { id: 'm5', threadId: 'th_diya_ananya', senderId: CUSTOMER.diya, text: 'Hello! We have requested 4 nights in the Garden Suite. We are celebrating an anniversary — is a quiet room possible?', createdAt: new Date(now.getTime() - 3 * 3600000).toISOString(), read: false },
  { id: 'm6', threadId: 'th_diya_ananya', senderId: CUSTOMER.diya, text: 'Also, do you arrange airport transfers?', createdAt: new Date(now.getTime() - 2 * 3600000).toISOString(), read: false },
];

/* ----------------------------- notifications ---------------------------- */

export const SEED_NOTIFICATIONS: AppNotification[] = [
  { id: 'n1', userId: CUSTOMER.aarav, type: 'booking', title: 'Booking confirmed', body: 'Casa Solitude · 3 nights. Your host Ananya has accepted your booking.', bookingId: 'bk_aarav_goa', read: false, createdAt: daysAgo(12) },
  { id: 'n2', userId: CUSTOMER.aarav, type: 'payment', title: 'Complete your payment', body: 'Your hold on Mistwood Chalet expires soon. Pay to keep the room.', bookingId: 'bk_aarav_hold', read: false, createdAt: new Date(now.getTime() - 5 * 60000).toISOString() },
  { id: 'n3', userId: CUSTOMER.aarav, type: 'message', title: 'Ananya Rao sent a message', body: 'Confeitaria 31 is a 6-minute walk…', threadId: 'th_aarav_ananya', read: false, createdAt: new Date(now.getTime() - 40 * 60000).toISOString() },
  { id: 'n4', userId: CUSTOMER.aarav, type: 'offer', title: 'MONSOON15 unlocked', body: '15% off coastal stays in Goa and Kerala, up to ₹2,500.', read: true, createdAt: daysAgo(3) },
  { id: 'n5', userId: CUSTOMER.aarav, type: 'review', title: 'How was Cedar & Stone Cottage?', body: 'Leave a review for your recent stay in Coorg.', bookingId: 'bk_aarav_coorg', read: true, createdAt: daysAgo(40) },
  { id: 'n6', userId: HOST.ananya, type: 'booking', title: 'New booking request', body: 'Diya Menon wants 4 nights at Casa Solitude. Payment verified.', bookingId: 'bk_req_diya', read: false, createdAt: daysAgo(1) },
  { id: 'n7', userId: HOST.ananya, type: 'booking', title: 'New booking request', body: 'Kabir Verma wants 3 nights at Azure Cliff Villa. Payment verified.', bookingId: 'bk_req_kabir', read: false, createdAt: new Date(now.getTime() - 4 * 3600000).toISOString() },
  { id: 'n8', userId: HOST.ananya, type: 'message', title: 'Diya Menon sent 2 messages', body: 'Hello! We have requested 4 nights in the Garden Suite…', threadId: 'th_diya_ananya', read: false, createdAt: new Date(now.getTime() - 2 * 3600000).toISOString() },
  { id: 'n9', userId: HOST.ananya, type: 'payout', title: 'Payout processing', body: '₹16,400 for last month is on its way to your bank account.', read: true, createdAt: daysAgo(3) },
  { id: 'n10', userId: HOST.ananya, type: 'kyc', title: 'Identity verified', body: 'Your KYC is complete. You can publish listings and receive payouts.', read: true, createdAt: daysAgo(698) },
];

/* -------------------------------- support ------------------------------- */

export const SEED_FAQS: Faq[] = [
  { id: 'f1', category: 'Bookings', question: 'When is my booking confirmed?', answer: 'A booking is confirmed only after (1) your payment has been captured and verified by the payment gateway and (2) the host accepts the request — or instantly, for Instant Book listings. Until then it shows as a hold or as "payment verified".' },
  { id: 'f2', category: 'Payments', question: 'Which payment methods are accepted?', answer: 'Payments are processed by Razorpay: UPI, cards, netbanking and wallets. StayFinder never stores your card details.' },
  { id: 'f3', category: 'Payments', question: 'I paid but my booking still says pending. Why?', answer: 'Payment confirmation depends on the gateway webhook reaching us. If a payment is deducted but not reflected within 10 minutes, do not pay again — raise a ticket with your booking code and we will reconcile it.' },
  { id: 'f4', category: 'Cancellations', question: 'How do refunds work?', answer: 'Refunds depend on the listing policy: Flexible (full refund up to 24h before check-in), Moderate (full up to 5 days, 50% up to 24h) and Strict (full up to 14 days, 50% up to 7 days). Approved refunds are sent to the original payment method and take 5–7 business days.' },
  { id: 'f5', category: 'Hosting', question: 'Why do I need to verify my identity?', answer: 'KYC protects guests and hosts. Unverified hosts cannot publish listings or receive payouts.' },
  { id: 'f6', category: 'Hosting', question: 'What commission does StayFinder charge?', answer: 'Hosts pay a 15% commission on the room tariff and cleaning fee. Guests pay a 5% service fee plus GST.' },
  { id: 'f7', category: 'Account', question: 'How do I switch between guest and host mode?', answer: 'Open Profile and tap "Switch to hosting". If you have not hosted before, you will be guided through a short registration and identity verification.' },
];

export const SEED_TICKETS: SupportTicket[] = [
  {
    id: 'tk_1', userId: CUSTOMER.aarav, subject: 'Refund for cancelled Udaipur stay', category: 'refund',
    bookingId: 'bk_aarav_cancel', status: 'resolved',
    messages: [
      { id: 'tm1', sender: 'user', text: 'Hi, I cancelled my Udaipur booking 20 days before check-in. Could you confirm the refund?', createdAt: daysAgo(33) },
      { id: 'tm2', sender: 'support', text: 'Hi Aarav — this booking is on a Strict policy but you cancelled 14+ days out, so a full refund was due. It has been processed to your original payment method. Reference rfnd_seed_1.', createdAt: daysAgo(32) },
    ],
    createdAt: daysAgo(33), updatedAt: daysAgo(32),
  },
];

export interface SeedBundle {
  users: User[];
  properties: Property[];
  rooms: Room[];
  reviews: Review[];
  coupons: Coupon[];
  bookings: Booking[];
  blocked: Record<string, string[]>;
  prices: Record<string, Record<string, number>>;
  payouts: Payout[];
  kyc: KycSubmission[];
  threads: Thread[];
  messages: Message[];
  notifications: AppNotification[];
  faqs: Faq[];
  tickets: SupportTicket[];
}

export function buildSeed(): SeedBundle {
  return {
    users: JSON.parse(JSON.stringify(SEED_USERS)),
    properties: JSON.parse(JSON.stringify(SEED_PROPERTIES)),
    rooms: JSON.parse(JSON.stringify(SEED_ROOMS)),
    reviews: JSON.parse(JSON.stringify(SEED_REVIEWS)),
    coupons: JSON.parse(JSON.stringify(SEED_COUPONS)),
    bookings: JSON.parse(JSON.stringify(SEED_BOOKINGS)),
    blocked: JSON.parse(JSON.stringify(SEED_BLOCKED)),
    prices: JSON.parse(JSON.stringify(SEED_PRICES)),
    payouts: JSON.parse(JSON.stringify(SEED_PAYOUTS)),
    kyc: JSON.parse(JSON.stringify(SEED_KYC)),
    threads: JSON.parse(JSON.stringify(SEED_THREADS)),
    messages: JSON.parse(JSON.stringify(SEED_MESSAGES)),
    notifications: JSON.parse(JSON.stringify(SEED_NOTIFICATIONS)),
    faqs: JSON.parse(JSON.stringify(SEED_FAQS)),
    tickets: JSON.parse(JSON.stringify(SEED_TICKETS)),
  };
}

export { parseISODate };