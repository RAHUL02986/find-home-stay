/* eslint-disable no-console */
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { User } from '../src/models/User';
import { Property, Room } from '../src/models/Property';
import { Booking, Payment } from '../src/models/Inventory';
import { Coupon, KycSubmission, Notification, Payout, Review, SupportTicket, Thread, Message, WishlistCollection } from '../src/models/Marketplace';
import { computeQuote, estimateRefund } from '../src/lib/pricing';
import { bookingCode, eachNight, todayISO, addDays, toISODate } from '../src/lib/dates';
import { reserve } from '../src/services/inventory';

const CDN = 'https://cdn.stocksnap.io/img-thumbs/960w/';
const img = (...ids: string[]) => ids.map((id) => `${CDN}${id}`);

const AVATARS = img(
  'W6GFOSFAXA.jpg', '6N8ZMJNQU6.jpg', '3WMJWQPS9L.jpg', 'NAQDACNUFE.jpg', 'XAL3MIM3OC.jpg',
  'YANJF5SZTU.jpg', '3LMPSCJQGQ.jpg', '6QXAIH13O6.jpg', 'A92FDFKT0F.jpg', 'IVZBYWKEFM.jpg',
  '7BQNRHB6EX.jpg', 'RQV7KR0AAW.jpg', 'OGBFDCHPEZ.jpg', 'KVJUCEE9JY.jpg', 'TJHZP9PY4F.jpg',
);

const PASSWORD = 'demo1234';

interface PropSeed {
  key: string;
  host: string;
  title: string;
  type: string;
  city: string;
  state: string;
  address: string;
  lat: number;
  lng: number;
  images: string[];
  description: string;
  amenities: string[];
  rating: number;
  policy: 'flexible' | 'moderate' | 'strict';
  rules: string[];
  instantBook: boolean;
  featured: boolean;
  rooms: Array<{ name: string; desc: string; bed: string; beds: number; guests: number; size: number; price: number; cleaning: number; units: number; images: string[]; amenities: string[] }>;
}

const HOST_KEYS = ['ananya', 'vikram', 'meera', 'arjun', 'kavita', 'rohan'] as const;

