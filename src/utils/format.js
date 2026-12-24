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

export const APP_THEMES = [
  {
    id: 'khmer_royal',
    name: 'រចនាបទខ្មែរ (មាសអង្គរ & ហូល)',
    subtitle: 'ប្រណីតភាពបែបប្រពៃណីខ្មែរ ក្រហមហូល & មាសអង្គរ',
    isKhmerStyle: true,
    swatches: ['#8E1924', '#D4AF37', '#FBF8F1'],
    cssVars: {
      '--brand-primary': '#8E1924',
      '--brand-hover': '#6D121B',
      '--brand-soft': '#FDF6E9',
      '--brand-soft-border': '#E4C580',
      '--brand-page-bg': '#FBF8F1',
      '--brand-seller-header': '#2B0B10',
      '--brand-store-header': 'linear-gradient(90deg, #4A0D12 0%, #7C151E 55%, #5C0F14 100%)',
      '--brand-hero': 'linear-gradient(135deg, #450A0F 0%, #7C151E 58%, #9A6B16 100%)',
      '--brand-strip': 'linear-gradient(90deg, #5C0F14 0%, #D4AF37 30%, #FDE68A 50%, #D4AF37 70%, #5C0F14 100%)',
    },
  },
  {
    id: 'sunset_orange',
    name: 'ទឹកក្រូចភ្លឺថ្លា (លំនាំដើម)',
    subtitle: 'រស់រវើក ទាន់សម័យ សម្រាប់ហាងទូទៅ',
    isKhmerStyle: false,
    swatches: ['#FF5000', '#EA580C', '#F6F4F0'],
    cssVars: {
      '--brand-primary': '#FF5000',
      '--brand-hover': '#EA580C',
      '--brand-soft': '#FFF7ED',
      '--brand-soft-border': '#FED7AA',
      '--brand-page-bg': '#F6F4F0',
      '--brand-seller-header': '#1C1917',
      '--brand-store-header': 'linear-gradient(90deg, #FF5000 0%, #FF6000 50%, #EA580C 100%)',
      '--brand-hero': 'linear-gradient(135deg, #FF5000 0%, #EA580C 55%, #9A3412 100%)',
      '--brand-strip': 'repeating-linear-gradient(45deg, #FF5000 0px, #FF5000 10px, #D99B26 10px, #D99B26 20px, #B91C1C 20px, #B91C1C 30px)',
    },
  },
  {
    id: 'emerald_jade',
    name: 'បៃតងត្បូងមរកត (Emerald)',
    subtitle: 'ស្រស់ស្រាយ ធម្មជាតិ ស័ក្តិសមគ្រឿងសម្អាង & អាហារ',
    isKhmerStyle: false,
    swatches: ['#059669', '#0D9488', '#F2F7F4'],
    cssVars: {
      '--brand-primary': '#059669',
      '--brand-hover': '#047857',
      '--brand-soft': '#ECFDF5',
      '--brand-soft-border': '#A7F3D0',
      '--brand-page-bg': '#F2F7F4',
      '--brand-seller-header': '#062C22',
      '--brand-store-header': 'linear-gradient(90deg, #065F46 0%, #059669 50%, #0D9488 100%)',
      '--brand-hero': 'linear-gradient(135deg, #064E3B 0%, #059669 55%, #0F766E 100%)',
      '--brand-strip': 'repeating-linear-gradient(45deg, #059669 0px, #059669 12px, #34D399 12px, #34D399 22px, #065F46 22px, #065F46 34px)',
    },
  },
  {
    id: 'rose_blossom',
    name: 'ផ្កាឈូកសូត្រ (Sakura)',
    subtitle: 'ទន់ភ្លន់ ស្រស់ស្អាត សម្រាប់ហាងសម្ផស្ស & សម្លៀកបំពាក់',
    isKhmerStyle: false,
    swatches: ['#DB2777', '#F43F5E', '#FDF6F9'],
    cssVars: {
      '--brand-primary': '#DB2777',
      '--brand-hover': '#BE185D',
      '--brand-soft': '#FDF2F8',
      '--brand-soft-border': '#FBCFE8',
      '--brand-page-bg': '#FDF6F9',
      '--brand-seller-header': '#3B0A24',
      '--brand-store-header': 'linear-gradient(90deg, #9D174D 0%, #DB2777 50%, #E11D48 100%)',
      '--brand-hero': 'linear-gradient(135deg, #831843 0%, #DB2777 55%, #F43F5E 100%)',
      '--brand-strip': 'repeating-linear-gradient(45deg, #DB2777 0px, #DB2777 12px, #F9A8D4 12px, #F9A8D4 22px, #9D174D 22px, #9D174D 34px)',
    },
  },
  {
    id: 'ocean_indigo',
    name: 'ខៀវសមុទ្រជ្រៅ (Sapphire)',
    subtitle: 'ទំនើប ស្អាត ជឿជាក់ សម្រាប់អេឡិចត្រូនិច & ទំនិញនាំចូល',
    isKhmerStyle: false,
    swatches: ['#2563EB', '#0284C7', '#F3F6FB'],
    cssVars: {
      '--brand-primary': '#2563EB',
      '--brand-hover': '#1D4ED8',
      '--brand-soft': '#EFF6FF',
      '--brand-soft-border': '#BFDBFE',
      '--brand-page-bg': '#F3F6FB',
      '--brand-seller-header': '#0F172A',
      '--brand-store-header': 'linear-gradient(90deg, #1E3A8A 0%, #2563EB 50%, #0284C7 100%)',
      '--brand-hero': 'linear-gradient(135deg, #172554 0%, #2563EB 55%, #0284C7 100%)',
      '--brand-strip': 'repeating-linear-gradient(45deg, #2563EB 0px, #2563EB 12px, #38BDF8 12px, #38BDF8 22px, #1E3A8A 22px, #1E3A8A 34px)',
    },
  },
  {
    id: 'obsidian_gold',
    name: 'ខ្មៅមាសប្រណីត (Luxury Noir)',
    subtitle: 'កម្រិត VIP ខ្មៅរលោងលាយមាសប្រណីត',
    isKhmerStyle: false,
    swatches: ['#18181B', '#D97706', '#F5F5F4'],
    cssVars: {
      '--brand-primary': '#B45309',
      '--brand-hover': '#92400E',
      '--brand-soft': '#FEF3C7',
      '--brand-soft-border': '#FCD34D',
      '--brand-page-bg': '#F5F5F4',
      '--brand-seller-header': '#09090B',
      '--brand-store-header': 'linear-gradient(90deg, #09090B 0%, #27272A 55%, #92400E 100%)',
      '--brand-hero': 'linear-gradient(135deg, #09090B 0%, #18181B 55%, #92400E 100%)',
      '--brand-strip': 'repeating-linear-gradient(45deg, #18181B 0px, #18181B 12px, #D97706 12px, #D97706 22px, #3F3F46 22px, #3F3F46 34px)',
    },
  },
];

