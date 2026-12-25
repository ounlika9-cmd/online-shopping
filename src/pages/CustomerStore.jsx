import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Store,
  Sparkles,
  Crown,
  Shirt,
  Headphones,
  Heart,
  Home,
  Coffee,
  Star,
  Plus,
  Minus,
  Trash2,
  X,
  Truck,
  CheckCircle2,
  ShieldCheck,
  ClipboardList,
  MapPin,
  CreditCard,
  PackageCheck,
  Landmark,
  ImagePlus,
  Send,
  Lock,
  Package,
  User,
  Tag,
  MessageCircle,
} from 'lucide-react';
import { KhmerLogo } from '../components/KhmerLogo';
import { InvoiceView } from '../components/InvoiceView';
import { OrderChatBox } from '../components/OrderChatBox';
import {
  CAMBODIA_PROVINCES,
  DEFAULT_DELIVERY_CONFIG,
  EXCHANGE_RATE,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  formatKHR,
  formatKhmerDate,
  formatUSD,
  getAppLogo,
  getAppTheme,
} from '../utils/format';
import {
  compressImageToDataUrl,
  decryptJson,
  encryptJson,
  exportAesKeyB64Url,
  generateAesKey,
  importAesKeyB64Url,
  wrapOrderKeyForSeller,
} from '../utils/crypto';

const ICON_MAP = {
  Sparkles,
  Crown,
  Shirt,
  Headphones,
  Heart,
  Home,
  Coffee,
};

function parseHashKeys(shopSlug = '') {
  const raw = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(raw);
  let catalogKeyB64Url = params.get('k') || '';
  const orderKeyB64Url = params.get('ok') || '';
  const storageKey = shopSlug ? `pkk_e2ee_buyer_shop_key_${shopSlug}` : '';

  if (catalogKeyB64Url && storageKey) {
    try {
      localStorage.setItem(storageKey, catalogKeyB64Url);
    } catch {
      // ignore
    }
  } else if (!catalogKeyB64Url && storageKey) {
    try {
      const saved = localStorage.getItem(storageKey) || '';
      if (saved) {
        catalogKeyB64Url = saved;
        const nextHash = new URLSearchParams(raw);
        nextHash.set('k', saved);
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}#${nextHash.toString()}`
        );
      }
    } catch {
      // ignore
    }
  }

  return {
    catalogKeyB64Url,
    orderKeyB64Url,
  };
}

function getBuyerStockStatus(stock) {
  const qty = Number(stock || 0);
  if (qty <= 0) {
    return {
      label: 'អស់ស្តុក',
      cls: 'text-rose-700 bg-rose-50 border-rose-200',
      dot: 'bg-rose-500',
    };
  }
  if (qty <= 10) {
    return {
      label: 'ជិតអស់ស្តុក',
      cls: 'text-amber-700 bg-amber-50 border-amber-200',
      dot: 'bg-amber-500',
    };
  }
  return {
    label: 'មានស្តុក',
    cls: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    dot: 'bg-emerald-500',
  };
}

function getDiscountedPrice(amount, discountPercent) {
  const base = Number(amount || 0);
  const pct = Math.min(95, Math.max(0, Number(discountPercent || 0)));
  if (pct <= 0) return base;
  return Number((base * (1 - pct / 100)).toFixed(2));
}

function getBuyUnitOptions(product) {
  if (!product) return [];
  const pct = Math.min(95, Math.max(0, Number(product.discountPercent || 0)));
  const basePrice = Number(product.price || 0);
  const dozenSize =
    product.stockUnit === 'dozen' && Number(product.unitsPerPack) > 1
      ? Number(product.unitsPerPack)
      : 12;
  const caseSize =
    product.stockUnit === 'case' && Number(product.unitsPerPack) > 1
      ? Number(product.unitsPerPack)
      : 24;
  const customDozen = Number(product.dozenPrice) > 0 ? Number(product.dozenPrice) : null;
  const customCase = Number(product.casePrice) > 0 ? Number(product.casePrice) : null;
  const rawDozen = customDozen ?? Number((basePrice * dozenSize).toFixed(2));
  const rawCase = customCase ?? Number((basePrice * caseSize).toFixed(2));

  return [
    {
      key: 'piece',
      label: 'រាយ',
      subLabel: '១ រាយ',
      multiplier: 1,
      originalUnitPrice: basePrice,
      unitPrice: getDiscountedPrice(basePrice, pct),
      discountPercent: pct,
      isCustomPrice: false,
    },
    {
      key: 'dozen',
      label: 'ឡូ',
      subLabel: `${dozenSize} រាយ`,
      multiplier: dozenSize,
      originalUnitPrice: rawDozen,
      unitPrice: getDiscountedPrice(rawDozen, pct),
      discountPercent: pct,
      isCustomPrice: customDozen !== null,
    },
    {
      key: 'case',
      label: 'កេស',
      subLabel: `${caseSize} រាយ`,
      multiplier: caseSize,
      originalUnitPrice: rawCase,
      unitPrice: getDiscountedPrice(rawCase, pct),
      discountPercent: pct,
      isCustomPrice: customCase !== null,
    },
  ];
}

const BULK_QTY_PRESETS = [1, 2, 3, 5, 10, 12, 15, 20, 24, 30, 50, 100];

function getCartItemKey(item) {
  return `${item.productId}::${item.variant}`;
}

function inferCartUnitKey(item, unitOpts = []) {
  if (item.unitKey) return item.unitKey;
  const mult = Number(item.unitMultiplier || 1);
  if (mult > 1) {
    const byMult = unitOpts.find((o) => o.multiplier === mult);
    if (byMult) return byMult.key;
  }
  const v = String(item.variant || '');
  if (v.startsWith('កេស')) return 'case';
  if (v.startsWith('ឡូ')) return 'dozen';
  return 'piece';
}

function BulkQtyControl({ quantity, onChange, unitLabel = '', compact = false }) {
  const [draft, setDraft] = useState(String(quantity));

  useEffect(() => {
    setDraft(String(quantity));
  }, [quantity]);

  const handleInputChange = (e) => {
    const raw = e.target.value;
    setDraft(raw);
    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      onChange(parsed);
    }
  };

  const handleInputBlur = () => {
    const parsed = parseInt(draft, 10);
    const valid = !Number.isNaN(parsed) && parsed >= 1 ? parsed : quantity || 1;
    setDraft(String(valid));
    if (valid !== quantity) onChange(valid);
  };

  const presetOptions = BULK_QTY_PRESETS.includes(quantity)
    ? BULK_QTY_PRESETS
    : [...BULK_QTY_PRESETS, quantity].sort((a, b) => a - b);

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <select
        aria-label="ជ្រើសចំនួន"
        value={quantity}
        onChange={(e) => {
          const val = parseInt(e.target.value, 10);
          if (!Number.isNaN(val) && val >= 1) onChange(val);
        }}
        className={
          compact
            ? 'h-7 px-1.5 rounded-lg border border-stone-200 bg-stone-50 text-[11px] font-bold text-stone-800 cursor-pointer'
            : 'h-9 px-2.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-800 cursor-pointer'
        }
      >
        {presetOptions.map((n) => (
          <option key={n} value={n}>
            {n}
            {unitLabel ? ` ${unitLabel}` : ''}
          </option>
        ))}
      </select>

      <div
        className={
          compact
            ? 'inline-flex items-center rounded-lg border border-stone-200 bg-white overflow-hidden'
            : 'inline-flex items-center rounded-xl border border-stone-200 bg-stone-50 overflow-hidden'
        }
      >
        <button
          type="button"
          onClick={() => onChange(Math.max(1, quantity - 1))}
          className={
            compact
              ? 'p-1.5 hover:bg-stone-100 cursor-pointer'
              : 'p-2 hover:bg-stone-100 cursor-pointer'
          }
        >
          <Minus className="w-3 h-3" />
        </button>
        <input
          type="number"
          min={1}
          inputMode="numeric"
          value={draft}
          onChange={handleInputChange}
          onBlur={handleInputBlur}
          className={
            compact
              ? 'w-10 text-center text-xs font-extrabold bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none'
              : 'w-12 text-center text-sm font-extrabold bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none'
          }
        />
        <button
          type="button"
          onClick={() => onChange(quantity + 1)}
          className={
            compact
              ? 'p-1.5 hover:bg-stone-100 cursor-pointer'
              : 'p-2 hover:bg-stone-100 cursor-pointer'
          }
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