const PROP_SEEDS: PropSeed[] = [
  {
    key: 'p_goa_solitude', host: 'ananya', title: 'Casa Solitude', type: 'villa', city: 'Candolim', state: 'Goa',
    address: 'Lane 4, Monteiro Vaddo, Candolim, Goa 403515', lat: 15.5186, lng: 73.7626,
    images: img('8512A55AD8.jpg', 'O9A8PR1TEY.jpg', 'CQKQCT0EUW.jpg', 'CPFJYMYEQH.jpg', 'CLD6T4J9VZ.jpg', '9E448HXUQL.jpg', 'HQ87QXHCZ6.jpg'),
    description: 'A restored 1960s Goan villa wrapped around a frangipani courtyard, five minutes from Candolim beach. Original red-oxide floors, a 12-metre lap pool and a kitchen that actually gets used.',
    amenities: ['wifi', 'pool', 'ac', 'parking', 'kitchen', 'workspace', 'breakfast', 'garden', 'terrace', 'hot_water', 'power_backup', 'security'],
    rating: 4.92, policy: 'flexible', instantBook: true, featured: true,
    rules: ['No parties or events', 'Quiet hours after 10 PM', 'No smoking indoors'],
    rooms: [
      { name: 'Garden Suite', desc: 'Opens onto the frangipani courtyard with a private sit-out.', bed: 'king', beds: 1, guests: 2, size: 480, price: 680000, cleaning: 45000, units: 2, images: img('NNZ04PGNFD.jpg', 'ORRHZ1VULX.jpg'), amenities: ['wifi', 'ac', 'hot_water'] },
      { name: 'Pool Villa Suite', desc: 'Direct pool access, outdoor rain shower and a day bed.', bed: 'king', beds: 1, guests: 3, size: 620, price: 940000, cleaning: 60000, units: 1, images: img('9E448HXUQL.jpg', 'QCNTAJYHGG.jpg'), amenities: ['wifi', 'ac', 'hot_water'] },
      { name: 'Whole Villa · 3 BHK', desc: 'The entire house, pool and garden, with a caretaker on call.', bed: 'king', beds: 3, guests: 8, size: 2400, price: 1850000, cleaning: 180000, units: 1, images: img('12B5400E80.jpg', 'XWI13131WH.jpg'), amenities: ['wifi', 'pool', 'kitchen', 'parking'] },
    ],
  },
  {
    key: 'p_varkala_azure', host: 'ananya', title: 'Azure Cliff Villa', type: 'villa', city: 'Varkala', state: 'Kerala',
    address: 'North Cliff, Varkala, Kerala 695141', lat: 8.7379, lng: 76.7163,
    images: img('ISJPOX8JCR.jpg', '7XEX5NOW5M.jpg', '9RH6AAYIDP.jpg', 'AUG3VWTCBT.jpg', 'SY36EEYR2L.jpg'),
    description: 'A whitewashed villa on the north cliff with a lawn that runs to the edge and the Arabian Sea beyond. Four airy bedrooms, a courtyard pool and a café that does the best cold brew in Varkala.',
    amenities: ['wifi', 'pool', 'ac', 'parking', 'kitchen', 'sea_view', 'garden', 'terrace', 'hot_water', 'breakfast'],
    rating: 4.9, policy: 'flexible', instantBook: true, featured: true,
    rules: ['Cliff edge — supervise children', 'No glass near the pool'],
    rooms: [
      { name: 'Cliff Room', desc: 'Sea-facing room with a balcony over the lawn.', bed: 'queen', beds: 1, guests: 2, size: 360, price: 430000, cleaning: 30000, units: 3, images: img('9R85GU3I2P.jpg', 'XVTMPEYKEE.jpg'), amenities: ['wifi', 'ac', 'hot_water', 'sea_view'] },
      { name: 'Ocean Terrace Suite', desc: 'Top-floor suite with a private terrace and a day bed.', bed: 'king', beds: 1, guests: 3, size: 560, price: 640000, cleaning: 40000, units: 1, images: img('9E448HXUQL.jpg', 'NF6P1OX124.jpg'), amenities: ['wifi', 'ac', 'hot_water', 'sea_view'] },
    ],
  },
  {
    key: 'p_manali_mistwood', host: 'vikram', title: 'Mistwood Chalet', type: 'chalet', city: 'Manali', state: 'Himachal Pradesh',
    address: 'Village Naggar, Kullu, Himachal 175130', lat: 32.2432, lng: 77.1892,
    images: img('JJE5DPU0U9.jpg', 'FWO7Y49Q5M.jpg', '5MS973PNB4.jpg', '93B4A12AD0.jpg', 'HJAYJG4OLY.jpg'),
    description: 'A deodar-and-stone chalet above the Beas valley with an apple orchard below. Wood stove in the living room, heated beds, and a deck that catches the first sun on the ridge.',
    amenities: ['wifi', 'parking', 'kitchen', 'fireplace', 'mountain_view', 'terrace', 'hot_water', 'power_backup'],
    rating: 4.94, policy: 'moderate', instantBook: true, featured: true,
    rules: ['No loud music outdoors', 'Bonfires only in the designated pit'],
    rooms: [
      { name: 'Attic Loft', desc: 'Sloped timber ceiling, skylight and a reading nook.', bed: 'queen', beds: 1, guests: 2, size: 380, price: 460000, cleaning: 35000, units: 2, images: img('UJCTKDCTXC.jpg', 'BI0P6D3WL9.jpg'), amenities: ['wifi', 'hot_water', 'fireplace'] },
      { name: 'Valley View Room', desc: 'Floor-to-ceiling glass facing the orchard and the river.', bed: 'king', beds: 1, guests: 3, size: 450, price: 580000, cleaning: 40000, units: 2, images: img('9R85GU3I2P.jpg', 'HIH67XC5G0.jpg'), amenities: ['wifi', 'hot_water'] },
    ],
  },
  {
    key: 'p_nainital_pinewood', host: 'vikram', title: 'Pinewood Lodge', type: 'cottage', city: 'Nainital', state: 'Uttarakhand',
    address: 'Ayarpatta, Nainital, Uttarakhand 263001', lat: 29.3803, lng: 79.4636,
    images: img('LVA4XLPNYA.jpg', 'WI6FAC7DYM.jpg', '6DR6N5PUPJ.jpg', 'YEGQTFQR7R.jpg'),
    description: 'A red-roofed lodge tucked into the pines above Naini lake. Wood-panelled rooms, a fireplace in the lounge, and a deck that looks straight at the lake.',
    amenities: ['wifi', 'parking', 'kitchen', 'fireplace', 'mountain_view', 'terrace', 'hot_water'],
    rating: 4.8, policy: 'moderate', instantBook: true, featured: false,
    rules: ['No bonfires in summer', 'Quiet hours after 10 PM'],
    rooms: [
      { name: 'Lake View Room', desc: 'Big windows over the lake and the pines.', bed: 'queen', beds: 1, guests: 2, size: 340, price: 470000, cleaning: 30000, units: 3, images: img('9R85GU3I2P.jpg', 'XVTMPEYKEE.jpg'), amenities: ['wifi', 'hot_water'] },
      { name: 'Family Suite', desc: 'Two rooms joined by a sitting area.', bed: 'king', beds: 2, guests: 5, size: 720, price: 690000, cleaning: 45000, units: 1, images: img('12B5400E80.jpg', '6KJ12UWOKQ.jpg'), amenities: ['wifi', 'hot_water', 'fireplace'] },
    ],
  },
  {
    key: 'p_alleppey_tide', host: 'meera', title: 'Tidewater Houseboat', type: 'houseboat', city: 'Alleppey', state: 'Kerala',
    address: 'Punnamada Jetty Road, Alappuzha, Kerala 688006', lat: 9.4981, lng: 76.3388,
    images: img('Q2LVDBS8L6.jpg', '3YHJO88KBM.jpg', 'NNZ04PGNFD.jpg', 'OJLOIYVJ9B.jpg'),
    description: 'A hand-stitched kettuvallam moored on a quiet stretch of the backwaters. Two decks, a shaded dining lounge and a crew of three who cook Kuttanadan food on board.',
    amenities: ['wifi', 'breakfast', 'hot_water', 'boat_access', 'terrace', 'power_backup'],
    rating: 4.86, policy: 'moderate', instantBook: false, featured: true,
    rules: ['Check-in before sunset for the cruise', 'No plastic bottles on board'],
    rooms: [
      { name: 'Upper Deck Suite', desc: 'Panoramic windows, a queen bed and a private sun deck.', bed: 'queen', beds: 1, guests: 2, size: 320, price: 520000, cleaning: 30000, units: 2, images: img('NNZ04PGNFD.jpg', 'OJLOIYVJ9B.jpg'), amenities: ['wifi', 'hot_water', 'breakfast'] },
      { name: 'Private Kettuvallam', desc: 'The whole boat for your group, crew and meals included.', bed: 'double', beds: 3, guests: 6, size: 1400, price: 1400000, cleaning: 90000, units: 1, images: img('12B5400E80.jpg', 'XWI13131WH.jpg'), amenities: ['wifi', 'hot_water', 'breakfast'] },
    ],
  },
  {
    key: 'p_kochi_loft', host: 'meera', title: 'Old Harbour Loft', type: 'apartment', city: 'Fort Kochi', state: 'Kerala',
    address: 'Princess Street, Fort Kochi, Kochi 682001', lat: 9.9658, lng: 76.2421,
    images: img('6DC285B76C.jpg', 'TTSZNHYKJD.jpg', '29PH3DAQ7C.jpg', 'EGXWIV409M.jpg'),
    description: 'A sunlit loft above a 19th-century spice warehouse on Princess Street. Teak beams, terrazzo floors, a proper kitchen and a balcony over the street.',
    amenities: ['wifi', 'ac', 'kitchen', 'workspace', 'terrace', 'hot_water', 'washer'],
    rating: 4.83, policy: 'flexible', instantBook: true, featured: false,
    rules: ['No smoking', 'Long stays welcome'],
    rooms: [
      { name: 'Harbour Studio', desc: 'Open-plan studio with a work desk and a Juliet balcony.', bed: 'queen', beds: 1, guests: 2, size: 420, price: 440000, cleaning: 30000, units: 2, images: img('UJCTKDCTXC.jpg', 'TQNWBTLHLY.jpg'), amenities: ['wifi', 'ac', 'workspace'] },
      { name: 'Loft Suite', desc: 'Duplex with a mezzanine bedroom and a full kitchen.', bed: 'king', beds: 1, guests: 4, size: 780, price: 620000, cleaning: 45000, units: 1, images: img('9R85GU3I2P.jpg', 'HIH67XC5G0.jpg'), amenities: ['wifi', 'kitchen', 'washer'] },
    ],
  },
  {
    key: 'p_udaipur_noor', host: 'arjun', title: 'Haveli Noor', type: 'heritage', city: 'Udaipur', state: 'Rajasthan',
    address: 'Gangaur Ghat Marg, Old City, Udaipur 313001', lat: 24.5854, lng: 73.7125,
    images: img('9BD03FCFFA.jpg', 'DL8VN5KQP3.jpg', '88090E9B00.jpg', 'O26JPVIGMA.jpg'),
    description: 'A 200-year-old haveli two lanes from Gangaur Ghat. Frescoed walls, a cool central courtyard with a tulsi planter, and a rooftop that looks over the lake.',
    amenities: ['wifi', 'ac', 'breakfast', 'terrace', 'hot_water', 'power_backup'],
    rating: 4.88, policy: 'strict', instantBook: false, featured: true,
    rules: ['Respect the heritage structure', 'Quiet hours after 10:30 PM'],
    rooms: [
      { name: 'Jharokha Room', desc: 'A bay window over the lane, hand-painted ceiling.', bed: 'queen', beds: 1, guests: 2, size: 360, price: 540000, cleaning: 30000, units: 3, images: img('NNZ04PGNFD.jpg', 'ORRHZ1VULX.jpg'), amenities: ['wifi', 'ac', 'hot_water'] },
      { name: 'Courtyard Suite', desc: 'Opens to the inner courtyard with a marble bath.', bed: 'king', beds: 1, guests: 3, size: 560, price: 790000, cleaning: 45000, units: 1, images: img('9E448HXUQL.jpg', 'QCNTAJYHGG.jpg'), amenities: ['wifi', 'ac', 'hot_water'] },
    ],
  },
  {
    key: 'p_jaipur_pink', host: 'arjun', title: 'The Pink City Haveli', type: 'heritage', city: 'Jaipur', state: 'Rajasthan',
    address: 'Bani Park, Jaipur, Rajasthan 302016', lat: 26.9124, lng: 75.7873,
    images: img('NHQO7AETD7.jpg', 'KW0QIAHMX6.jpg', '6YHBJ5XPXZ.jpg', 'IEDDWBM614.jpg'),
    description: 'A townhouse haveli in Bani Park with scalloped arches, lime-plaster walls and a courtyard garden full of bougainvillea. Ten minutes from the old city.',
    amenities: ['wifi', 'ac', 'parking', 'breakfast', 'garden', 'terrace', 'hot_water'],
    rating: 4.81, policy: 'moderate', instantBook: false, featured: false,
    rules: ['No smoking indoors', 'Quiet hours after 10 PM'],
    rooms: [
      { name: 'Shekhawati Room', desc: 'Painted arches and a jali window that filters the light.', bed: 'queen', beds: 1, guests: 2, size: 340, price: 480000, cleaning: 30000, units: 3, images: img('NNZ04PGNFD.jpg', 'OJLOIYVJ9B.jpg'), amenities: ['wifi', 'ac', 'hot_water'] },
      { name: 'Diwan Suite', desc: 'Large suite with a sitting room and a private terrace.', bed: 'king', beds: 1, guests: 4, size: 700, price: 720000, cleaning: 45000, units: 1, images: img('9E448HXUQL.jpg', 'NF6P1OX124.jpg'), amenities: ['wifi', 'ac', 'hot_water'] },
    ],
  },
  {
    key: 'p_jaisalmer_dunes', host: 'arjun', title: 'Desert Dunes Camp', type: 'camp', city: 'Jaisalmer', state: 'Rajasthan',
    address: 'Sam Road, Jaisalmer, Rajasthan 345001', lat: 26.9157, lng: 70.9083,
    images: img('GUYV05GAYJ.jpg', 'D2INGQN2HP.jpg', '2X9RCLYPE4.jpg'),
    description: 'A small tented camp on a private dune ridge, forty minutes from Jaisalmer fort. Ten canvas tents with proper beds and en-suite bathrooms, a bonfire circle and a resident folk musician.',
    amenities: ['wifi', 'parking', 'breakfast', 'hot_water', 'bonfire', 'power_backup'],
    rating: 4.77, policy: 'strict', instantBook: false, featured: false,
    rules: ['Camp gates close at 11 PM', 'No single-use plastic'],
    rooms: [
      { name: 'Swiss Tent', desc: 'Canvas tent with a double bed and an attached bath.', bed: 'double', beds: 1, guests: 2, size: 300, price: 590000, cleaning: 30000, units: 4, images: img('NNZ04PGNFD.jpg', 'ORRHZ1VULX.jpg'), amenities: ['wifi', 'hot_water'] },
      { name: 'Royal Tent', desc: 'Larger tent with a sitting area and a private dune view.', bed: 'king', beds: 1, guests: 3, size: 480, price: 840000, cleaning: 40000, units: 2, images: img('9E448HXUQL.jpg', 'QCNTAJYHGG.jpg'), amenities: ['wifi', 'hot_water', 'bonfire'] },
    ],
  },
  {
    key: 'p_lonavala_serenity', host: 'kavita', title: 'Serenity Pool Villa', type: 'villa', city: 'Lonavala', state: 'Maharashtra',
    address: 'Tungarli Road, Lonavala, Maharashtra 410401', lat: 18.7546, lng: 73.4062,
    images: img('EOJGDNY4X7.jpg', 'X7LJKLF766.jpg', 'G0PR3YBRZV.jpg', 'SRFWO7WMPK.jpg'),
    description: 'A four-bedroom contemporary villa in a gated Tungarli enclave with an infinity pool, a deck with a wood-fired oven and a media room.',
    amenities: ['wifi', 'pool', 'ac', 'parking', 'kitchen', 'terrace', 'mountain_view', 'hot_water', 'gym', 'security'],
    rating: 4.87, policy: 'moderate', instantBook: true, featured: true,
    rules: ['No loud music after 10 PM', 'Pool closes at 11 PM'],
    rooms: [
      { name: 'Pool Suite', desc: 'Ground-floor suite that opens onto the deck.', bed: 'king', beds: 1, guests: 3, size: 520, price: 890000, cleaning: 55000, units: 2, images: img('9E448HXUQL.jpg', 'QCNTAJYHGG.jpg'), amenities: ['wifi', 'ac', 'hot_water'] },
      { name: 'Entire 4 BHK Villa', desc: 'All four bedrooms, the pool, deck and media room.', bed: 'king', beds: 4, guests: 10, size: 4200, price: 2100000, cleaning: 220000, units: 1, images: img('12B5400E80.jpg', 'XWI13131WH.jpg'), amenities: ['wifi', 'pool', 'kitchen', 'gym'] },
    ],
  },
  {
    key: 'p_nashik_orchard', host: 'kavita', title: 'Orchard Farmhouse', type: 'farmhouse', city: 'Nashik', state: 'Maharashtra',
    address: 'Igatpuri Road, Nashik, Maharashtra 422003', lat: 19.9975, lng: 73.7898,
    images: img('REEJPBUW2D.jpg', 'ZIU3AC46X4.jpg', '5TH4V09NKF.jpg', 'RRHZANVQZM.jpg'),
    description: 'A four-acre farmhouse with a mango and grape orchard, a mud oven and a long dining table under a pergola. Great for families and small offsites.',
    amenities: ['wifi', 'parking', 'kitchen', 'garden', 'terrace', 'hot_water', 'bonfire', 'pet_friendly'],
    rating: 4.76, policy: 'flexible', instantBook: true, featured: false,
    rules: ['Pets welcome', 'No loud music outdoors after 9 PM'],
    rooms: [
      { name: 'Vineyard Room', desc: 'Opens to the orchard with a charpai on the porch.', bed: 'double', beds: 1, guests: 2, size: 340, price: 370000, cleaning: 25000, units: 2, images: img('NNZ04PGNFD.jpg', 'OJLOIYVJ9B.jpg'), amenities: ['wifi', 'hot_water', 'garden'] },
      { name: 'Entire Farmhouse', desc: 'Three bedrooms, the orchard and the pergola kitchen.', bed: 'king', beds: 3, guests: 8, size: 2600, price: 1150000, cleaning: 90000, units: 1, images: img('12B5400E80.jpg', '6KJ12UWOKQ.jpg'), amenities: ['wifi', 'kitchen', 'bonfire'] },
    ],
  },
  {
    key: 'p_coorg_cedar', host: 'rohan', title: 'Cedar & Stone Cottage', type: 'cottage', city: 'Coorg', state: 'Karnataka',
    address: 'Kakabe, Madikeri, Karnataka 571201', lat: 12.4244, lng: 75.7382,
    images: img('1ZNKBBEU4O.jpg', '8DOWLFD52E.jpg', 'XQEEEWL3SO.jpg', 'T7AVUVCYR0.jpg'),
    description: 'A laterite-and-cedar cottage in the middle of a 40-acre coffee and pepper estate. A stream runs past the porch and the estate trail starts at the gate.',
    amenities: ['wifi', 'parking', 'kitchen', 'garden', 'terrace', 'mountain_view', 'hot_water', 'bonfire', 'pet_friendly'],
    rating: 4.85, policy: 'flexible', instantBook: true, featured: true,
    rules: ['Pets welcome (fenced garden)', 'Estate trails close at 6 PM'],
    rooms: [
      { name: 'Coffee Estate Room', desc: 'Timber beams, a window seat and estate views.', bed: 'queen', beds: 1, guests: 2, size: 380, price: 390000, cleaning: 25000, units: 2, images: img('UJCTKDCTXC.jpg', 'BI0P6D3WL9.jpg'), amenities: ['wifi', 'hot_water', 'garden'] },
      { name: 'Entire Cottage', desc: 'Two bedrooms, a full kitchen and the whole verandah.', bed: 'king', beds: 2, guests: 5, size: 1500, price: 820000, cleaning: 60000, units: 1, images: img('12B5400E80.jpg', 'XWI13131WH.jpg'), amenities: ['wifi', 'kitchen', 'bonfire'] },
    ],
  },
  {
    key: 'p_mumbai_skyline', host: 'rohan', title: 'Skyline Penthouse', type: 'apartment', city: 'Mumbai', state: 'Maharashtra',
    address: 'Pali Hill, Bandra West, Mumbai 400050', lat: 19.0596, lng: 72.8295,
    images: img('TTSZNHYKJD.jpg', 'MI902J0X1H.jpg', 'IZQN4O2E8X.jpg', 'KLXLJSBKJI.jpg'),
    description: 'A two-bedroom penthouse on Pali Hill with a wrap-around terrace and skyline views from the 22nd floor. Fully equipped kitchen, fast fibre and a building pool.',
    amenities: ['wifi', 'ac', 'pool', 'parking', 'kitchen', 'workspace', 'terrace', 'hot_water', 'washer', 'gym'],
    rating: 4.82, policy: 'moderate', instantBook: true, featured: false,
    rules: ['No parties', 'ID required for security check-in'],
    rooms: [
      { name: 'City View Suite', desc: 'Master suite with skyline views and an en-suite bath.', bed: 'king', beds: 1, guests: 2, size: 520, price: 980000, cleaning: 60000, units: 1, images: img('9E448HXUQL.jpg', 'NF6P1OX124.jpg'), amenities: ['wifi', 'ac', 'workspace'] },
      { name: 'Entire Penthouse · 2 BHK', desc: 'Both bedrooms, the terrace and the kitchen.', bed: 'king', beds: 2, guests: 4, size: 1900, price: 1900000, cleaning: 120000, units: 1, images: img('UJCTKDCTXC.jpg', 'TQNWBTLHLY.jpg'), amenities: ['wifi', 'kitchen', 'washer', 'pool'] },
    ],
  },
];