export function getAppTheme(themeId) {
  return APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[1];
}

export const APP_LOGOS = [
  {
    id: 'app_official',
    name: 'ហាងខ្មែរ (ឡូហ្គូផ្លូវការ)',
    subtitle: 'ឡូហ្គូដើមផ្លូវការរបស់កម្មវិធី',
    src: '/app-logo.png',
    isKhmerStyle: true,
  },
  {
    id: 'logo_1',
    name: '១. អង្គររាជ្យ & កាបូបហូល',
    subtitle: 'ប្រាសាទអង្គរ & ក្បាច់មាសប្រពៃណីខ្មែរ',
    src: '/logos/logo-1.jpg',
    isKhmerStyle: true,
  },
  {
    id: 'logo_2',
    name: '២. ផ្ការំដួល & កាបូបទិញ',
    subtitle: 'ផ្ការំដួលមាសលើកាបូបទឹកក្រូចស្រស់ស្អាត',
    src: '/logos/logo-2.svg',
    isKhmerStyle: true,
  },
  {
    id: 'logo_3',
    name: '៣. ក្បាច់ខ្មែរពេជ្រមាស',
    subtitle: 'រចនាក្បាច់ភ្លើងខ្មែរមាស និងក្រហមក្រម៉ៅ',
    src: '/logos/logo-3.jpg',
    isKhmerStyle: true,
  },
  {
    id: 'logo_4',
    name: '៤. ទាន់សម័យ ទឹកក្រូចភ្លឺ',
    subtitle: 'ស្អាតទាន់សម័យ ដូចអេបលក់ទំនិញអន្តរជាតិ',
    src: '/logos/logo-4.svg',
    isKhmerStyle: false,
  },
  {
    id: 'logo_5',
    name: '៥. បៃតងមរកត & ផ្កាឈូកមាស',
    subtitle: 'ប្រណីតបែបធម្មជាតិ ស័ក្តិសមគ្រឿងសម្អាង',
    src: '/logos/logo-5.jpg',
    isKhmerStyle: false,
  },
  {
    id: 'logo_6',
    name: '៦. ខ្មៅមាសអភិជន VIP',
    subtitle: 'ខ្មៅរលោងលាយមាស កំពូលប្រណីត',
    src: '/logos/logo-6.svg',
    isKhmerStyle: false,
  },
];

