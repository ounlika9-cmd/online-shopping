export const EXCHANGE_RATE = 4000;

export function formatUSD(amount) {
  return `$${Number(amount || 0).toFixed(2)}`;
}

export function formatKHR(usdAmount) {
  const khr = Math.round(Number(usdAmount || 0) * EXCHANGE_RATE);
  return `${khr.toLocaleString('en-US')} ៛`;
}

export function formatKhmerDate(isoString) {
  if (!isoString) return '';
  const d = new Date(isoString);
  return d.toLocaleString('km-KH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ORDER_STATUS_META = {
  pending: {
    label: 'រង់ចាំបញ្ជាក់',
    color: 'bg-amber-100 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  preparing: {
    label: 'កំពុងរៀបចំឥវ៉ាន់',
    color: 'bg-blue-100 text-blue-800 border-blue-200',
    dot: 'bg-blue-500',
  },
  shipping: {
    label: 'កំពុងដឹកជញ្ជូន',
    color: 'bg-orange-100 text-orange-800 border-orange-200',
    dot: 'bg-orange-500',
  },
  delivered: {
    label: 'បានដឹកជញ្ជូនជោគជ័យ',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
  },
  cancelled: {
    label: 'បានបោះបង់',
    color: 'bg-rose-100 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
  },
};

export const PAYMENT_STATUS_META = {
  unpaid: {
    label: 'មិនទាន់ផ្ញើវិក្កយបត្របង់ប្រាក់',
    color: 'bg-stone-100 text-stone-600 border-stone-200',
  },
  awaiting_payment: {
    label: 'រង់ចាំអតិថិជនបាញ់ប្រាក់',
    color: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  proof_submitted: {
    label: 'អតិថិជនបានផ្ញើស្លីបបាញ់ប្រាក់',
    color: 'bg-blue-100 text-blue-800 border-blue-200',
  },
  paid: {
    label: 'បានទទួលប្រាក់រួចរាល់ ✓',
    color: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
};

export function buildInvoiceShareText(order, bankInfo, origin = '') {
  if (!order) return '';
  const itemsLines = (order.items || [])
    .map(
      (i, idx) =>
        `${idx + 1}. ${i.title} (${i.variant}) x${i.quantity} = ${formatUSD(i.lineTotal)}`
    )
    .join('\n');
  const shopSlug = order.shopSnapshot?.slug;
  const link = origin
    ? shopSlug
      ? `${origin}/shop/${encodeURIComponent(shopSlug)}?invoice=${encodeURIComponent(order.invoiceNumber)}`
      : `${origin}/?invoice=${encodeURIComponent(order.invoiceNumber)}`
    : '';
  return [
    `🧾 វិក្កយបត្រ: ${order.invoiceNumber}`,
    `👤 អតិថិជន: ${order.customer?.name} (${order.customer?.phone})`,
    `🚚 ដឹកជញ្ជូន: ${order.delivery?.methodName} (${order.deliveryFee === 0 ? 'ឥតគិតថ្លៃ' : formatUSD(order.deliveryFee)})`,
    ``,
    `📦 មុខទំនិញ:`,
    itemsLines,
    ``,
    `💰 សរុបត្រូវបង់: ${formatUSD(order.grandTotal)} (${formatKHR(order.grandTotal)})`,
    bankInfo
      ? `\n🏦 ព័ត៌មានកុងធនាគារសម្រាប់បាញ់ប្រាក់:\n- ធនាគារ: ${bankInfo.bankName}\n- ឈ្មោះគណនី: ${bankInfo.accountName}\n- លេខគណនី: ${bankInfo.accountNumber}`
      : '',
    link ? `\n🔗 មើលវិក្កយបត្រ & QR: ${link}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export const CAMBODIA_PROVINCES = [
  'ភ្នំពេញ',
  'សៀមរាប',
  'បាត់ដំបង',
  'កំពត',
  'ព្រះសីហនុ',
  'កណ្តាល',
  'កំពង់ចាម',
  'តាកែវ',
  'បន្ទាយមានជ័យ',
  'កំពង់ធំ',
  'កំពង់ស្ពឺ',
  'ព្រៃវែង',
  'ស្វាយរៀង',
  'ពោធិ៍សាត់',
  'ក្រចេះ',
  'កែប',
];

let sharedAudioCtx = null;

export function playOrderBell() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume();
    }

    const now = sharedAudioCtx.currentTime;
    // Play a pleasant two-tone store bell chime (ding-dong!)
    const notes = [
      { freq: 1046.5, start: 0, duration: 0.45 }, // C6
      { freq: 1318.5, start: 0.16, duration: 0.65 }, // E6
      { freq: 1567.98, start: 0.34, duration: 0.8 }, // G6
    ];

    for (const note of notes) {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.28, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.duration);

      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.05);
    }
    return true;
  } catch {
    return false;
  }
}

export const DEFAULT_DELIVERY_CONFIG = {
  freeShippingMin: 35,
  methods: [
    {
      id: 'phnom_penh_express',
      name: 'ដឹកជញ្ជូនរហ័សក្នុងក្រុង (Grab / Nham24)',
      carrier: 'Grab / Nham24 Express',
      fee: 1.5,
      estimatedTime: '១ - ២ ម៉ោង (ក្នុងក្រុងភ្នំពេញ)',
      enabled: true,
    },
    {
      id: 'province_courier',
      name: 'ដឹកជញ្ជូនតាមខេត្ត (វីរៈប៊ុនថាំ / J&T)',
      carrier: 'Virak Buntham / J&T Express',
      fee: 2.5,
      estimatedTime: '១ - ២ ថ្ងៃ (២៥ ខេត្ត-ក្រុង)',
      enabled: true,
    },
    {
      id: 'self_pickup',
      name: 'មកទទួលដោយខ្លួនឯងនៅហាង',
      carrier: 'ទទួលផ្ទាល់នៅទីតាំងហាង',
      fee: 0,
      estimatedTime: 'ត្រៀមរួចរាល់ក្នុង ៣០ នាទី',
      enabled: true,
    },
  ],
};