const REVIEW_TEXT = [
  'Exactly as described, and the photos do not do the light justice. We ended up extending by two nights.',
  'Spotless, quiet and thoughtfully designed. The host responded within minutes whenever we needed anything.',
  'Great location for walking everywhere. The kitchen had everything we needed to cook a couple of proper meals.',
  'The bed was the most comfortable we have slept in on this trip. Wi-Fi was fast enough for a work call.',
  'A genuinely special place. Small touches — the local recommendations, the hand-written note — made it.',
];

async function main() {
  await connectDatabase();
  if (process.env.SEED_RESET !== 'false') {
    await Promise.all([
      User.deleteMany({}), Property.deleteMany({}), Room.deleteMany({}), Booking.deleteMany({}), Payment.deleteMany({}),
      Coupon.deleteMany({}), Review.deleteMany({}), Notification.deleteMany({}), Thread.deleteMany({}), Message.deleteMany({}),
      SupportTicket.deleteMany({}), KycSubmission.deleteMany({}), Payout.deleteMany({}), WishlistCollection.deleteMany({}),
    ]);
    console.log('[seed] cleared existing collections');
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@stayfinder.demo';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'admin1234';
  const admin = await User.create({
    name: 'StayFinder Admin', email: adminEmail, passwordHash: await bcrypt.hash(adminPassword, 10),
    role: 'admin', verified: true, avatar: AVATARS[14],
  });

  const hostSpecs = [
    { key: 'ananya', name: 'Ananya Rao', email: 'ananya@stayfinder.demo', city: 'Candolim, Goa', avatar: AVATARS[0], superhost: true },
    { key: 'vikram', name: 'Vikramjit Singh', email: 'vikram@stayfinder.demo', city: 'Manali, Himachal', avatar: AVATARS[6], superhost: true },
    { key: 'meera', name: 'Meera Nair', email: 'meera@stayfinder.demo', city: 'Fort Kochi, Kerala', avatar: AVATARS[3], superhost: false },
    { key: 'arjun', name: 'Arjun Rathore', email: 'arjun@stayfinder.demo', city: 'Udaipur, Rajasthan', avatar: AVATARS[9], superhost: true },
    { key: 'kavita', name: 'Kavita Deshmukh', email: 'kavita@stayfinder.demo', city: 'Lonavala, Maharashtra', avatar: AVATARS[11], superhost: false },
    { key: 'rohan', name: 'Rohan Mehta', email: 'rohan@stayfinder.demo', city: 'Bandra, Mumbai', avatar: AVATARS[7], superhost: false },
  ];
  const hosts: Record<string, any> = {};
  for (const h of hostSpecs) {
    hosts[h.key] = await User.create({
      name: h.name,
      email: h.email,
      phone: '+91 98201 44120',
      avatar: h.avatar,
      passwordHash: await bcrypt.hash(PASSWORD, 10),
      role: 'host',
      verified: true,
      city: h.city,
      bio: 'Homestay host on StayFinder.',
      languages: ['English', 'Hindi'],
      hostProfile: {
        kycStatus: 'verified',
        kycSubmittedAt: new Date(Date.now() - 90 * 86400000),
        kycReviewedAt: new Date(Date.now() - 89 * 86400000),
        superhost: h.superhost,
        responseRate: 98,
        responseTime: 'within an hour',
        joinedAt: new Date(Date.now() - 400 * 86400000),
        payoutMethod: { type: 'bank', accountHolder: h.name, accountLast4: '4412', ifsc: 'HDFC0000412', verified: false },
        payoutVerified: true,
      },
    });
    await KycSubmission.create({
      userId: hosts[h.key]._id,
      legalName: h.name,
      documentType: 'passport',
      documentNumberMasked: '\u2022\u2022\u2022\u2022\u2022\u20224821',
      documentNumberHash: 'seed',
      documentFront: h.avatar,
      status: 'verified',
      submittedAt: new Date(Date.now() - 90 * 86400000),
      reviewedAt: new Date(Date.now() - 89 * 86400000),
      reviewedBy: admin._id,
    });
  }

  const customerSpecs = [
    { name: 'Aarav Sharma', email: 'aarav@stayfinder.demo', avatar: AVATARS[8], city: 'Bengaluru' },
    { name: 'Diya Menon', email: 'diya@stayfinder.demo', avatar: AVATARS[4], city: 'Chennai' },
    { name: 'Kabir Verma', email: 'kabir@stayfinder.demo', avatar: AVATARS[10], city: 'Delhi' },
    { name: 'Neha Kulkarni', email: 'neha@stayfinder.demo', avatar: AVATARS[12], city: 'Pune' },
    { name: 'Samarth Joshi', email: 'sam@stayfinder.demo', avatar: AVATARS[13], city: 'Hyderabad' },
  ];
  const customers: any[] = [];
  for (const c of customerSpecs) {
    const user = await User.create({
      name: c.name, email: c.email, avatar: c.avatar, city: c.city,
      passwordHash: await bcrypt.hash(PASSWORD, 10), role: 'customer', verified: true,
    });
    customers.push(user);
  }
  const [aarav, diya, kabir, neha, sam] = customers;

  const roomsByProperty = new Map<string, any[]>();
  for (const p of PROP_SEEDS) {
    const property = await Property.create({
      hostId: hosts[p.host]._id,
      title: p.title,
      slug: `${p.title}-${p.city}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      type: p.type,
      description: p.description,
      city: p.city,
      state: p.state,
      address: p.address,
      location: { lat: p.lat, lng: p.lng },
      images: p.images,
      amenities: p.amenities,
      rating: p.rating,
      reviewCount: 0,
      cancellationPolicy: p.policy,
      houseRules: p.rules,
      instantBook: p.instantBook,
      featured: p.featured,
      isPublished: true,
      approvalStatus: 'approved',
    });
    const rooms = [];
    for (const r of p.rooms) {
      rooms.push(
        await Room.create({
          propertyId: property._id,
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
          isActive: true,
        }),
      );
    }
    roomsByProperty.set(p.key, rooms);
    void p;
  }

  // Reviews (also refreshes property ratings)
  let ri = 0;
  for (const p of PROP_SEEDS) {
    const rooms = roomsByProperty.get(p.key)!;
    for (let k = 0; k < 3; k++) {
      const author = customers[(ri + k) % customers.length];
      await Review.create({
        bookingId: new mongoose.Types.ObjectId(),
        propertyId: (await Property.findOne({ title: p.title }))!._id,
        roomId: rooms[0]._id,
        authorId: author._id,
        rating: k === 2 && ri % 3 === 0 ? 4 : 5,
        comment: REVIEW_TEXT[(ri + k) % REVIEW_TEXT.length],
      });
    }
    ri += 1;
  }
  const props = await Property.find({}).lean();
  for (const p of props as any[]) {
    const agg = await Review.aggregate([{ $match: { propertyId: p._id } }, { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
    await Property.updateOne({ _id: p._id }, { $set: { rating: Number((agg[0]?.avg ?? p.rating).toFixed(2)), reviewCount: agg[0]?.count ?? 3 } });
  }

  // Coupons
  const inDays = (n: number) => new Date(Date.now() + n * 86400000);
  await Coupon.create({
    code: 'WELCOME10', title: '10% off your first stay', description: 'New to StayFinder? Save 10% (up to ₹1,500) on your first booking.',
    type: 'percent', value: 10, maxDiscount: 150000, minOrder: 300000, firstBookingOnly: true, expiresAt: inDays(90), active: true,
  });
  await Coupon.create({
    code: 'STAY500', title: 'Flat ₹500 off', description: 'Save ₹500 on any booking worth ₹4,000 or more.',
    type: 'flat', value: 50000, minOrder: 400000, expiresAt: inDays(45), active: true,
  });
  await Coupon.create({
    code: 'MONSOON15', title: '15% off coastal stays', description: 'Goa and Kerala properties, 15% off up to ₹2,500.',
    type: 'percent', value: 15, maxDiscount: 250000, minOrder: 500000, applicableCities: ['Candolim', 'Alleppey', 'Munnar', 'Fort Kochi', 'Varkala'], expiresAt: inDays(120), active: true,
  });
  await Coupon.create({
    code: 'LONGSTAY20', title: '20% off 7+ nights', description: 'Stay a week or longer and save 20%, up to ₹5,000.',
    type: 'percent', value: 20, maxDiscount: 500000, minNights: 7, minOrder: 1200000, expiresAt: inDays(150), active: true,
  });

  // Bookings: live holds, verified requests and 6 months of completed history
  async function makeBooking(opts: {
    propertyKey: string; roomIdx: number; customer: any; checkIn: string; nights: number; guests?: number;
    status?: string; paymentStatus?: string; createdAt?: Date; instantConfirm?: boolean;
  }) {
    const property = (await Property.findOne({ title: PROP_SEEDS.find((p) => p.key === opts.propertyKey)!.title }))!;
    const room = roomsByProperty.get(opts.propertyKey)![opts.roomIdx];
    const host = await User.findById(property.hostId);
    const nightsList = eachNight(opts.checkIn, addDays(opts.checkIn, opts.nights));
    const nightlyRate = room.basePrice;
    const pricing = computeQuote({ nightlyRate, nights: opts.nights, units: 1, cleaningFee: room.cleaningFee });
    await reserve(room, nightsList, 1);
    const createdAt = opts.createdAt ?? new Date();
    const status = opts.status ?? 'hold';
    const paymentStatus = opts.paymentStatus ?? 'unpaid';
    const timeline: any[] = [{ at: createdAt, label: 'Booking requested — room held', actor: 'customer' }];
    if (paymentStatus === 'captured') timeline.push({ at: new Date(createdAt.getTime() + 240000), label: 'Payment captured — verified', actor: 'gateway', note: 'Seed record' });
    if (status === 'confirmed' || status === 'completed') timeline.push({ at: new Date(createdAt.getTime() + 3600000), label: 'Host accepted — booking confirmed', actor: 'host' });
    const booking = await Booking.create({
      code: bookingCode(),
      propertyId: property._id,
      roomId: room._id,
      customerId: opts.customer._id,
      hostId: host!._id,
      checkIn: opts.checkIn,
      checkOut: addDays(opts.checkIn, opts.nights),
      nights: opts.nights,
      guests: opts.guests ?? 2,
      units: 1,
      nightlyRate,
      pricing,
      status,
      paymentStatus,
      holdExpiresAt: status === 'hold' ? new Date(Date.now() + 15 * 60000) : undefined,
      checkInCode: status === 'confirmed' || status === 'completed' ? String(Math.floor(1000 + Math.random() * 9000)) : undefined,
      timeline,
      createdAt,
      updatedAt: createdAt,
    });
    if (paymentStatus === 'captured') {
      await Payment.create({
        bookingId: booking._id,
        customerId: booking.customerId,
        hostId: booking.hostId,
        orderId: `order_seed_${String(booking._id).slice(-8)}`,
        paymentId: `pay_seed_${String(booking._id).slice(-8)}`,
        amount: pricing.total,
        status: 'captured',
        verifiedBy: 'manual',
        commissionAmount: pricing.hostCommission,
        hostPayout: pricing.hostPayout,
      });
    }
    return booking;
  }

  const today = todayISO();
  await makeBooking({ propertyKey: 'p_goa_solitude', roomIdx: 1, customer: aarav, checkIn: addDays(today, 18), nights: 3, status: 'confirmed', paymentStatus: 'captured', createdAt: new Date(Date.now() - 12 * 86400000) });
  await makeBooking({ propertyKey: 'p_manali_mistwood', roomIdx: 0, customer: aarav, checkIn: addDays(today, 40), nights: 2, status: 'hold', paymentStatus: 'unpaid' });
  await makeBooking({ propertyKey: 'p_coorg_cedar', roomIdx: 0, customer: aarav, checkIn: addDays(today, -46), nights: 3, status: 'completed', paymentStatus: 'captured', createdAt: new Date(Date.now() - 60 * 86400000) });
  await makeBooking({ propertyKey: 'p_goa_solitude', roomIdx: 0, customer: diya, checkIn: addDays(today, 9), nights: 4, status: 'payment_verified', paymentStatus: 'captured', createdAt: new Date(Date.now() - 86400000) });
  await makeBooking({ propertyKey: 'p_varkala_azure', roomIdx: 1, customer: kabir, checkIn: addDays(today, 14), nights: 3, status: 'payment_verified', paymentStatus: 'captured', createdAt: new Date(Date.now() - 4 * 3600000) });
  await makeBooking({ propertyKey: 'p_varkala_azure', roomIdx: 0, customer: neha, checkIn: addDays(today, 5), nights: 2, status: 'confirmed', paymentStatus: 'captured', createdAt: new Date(Date.now() - 6 * 86400000) });

  const history: Array<[number, string, number, number, any]> = [
    [0, 'p_goa_solitude', 1, 3, sam], [0, 'p_varkala_azure', 0, 2, diya],
    [1, 'p_goa_solitude', 0, 4, kabir], [1, 'p_goa_solitude', 1, 2, neha],
    [2, 'p_goa_solitude', 0, 5, sam], [2, 'p_varkala_azure', 0, 2, kabir],
    [3, 'p_goa_solitude', 1, 4, diya], [4, 'p_varkala_azure', 1, 3, sam],
    [5, 'p_goa_solitude', 0, 3, kabir],
  ];
  for (let i = 0; i < history.length; i++) {
    const [m, key, roomIdx, nights, cust] = history[i];
    const base = new Date();
    const monthDate = new Date(base.getFullYear(), base.getMonth() - m, 1);
    const checkIn = toISODate(new Date(monthDate.getFullYear(), monthDate.getMonth(), Math.min(26, 3 + ((i * 3) % 20))));
    await makeBooking({
      propertyKey: key, roomIdx, customer: cust, checkIn, nights,
      status: 'completed', paymentStatus: 'captured', createdAt: monthDate,
    });
  }

  // One cancelled booking with a refund to demo the refund states
  const cancelled = await makeBooking({
    propertyKey: 'p_udaipur_noor', roomIdx: 0, customer: aarav, checkIn: addDays(today, -20), nights: 2,
    status: 'cancelled', paymentStatus: 'refunded', createdAt: new Date(Date.now() - 35 * 86400000),
  });
  cancelled.cancellation = {
    at: new Date(Date.now() - 33 * 86400000), by: 'customer', reason: 'Dates changed',
    refundPercent: 100, refundAmount: cancelled.pricing.total, refundStatus: 'processed', refundId: 'rfnd_seed_1',
  };
  cancelled.timeline.push({ at: new Date(Date.now() - 33 * 86400000), label: 'Cancelled by guest', actor: 'customer', note: 'Dates changed' });
  cancelled.timeline.push({ at: new Date(Date.now() - 32 * 86400000), label: 'Refund processed', actor: 'gateway', note: 'Full refund issued to the original payment method' });
  await cancelled.save();

  await WishlistCollection.create({ userId: aarav._id, name: 'Saved', propertyIds: [] });
  const goaProp = (await Property.findOne({ title: 'Casa Solitude' }))!;
  const udaipurProp = (await Property.findOne({ title: 'Haveli Noor' }))!;
  await WishlistCollection.findByIdAndUpdate((await WishlistCollection.findOne({ userId: aarav._id }))!._id, { propertyIds: [goaProp._id, udaipurProp._id] });
  await WishlistCollection.create({ userId: aarav._id, name: 'Winter trip', propertyIds: [(await Property.findOne({ title: 'Mistwood Chalet' }))!._id] });

  const th1 = await Thread.create({ propertyId: goaProp._id, participantIds: [aarav._id, hosts.ananya._id], lastMessageAt: new Date() });
  await Message.create({ threadId: th1._id, senderId: aarav._id, text: 'Hi Ananya! We land at 11 AM on the 4th — is an early check-in possible?' });
  await Message.create({ threadId: th1._id, senderId: hosts.ananya._id, text: 'Hi Aarav! Yes, the Pool Villa Suite should be ready by 12:30. I will have the pool towels out.' });
  const th2 = await Thread.create({ propertyId: goaProp._id, participantIds: [diya._id, hosts.ananya._id], lastMessageAt: new Date(Date.now() - 2 * 3600000) });
  await Message.create({ threadId: th2._id, senderId: diya._id, text: 'Hello! We have requested 4 nights in the Garden Suite. We are celebrating an anniversary — is a quiet room possible?' });
  await Message.create({ threadId: th2._id, senderId: diya._id, text: 'Also, do you arrange airport transfers?' });

  await SupportTicket.create({
    userId: aarav._id,
    subject: 'Refund for cancelled Udaipur stay',
    category: 'refund',
    bookingId: cancelled._id,
    status: 'resolved',
    messages: [
      { sender: 'user', text: 'Hi, I cancelled my Udaipur booking 20 days before check-in. Could you confirm the refund?', at: new Date(Date.now() - 33 * 86400000) },
      { sender: 'support', text: 'Hi Aarav — you cancelled 14+ days out on a Strict policy, so a full refund was due and it has been processed.', at: new Date(Date.now() - 32 * 86400000) },
    ],
  });

  await Payout.create({
    hostId: hosts.ananya._id,
    amount: 1482000,
    status: 'paid',
    periodFrom: new Date(Date.now() - 150 * 86400000),
    periodTo: new Date(Date.now() - 120 * 86400000),
    bookingIds: [],
    reference: 'NEFT/SF88213',
    paidAt: new Date(Date.now() - 119 * 86400000),
  });
  await Payout.create({
    hostId: hosts.ananya._id,
    amount: 2115000,
    status: 'processing',
    periodFrom: new Date(Date.now() - 60 * 86400000),
    periodTo: new Date(Date.now() - 30 * 86400000),
    bookingIds: [],
  });

  await Notification.create({ userId: aarav._id, type: 'booking', title: 'Booking confirmed', body: 'Casa Solitude · 3 nights. Your host Ananya has accepted your booking.', read: false });
  await Notification.create({ userId: aarav._id, type: 'payment', title: 'Complete your payment', body: 'Your hold on Mistwood Chalet expires soon. Pay to keep the room.', read: false });
  await Notification.create({ userId: hosts.ananya._id, type: 'booking', title: 'New booking request', body: 'Diya Menon wants 4 nights at Casa Solitude. Payment verified.', read: false });
  await Notification.create({ userId: hosts.ananya._id, type: 'booking', title: 'New booking request', body: 'Kabir Verma wants 3 nights at Azure Cliff Villa. Payment verified.', read: false });

  console.log('[seed] admin:', adminEmail, '/', adminPassword);
  console.log('[seed] hosts:', hostSpecs.map((h) => `${h.email} / ${PASSWORD}`).join(', '));
  console.log('[seed] guests:', customerSpecs.map((c) => c.email).join(', '));
  console.log('[seed] properties:', PROP_SEEDS.length, '· bookings:', await Booking.countDocuments({}));
  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error('[seed] failed', err);
  await disconnectDatabase();
  process.exit(1);
});