export function getAppLogo(logoPresetId) {
  return APP_LOGOS.find((l) => l.id === logoPresetId) || null;
}

export const INVOICE_STYLES = [
  {
    id: 'modern_classic',
    name: '១. ទម្រង់ស្តង់ដារ (ទាន់សម័យ)',
    subtitle: 'ស្អាត ច្បាស់ ទាន់សម័យ ស៊ីនឹងពណ៌អេប',
    previewColors: ['#FF5000', '#F5F5F4', '#FFFFFF'],
    isKhmerStyle: false,
  },
  {
    id: 'khmer_heritage',
    name: '២. រចនាបទខ្មែរ (មាស & ហូល)',
    subtitle: 'ក្បាលវិក្កយបត្រក្រហមហូល លាយស៊ុមមាសអង្គរ',
    previewColors: ['#7C151E', '#D4AF37', '#FDF6E9'],
    isKhmerStyle: true,
  },
  {
    id: 'thermal_pos',
    name: '៣. កន្ទុយបុងតូច (Receipt / POS)',
    subtitle: 'ទម្រង់បុងតូចរួម ងាយស្រួលថតផ្ញើ និងបោះពុម្ព',
    previewColors: ['#1C1917', '#E7E5E4', '#FFFFFF'],
    isKhmerStyle: false,
  },
  {
    id: 'minimal_bw',
    name: '៤. សាមញ្ញស-ខ្មៅ (សន្សំទឹកថ្នាំ)',
    subtitle: 'បន្ទាត់ច្បាស់ គ្មានផ្ទៃពណ៌ក្រាស់ សម្រាប់ព្រីនស-ខ្មៅ',
    previewColors: ['#18181B', '#FFFFFF', '#E4E4E7'],
    isKhmerStyle: false,
  },
  {
    id: 'luxury_vip',
    name: '៥. ខ្មៅមាសប្រណីត (VIP Luxury)',
    subtitle: 'ក្បាលខ្មៅរលោងលាយមាស កម្រិតហាងប្រេន VIP',
    previewColors: ['#18181B', '#F59E0B', '#FEF3C7'],
    isKhmerStyle: false,
  },
  {
    id: 'soft_boutique',
    name: '៦. បែបហាងសម្ផស្ស (Soft Boutique)',
    subtitle: 'ផ្ទៃទន់ភ្លន់ ប្រអប់មូលស្អាត ស័ក្តិសមគ្រឿងសម្អាង',
    previewColors: ['#FDF6E9', '#E4C580', '#FFFFFF'],
    isKhmerStyle: false,
  },
];

export function getInvoiceStyle(styleId) {
  return INVOICE_STYLES.find((s) => s.id === styleId) || INVOICE_STYLES[0];
}
