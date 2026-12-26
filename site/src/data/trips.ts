import type { Trip } from '@/lib/types';

// PLACEHOLDER trips. Every title, price and partner rate here is dummy,
// to be replaced with the team's real base trips and real partner prices.
// Amounts are rupees per person, door to door.

/** amount plus what partners pay us on it; pct must stay between 5 and 10. */
const cost = (amount: number, pct: number) => ({
  amount,
  partnerEarning: Math.round((amount * pct) / 100),
});

export const trips: Trip[] = [
  // Solo
  {
    id: 'solo-rishikesh',
    type: 'solo',
    title: 'Rishikesh backpacking',
    days: 4,
    blurb: 'Riverside hostel, a rafting day and the evening aarti.',
    lines: [
      { label: 'Stay', ...cost(2400, 8) },
      { label: 'Food', ...cost(1600, 5) },
      { label: 'Activities', ...cost(2700, 10) },
    ],
    travel: {
      delhi: { ...cost(1800, 5), mode: 'Cab' },
      chandigarh: { ...cost(2200, 5), mode: 'Cab' },
      mumbai: { ...cost(9500, 5), mode: 'Flight' },
      bengaluru: { ...cost(11000, 5), mode: 'Flight' },
      jaipur: { ...cost(1400, 5), mode: 'Train' },
    },
  },
  {
    id: 'solo-kasol',
    type: 'solo',
    title: 'Kasol and Kheerganga trek',
    days: 5,
    blurb: 'Parvati valley cafes, then a night camp at the hot spring.',
    lines: [
      { label: 'Stay', ...cost(3500, 8) },
      { label: 'Food', ...cost(2500, 5) },
      { label: 'Activities', ...cost(2000, 10) },
    ],
    travel: {
      delhi: { ...cost(3200, 5), mode: 'Cab' },
      chandigarh: { ...cost(2400, 5), mode: 'Cab' },
      mumbai: { ...cost(10500, 5), mode: 'Flight' },
      bengaluru: { ...cost(12000, 5), mode: 'Flight' },
      jaipur: { ...cost(2600, 5), mode: 'Train' },
    },
  },
  {
    id: 'solo-spiti',
    type: 'solo',
    title: 'Spiti road trip',
    days: 7,
    blurb: 'Kaza, Key monastery and Chandratal by road, homestays all the way.',
    lines: [
      { label: 'Stay', ...cost(8400, 10) },
      { label: 'Food', ...cost(4200, 5) },
      { label: 'Activities', ...cost(4900, 7) },
    ],
    travel: {
      delhi: { ...cost(7000, 5), mode: 'Cab' },
      chandigarh: { ...cost(5200, 5), mode: 'Cab' },
      mumbai: { ...cost(14500, 5), mode: 'Flight' },
      bengaluru: { ...cost(16000, 5), mode: 'Flight' },
      jaipur: { ...cost(9000, 5), mode: 'Cab' },
    },
  },
  {
    id: 'solo-ladakh',
    type: 'solo',
    title: 'Leh and Ladakh circuit',
    days: 9,
    blurb: 'Nubra, Pangong and Khardung La with a good hotel in Leh.',
    lines: [
      { label: 'Stay', ...cost(18000, 10) },
      { label: 'Food', ...cost(7200, 6) },
      { label: 'Activities', ...cost(9000, 8) },
    ],
    travel: {
      delhi: { ...cost(12000, 5), mode: 'Flight' },
      chandigarh: { ...cost(11000, 5), mode: 'Flight' },
      mumbai: { ...cost(16000, 5), mode: 'Flight' },
      bengaluru: { ...cost(18500, 5), mode: 'Flight' },
      jaipur: { ...cost(14000, 5), mode: 'Flight' },
    },
  },

  // Couple
  {
    id: 'couple-udaipur',
    type: 'couple',
    title: 'Udaipur lakeside',
    days: 3,
    blurb: 'A haveli room on Lake Pichola, boat ride and a rooftop dinner.',
    lines: [
      { label: 'Stay', ...cost(13500, 9) },
      { label: 'Food', ...cost(4500, 6) },
      { label: 'Activities', ...cost(4000, 8) },
    ],
    travel: {
      delhi: { ...cost(6000, 5), mode: 'Cab' },
      chandigarh: { ...cost(8500, 5), mode: 'Flight' },
      mumbai: { ...cost(7000, 5), mode: 'Flight' },
      bengaluru: { ...cost(9500, 5), mode: 'Flight' },
      jaipur: { ...cost(3500, 5), mode: 'Cab' },
    },
  },
  {
    id: 'couple-manali',
    type: 'couple',
    title: 'Manali snow cottage',
    days: 5,
    blurb: 'A wooden cottage above Old Manali, Solang and a day at Sissu.',
    lines: [
      { label: 'Stay', ...cost(12500, 9) },
      { label: 'Food', ...cost(5000, 6) },
      { label: 'Activities', ...cost(4500, 8) },
    ],
    travel: {
      delhi: { ...cost(5500, 5), mode: 'Cab' },
      chandigarh: { ...cost(3800, 5), mode: 'Cab' },
      mumbai: { ...cost(13000, 5), mode: 'Flight' },
      bengaluru: { ...cost(15000, 5), mode: 'Flight' },
      jaipur: { ...cost(7500, 5), mode: 'Cab' },
    },
  },
  {
    id: 'couple-coorg',
    type: 'couple',
    title: 'Coorg coffee estate stay',
    days: 4,
    blurb: 'An estate bungalow, a plantation walk and Abbey Falls.',
    lines: [
      { label: 'Stay', ...cost(11200, 9) },
      { label: 'Food', ...cost(4000, 6) },
      { label: 'Activities', ...cost(2800, 8) },
    ],
    travel: {
      delhi: { ...cost(12000, 5), mode: 'Flight' },
      chandigarh: { ...cost(13500, 5), mode: 'Flight' },
      mumbai: { ...cost(7500, 5), mode: 'Flight' },
      bengaluru: { ...cost(3500, 5), mode: 'Cab' },
      jaipur: { ...cost(12500, 5), mode: 'Flight' },
    },
  },
  {
    id: 'couple-andaman',
    type: 'couple',
    title: 'Andaman island hop',
    days: 6,
    blurb: 'Havelock and Neil by ferry, a beach resort and one scuba dive.',
    lines: [
      { label: 'Stay', ...cost(24000, 10) },
      { label: 'Food', ...cost(7000, 6) },
      { label: 'Activities', ...cost(10000, 8) },
    ],
    travel: {
      delhi: { ...cost(21000, 5), mode: 'Flight' },
      chandigarh: { ...cost(24000, 5), mode: 'Flight' },
      mumbai: { ...cost(19000, 5), mode: 'Flight' },
      bengaluru: { ...cost(14000, 5), mode: 'Flight' },
      jaipur: { ...cost(23000, 5), mode: 'Flight' },
    },
  },

  // Corporate (per head)
  {
    id: 'corporate-corbett',
    type: 'corporate',
    title: 'Jim Corbett offsite',
    days: 2,
    blurb: 'A riverside resort with a meeting hall and a morning jeep safari.',
    lines: [
      { label: 'Stay', ...cost(6500, 10) },
      { label: 'Food', ...cost(3000, 7) },
      { label: 'Activities', ...cost(2000, 8) },
    ],
    travel: {
      delhi: { ...cost(2500, 5), mode: 'Cab' },
      chandigarh: { ...cost(3500, 5), mode: 'Cab' },
      mumbai: { ...cost(10500, 5), mode: 'Flight' },
      bengaluru: { ...cost(12500, 5), mode: 'Flight' },
      jaipur: { ...cost(4500, 5), mode: 'Cab' },
    },
  },
  {
    id: 'corporate-lonavala',
    type: 'corporate',
    title: 'Lonavala strategy weekend',
    days: 2,
    blurb: 'A hill villa block, a workshop room and one valley walk.',
    lines: [
      { label: 'Stay', ...cost(7000, 10) },
      { label: 'Food', ...cost(2800, 7) },
      { label: 'Activities', ...cost(1200, 8) },
    ],
    travel: {
      delhi: { ...cost(8000, 5), mode: 'Flight' },
      chandigarh: { ...cost(9500, 5), mode: 'Flight' },
      mumbai: { ...cost(1500, 5), mode: 'Cab' },
      bengaluru: { ...cost(6500, 5), mode: 'Flight' },
      jaipur: { ...cost(8500, 5), mode: 'Flight' },
    },
  },
  {
    id: 'corporate-jaisalmer',
    type: 'corporate',
    title: 'Jaisalmer desert camp offsite',
    days: 3,
    blurb: 'Tents in the Sam dunes, a fort walk and a team dinner under the stars.',
    lines: [
      { label: 'Stay', ...cost(9000, 10) },
      { label: 'Food', ...cost(3600, 7) },
      { label: 'Activities', ...cost(3400, 8) },
    ],
    travel: {
      delhi: { ...cost(7500, 5), mode: 'Flight' },
      chandigarh: { ...cost(9000, 5), mode: 'Flight' },
      mumbai: { ...cost(9500, 5), mode: 'Flight' },
      bengaluru: { ...cost(11500, 5), mode: 'Flight' },
      jaipur: { ...cost(4200, 5), mode: 'Cab' },
    },
  },
  {
    id: 'corporate-goa',
    type: 'corporate',
    title: 'Goa team retreat',
    days: 3,
    blurb: 'A beach resort in South Goa with a conference room and a sunset cruise.',
    lines: [
      { label: 'Stay', ...cost(10500, 10) },
      { label: 'Food', ...cost(4000, 7) },
      { label: 'Activities', ...cost(3000, 8) },
    ],
    travel: {
      delhi: { ...cost(8500, 5), mode: 'Flight' },
      chandigarh: { ...cost(9500, 5), mode: 'Flight' },
      mumbai: { ...cost(5500, 5), mode: 'Flight' },
      bengaluru: { ...cost(5000, 5), mode: 'Flight' },
      jaipur: { ...cost(9000, 5), mode: 'Flight' },
    },
  },
];