export function CustomerStore({ shopSlug = '', invoiceIdParam = '', onNavigateHome }) {
  const [hashKeys, setHashKeys] = useState(() => parseHashKeys(shopSlug));
  const [shopMeta, setShopMeta] = useState(null); // { id, slug, publicKeyJwk }
  const [shopProfile, setShopProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [deliveryMethods, setDeliveryMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState('');

  const [selectedBrand, setSelectedBrand] = useState('all');
  const [discountOnly, setDiscountOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const cartStorageKey = `pkk_e2ee_cart_${shopSlug || 'default'}`;
  const ordersStorageKey = `pkk_e2ee_buyer_orders_${shopSlug || 'default'}`;

  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(`pkk_e2ee_cart_${shopSlug || 'default'}`) || '[]');
    } catch {
      return [];
    }
  });

  // Stored as [{ orderId, orderKeyB64Url }]
  const [myOrderKeys, setMyOrderKeys] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem(`pkk_e2ee_buyer_orders_${shopSlug || 'default'}`) || '[]'
      );
    } catch {
      return [];
    }
  });
  const [myOrders, setMyOrders] = useState([]);

  // Modals / Drawers
  const [activeProduct, setActiveProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [selectedBuyUnit, setSelectedBuyUnit] = useState('piece');
  const [modalQty, setModalQty] = useState(1);

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    name: '',
    phone: '',
    province: 'ភ្នំពេញ',
    address: '',
  });
  const [ordersModalOpen, setOrdersModalOpen] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [viewingInvoiceOrder, setViewingInvoiceOrder] = useState(null);
  const [receivedInvoiceOrder, setReceivedInvoiceOrder] = useState(null);

  // Payment slip state
  const [slipUploading, setSlipUploading] = useState(false);
  const [slipUrl, setSlipUrl] = useState('');
  const [slipNote, setSlipNote] = useState('');
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [paidCurrency, setPaidCurrency] = useState('USD'); // 'USD' | 'KHR'
  const [proofError, setProofError] = useState('');
  const [submittingProof, setSubmittingProof] = useState(false);
  const slipInputRef = useRef(null);

  const buyerProfileKey = 'pkk_e2ee_buyer_profile';
  const savedProfile = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(buyerProfileKey) || 'null');
    } catch {
      return null;
    }
  }, []);

  // Checkout form (auto-saved so returning buyers don't re-type name & phone)
  const [customerName, setCustomerName] = useState(savedProfile?.name || '');
  const [customerPhone, setCustomerPhone] = useState(savedProfile?.phone || '');
  const [customerProvince, setCustomerProvince] = useState(
    savedProfile?.province || 'ភ្នំពេញ'
  );
  const [customerAddress, setCustomerAddress] = useState(
    savedProfile?.address || ''
  );
  const [deliveryMethodId, setDeliveryMethodId] = useState(
    savedProfile?.deliveryMethodId || 'phnom_penh_express'
  );
  const [deliveryNote, setDeliveryNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(
    savedProfile?.paymentMethod || 'KHQR / ABA Pay'
  );
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  useEffect(() => {
    localStorage.setItem(
      buyerProfileKey,
      JSON.stringify({
        name: customerName,
        phone: customerPhone,
        province: customerProvince,
        address: customerAddress,
        deliveryMethodId,
        paymentMethod,
      })
    );
  }, [
    customerName,
    customerPhone,
    customerProvince,
    customerAddress,
    deliveryMethodId,
    paymentMethod,
  ]);

  useEffect(() => {
    // Ensure Add to Home Screen on a customer shop URL opens this shop link, not Seller "/"
    document.querySelectorAll("link[rel='manifest']").forEach((el) => el.remove());
  }, []);

  useEffect(() => {
    setHashKeys(parseHashKeys(shopSlug));
    const onHash = () => setHashKeys(parseHashKeys(shopSlug));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [shopSlug]);

  useEffect(() => {
    localStorage.setItem(cartStorageKey, JSON.stringify(cart));
  }, [cart, cartStorageKey]);

  useEffect(() => {
    localStorage.setItem(ordersStorageKey, JSON.stringify(myOrderKeys));
  }, [myOrderKeys, ordersStorageKey]);

  const activeTheme = useMemo(
    () => getAppTheme(shopProfile?.themeId),
    [shopProfile?.themeId]
  );

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    Object.entries(activeTheme.cssVars || {}).forEach(([k, v]) => {
      rootStyle.setProperty(k, v);
    });
  }, [activeTheme]);

  useEffect(() => {
    if (shopProfile?.name) {
      document.title = shopProfile.name;
      let appleTitle = document.querySelector("meta[name='apple-mobile-web-app-title']");
      if (appleTitle) appleTitle.setAttribute('content', shopProfile.name);
    }
    const resolvedIcon =
      shopProfile?.logo || getAppLogo(shopProfile?.logoPresetId)?.src;
    if (!resolvedIcon) return;
    let link = document.querySelector("link[rel='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = resolvedIcon;
    let appleIcon = document.querySelector("link[rel='apple-touch-icon']");
    if (appleIcon) appleIcon.href = resolvedIcon;
  }, [shopProfile?.name, shopProfile?.logo, shopProfile?.logoPresetId]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const decryptSingleOrder = async (rawOrder, orderKeyB64Url) => {
    const orderKey = await importAesKeyB64Url(orderKeyB64Url);
    const body = await decryptJson(orderKey, rawOrder.encryptedOrder);
    if (!body) return null;

    let bankInfo = null;
    if (rawOrder.encryptedBankPayload) {
      const bankDec = await decryptJson(orderKey, rawOrder.encryptedBankPayload);
      bankInfo = bankDec?.bankInfo || null;
    }

    let driverInfo = body.delivery?.driverInfo || '';
    if (rawOrder.encryptedDeliveryUpdate) {
      const delDec = await decryptJson(orderKey, rawOrder.encryptedDeliveryUpdate);
      if (delDec?.driverInfo !== undefined) driverInfo = delDec.driverInfo;
    }

    let paymentProof = null;
    if (rawOrder.encryptedPaymentProof) {
      paymentProof = await decryptJson(orderKey, rawOrder.encryptedPaymentProof);
    }

    const decryptedMessages = [];
    for (const rm of rawOrder.messages || []) {
      try {
        const msgBody = await decryptJson(orderKey, rm.encryptedData);
        if (msgBody) {
          decryptedMessages.push({
            id: rm.id,
            sender: rm.sender,
            createdAt: rm.createdAt,
            ...msgBody,
          });
        }
      } catch {
        // skip
      }
    }

    return {
      id: rawOrder.id,
      shopId: rawOrder.shopId,
      invoiceNumber: rawOrder.invoiceNumber,
      createdAt: rawOrder.createdAt,
      status: rawOrder.status,
      paymentStatus: rawOrder.paymentStatus,
      sentToCustomer: rawOrder.sentToCustomer,
      sentAt: rawOrder.sentAt,
      orderKeyB64Url,
      ...body,
      delivery: { ...(body.delivery || {}), driverInfo },
      bankInfo,
      paymentProof,
      messages: decryptedMessages,
    };
  };

  const loadShopCatalog = async () => {
    setLoading(true);
    setAccessError('');
    try {
      if (!shopSlug || !hashKeys.catalogKeyB64Url) {
        setAccessError(
          'លីងហាងមិនត្រឹមត្រូវ ឬខ្វះសោរសម្ងាត់អ៊ីនគ្រីប — សូមប្រើលីងពេញលេញដែលអ្នកលក់បានផ្ញើឱ្យ!'
        );
        setLoading(false);
        return;
      }

      const [shopRes, metaRes] = await Promise.all([
        fetch(`/api/public/shop/${encodeURIComponent(shopSlug)}`),
        fetch('/api/meta'),
      ]);

      if (!shopRes.ok) {
        setAccessError('រកមិនឃើញហាងនេះទេ');
        setLoading(false);
        return;
      }

      const shopData = await shopRes.json();
      const metaData = await metaRes.json();
      setDeliveryMethods(metaData.deliveryMethods || []);
      setShopMeta(shopData.shop);

      const catalogKey = await importAesKeyB64Url(hashKeys.catalogKeyB64Url);
      const prof = await decryptJson(catalogKey, shopData.shop.encryptedProfile);
      if (!prof) {
        setAccessError('សោរដោះកូដហាងមិនត្រឹមត្រូវ');
        setLoading(false);
        return;
      }
      setShopProfile(prof);

      const decryptedProds = [];
      for (const rp of shopData.products || []) {
        try {
          const plain = await decryptJson(catalogKey, rp.encryptedData);
          if (plain && plain.active !== false) {
            decryptedProds.push({ id: rp.id, shopId: rp.shopId, ...plain });
          }
        } catch {
          // ignore
        }
      }
      setProducts(decryptedProds);
    } catch (err) {
      console.error(err);
      setAccessError('មិនអាចដោះកូដទិន្នន័យហាងបានទេ — សូមពិនិត្យលីងហាងម្តងទៀត');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShopCatalog();
  }, [shopSlug, hashKeys.catalogKeyB64Url]);

  // Load buyer's own encrypted orders from server and decrypt locally
  const refreshMyOrders = async (keysList) => {
    const resolved = [];
    for (const entry of keysList) {
      try {
        const res = await fetch(`/api/public/orders/${encodeURIComponent(entry.orderId)}`);
        if (!res.ok) continue;
        const data = await res.json();
        const dec = await decryptSingleOrder(data.order, entry.orderKeyB64Url);
        if (dec) resolved.push(dec);
      } catch {
        // ignore
      }
    }
    resolved.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    setMyOrders(resolved);
    return resolved;
  };

  useEffect(() => {
    let activeKeys = [...myOrderKeys];
    if (invoiceIdParam && hashKeys.orderKeyB64Url) {
      const exists = activeKeys.some((k) => k.orderId === invoiceIdParam);
      if (!exists) {
        activeKeys = [
          { orderId: invoiceIdParam, orderKeyB64Url: hashKeys.orderKeyB64Url },
          ...activeKeys,
        ];
        setMyOrderKeys(activeKeys);
      }
    }
    if (activeKeys.length > 0) {
      refreshMyOrders(activeKeys).then((list) => {
        if (invoiceIdParam) {
          const target = list.find((o) => o.id === invoiceIdParam);
          if (target) setReceivedInvoiceOrder(target);
        }
      });
    }
  }, [invoiceIdParam, hashKeys.orderKeyB64Url]);

  const myOrderKeysRef = useRef(myOrderKeys);
  myOrderKeysRef.current = myOrderKeys;
  const seenSentOrdersRef = useRef(new Set());

  // Live SSE + Polling fallback for product stock, status updates, and sent invoices
  useEffect(() => {
    if (!shopMeta?.id) return;
    const es = new EventSource('/api/notifications/stream');

    es.addEventListener('products-updated', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.shopId !== shopMeta.id) return;
        loadShopCatalog();
      } catch {
        // ignore
      }
    });

    es.addEventListener('shop-updated', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.shopId !== shopMeta.id) return;
        loadShopCatalog();
      } catch {
        // ignore
      }
    });

    es.addEventListener('order-updated', async (e) => {
      try {
        const { shopId, orderId } = JSON.parse(e.data);
        if (shopId !== shopMeta.id) return;
        const entry = myOrderKeysRef.current.find((k) => k.orderId === orderId);
        if (!entry) return;
        const updatedList = await refreshMyOrders(myOrderKeysRef.current);
        const updated = updatedList.find((o) => o.id === orderId);
        if (updated) {
          setViewingInvoiceOrder((prev) => (prev?.id === orderId ? updated : prev));
          setPlacedOrder((prev) => (prev?.id === orderId ? updated : prev));
          setReceivedInvoiceOrder((prev) => (prev?.id === orderId ? updated : prev));
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('new-message', async (e) => {
      try {
        const { shopId, orderId, sender } = JSON.parse(e.data);
        if (shopId !== shopMeta.id) return;
        const entry = myOrderKeysRef.current.find((k) => k.orderId === orderId);
        if (!entry) return;
        const updatedList = await refreshMyOrders(myOrderKeysRef.current);
        const updated = updatedList.find((o) => o.id === orderId);
        if (updated) {
          setViewingInvoiceOrder((prev) => (prev?.id === orderId ? updated : prev));
          setPlacedOrder((prev) => (prev?.id === orderId ? updated : prev));
          setReceivedInvoiceOrder((prev) => (prev?.id === orderId ? updated : prev));
          if (sender === 'seller') {
            showToast(
              `💬 ${shopProfile?.name || 'ម្ចាស់ហាង'} បានផ្ញើសារថ្មីមកអ្នក!`
            );
          }
        }
      } catch {
        // ignore
      }
    });

    // Polling fallback on Vercel Serverless (every 5 seconds when buyer has active orders)
    const pollTimer = setInterval(async () => {
      if (myOrderKeysRef.current.length === 0) return;
      try {
        const updatedList = await refreshMyOrders(myOrderKeysRef.current);
        for (const ord of updatedList) {
          setViewingInvoiceOrder((prev) => (prev?.id === ord.id ? ord : prev));
          setPlacedOrder((prev) => (prev?.id === ord.id ? ord : prev));
          setReceivedInvoiceOrder((prev) => (prev?.id === ord.id ? ord : prev));
        }
      } catch {
        // ignore
      }
    }, 5000);

    return () => {
      clearInterval(pollTimer);
      es.close();
    };
  }, [shopMeta?.id, shopProfile?.name]);

  const brandList = useMemo(() => {
    const list = [];
    const seen = new Set();
    for (const b of shopProfile?.brands || []) {
      const clean = String(b || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    }
    for (const p of products) {
      const clean = String(p.brand || '').trim();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    }
    return list;
  }, [shopProfile?.brands, products]);

  const discountedProducts = useMemo(
    () => products.filter((p) => Number(p.discountPercent || 0) > 0),
    [products]
  );

  const discountBannerText = useMemo(() => {
    if (discountedProducts.length === 0) return '';
    const pcts = [
      ...new Set(discountedProducts.map((p) => Number(p.discountPercent || 0))),
    ].sort((a, b) => a - b);
    if (pcts.length === 1) {
      return `តម្លៃពិសេសបញ្ចុះ ${pcts[0]}%`;
    }
    return `តម្លៃពិសេសបញ្ចុះរហូតដល់ ${pcts[pcts.length - 1]}%`;
  }, [discountedProducts]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedBrand !== 'all' && (p.brand || '').trim() !== selectedBrand) {
        return false;
      }
      if (discountOnly && Number(p.discountPercent || 0) <= 0) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          p.title.toLowerCase().includes(q) ||
          (p.subtitle && p.subtitle.toLowerCase().includes(q)) ||
          (p.brand && p.brand.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [products, selectedBrand, discountOnly, searchQuery]);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const selectedCartItems = useMemo(
    () => cart.filter((item) => item.selected !== false),
    [cart]
  );

  const allCartSelected =
    cart.length > 0 && selectedCartItems.length === cart.length;

  const cartSubtotal = useMemo(
    () =>
      Number(
        selectedCartItems
          .reduce((sum, item) => sum + item.price * item.quantity, 0)
          .toFixed(2)
      ),
    [selectedCartItems]
  );

  const activeDeliveryMethods = useMemo(() => {
    const customMethods = shopProfile?.deliveryConfig?.methods;
    if (Array.isArray(customMethods) && customMethods.length > 0) {
      const enabled = customMethods.filter((m) => m.enabled !== false);
      if (enabled.length > 0) return enabled;
    }
    return deliveryMethods.length > 0
      ? deliveryMethods
      : DEFAULT_DELIVERY_CONFIG.methods;
  }, [shopProfile?.deliveryConfig, deliveryMethods]);

  const freeShippingMin = useMemo(() => {
    const val = shopProfile?.deliveryConfig?.freeShippingMin;
    return val !== undefined && val !== null && !Number.isNaN(Number(val))
      ? Math.max(0, Number(val))
      : DEFAULT_DELIVERY_CONFIG.freeShippingMin;
  }, [shopProfile?.deliveryConfig]);

  const selectedDelivery = useMemo(
    () =>
      activeDeliveryMethods.find((m) => m.id === deliveryMethodId) ||
      activeDeliveryMethods[0] ||
      DEFAULT_DELIVERY_CONFIG.methods[0],
    [activeDeliveryMethods, deliveryMethodId]
  );

  const isFreeShipping =
    freeShippingMin > 0 &&
    selectedDelivery.id !== 'self_pickup' &&
    cartSubtotal >= freeShippingMin;
  const deliveryFee = isFreeShipping ? 0 : Number(selectedDelivery.fee || 0);
  const grandTotal = Number((cartSubtotal + deliveryFee).toFixed(2));

  const openProductModal = (product) => {
    setActiveProduct(product);
    setSelectedVariant(product.variants?.[0] || 'ស្តង់ដារ');
    setSelectedBuyUnit('piece');
    setModalQty(1);
  };

  const openProfileModal = () => {
    setProfileDraft({
      name: customerName || '',
      phone: customerPhone || '',
      province: customerProvince || 'ភ្នំពេញ',
      address: customerAddress || '',
    });
    setProfileModalOpen(true);
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    const cleanName = profileDraft.name.trim();
    const cleanPhone = profileDraft.phone.trim();
    const cleanAddress = profileDraft.address.trim();
    setCustomerName(cleanName);
    setCustomerPhone(cleanPhone);
    setCustomerProvince(profileDraft.province || 'ភ្នំពេញ');
    setCustomerAddress(cleanAddress);
    setProfileModalOpen(false);
    showToast(
      cleanName
        ? `បានរក្សាទុកឈ្មោះអតិថិជន "${cleanName}" រួចរាល់!`
        : 'បានសម្អាតព័ត៌មានអតិថិជន'
    );
  };

  const formatCartVariant = (baseVar, buyUnitOpt) => {
    if (!buyUnitOpt) return baseVar || 'ស្តង់ដារ';
    if (buyUnitOpt.key === 'piece') {
      return baseVar && baseVar !== 'ស្តង់ដារ' ? `${baseVar} (រាយ)` : 'រាយ';
    }
    return `${buyUnitOpt.label} (${buyUnitOpt.subLabel})`;
  };

  const addToCart = (product, variant, qty = 1, buyUnitOpt = null) => {
    const resolvedUnit = buyUnitOpt || getBuyUnitOptions(product)[0] || null;
    const baseVar = variant || product.variants?.[0] || 'ស្តង់ដារ';
    const multiplier = resolvedUnit?.multiplier || 1;
    const unitPrice =
      resolvedUnit?.unitPrice != null
        ? Number(resolvedUnit.unitPrice)
        : Number(product.price || 0);
    const chosenVariant = formatCartVariant(baseVar, resolvedUnit);

    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.variant === chosenVariant
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: next[idx].quantity + qty,
          selected: true,
        };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          title: product.title,
          variant: chosenVariant,
          baseVariant: baseVar,
          unitKey: resolvedUnit?.key || 'piece',
          price: unitPrice,
          unitMultiplier: multiplier,
          image: product.image,
          quantity: qty,
          selected: true,
        },
      ];
    });
    showToast(
      `បានបន្ថែម "${product.title}" (${resolvedUnit ? resolvedUnit.label : 'រាយ'} ×${qty}) ទៅក្នុងកន្ត្រក`
    );
  };

  const setCartItemQty = (productId, variant, nextQty) => {
    const safeQty = Math.max(1, parseInt(nextQty, 10) || 1);
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variant === variant
          ? { ...item, quantity: safeQty }
          : item
      )
    );
  };

  const toggleCartItemSelected = (productId, variant) => {
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variant === variant
          ? { ...item, selected: item.selected === false }
          : item
      )
    );
  };

  const toggleAllCartSelected = () => {
    const nextVal = !allCartSelected;
    setCart((prev) => prev.map((item) => ({ ...item, selected: nextVal })));
  };

  const changeCartItemUnit = (item, nextUnitKey) => {
    const prod = products.find((p) => p.id === item.productId);
    if (!prod) return;
    const opts = getBuyUnitOptions(prod);
    const nextOpt = opts.find((o) => o.key === nextUnitKey);
    if (!nextOpt) return;
    const baseVar = item.baseVariant || prod.variants?.[0] || 'ស្តង់ដារ';
    const nextVariant = formatCartVariant(baseVar, nextOpt);

    setCart((prev) => {
      const targetIdx = prev.findIndex(
        (i) => i.productId === item.productId && i.variant === nextVariant
      );
      const currentKey = getCartItemKey(item);
      if (targetIdx >= 0 && getCartItemKey(prev[targetIdx]) !== currentKey) {
        return prev
          .map((entry, idx) =>
            idx === targetIdx
              ? {
                  ...entry,
                  quantity: entry.quantity + item.quantity,
                  selected: true,
                }
              : entry
          )
          .filter((entry) => getCartItemKey(entry) !== currentKey);
      }
      return prev.map((entry) =>
        getCartItemKey(entry) === currentKey
          ? {
              ...entry,
              variant: nextVariant,
              baseVariant: baseVar,
              unitKey: nextOpt.key,
              price: nextOpt.unitPrice,
              unitMultiplier: nextOpt.multiplier,
            }
          : entry
      );
    });
  };

  const removeSelectedCartItems = () => {
    setCart((prev) => prev.filter((item) => item.selected === false));
  };

  const removeCartItem = (productId, variant) => {
    setCart((prev) =>
      prev.filter((i) => !(i.productId === productId && i.variant === variant))
    );
  };

  // Encrypt order locally using random orderKey + wrap orderKey with Seller's publicKeyJwk
  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setCheckoutError('');
    if (selectedCartItems.length === 0) {
      setCheckoutError('សូមជ្រើសរើសទំនិញយ៉ាងហោចណាស់ ១ មុខក្នុងកន្ត្រក!');
      return;
    }
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      setCheckoutError('សូមបំពេញឈ្មោះ លេខទូរស័ព្ទ និងអាសយដ្ឋានដឹកជញ្ជូនឱ្យបានគ្រប់គ្រាន់');
      return;
    }

    setSubmitting(true);
    try {
      const orderKey = await generateAesKey();
      const orderKeyB64Url = await exportAesKeyB64Url(orderKey);
      const catalogKey = await importAesKeyB64Url(hashKeys.catalogKeyB64Url);

      const orderedKeys = selectedCartItems.map((c) => getCartItemKey(c));
      const invoiceItems = selectedCartItems.map((c) => ({
        productId: c.productId,
        title: c.title,
        variant: c.variant,
        unitPrice: c.price,
        quantity: c.quantity,
        lineTotal: Number((c.price * c.quantity).toFixed(2)),
        image: c.image,
      }));

      const orderBody = {
        shopSnapshot: {
          id: shopMeta.id,
          slug: shopMeta.slug,
          name: shopProfile.name,
          phone: shopProfile.phone,
          address: shopProfile.address,
          logo:
            shopProfile.logo ||
            getAppLogo(shopProfile.logoPresetId)?.src ||
            '/app-logo.png',
          invoiceStyleId: shopProfile.invoiceStyleId || 'modern_classic',
        },
        customer: {
          name: customerName.trim(),
          phone: customerPhone.trim(),
          province: customerProvince,
          address: customerAddress.trim(),
        },
        paymentMethod,
        delivery: {
          methodId: selectedDelivery.id,
          methodName: selectedDelivery.name,
          carrier: selectedDelivery.carrier,
          fee: deliveryFee,
          originalFee: selectedDelivery.fee,
          freeShippingApplied: isFreeShipping,
          estimatedTime: selectedDelivery.estimatedTime,
          note: deliveryNote.trim(),
          driverInfo: '',
        },
        items: invoiceItems,
        subtotal: cartSubtotal,
        deliveryFee,
        grandTotal,
        grandTotalKHR: Math.round(grandTotal * EXCHANGE_RATE),
      };

      const encryptedOrder = await encryptJson(orderKey, orderBody);
      const encryptedOrderKeyForSeller = await wrapOrderKeyForSeller(
        shopMeta.publicKeyJwk,
        orderKeyB64Url
      );

      // Re-encrypt updated stock/soldCount for ordered products
      const productUpdates = [];
      const qtyByProduct = {};
      for (const c of selectedCartItems) {
        const retailUnits = c.quantity * (c.unitMultiplier || 1);
        qtyByProduct[c.productId] = (qtyByProduct[c.productId] || 0) + retailUnits;
      }
      for (const [prodId, qty] of Object.entries(qtyByProduct)) {
        const prod = products.find((p) => p.id === prodId);
        if (!prod) continue;
        const updatedPlain = {
          title: prod.title,
          subtitle: prod.subtitle,
          category: prod.category,
          brand: prod.brand || '',
          price: prod.price,
          dozenPrice: prod.dozenPrice ?? null,
          casePrice: prod.casePrice ?? null,
          discountPercent: Number(prod.discountPercent || 0),
          originalPrice: prod.originalPrice,
          soldCount: (prod.soldCount || 0) + qty,
          rating: prod.rating,
          stock: Math.max(0, (prod.stock || 0) - qty),
          stockUnit: prod.stockUnit || 'piece',
          unitsPerPack: prod.unitsPerPack || 1,
          shopName: prod.shopName,
          badge: prod.badge,
          variants: prod.variants,
          image: prod.image,
          active: prod.active,
        };
        const encryptedData = await encryptJson(catalogKey, updatedPlain);
        productUpdates.push({ productId: prodId, encryptedData });
      }

      const encryptedOrderFinal = await encryptJson(orderKey, orderBody);

      const res = await fetch('/api/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopId: shopMeta.id,
          encryptedOrder: encryptedOrderFinal,
          encryptedOrderKeyForSeller,
          productUpdates,
          expectedTotalUsd: grandTotal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error || 'មានបញ្ហាក្នុងការកម្មង់');
        return;
      }

      const fullOrder = {
        id: data.order.id,
        shopId: shopMeta.id,
        invoiceNumber: data.order.invoiceNumber,
        createdAt: data.order.createdAt,
        status: data.order.status,
        paymentStatus: data.order.paymentStatus,
        sentToCustomer: false,
        orderKeyB64Url,
        ...orderBody,
        bankInfo: null,
        paymentProof: null,
        messages: [],
        orderedCartKeys: orderedKeys,
      };

      const nextKeys = [
        { orderId: data.order.id, orderKeyB64Url },
        ...myOrderKeys,
      ];
      setMyOrderKeys(nextKeys);
      setMyOrders((prev) => [fullOrder, ...prev]);
      setProofError('');
      setSlipUrl('');
      setSlipNote('');
      setPaidAmountInput('');
      setPaidCurrency('USD');
      setPlacedOrder(fullOrder);
      const keySet = new Set(orderedKeys);
      setCart((prev) =>
        prev.filter((item) => !keySet.has(getCartItemKey(item)))
      );
      loadShopCatalog();
      setCheckoutOpen(false);
      setCartOpen(false);
      setDeliveryNote('');
    } catch (err) {
      console.error(err);
      setCheckoutError('មានបញ្ហាក្នុងការអ៊ីនគ្រីបការកម្មង់');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSlipPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSlipUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 640, 0.82);
      setSlipUrl(dataUrl);
    } finally {
      setSlipUploading(false);
      if (slipInputRef.current) slipInputRef.current.value = '';
    }
  };

  const handleSubmitPaymentProof = async (order) => {
    if (!order?.orderKeyB64Url) return;
    setProofError('');
    if (!slipUrl) {
      setProofError('សូមជ្រើសរូបភាពស្លីបបាញ់ប្រាក់ជាមុនសិន!');
      return;
    }
    const rawPaid = Number(paidAmountInput);
    if (!paidAmountInput || Number.isNaN(rawPaid) || rawPaid <= 0) {
      setProofError('សូមបញ្ចូលចំនួនទឹកប្រាក់ដែលអ្នកបានបាញ់ឱ្យបានត្រឹមត្រូវ!');
      return;
    }
    const paidAmountUsd =
      paidCurrency === 'KHR'
        ? Number((rawPaid / EXCHANGE_RATE).toFixed(2))
        : Number(rawPaid.toFixed(2));

    setSubmittingProof(true);
    try {
      const orderKey = await importAesKeyB64Url(order.orderKeyB64Url);
      const proofPayload = {
        slipUrl,
        paidAmountUsd,
        paidDisplay:
          paidCurrency === 'KHR'
            ? `${Math.round(rawPaid).toLocaleString('en-US')} ៛`
            : formatUSD(paidAmountUsd),
        note: slipNote.trim() || 'បានបាញ់ប្រាក់ចូលកុងធនាគាររួចរាល់',
        submittedAt: new Date().toISOString(),
      };
      const encryptedPaymentProof = await encryptJson(orderKey, proofPayload);
      const res = await fetch(
        `/api/public/orders/${encodeURIComponent(order.id)}/payment-proof`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            encryptedPaymentProof,
            paidAmountUsd,
            hasSlipImage: Boolean(slipUrl),
            productUpdates: order.pendingProductUpdates || [],
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setProofError(data.error || 'ចំនួនទឹកប្រាក់ ឬស្លីបមិនត្រឹមត្រូវទេ');
        return;
      }

      const updated = {
        ...order,
        paymentStatus: 'proof_submitted',
        paymentProof: proofPayload,
        pendingProductUpdates: [],
      };
      setMyOrders((prev) =>
        prev.map((o) => (o.id === order.id ? updated : o))
      );
      setPlacedOrder((prev) => (prev?.id === order.id ? updated : prev));
      setViewingInvoiceOrder((prev) => (prev?.id === order.id ? updated : prev));
      setReceivedInvoiceOrder((prev) => (prev?.id === order.id ? updated : prev));
      if (order.pendingProductUpdates?.length > 0) {
        if (Array.isArray(order.orderedCartKeys) && order.orderedCartKeys.length > 0) {
          const keySet = new Set(order.orderedCartKeys);
          setCart((prev) =>
            prev.filter((item) => !keySet.has(getCartItemKey(item)))
          );
        } else {
          setCart([]);
        }
        loadShopCatalog();
      }
      setSlipUrl('');
      setSlipNote('');
      setPaidAmountInput('');
      showToast('Server បានផ្ទៀងផ្ទាត់ត្រឹមត្រូវ & លោតកណ្តឹងជូនអ្នកលក់រួចរាល់!');
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleSendBuyerMessage = async (order, msgPayload) => {
    if (!order?.orderKeyB64Url) return false;
    const orderKey = await importAesKeyB64Url(order.orderKeyB64Url);
    const plainMsg = {
      type: msgPayload.type || 'text',
      text: msgPayload.text || '',
      image: msgPayload.image || '',
      amountUsd: msgPayload.amountUsd ?? null,
      paidDisplay: msgPayload.paidDisplay || '',
    };
    const encryptedData = await encryptJson(orderKey, plainMsg);
    const res = await fetch(
      `/api/public/orders/${encodeURIComponent(order.id)}/messages`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          encryptedData,
          isPaymentSlip: msgPayload.type === 'payment_slip',
          paidAmountUsd: msgPayload.amountUsd ?? null,
        }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'មិនអាចផ្ញើសារបានទេ');
    }

    const addedMsg = {
      id: data.message?.id || `local-${Date.now()}`,
      sender: 'customer',
      createdAt: data.message?.createdAt || new Date().toISOString(),
      ...plainMsg,
    };
    const applyUpdate = (o) => ({
      ...o,
      paymentStatus:
        msgPayload.type === 'payment_slip' ? 'proof_submitted' : o.paymentStatus,
      messages: [...(o.messages || []), addedMsg],
    });
    setMyOrders((prev) => prev.map((o) => (o.id === order.id ? applyUpdate(o) : o)));
    setPlacedOrder((prev) => (prev?.id === order.id ? applyUpdate(prev) : prev));
    setViewingInvoiceOrder((prev) =>
      prev?.id === order.id ? applyUpdate(prev) : prev
    );
    setReceivedInvoiceOrder((prev) =>
      prev?.id === order.id ? applyUpdate(prev) : prev
    );
    if (msgPayload.type === 'payment_slip') {
      showToast('✓ បានផ្ញើស្លីបបង់ប្រាក់ & លោតកណ្តឹងជូនម្ចាស់ហាងរួចរាល់!');
    }
    return true;
  };

  const renderPaymentProofBox = (order) => {
    if (!order?.bankInfo || order.paymentStatus === 'paid') return null;
    if (order.paymentProof) {
      return (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-800 font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            ✓ Server បានផ្ទៀងផ្ទាត់ចំនួនទឹកប្រាក់ & ស្លីបត្រឹមត្រូវ ហើយបានបញ្ជូនកណ្តឹងជូនម្ចាស់ហាងរួចរាល់!
          </span>
        </div>
      );
    }
    return (
      <div className="rounded-2xl bg-amber-50/80 border-2 border-amber-300/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-extrabold text-xs text-stone-900 flex items-center gap-1.5">
            <Landmark className="w-4 h-4 text-[var(--brand-primary)]" />
            ផ្ញើស្លីប & ផ្ទៀងផ្ទាត់ចំនួនទឹកប្រាក់បាញ់ប្រាក់
          </div>
          <span className="text-[11px] font-extrabold text-[var(--brand-primary)]">
            សរុបត្រូវបង់: {formatUSD(order.grandTotal)} ({formatKHR(order.grandTotal)})
          </span>
        </div>

        {proofError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
            ⚠️ {proofError}
          </div>
        )}

        <input
          ref={slipInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            setProofError('');
            handleSlipPick(e);
          }}
          className="hidden"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-stone-700 mb-1">
              ចំនួនទឹកប្រាក់ដែលបានបាញ់ *
            </label>
            <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
              <input
                type="number"
                step={paidCurrency === 'USD' ? '0.01' : '100'}
                min="0"
                value={paidAmountInput}
                onChange={(e) => {
                  setProofError('');
                  setPaidAmountInput(e.target.value);
                }}
                placeholder={
                  paidCurrency === 'USD'
                    ? Number(order.grandTotal || 0).toFixed(2)
                    : String(Math.round(Number(order.grandTotal || 0) * EXCHANGE_RATE))
                }
                className="flex-1 min-w-0 px-3 py-2 text-xs font-bold focus:outline-none"
              />
              <select
                value={paidCurrency}
                onChange={(e) => setPaidCurrency(e.target.value)}
                className="bg-stone-50 border-l border-stone-200 px-2.5 py-2 text-xs font-extrabold text-[var(--brand-primary)] cursor-pointer shrink-0"
              >
                <option value="USD">$</option>
                <option value="KHR">៛</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-stone-700 mb-1">
              រូបភាពស្លីបបាញ់ប្រាក់ *
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => slipInputRef.current?.click()}
                disabled={slipUploading}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-amber-300 hover:border-[var(--brand-primary)] text-xs font-bold cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-[var(--brand-primary)]" />
                {slipUploading
                  ? 'កំពុងបញ្ចូល...'
                  : slipUrl
                    ? '✓ បានភ្ជាប់ស្លីប (ប្តូរ)'
                    : 'ជ្រើសរូបស្លីប *'}
              </button>
              {slipUrl && (
                <img
                  src={slipUrl}
                  alt="Slip"
                  className="w-9 h-9 rounded-lg object-cover border border-emerald-300 shrink-0"
                />
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={slipNote}
            onChange={(e) => setSlipNote(e.target.value)}
            placeholder="កំណត់ចំណាំ (ឧ. បាញ់តាម ABA រួច)"
            className="flex-1 min-w-[150px] px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
          />
          <button
            type="button"
            disabled={submittingProof}
            onClick={() => handleSubmitPaymentProof(order)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-xs font-extrabold cursor-pointer shadow-xs"
          >
            <Send className="w-3.5 h-3.5" />
            {submittingProof ? 'កំពុងផ្ទៀងផ្ទាត់...' : 'ផ្ទៀងផ្ទាត់ & ផ្ញើស្លីបបាញ់ប្រាក់'}
          </button>
        </div>
      </div>
    );
  };

  if (accessError) {
    return (
      <div className="min-h-screen bg-[#F6F4F0] flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full text-center border border-stone-200 shadow-lg space-y-4">
          <Lock className="w-12 h-12 text-[var(--brand-primary)] mx-auto" />
          <h1 className="text-xl font-extrabold text-stone-900">
            មិនអាចបើកហាងនេះបានទេ
          </h1>
          <p className="text-xs text-stone-600 leading-relaxed">{accessError}</p>
          <button
            type="button"
            onClick={() => onNavigateHome?.()}
            className="px-5 py-2.5 rounded-xl bg-[var(--brand-primary)] text-white text-sm font-extrabold cursor-pointer"
          >
            ត្រឡប់ទៅទំព័រដើម
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      style={activeTheme.cssVars}
      className="min-h-screen flex flex-col bg-[var(--brand-page-bg)]"
    >
      <div className="h-1 w-full khmer-border-strip" />

      {/* Private Business Storefront Header (No link to seller or other shops!) */}
      <header
        style={{ backgroundImage: 'var(--brand-store-header)' }}
        className={`sticky top-0 z-30 text-white shadow-md ${
          activeTheme.isKhmerStyle ? 'border-b border-[#D4AF37]/45' : ''
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3 sm:gap-5 justify-between">
          <KhmerLogo
            title={shopProfile?.name || 'កំពុងផ្ទុកហាង...'}
            subtitle={shopProfile?.tagline || 'ហាងទំនិញផ្លូវការ'}
            logoUrl={shopProfile?.logo || ''}
            logoPresetId={shopProfile?.logoPresetId || ''}
          />

          <div className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 max-w-xl">
            <div className="flex items-center bg-white rounded-full p-1 shadow-inner border-2 border-amber-300/60">
              <Search className="w-4 h-4 text-stone-400 ml-3 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ស្វែងរកទំនិញក្នុងហាងនេះ..."
                className="w-full px-3 py-1.5 text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none bg-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-stone-400 hover:text-stone-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="order-2 lg:order-3 flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={openProfileModal}
              title="កំណត់ឈ្មោះ & ព័ត៌មានអតិថិជន"
              className={`relative flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl transition text-xs sm:text-sm font-semibold cursor-pointer ${
                customerName.trim()
                  ? 'bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-200/50 text-white'
                  : 'bg-amber-300/20 hover:bg-amber-300/30 border border-amber-200/50 text-amber-100'
              }`}
            >
              <User className="w-4 h-4 shrink-0" />
              <span className="max-w-[96px] sm:max-w-[140px] truncate">
                {customerName.trim() ? customerName.trim() : 'ឈ្មោះអតិថិជន'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setOrdersModalOpen(true)}
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 transition text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <ClipboardList className="w-4 h-4" />
              <span className="hidden sm:inline">ការកម្មង់របស់ខ្ញុំ</span>
              {myOrders.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-amber-300 text-stone-900">
                  {myOrders.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[var(--brand-primary)] hover:bg-amber-50 transition text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>កន្ត្រក</span>
              {cartCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 text-[11px] font-extrabold rounded-full bg-[var(--brand-primary)] text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-5 space-y-6">
        {/* Single Business Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            style={{ backgroundImage: 'var(--brand-hero)' }}
            className={`min-w-0 lg:col-span-8 relative overflow-hidden rounded-3xl text-white p-6 sm:p-8 shadow-md ${
              activeTheme.isKhmerStyle
                ? 'border border-[#D4AF37]/65 ring-1 ring-inset ring-amber-200/20'
                : ''
            }`}
          >
            {activeTheme.isKhmerStyle && (
              <svg
                viewBox="0 0 240 160"
                className="absolute -right-4 -bottom-4 w-56 sm:w-64 h-auto text-[#FDE68A]/12 pointer-events-none select-none"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M120 12L134 44H106L120 12ZM68 38L79 62H57L68 38ZM172 38L183 62H161L172 38ZM102 48H138L146 86H94L102 48ZM54 66H82L88 98H48L54 66ZM158 66H186L192 98H152L158 66ZM32 102H208L222 122H18L32 102ZM12 128H228V144H12V128Z" />
              </svg>
            )}
            <div className="relative z-10 max-w-xl">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-3 ${
                  activeTheme.isKhmerStyle
                    ? 'bg-[#D4AF37]/20 border border-[#FDE68A]/45 text-amber-100'
                    : 'bg-amber-300/20 border border-amber-200/40 text-amber-100'
                }`}
              >
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                ហាងផ្លូវការ · {shopProfile?.name || '...'}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                សូមស្វាគមន៍មកកាន់ {shopProfile?.name || 'ហាងរបស់យើង'}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-white/85 leading-relaxed">
                {shopProfile?.tagline}
                {shopProfile?.phone ? ` · ទូរស័ព្ទ: ${shopProfile.phone}` : ''}
                {shopProfile?.address ? ` · ទីតាំង: ${shopProfile.address}` : ''}
              </p>
              <div className="mt-4 inline-flex items-center gap-2 text-xs font-bold bg-black/25 px-3 py-1.5 rounded-full text-emerald-200">
                <ShieldCheck className="w-4 h-4" />
                ព័ត៌មានកម្មង់របស់អ្នកត្រូវបានអ៊ីនគ្រីបឯកជនសម្រាប់តែហាងនេះប៉ុណ្ណោះ
              </div>
            </div>
          </div>

          <div
            className={`min-w-0 lg:col-span-4 rounded-3xl bg-white p-5 shadow-sm flex flex-col justify-center gap-3 border ${
              activeTheme.isKhmerStyle
                ? 'border-[var(--brand-soft-border)]'
                : 'border-stone-200/80'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-soft-border)] flex items-center justify-center shrink-0">
                <Truck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-stone-900 text-sm">
                  សេវាដឹកជញ្ជូន Grab · Nham24 · វីរៈប៊ុនថាំ · J&T
                </h3>
                <p className="text-xs text-stone-500 mt-1">
                  {freeShippingMin > 0
                    ? `ដឹកជញ្ជូនឥតគិតថ្លៃ ពេលកម្មង់ចាប់ពី ${formatUSD(freeShippingMin)} ឡើងទៅ!`
                    : 'សេវាដឹកជញ្ជូនរហ័សទាន់ចិត្ត ទូទាំង ២៥ ខេត្ត-ក្រុង!'}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-stone-900 truncate">
                    {customerName.trim()
                      ? `អតិថិជន: ${customerName.trim()}`
                      : 'កំណត់ឈ្មោះអតិថិជន'}
                  </div>
                  <div className="text-[11px] text-stone-500 truncate">
                    {customerPhone.trim()
                      ? `${customerPhone.trim()} · ${customerProvince}`
                      : 'រក្សាទុកឈ្មោះ & លេខទូរស័ព្ទកុំឱ្យវាយឡើងវិញ'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={openProfileModal}
                className="shrink-0 px-3 py-1.5 rounded-xl bg-[var(--brand-soft)] hover:bg-[var(--brand-primary)] text-[var(--brand-primary)] hover:text-white border border-[var(--brand-soft-border)] text-xs font-extrabold transition cursor-pointer"
              >
                {customerName.trim() ? 'កែប្រែ' : 'កំណត់ឈ្មោះ'}
              </button>
            </div>
          </div>
        </section>

        {/* Shop Discount Promo Banner */}
        {discountedProducts.length > 0 && (
          <section className="rounded-2xl bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 text-white px-4 py-3 shadow-md flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Tag className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm sm:text-base font-extrabold">
                  {discountBannerText}
                </div>
                <div className="text-xs text-white/90">
                  មានទំនិញចំនួន {discountedProducts.length} មុខកំពុងលក់បញ្ចុះតម្លៃពិសេស!
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDiscountOnly((v) => !v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                discountOnly
                  ? 'bg-stone-900 text-amber-300 shadow'
                  : 'bg-white text-rose-700 hover:bg-amber-50 shadow-xs'
              }`}
            >
              {discountOnly
                ? '✓ បង្ហាញទំនិញទាំងអស់វិញ'
                : `មើលទំនិញបញ្ចុះតម្លៃ (${discountedProducts.length}) →`}
            </button>
          </section>
        )}

        {/* Seller Brand / List Filter */}
        {brandList.length > 0 && (
          <section className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedBrand('all')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer border ${
                selectedBrand === 'all'
                  ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)] shadow-sm'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-[var(--brand-primary)]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>ទាំងអស់</span>
            </button>
            {brandList.map((brand) => {
              const active = selectedBrand === brand;
              return (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setSelectedBrand(brand)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)] shadow-sm'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-[var(--brand-primary)]'
                  }`}
                >
                  <span>{brand}</span>
                </button>
              );
            })}
          </section>
        )}

        {/* Products Grid */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 flex items-center gap-2">
              <span className="w-1.5 h-6 rounded-full bg-[var(--brand-primary)]" />
              ទំនិញក្នុងស្តុករបស់ហាង
            </h2>
            <span className="text-xs font-semibold text-stone-500">
              {filteredProducts.length} មុខទំនិញ
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl p-3 border border-stone-200 animate-pulse h-72"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-stone-200 text-stone-500">
              <Package className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p className="font-bold">ហាងនេះមិនទាន់មានទំនិញដាក់លក់នៅឡើយទេ</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {filteredProducts.map((product) => {
                const stockStatus = getBuyerStockStatus(product.stock);
                return (
                <div
                  key={product.id}
                  className={`group bg-white rounded-2xl border shadow-sm hover:shadow-lg transition-all overflow-hidden flex flex-col ${
                    activeTheme.isKhmerStyle
                      ? 'border-[var(--brand-soft-border)] hover:border-[var(--brand-primary)]'
                      : 'border-stone-200/90 hover:border-[var(--brand-primary)]'
                  }`}
                >
                  <div
                    onClick={() => openProductModal(product)}
                    className="relative aspect-square bg-stone-50 overflow-hidden cursor-pointer flex items-center justify-center"
                  >
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={product.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <Package className="w-12 h-12 text-stone-300" />
                    )}
                    {product.brand && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-white text-[10px] font-bold">
                        {product.brand}
                      </span>
                    )}
                    {product.stock <= 0 && (
                      <span className="absolute inset-0 bg-black/50 text-white font-extrabold text-sm flex items-center justify-center">
                        អស់ស្តុក
                      </span>
                    )}
                  </div>

                  <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3
                        onClick={() => openProductModal(product)}
                        className="font-bold text-sm text-stone-900 leading-snug line-clamp-2 cursor-pointer hover:text-[var(--brand-primary)]"
                      >
                        {product.title}
                      </h3>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                        <span className="inline-flex items-center gap-0.5 text-amber-500 font-bold">
                          <Star className="w-3 h-3 fill-amber-400" />
                          {product.rating || 5.0}
                        </span>
                        <span>·</span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${stockStatus.cls}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${stockStatus.dot}`} />
                          {stockStatus.label}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-baseline justify-between gap-1">
                        <div>
                          {Number(product.discountPercent || 0) > 0 ? (() => {
                            const discPct = Number(product.discountPercent);
                            const salePrice = getDiscountedPrice(product.price, discPct);
                            return (
                              <>
                                <div className="flex items-baseline gap-1.5 flex-wrap">
                                  <span className="text-lg font-extrabold text-rose-600">
                                    {formatUSD(salePrice)}
                                  </span>
                                  <span className="text-xs line-through text-stone-400 font-semibold">
                                    {formatUSD(product.price)}
                                  </span>
                                </div>
                                <div className="text-[11px] font-semibold text-stone-500">
                                  ≈ {formatKHR(salePrice)}
                                </div>
                              </>
                            );
                          })() : (
                            <>
                              <span className="text-lg font-extrabold text-[var(--brand-primary)]">
                                {formatUSD(product.price)}
                              </span>
                              <div className="text-[11px] font-semibold text-stone-500">
                                ≈ {formatKHR(product.price)}
                              </div>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={product.stock <= 0}
                          onClick={() =>
                            addToCart(product, product.variants?.[0], 1)
                          }
                          className="p-2 rounded-xl bg-[var(--brand-soft)] hover:bg-[var(--brand-primary)] text-[var(--brand-primary)] hover:text-white border border-[var(--brand-soft-border)] hover:border-[var(--brand-primary)] transition cursor-pointer disabled:opacity-40"
                        >
                          <ShoppingCart className="w-4 h-4" />
                        </button>
                      </div>

                      {Number(product.discountPercent || 0) > 0 && (
                        <div className="mt-2.5 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 text-white text-xs sm:text-sm font-extrabold shadow-xs text-center">
                          <Tag className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            តម្លៃពិសេសបញ្ចុះ {Number(product.discountPercent)}%
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="bg-white border-t border-stone-200 py-5 mt-10">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
          <span>
            © 2026 {shopProfile?.name || 'Private Shop'}
            {shopProfile?.phone ? ` · Tel: ${shopProfile.phone}` : ''}
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            End-to-End Encrypted Storefront
          </span>
        </div>
      </footer>

      {toastMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-stone-900 text-white text-sm font-semibold shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Product Detail Modal */}
      {activeProduct && (
        <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-stone-200">
            <div className="grid grid-cols-1 sm:grid-cols-2">
              <div className="bg-stone-50 aspect-square relative flex items-center justify-center">
                {activeProduct.image ? (
                  <img
                    src={activeProduct.image}
                    alt={activeProduct.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="w-16 h-16 text-stone-300" />
                )}
              </div>

              <div className="p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[var(--brand-soft)] border border-[var(--brand-soft-border)] text-[var(--brand-primary)]">
                      {shopProfile?.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveProduct(null)}
                      className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="text-lg font-extrabold text-stone-900 mt-2">
                    {activeProduct.title}
                  </h3>
                  <p className="text-xs text-stone-500 mt-1.5">
                    {activeProduct.subtitle}
                  </p>

                  {(() => {
                    const buyUnits = getBuyUnitOptions(activeProduct);
                    const currentOpt =
                      buyUnits.find((u) => u.key === selectedBuyUnit) ||
                      buyUnits[0];
                    const activeUnitPrice =
                      currentOpt?.unitPrice ?? Number(activeProduct.price || 0);
                    const totalModalPrice = activeUnitPrice * modalQty;
                    const stockStatus = getBuyerStockStatus(activeProduct.stock);
                    const hasVariants =
                      (activeProduct.variants || []).length > 1 ||
                      (activeProduct.variants?.[0] &&
                        activeProduct.variants[0] !== 'ស្តង់ដារ');
                    const cannotBuySelectedPack =
                      Number(activeProduct.stock || 0) <= 0 ||
                      Number(activeProduct.stock || 0) <
                        (currentOpt?.multiplier || 1);

                    return (
                      <>
                        <div className="mt-4 bg-[var(--brand-soft)] rounded-2xl p-3 border border-[var(--brand-soft-border)]">
                          {Number(activeProduct.discountPercent || 0) > 0 && (
                            <div className="mb-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-rose-600 to-red-500 text-white text-xs sm:text-sm font-extrabold shadow-xs">
                              <Tag className="w-3.5 h-3.5" />
                              <span>
                                តម្លៃពិសេសបញ្ចុះ {Number(activeProduct.discountPercent)}%
                              </span>
                            </div>
                          )}
                          <div className="flex items-baseline justify-between gap-2">
                            <div className="flex items-baseline gap-2 flex-wrap">
                              <span
                                className={`text-2xl font-extrabold ${
                                  Number(activeProduct.discountPercent || 0) > 0
                                    ? 'text-rose-600'
                                    : 'text-[var(--brand-primary)]'
                                }`}
                              >
                                {formatUSD(activeUnitPrice)}
                              </span>
                              {Number(activeProduct.discountPercent || 0) > 0 &&
                                currentOpt?.originalUnitPrice > activeUnitPrice && (
                                  <span className="text-sm line-through text-stone-400 font-bold">
                                    {formatUSD(currentOpt.originalUnitPrice)}
                                  </span>
                                )}
                              <span className="text-xs font-bold text-stone-500">
                                / {currentOpt.label}
                              </span>
                            </div>
                            {modalQty > 1 && (
                              <div className="text-xs font-extrabold text-stone-800">
                                សរុប {formatUSD(totalModalPrice)}
                              </div>
                            )}
                          </div>
                          <div className="text-xs font-bold text-stone-600 flex flex-wrap items-center gap-2 mt-1">
                            <span>≈ {formatKHR(activeUnitPrice)}</span>
                            <span>·</span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${stockStatus.cls}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${stockStatus.dot}`}
                              />
                              {stockStatus.label}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4">
                          <div className="text-xs font-bold text-stone-700 mb-2">
                            ជ្រើសរើសទម្រង់ទិញ (កេស / ឡូ / រាយ):
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {buyUnits.map((opt) => {
                              const active = selectedBuyUnit === opt.key;
                              const notEnough =
                                Number(activeProduct.stock || 0) < opt.multiplier;
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  disabled={notEnough}
                                  onClick={() => setSelectedBuyUnit(opt.key)}
                                  className={`py-2 px-2.5 rounded-xl text-center border transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                                    active
                                      ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)] shadow-xs'
                                      : 'bg-white text-stone-800 border-stone-200 hover:border-[var(--brand-primary)]'
                                  }`}
                                >
                                  <div className="text-xs font-extrabold">
                                    {opt.label}
                                  </div>
                                  <div
                                    className={`text-[10px] font-semibold mt-0.5 ${
                                      active ? 'text-white/85' : 'text-stone-500'
                                    }`}
                                  >
                                    {notEnough ? 'ស្តុកមិនគ្រប់' : opt.subLabel}
                                  </div>
                                  {!notEnough && (
                                    <div
                                      className={`text-[11px] font-extrabold mt-0.5 ${
                                        active ? 'text-amber-200' : 'text-[var(--brand-primary)]'
                                      }`}
                                    >
                                      {formatUSD(opt.unitPrice)}
                                    </div>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {hasVariants && (
                          <div className="mt-3">
                            <div className="text-xs font-bold text-stone-700 mb-1.5">
                              ជ្រើសរើសប្រភេទ:
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {activeProduct.variants.map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => setSelectedVariant(v)}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                                    selectedVariant === v
                                      ? 'bg-stone-900 text-white border-stone-900'
                                      : 'bg-white text-stone-700 border-stone-200'
                                  }`}
                                >
                                  {v}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-stone-700">
                            ចំនួន ({currentOpt.label}):
                          </span>
                          <BulkQtyControl
                            quantity={modalQty}
                            onChange={(val) => setModalQty(val)}
                            unitLabel={currentOpt.label}
                          />
                        </div>

                        <div className="mt-6 grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={cannotBuySelectedPack}
                            onClick={() => {
                              addToCart(
                                activeProduct,
                                selectedVariant,
                                modalQty,
                                currentOpt
                              );
                              setActiveProduct(null);
                            }}
                            className="py-2.5 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs sm:text-sm font-extrabold cursor-pointer disabled:opacity-40"
                          >
                            + ចូលកន្ត្រក
                          </button>
                          <button
                            type="button"
                            disabled={cannotBuySelectedPack}
                            onClick={() => {
                              addToCart(
                                activeProduct,
                                selectedVariant,
                                modalQty,
                                currentOpt
                              );
                              setActiveProduct(null);
                              setCheckoutOpen(true);
                            }}
                            className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-hover)] text-white text-xs sm:text-sm font-extrabold shadow cursor-pointer disabled:opacity-40"
                          >
                            ទិញភ្លាម
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
            <div className="p-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-2 font-extrabold text-stone-900">
                <ShoppingCart className="w-5 h-5 text-[var(--brand-primary)]" />
                <span>កន្ត្រកទំនិញ ({cartCount})</span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-200/70 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-stone-400">
                  <ShoppingCart className="w-12 h-12 mb-2 opacity-30" />
                  <p className="font-bold text-stone-600">កន្ត្រកទំនិញនៅទទេ</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-stone-100/90 border border-stone-200 text-xs">
                    <label className="inline-flex items-center gap-2 font-bold text-stone-800 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allCartSelected}
                        onChange={toggleAllCartSelected}
                        className="w-4 h-4 rounded accent-[var(--brand-primary)] cursor-pointer"
                      />
                      <span>
                        ជ្រើសទាំងអស់ ({selectedCartItems.length}/{cart.length} មុខ)
                      </span>
                    </label>
                    {selectedCartItems.length > 0 && (
                      <button
                        type="button"
                        onClick={removeSelectedCartItems}
                        className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        លុបដែលជ្រើស
                      </button>
                    )}
                  </div>

                  {cart.map((item) => {
                    const isSelected = item.selected !== false;
                    const prod = products.find((p) => p.id === item.productId);
                    const buyOpts = prod ? getBuyUnitOptions(prod) : [];
                    const currentUnitKey = inferCartUnitKey(item, buyOpts);
                    const currentUnitObj = buyOpts.find(
                      (o) => o.key === currentUnitKey
                    );
                    return (
                      <div
                        key={getCartItemKey(item)}
                        className={`flex gap-2.5 p-3 rounded-2xl border transition ${
                          isSelected
                            ? 'border-[var(--brand-primary)]/40 bg-white shadow-xs'
                            : 'border-stone-200 bg-stone-50/70 opacity-75'
                        }`}
                      >
                        <div className="pt-1 shrink-0">
                          <input
                            type="checkbox"
                            aria-label={`ជ្រើស ${item.title}`}
                            checked={isSelected}
                            onChange={() =>
                              toggleCartItemSelected(item.productId, item.variant)
                            }
                            className="w-4 h-4 rounded accent-[var(--brand-primary)] cursor-pointer"
                          />
                        </div>

                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-16 h-16 rounded-xl object-cover shrink-0"
                          />
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-1">
                            <div className="font-bold text-sm text-stone-900 line-clamp-1">
                              {item.title}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                removeCartItem(item.productId, item.variant)
                              }
                              className="p-1 text-stone-400 hover:text-rose-600 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {buyOpts.length > 0 ? (
                              <select
                                aria-label="ជ្រើសខ្នាតទិញ"
                                value={currentUnitKey}
                                onChange={(e) =>
                                  changeCartItemUnit(item, e.target.value)
                                }
                                className="h-7 px-2 rounded-lg border border-stone-200 bg-stone-50 text-[11px] font-bold text-stone-700 cursor-pointer"
                              >
                                {buyOpts.map((opt) => (
                                  <option key={opt.key} value={opt.key}>
                                    {opt.label} ({opt.subLabel}) - {formatUSD(opt.unitPrice)}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-xs text-stone-500">
                                ជម្រើស: {item.variant}
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-extrabold text-[var(--brand-primary)] text-sm">
                                {formatUSD(item.price * item.quantity)}
                              </span>
                              <span className="block text-[10px] text-stone-400 font-semibold">
                                {formatUSD(item.price)} /{' '}
                                {currentUnitObj?.label || 'ឯកតា'}
                              </span>
                            </div>

                            <BulkQtyControl
                              compact
                              quantity={item.quantity}
                              onChange={(val) =>
                                setCartItemQty(item.productId, item.variant, val)
                              }
                              unitLabel={currentUnitObj?.label || ''}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-4 border-t border-stone-200 bg-stone-50 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-bold text-stone-700">
                    សរុបទំនិញបានជ្រើស ({selectedCartItems.length} មុខ):
                  </span>
                  <div className="text-right">
                    <div className="text-xl font-extrabold text-[var(--brand-primary)]">
                      {formatUSD(cartSubtotal)}
                    </div>
                    <div className="text-xs text-stone-500">
                      ({formatKHR(cartSubtotal)})
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={selectedCartItems.length === 0}
                  onClick={() => {
                    setCartOpen(false);
                    setCheckoutOpen(true);
                  }}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-hover)] text-white font-extrabold text-sm shadow-md cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {selectedCartItems.length === 0
                    ? 'សូមធីកជ្រើសទំនិញយ៉ាងតិច ១ មុខ'
                    : `បន្តទៅការកម្មង់ (${selectedCartItems.length} មុខ) →`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-stone-200 overflow-hidden my-6">
            <div
              style={{ backgroundImage: 'var(--brand-store-header)' }}
              className="px-6 py-4 text-white flex items-center justify-between"
            >
              <div>
                <h2 className="text-lg font-extrabold">បំពេញព័ត៌មានកម្មង់ទំនិញ</h2>
                <p className="text-xs text-white/85">
                  ទិន្នន័យរបស់អ្នកត្រូវបានអ៊ីនគ្រីបផ្ញើជូនតែ {shopProfile?.name} ប៉ុណ្ណោះ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handlePlaceOrder}
              className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto"
            >
              {checkoutError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {checkoutError}
                </div>
              )}

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-stone-800 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[var(--brand-primary)]" />
                    ១. ព័ត៌មានអតិថិជន និងទីតាំងទទួលទំនិញ
                  </h3>
                  {(customerName || customerPhone) && (
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="text-emerald-700 font-bold">
                        ✓ រក្សាទុកស្វ័យប្រវត្តិ
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerName('');
                          setCustomerPhone('');
                          setCustomerAddress('');
                        }}
                        className="text-stone-400 hover:text-rose-600 underline cursor-pointer"
                      >
                        ប្តូរឈ្មោះ
                      </button>
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="ឈ្មោះអតិថិជន *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="លេខទូរស័ព្ទ *"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={customerProvince}
                    onChange={(e) => setCustomerProvince(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                  >
                    {CAMBODIA_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    placeholder="អាសយដ្ឋានដឹកជញ្ជូន *"
                    className="sm:col-span-2 w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-stone-200">
                <h3 className="text-sm font-extrabold text-stone-800 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[var(--brand-primary)]" />
                  ២. ជម្រើសដឹកជញ្ជូន (Delivery)
                </h3>
                {activeDeliveryMethods.map((method) => {
                  const checked = selectedDelivery.id === method.id;
                  const feeNum = Number(method.fee || 0);
                  const effectiveFee =
                    freeShippingMin > 0 &&
                    method.id !== 'self_pickup' &&
                    cartSubtotal >= freeShippingMin
                      ? 0
                      : feeNum;
                  return (
                    <label
                      key={method.id}
                      className={`flex items-center justify-between gap-3 p-3 rounded-2xl border cursor-pointer ${
                        checked
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]'
                          : 'border-stone-200'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="deliveryMethod"
                          checked={checked}
                          onChange={() => setDeliveryMethodId(method.id)}
                          className="mt-1 accent-[var(--brand-primary)]"
                        />
                        <div>
                          <div className="text-sm font-bold text-stone-900">
                            {method.name}
                          </div>
                          <div className="text-xs text-stone-500">
                            {method.estimatedTime}
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-stone-900">
                        {effectiveFee === 0 ? (
                          <span className="text-emerald-600">ឥតគិតថ្លៃ</span>
                        ) : (
                          formatUSD(effectiveFee)
                        )}
                      </span>
                    </label>
                  );
                })}
                <input
                  type="text"
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="កំណត់ចំណាំសម្រាប់អ្នកដឹក (ឧ. ទូរស័ព្ទមុនពេលដឹក)"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>

              <div className="space-y-2 pt-3 border-t border-stone-200">
                <h3 className="text-sm font-extrabold text-stone-800 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[var(--brand-primary)]" />
                  ៣. វិធីទូទាត់
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    'KHQR / ABA Pay',
                    'Wing Money',
                    'ទូទាត់ពេលទទួលឥវ៉ាន់ (COD)',
                  ].map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                        paymentMethod === pm
                          ? 'bg-stone-900 text-amber-300 border-stone-900'
                          : 'bg-white text-stone-700 border-stone-200'
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-stone-50 p-4 border border-stone-200 space-y-1.5">
                <div className="flex justify-between text-xs text-stone-600">
                  <span>សរុបទំនិញ:</span>
                  <span className="font-bold">{formatUSD(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-stone-600">
                  <span>ថ្លៃដឹកជញ្ជូន:</span>
                  <span className="font-bold">
                    {deliveryFee === 0 ? 'ឥតគិតថ្លៃ' : formatUSD(deliveryFee)}
                  </span>
                </div>
                <div className="pt-2 border-t border-stone-200 flex justify-between items-baseline">
                  <span className="font-extrabold">សរុបត្រូវបង់:</span>
                  <span className="text-xl font-extrabold text-[var(--brand-primary)]">
                    {formatUSD(grandTotal)} ({formatKHR(grandTotal)})
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-hover)] text-white font-extrabold text-sm shadow-lg cursor-pointer"
              >
                {submitting ? 'កំពុងអ៊ីនគ្រីប & បញ្ជូន...' : 'បញ្ជាក់ការកម្មង់ឥឡូវនេះ ✓'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Order Placed Modal (Immediately notifies Seller & opens Chat + Payment) */}
      {placedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl space-y-4 my-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                  <PackageCheck className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-stone-900">
                    ការកម្មង់ត្រូវបានបញ្ជូនជូនអ្នកលក់ភ្លាមៗ!
                  </h2>
                  <p className="text-xs text-stone-600">
                    សារកម្មង់ ({placedOrder.invoiceNumber}) បានលោតជូន {shopProfile?.name} រួចរាល់ — អ្នកអាចជជែក និងបង់ប្រាក់ខាងក្រោម៖
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPlacedOrder(null)}
                className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[68vh] overflow-y-auto space-y-4">
              <OrderChatBox
                role="customer"
                order={placedOrder}
                sellerBankAccount={shopProfile?.publicBankAccount}
                onSendMessage={(payload) =>
                  handleSendBuyerMessage(placedOrder, payload)
                }
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPlacedOrder(null)}
                className="px-5 py-2 rounded-xl bg-[var(--brand-primary)] text-white text-sm font-extrabold cursor-pointer"
              >
                បន្តទិញទំនិញទៀត
              </button>
            </div>
          </div>
        </div>
      )}

      {/* My Orders Modal */}
      {ordersModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="font-extrabold text-stone-900 flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-[var(--brand-primary)]" />
                <span>ការកម្មង់របស់ខ្ញុំ ({myOrders.length})</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOrdersModalOpen(false);
                  setViewingInvoiceOrder(null);
                }}
                className="w-8 h-8 rounded-full bg-stone-200/80 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {viewingInvoiceOrder ? (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setViewingInvoiceOrder(null)}
                    className="text-xs font-bold text-[var(--brand-primary)] hover:underline cursor-pointer"
                  >
                    ← ត្រឡប់ទៅបញ្ជីការកម្មង់
                  </button>
                  <OrderChatBox
                    role="customer"
                    order={viewingInvoiceOrder}
                    sellerBankAccount={shopProfile?.publicBankAccount}
                    onSendMessage={(payload) =>
                      handleSendBuyerMessage(viewingInvoiceOrder, payload)
                    }
                  />
                </div>
              ) : myOrders.length === 0 ? (
                <div className="py-12 text-center text-stone-500 text-sm">
                  អ្នកមិនទាន់មានការកម្មង់នៅក្នុងឧបករណ៍នេះទេ
                </div>
              ) : (
                myOrders.map((ord) => {
                  const statusMeta =
                    ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
                  const payMeta = ord.paymentStatus
                    ? PAYMENT_STATUS_META[ord.paymentStatus]
                    : null;
                  return (
                    <div
                      key={ord.id}
                      className="p-4 rounded-2xl border border-stone-200 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-extrabold text-[var(--brand-primary)]">
                            {ord.invoiceNumber}
                          </span>
                          <span className="text-xs text-stone-400 ml-2">
                            {formatKhmerDate(ord.createdAt)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {payMeta && (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${payMeta.color}`}
                            >
                              {payMeta.label}
                            </span>
                          )}
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusMeta.color}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                      </div>
                      <div className="text-xs text-stone-600 flex justify-between">
                        <span>{ord.delivery?.methodName}</span>
                        <strong className="text-stone-900">
                          {formatUSD(ord.grandTotal)}
                        </strong>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        {(ord.messages || []).length > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--brand-primary)]">
                            <MessageCircle className="w-3.5 h-3.5" />
                            មាន {ord.messages.length} សារជជែក
                          </span>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={() => setViewingInvoiceOrder(ord)}
                          className="text-xs font-bold px-3.5 py-1.5 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-soft-border)] cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>ជជែក & បង់ប្រាក់ →</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Live Received Invoice + Bank Account Modal */}
      {receivedInvoiceOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl space-y-4 my-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Landmark className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-stone-900">
                    វិក្កយបត្រ & គណនីធនាគារពី {shopProfile?.name}
                  </h2>
                  <p className="text-xs text-stone-600">
                    សូមបាញ់ប្រាក់ចូលគណនីធនាគារខាងក្រោមសម្រាប់{' '}
                    <strong className="text-[var(--brand-primary)]">
                      {receivedInvoiceOrder.invoiceNumber}
                    </strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceivedInvoiceOrder(null)}
                className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto space-y-4">
              <OrderChatBox
                role="customer"
                order={receivedInvoiceOrder}
                sellerBankAccount={shopProfile?.publicBankAccount}
                onSendMessage={(payload) =>
                  handleSendBuyerMessage(receivedInvoiceOrder, payload)
                }
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setReceivedInvoiceOrder(null)}
                className="px-5 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold cursor-pointer"
              >
                បិទ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Profile / Name Setup Modal */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-stone-200 overflow-hidden my-6">
            <div
              style={{ backgroundImage: 'var(--brand-store-header)' }}
              className="px-5 py-4 text-white flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold">
                    កំណត់ឈ្មោះ & ព័ត៌មានអតិថិជន
                  </h2>
                  <p className="text-[11px] text-white/85">
                    រក្សាទុកក្នុងទូរស័ព្ទម្ដង កម្មង់លើកក្រោយមិនបាច់វាយឡើងវិញទេ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  ឈ្មោះអតិថិជន *
                </label>
                <input
                  type="text"
                  required
                  value={profileDraft.name}
                  onChange={(e) =>
                    setProfileDraft((d) => ({ ...d, name: e.target.value }))
                  }
                  placeholder="បញ្ចូលឈ្មោះរបស់អ្នក..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  លេខទូរស័ព្ទ *
                </label>
                <input
                  type="tel"
                  required
                  value={profileDraft.phone}
                  onChange={(e) =>
                    setProfileDraft((d) => ({ ...d, phone: e.target.value }))
                  }
                  placeholder="0xx xxx xxx"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  ខេត្ត / ក្រុង
                </label>
                <select
                  value={profileDraft.province}
                  onChange={(e) =>
                    setProfileDraft((d) => ({ ...d, province: e.target.value }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm bg-white"
                >
                  {CAMBODIA_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  អាសយដ្ឋានដឹកជញ្ជូន
                </label>
                <input
                  type="text"
                  value={profileDraft.address}
                  onChange={(e) =>
                    setProfileDraft((d) => ({ ...d, address: e.target.value }))
                  }
                  placeholder="ផ្ទះលេខ / ផ្លូវ / សង្កាត់ / ខណ្ឌ..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                />
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                {(customerName || customerPhone || customerAddress) ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerName('');
                      setCustomerPhone('');
                      setCustomerProvince('ភ្នំពេញ');
                      setCustomerAddress('');
                      setProfileModalOpen(false);
                      showToast('បានលុបព័ត៌មានអតិថិជនចាស់រួចរាល់');
                    }}
                    className="px-3 py-2.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 cursor-pointer"
                  >
                    សម្អាតព័ត៌មាន
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
                  >
                    បោះបង់
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-hover)] text-white text-xs font-extrabold shadow cursor-pointer"
                  >
                    រក្សាទុកឈ្មោះ ✓
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
