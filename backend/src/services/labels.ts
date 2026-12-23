export function monthLabel(ym: string): string {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`;
}

export const FAQS = [
  {
    id: 'f1',
    category: 'Bookings',
    question: 'When is my booking confirmed?',
    answer:
      'A booking is confirmed only after (1) your payment has been captured and verified by the payment gateway and (2) the host accepts the request — or instantly, for Instant Book listings. Until then it shows as a hold or as "payment verified".',
  },
  {
    id: 'f2',
    category: 'Payments',
    question: 'Which payment methods are accepted?',
    answer: 'Payments are processed by Authorize.Net. StayFinder never stores your card details.',
  },
  {
    id: 'f3',
    category: 'Payments',
    question: 'I paid but my booking still says pending. Why?',
    answer:
      'Payment confirmation depends on the gateway webhook reaching us. If a payment is deducted but not reflected within 10 minutes, do not pay again — raise a ticket with your booking code and we will reconcile it.',
  },
  {
    id: 'f4',
    category: 'Cancellations',
    question: 'How do refunds work?',
    answer:
      'Refunds depend on the listing policy: Flexible (full refund up to 24h before check-in), Moderate (full up to 5 days, 50% up to 24h) and Strict (full up to 14 days, 50% up to 7 days). Approved refunds are sent to the original payment method and take 5–7 business days.',
  },
  {
    id: 'f5',
    category: 'Hosting',
    question: 'Why do I need to verify my identity?',
    answer: 'KYC protects guests and hosts. Unverified hosts cannot publish listings or receive payouts.',
  },
  {
    id: 'f6',
    category: 'Hosting',
    question: 'What commission does StayFinder charge?',
    answer: 'Hosts pay a 15% commission on the room tariff and cleaning fee. Guests pay a 5% service fee plus GST.',
  },
  {
    id: 'f7',
    category: 'Account',
    question: 'How do I switch between guest and host mode?',
    answer: 'Open Profile and tap "Switch to hosting". If you have not hosted before, you will be guided through a short registration and identity verification.',
  },
];