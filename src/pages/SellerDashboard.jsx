import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Volume2,
  VolumeX,
  FileText,
  Package,
  Truck,
  DollarSign,
  Plus,
  Minus,
  CheckCheck,
  ExternalLink,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  CheckCircle2,
  Radio,
  ImagePlus,
  Upload,
  Send,
  Landmark,
  Copy,
  Check,
  X,
  QrCode,
  BadgeCheck,
  Store,
  Link2,
  Settings,
  Lock,
  LogOut,
  ShieldCheck,
  KeyRound,
  Pencil,
  Palette,
  Crown,
  Tag,
  Calendar,
  MessageCircle,
} from 'lucide-react';
import { KhmerLogo } from '../components/KhmerLogo';
import { InvoiceView } from '../components/InvoiceView';
import { OrderChatBox } from '../components/OrderChatBox';
import {
  APP_THEMES,
  DEFAULT_DELIVERY_CONFIG,
  EXCHANGE_RATE,
  INVOICE_STYLES,
  ORDER_STATUS_META,
  PAYMENT_STATUS_META,
  buildInvoiceShareText,
  formatKHR,
  formatKhmerDate,
  formatUSD,
  getAppLogo,
  getAppTheme,
  playOrderBell,
} from '../utils/format';

const PRESET_DESCRIPTIONS = [
  'គុណភាពល្អ 100%',
  'សាច់ទន់ ពាក់ស្រួលខ្លួន',
  'ទំនិញថ្មី ទាន់សម័យ',
  'ឆ្ងាញ់ ស្អាត មានអនាម័យ',
  'ធានាគុណភាពលេខ ១',
  'មានស្តុកស្រាប់ ដឹកជញ្ជូនរហ័ស',
];
import {
  compressImageToDataUrl,
  computeAuthToken,
  decryptJson,
  derivePasswordKey,
  encryptJson,
  exportAesKeyB64Url,
  generateAesKey,
  generateSellerKeyPair,
  importAesKeyB64Url,
  randomB64,
  unwrapOrderKeyAsSeller,
} from '../utils/crypto';

const SESSION_KEY = 'pkk_e2ee_seller_session';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function SellerDashboard({ initialMode = 'register', onNavigateHome }) {
  // Unlocked zero-knowledge session (persisted in localStorage so Add to Home Screen stays logged in permanently)
  const [session, setSession] = useState(() => {
    try {
      const raw =
        localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
      if (raw && !localStorage.getItem(SESSION_KEY)) {
        localStorage.setItem(SESSION_KEY, raw);
      }
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Auth gate state
  const [authMode, setAuthMode] = useState(
    initialMode === 'register' ? 'register' : 'login'
  );
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Login form
  const [loginSlug, setLoginSlug] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form
  const [regName, setRegName] = useState('');
  const [regSlug, setRegSlug] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regTagline, setRegTagline] = useState('');
  const [regLogo, setRegLogo] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regBankName, setRegBankName] = useState('ABA Bank');
  const [regQrImage, setRegQrImage] = useState('');
  const regLogoRef = useRef(null);
  const regQrRef = useRef(null);

  // Decrypted private workspace data
  const [shopProfile, setShopProfile] = useState({
    name: '',
    tagline: '',
    phone: '',
    address: '',
    logo: '',
    logoPresetId: '',
    brands: [],
    deliveryConfig: DEFAULT_DELIVERY_CONFIG,
    themeId: 'sunset_orange',
    invoiceStyleId: 'modern_classic',
  });
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [bankAccount, setBankAccount] = useState({
    bankName: 'ABA Bank',
    accountName: '',
    accountNumber: '',
    qrImage: '',
    note: 'សូមបាញ់ប្រាក់តាមលេខគណនី ឬស្កេន KHQR ខាងលើ រួចផ្ញើស្លីបបាញ់ប្រាក់មកវិញ',
  });
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [publicOrigin, setPublicOrigin] = useState('');
  const [storageMode, setStorageMode] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [activeTab, setActiveTab] = useState('invoices'); // 'invoices' | 'products' | 'delivery' | 'settings' | 'revenue'
  const [productSubTab, setProductSubTab] = useState('choose'); // 'choose' | 'add' | 'list'
  const [productAddedNotice, setProductAddedNotice] = useState('');
  const [revenueSearch, setRevenueSearch] = useState('');
  const [revenueDateFilter, setRevenueDateFilter] = useState('');

  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(true);
  soundEnabledRef.current = soundEnabled;
  const [pushStatus, setPushStatus] = useState('checking'); // 'checking' | 'unsupported' | 'prompt' | 'granted' | 'denied'
  const [enablingPush, setEnablingPush] = useState(false);

  const [sseConnected, setSseConnected] = useState(false);
  const [bellPopupOpen, setBellPopupOpen] = useState(false);
  const [incomingAlert, setIncomingAlert] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [copiedShopLink, setCopiedShopLink] = useState(false);

  // Driver / tracking & delivery management state
  const [driverInput, setDriverInput] = useState('');
  const [savingDriver, setSavingDriver] = useState(false);
  const [deliveryFilter, setDeliveryFilter] = useState('all');
  const [deliverySearch, setDeliverySearch] = useState('');
  const [driverDrafts, setDriverDrafts] = useState({});
  const [savingDriverId, setSavingDriverId] = useState(null);
  const [deliveryConfig, setDeliveryConfig] = useState(DEFAULT_DELIVERY_CONFIG);
  const [savingDeliveryCfg, setSavingDeliveryCfg] = useState(false);
  const [deliveryCfgSavedMsg, setDeliveryCfgSavedMsg] = useState('');

  // Add product form
  const [newProdTitle, setNewProdTitle] = useState('');
  const [newProdSubtitle, setNewProdSubtitle] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('khmer_craft');
  const [newProdBrand, setNewProdBrand] = useState('');
  const [sellerBrandFilter, setSellerBrandFilter] = useState('all');
  const [newBrandInput, setNewBrandInput] = useState('');
  const [savingBrands, setSavingBrands] = useState(false);
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdDozenPrice, setNewProdDozenPrice] = useState('');
  const [newProdCasePrice, setNewProdCasePrice] = useState('');
  const [newProdDiscount, setNewProdDiscount] = useState('');
  const [bulkDiscountInput, setBulkDiscountInput] = useState('');
  const [applyingBulkDiscount, setApplyingBulkDiscount] = useState(false);
  const [priceCurrency, setPriceCurrency] = useState('USD'); // 'USD' | 'KHR'
  const [newProdStock, setNewProdStock] = useState('1');
  const [stockUnit, setStockUnit] = useState('case'); // 'case' | 'dozen' | 'piece'
  const [unitsPerPack, setUnitsPerPack] = useState('24');
  const [newProdImage, setNewProdImage] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [creatingProduct, setCreatingProduct] = useState(false);
  const fileInputRef = useRef(null);

  // Edit product modal state
  const [editingProduct, setEditingProduct] = useState(null);
  const [editProdForm, setEditProdForm] = useState({
    title: '',
    subtitle: '',
    category: 'cosmetics',
    brand: '',
    price: '',
    dozenPrice: '',
    casePrice: '',
    discountPercent: '',
    currency: 'USD',
    stock: '0',
    extraPieces: '0',
    stockUnit: 'piece',
    unitsPerPack: '1',
    image: '',
  });
  const [savingEditProduct, setSavingEditProduct] = useState(false);
  const [uploadingEditImage, setUploadingEditImage] = useState(false);
  const [editUploadError, setEditUploadError] = useState('');
  const editFileInputRef = useRef(null);

  // Send Invoice + Bank modal
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [sendingInvoice, setSendingInvoice] = useState(false);
  const [sendSuccessOrder, setSendSuccessOrder] = useState(null);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [copiedShareText, setCopiedShareText] = useState(false);
  const qrFileInputRef = useRef(null);

  // Settings form
  const [savingShop, setSavingShop] = useState(false);
  const [shopSavedMsg, setShopSavedMsg] = useState('');
  const editShopLogoRef = useRef(null);

  const saveSession = (nextSession) => {
    setSession(nextSession);
    if (nextSession) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } else {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
    }
  };

  // Decrypt all products & orders locally in browser using Seller's unlocked keys
  const decryptWorkspaceData = async (activeSession, rawShop, rawProducts, rawOrders) => {
    const catalogKey = await importAesKeyB64Url(activeSession.catalogKeyB64Url);
    const sellerSecretKey = await importAesKeyB64Url(activeSession.sellerSecretKeyB64Url);

    let parsedProf = null;
    if (rawShop?.encryptedProfile) {
      const prof = await decryptJson(catalogKey, rawShop.encryptedProfile);
      if (prof) {
        parsedProf = {
          ...prof,
          logoPresetId: prof.logoPresetId || '',
          brands: Array.isArray(prof.brands) ? prof.brands : [],
          deliveryConfig: prof.deliveryConfig || DEFAULT_DELIVERY_CONFIG,
          themeId: prof.themeId || 'sunset_orange',
          invoiceStyleId: prof.invoiceStyleId || 'modern_classic',
        };
        setShopProfile(parsedProf);
        if (prof.deliveryConfig) {
          setDeliveryConfig(prof.deliveryConfig);
        }
      }
    }
    if (rawShop?.encryptedBankAccount) {
      const bank = await decryptJson(sellerSecretKey, rawShop.encryptedBankAccount);
      if (bank) {
        setBankAccount(bank);
        // Auto-sync Seller's encrypted QR/Bank for instant buyer checkout if not yet synced
        if (
          parsedProf &&
          !parsedProf.publicBankAccount &&
          (bank.qrImage || bank.accountNumber)
        ) {
          const syncedProfile = { ...parsedProf, publicBankAccount: bank };
          setShopProfile(syncedProfile);
          encryptJson(catalogKey, syncedProfile)
            .then((encryptedProfile) =>
              fetch('/api/seller/shop', {
                method: 'PATCH',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${activeSession.sessionToken}`,
                },
                body: JSON.stringify({ encryptedProfile }),
              })
            )
            .catch(() => {});
        }
      }
    }

    const decryptedProducts = [];
    for (const rp of rawProducts || []) {
      try {
        const plain = await decryptJson(catalogKey, rp.encryptedData);
        if (plain) {
          decryptedProducts.push({ id: rp.id, shopId: rp.shopId, ...plain });
        }
      } catch {
        // skip corrupted blob
      }
    }
    setProducts(decryptedProducts);

    const decryptedOrders = [];
    for (const ro of rawOrders || []) {
      try {
        const orderKeyB64Url = await unwrapOrderKeyAsSeller(
          activeSession.privateKeyJwk,
          ro.encryptedOrderKeyForSeller
        );
        const orderKey = await importAesKeyB64Url(orderKeyB64Url);
        const orderBody = await decryptJson(orderKey, ro.encryptedOrder);
        if (!orderBody) continue;

        let bankInfo = null;
        if (ro.encryptedBankPayload) {
          const bankDec = await decryptJson(orderKey, ro.encryptedBankPayload);
          bankInfo = bankDec?.bankInfo || null;
        }

        let driverInfo = orderBody.delivery?.driverInfo || '';
        if (ro.encryptedDeliveryUpdate) {
          const delDec = await decryptJson(orderKey, ro.encryptedDeliveryUpdate);
          if (delDec?.driverInfo !== undefined) driverInfo = delDec.driverInfo;
        }

        let paymentProof = null;
        if (ro.encryptedPaymentProof) {
          paymentProof = await decryptJson(orderKey, ro.encryptedPaymentProof);
        }

        const decryptedMessages = [];
        for (const rm of ro.messages || []) {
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

        decryptedOrders.push({
          id: ro.id,
          shopId: ro.shopId,
          invoiceNumber: ro.invoiceNumber,
          createdAt: ro.createdAt,
          status: ro.status,
          paymentStatus: ro.paymentStatus,
          sellerRead: ro.sellerRead,
          sentToCustomer: ro.sentToCustomer,
          sentAt: ro.sentAt,
          orderKeyB64Url,
          ...orderBody,
          delivery: {
            ...(orderBody.delivery || {}),
            driverInfo,
          },
          bankInfo,
          paymentProof,
          messages: decryptedMessages,
        });
      } catch {
        // skip undecryptable order
      }
    }
    setOrders(decryptedOrders);
    setSelectedOrderId((prev) =>
      prev && decryptedOrders.some((o) => o.id === prev) ? prev : null
    );
  };

  const fetchSellerWorkspace = async (activeSession) => {
    if (!activeSession?.sessionToken) return;
    try {
      const headers = { Authorization: `Bearer ${activeSession.sessionToken}` };
      const [meRes, prodRes, ordRes, metaRes] = await Promise.all([
        fetch('/api/seller/me', { headers }),
        fetch('/api/seller/products', { headers }),
        fetch('/api/seller/orders', { headers }),
        fetch('/api/meta'),
      ]);
      if (meRes.status === 401) {
        saveSession(null);
        return;
      }
      const meData = await meRes.json();
      const prodData = await prodRes.json();
      const ordData = await ordRes.json();
      const metaData = await metaRes.json();

      setCategories((metaData.categories || []).filter((c) => c.id !== 'all'));
      if (metaData.publicOrigin) setPublicOrigin(metaData.publicOrigin);
      if (metaData.storageMode) setStorageMode(metaData.storageMode);
      setUnreadCount(ordData.unreadCount || 0);
      await decryptWorkspaceData(
        activeSession,
        meData.shop,
        prodData.products,
        ordData.orders
      );
    } catch (err) {
      console.error('Failed loading private seller workspace:', err);
    }
  };

  useEffect(() => {
    if (session) {
      fetchSellerWorkspace(session);
    } else {
      fetch('/api/meta')
        .then((r) => r.json())
        .then((d) => {
          setCategories((d.categories || []).filter((c) => c.id !== 'all'));
          if (d.publicOrigin) setPublicOrigin(d.publicOrigin);
          if (d.storageMode) setStorageMode(d.storageMode);
        })
        .catch(() => {});
    }
  }, [session?.sessionToken]);

  const sessionRef = useRef(null);
  sessionRef.current = session;
  const seenUnreadIdsRef = useRef(new Set());

  // Live SSE + Serverless polling fallback (rings bell even on Vercel Serverless)
  useEffect(() => {
    if (!session?.shopId) return;

    const handleReloadOrders = async (triggerBell) => {
      const cur = sessionRef.current;
      if (!cur) return;
      const headers = { Authorization: `Bearer ${cur.sessionToken}` };
      const [ordRes, prodRes, meRes] = await Promise.all([
        fetch('/api/seller/orders', { headers }),
        fetch('/api/seller/products', { headers }),
        fetch('/api/seller/me', { headers }),
      ]);
      if (!ordRes.ok) return;
      const ordData = await ordRes.json();
      const prodData = await prodRes.json();
      const meData = await meRes.json();

      for (const o of ordData.orders || []) {
        if (!o.sellerRead) {
          seenUnreadIdsRef.current.add(
            `${o.id}:${o.paymentStatus || ''}:${(o.messages || []).length}`
          );
        }
      }

      setUnreadCount(ordData.unreadCount || 0);
      await decryptWorkspaceData(cur, meData.shop, prodData.products, ordData.orders);

      if (triggerBell) {
        if (soundEnabledRef.current) playOrderBell();
        if (ordData.orders?.[0]) {
          try {
            const firstRaw = ordData.orders[0];
            const okB64 = await unwrapOrderKeyAsSeller(
              cur.privateKeyJwk,
              firstRaw.encryptedOrderKeyForSeller
            );
            const okKey = await importAesKeyB64Url(okB64);
            const body = await decryptJson(okKey, firstRaw.encryptedOrder);
            if (body) {
              setIncomingAlert({
                id: firstRaw.id,
                invoiceNumber: firstRaw.invoiceNumber,
                customer: body.customer,
                grandTotal: body.grandTotal,
              });
              if (
                typeof Notification !== 'undefined' &&
                Notification.permission === 'granted' &&
                document.hidden &&
                'serviceWorker' in navigator
              ) {
                navigator.serviceWorker.ready
                  .then((reg) =>
                    reg.showNotification(
                      `🔔 បាន Order ពីឈ្មោះ ${body.customer?.name || 'អតិថិជន'}`,
                      {
                        body: `សរុប ${formatUSD(body.grandTotal)} · ចុចដើម្បីមើលអីវ៉ាន់ & វិក្កយបត្រ`,
                        icon: '/app-logo.png',
                        vibrate: [250, 100, 250],
                        tag: firstRaw.invoiceNumber,
                        renotify: true,
                      }
                    )
                  )
                  .catch(() => {});
              }
            }
          } catch {
            // ignore
          }
        }
      }
    };

    const es = new EventSource('/api/notifications/stream');
    es.addEventListener('connected', () => setSseConnected(true));
    es.onerror = () => setSseConnected(false);

    es.addEventListener('new-order', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.shopId !== sessionRef.current?.shopId) return;
        handleReloadOrders(true);
      } catch {
        // ignore
      }
    });

    es.addEventListener('payment-submitted', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.shopId !== sessionRef.current?.shopId) return;
        handleReloadOrders(true);
      } catch {
        // ignore
      }
    });

    es.addEventListener('new-message', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.shopId !== sessionRef.current?.shopId) return;
        handleReloadOrders(data.sender === 'customer');
      } catch {
        // ignore
      }
    });

    es.addEventListener('order-updated', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.shopId !== sessionRef.current?.shopId) return;
        handleReloadOrders(false);
      } catch {
        // ignore
      }
    });

    es.addEventListener('products-updated', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.shopId !== sessionRef.current?.shopId) return;
        handleReloadOrders(false);
      } catch {
        // ignore
      }
    });

    // Polling fallback for Vercel Serverless (every 4 seconds)
    const pollTimer = setInterval(async () => {
      const cur = sessionRef.current;
      if (!cur) return;
      try {
        const res = await fetch('/api/seller/orders', {
          headers: { Authorization: `Bearer ${cur.sessionToken}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        let hasNewAlert = false;
        for (const o of data.orders || []) {
          const sig = `${o.id}:${o.paymentStatus || ''}:${(o.messages || []).length}`;
          if (!o.sellerRead && !seenUnreadIdsRef.current.has(sig)) {
            hasNewAlert = true;
            break;
          }
        }
        if (hasNewAlert) {
          handleReloadOrders(true);
        }
      } catch {
        // ignore
      }
    }, 4000);

    return () => {
      clearInterval(pollTimer);
      es.close();
    };
  }, [session?.shopId]);

  // Register a brand new private zero-knowledge seller shop
  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!regName.trim() || !regPhone.trim() || !regAddress.trim() || !regPassword || regPassword.length < 4) {
      setAuthError('សូមបញ្ចូលឈ្មោះអាជីវកម្ម លេខទូរស័ព្ទទំនាក់ទំនង អាសយដ្ឋានហាង និងពាក្យសម្ងាត់ (យ៉ាងតិច ៤ ខ្ទង់)');
      return;
    }

    setAuthBusy(true);
    try {
      const cleanedSlug =
        regSlug
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-+|-+$/g, '') || `shop-${Math.floor(1000 + Math.random() * 9000)}`;

      const salt = randomB64(16);
      const passwordKey = await derivePasswordKey(regPassword, salt);
      const catalogKey = await generateAesKey();
      const catalogKeyB64Url = await exportAesKeyB64Url(catalogKey);
      const sellerSecretKey = await generateAesKey();
      const sellerSecretKeyB64Url = await exportAesKeyB64Url(sellerSecretKey);
      const { publicKeyJwk, privateKeyJwk } = await generateSellerKeyPair();

      const encryptedVault = await encryptJson(passwordKey, {
        privateKeyJwk,
        catalogKeyB64Url,
        sellerSecretKeyB64Url,
      });

      const bankPayload = {
        bankName: regBankName.trim() || 'ABA Bank',
        accountName: regName.trim(),
        accountNumber: '',
        qrImage: regQrImage,
        note: 'សូមស្កេន QR Code ខាងលើដើម្បីបាញ់ប្រាក់ រួចផ្ញើស្លីបបាញ់ប្រាក់មកវិញ',
      };
      const profilePayload = {
        name: regName.trim(),
        tagline: regTagline.trim() || 'ទំនិញគុណភាពល្អ និងសេវាកម្មរហ័សទាន់ចិត្ត',
        phone: regPhone.trim(),
        address: regAddress.trim(),
        logo: regLogo,
        publicBankAccount: bankPayload,
      };

      const encryptedProfile = await encryptJson(catalogKey, profilePayload);
      const encryptedBankAccount = await encryptJson(sellerSecretKey, bankPayload);
      const authToken = await computeAuthToken(cleanedSlug, regPassword);

      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: cleanedSlug,
          salt,
          authToken,
          encryptedVault,
          publicKeyJwk,
          encryptedProfile,
          encryptedBankAccount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'មិនអាចបង្កើតគណនីបានទេ');
        return;
      }

      const nextSession = {
        sessionToken: data.sessionToken,
        shopId: data.shop.id,
        slug: data.shop.slug,
        publicKeyJwk,
        privateKeyJwk,
        catalogKeyB64Url,
        sellerSecretKeyB64Url,
      };
      setShopProfile(profilePayload);
      setBankAccount(bankPayload);
      saveSession(nextSession);
      setActiveTab('products');
    } catch (err) {
      console.error(err);
      setAuthError('មានបញ្ហាក្នុងការអ៊ីនគ្រីបទិន្នន័យ (សូមប្រើ localhost ឬ HTTPS)');
    } finally {
      setAuthBusy(false);
    }
  };

  // Unlock existing private seller account
  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    const slug = loginSlug.trim().toLowerCase();
    if (!slug || !loginPassword) {
      setAuthError('សូមបញ្ចូលកូដលីងហាង និងពាក្យសម្ងាត់');
      return;
    }
    setAuthBusy(true);
    try {
      const chalRes = await fetch(`/api/auth/challenge/${encodeURIComponent(slug)}`);
      const chalData = await chalRes.json();
      if (!chalRes.ok) {
        setAuthError(chalData.error || 'រកមិនឃើញគណនីហាងនេះទេ');
        return;
      }

      const authToken = await computeAuthToken(chalData.slug, loginPassword);
      const loginRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: chalData.slug, authToken }),
      });
      const loginData = await loginRes.json();
      if (!loginRes.ok) {
        setAuthError(loginData.error || 'ពាក្យសម្ងាត់មិនត្រឹមត្រូវ');
        return;
      }

      const passwordKey = await derivePasswordKey(loginPassword, loginData.shop.salt);
      const vault = await decryptJson(passwordKey, loginData.shop.encryptedVault);
      if (!vault) {
        setAuthError('មិនអាចដោះសោទិន្នន័យអ៊ីនគ្រីបបានទេ');
        return;
      }

      const nextSession = {
        sessionToken: loginData.sessionToken,
        shopId: loginData.shop.id,
        slug: loginData.shop.slug,
        publicKeyJwk: loginData.shop.publicKeyJwk,
        privateKeyJwk: vault.privateKeyJwk,
        catalogKeyB64Url: vault.catalogKeyB64Url,
        sellerSecretKeyB64Url: vault.sellerSecretKeyB64Url,
      };
      saveSession(nextSession);
      setLoginPassword('');
    } catch {
      setAuthError('លេខសម្គាល់ហាង ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    if (session?.sessionToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.sessionToken}` },
      }).catch(() => {});
    }
    saveSession(null);
    setOrders([]);
    setProducts([]);
  };

  const selectedOrder = useMemo(
    () =>
      selectedOrderId
        ? orders.find((o) => o.id === selectedOrderId) || null
        : null,
    [orders, selectedOrderId]
  );

  useEffect(() => {
    setDriverInput(selectedOrder?.delivery?.driverInfo || '');
  }, [selectedOrder?.id, selectedOrder?.delivery?.driverInfo]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.trim().toLowerCase();
        const match =
          o.invoiceNumber.toLowerCase().includes(q) ||
          o.customer?.name?.toLowerCase().includes(q) ||
          o.customer?.phone?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [orders, statusFilter, orderSearch]);

  const totalRevenue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + Number(o.grandTotal || 0), 0),
    [orders]
  );

  const revenueReport = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelled');
    const toDateKey = (iso) => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    };

    const filteredValidOrders = validOrders.filter((o) => {
      if (revenueDateFilter && toDateKey(o.createdAt) !== revenueDateFilter) {
        return false;
      }
      if (revenueSearch.trim()) {
        const q = revenueSearch.trim().toLowerCase();
        const matchOrder =
          (o.invoiceNumber || '').toLowerCase().includes(q) ||
          (o.customer?.name || '').toLowerCase().includes(q) ||
          (o.items || []).some((it) =>
            (it.title || '').toLowerCase().includes(q)
          );
        if (!matchOrder) return false;
      }
      return true;
    });

    const productMap = new Map();
    const saleLines = [];
    let itemSubtotalSum = 0;
    let deliveryFeeSum = 0;
    let grandTotalSum = 0;

    for (const ord of filteredValidOrders) {
      itemSubtotalSum += Number(ord.subtotal || 0);
      deliveryFeeSum += Number(ord.deliveryFee || 0);
      grandTotalSum += Number(ord.grandTotal || 0);

      for (const it of ord.items || []) {
        const qty = Number(it.quantity || 0);
        const lineTotal =
          it.lineTotal != null
            ? Number(it.lineTotal)
            : Number((Number(it.unitPrice || 0) * qty).toFixed(2));
        const key = it.productId || it.title || 'unknown';
        const existing = productMap.get(key) || {
          key,
          title: it.title || 'ទំនិញ',
          image: it.image || '',
          totalQty: 0,
          totalRevenue: 0,
          orderCount: 0,
          dates: [],
        };
        existing.totalQty += qty;
        existing.totalRevenue = Number(
          (existing.totalRevenue + lineTotal).toFixed(2)
        );
        existing.orderCount += 1;
        existing.dates.push({
          orderId: ord.id,
          invoiceNumber: ord.invoiceNumber,
          createdAt: ord.createdAt,
          customerName: ord.customer?.name || 'អតិថិជន',
          variant: it.variant || '',
          qty,
          lineTotal,
        });
        if (!existing.image && it.image) existing.image = it.image;
        productMap.set(key, existing);

        saleLines.push({
          id: `${ord.id}-${key}-${it.variant || ''}-${saleLines.length}`,
          orderId: ord.id,
          invoiceNumber: ord.invoiceNumber,
          createdAt: ord.createdAt,
          customerName: ord.customer?.name || 'អតិថិជន',
          customerPhone: ord.customer?.phone || '',
          status: ord.status,
          productTitle: it.title || 'ទំនិញ',
          variant: it.variant || '',
          image: it.image || '',
          qty,
          unitPrice: Number(it.unitPrice || 0),
          lineTotal,
        });
      }
    }

    const byProduct = [...productMap.values()].sort(
      (a, b) => b.totalRevenue - a.totalRevenue
    );

    return {
      orderCount: filteredValidOrders.length,
      itemSubtotalSum: Number(itemSubtotalSum.toFixed(2)),
      deliveryFeeSum: Number(deliveryFeeSum.toFixed(2)),
      grandTotalSum: Number(grandTotalSum.toFixed(2)),
      byProduct,
      saleLines,
      todayKey: toDateKey(new Date().toISOString()),
    };
  }, [orders, revenueSearch, revenueDateFilter]);

  const activeDeliveries = useMemo(
    () =>
      orders.filter((o) => o.status === 'preparing' || o.status === 'shipping')
        .length,
    [orders]
  );

  const allBrands = useMemo(() => {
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

  const filteredSellerProducts = useMemo(() => {
    if (sellerBrandFilter === 'all') return products;
    return products.filter(
      (p) => (p.brand || '').trim() === sellerBrandFilter
    );
  }, [products, sellerBrandFilter]);

  const saveShopProfilePatch = async (patch) => {
    if (!session) return false;
    const nextProfile = { ...shopProfile, ...patch };
    const catalogKey = await importAesKeyB64Url(session.catalogKeyB64Url);
    const encryptedProfile = await encryptJson(catalogKey, nextProfile);
    const res = await fetch('/api/seller/shop', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.sessionToken}`,
      },
      body: JSON.stringify({ encryptedProfile }),
    });
    if (res.ok) {
      setShopProfile(nextProfile);
      return true;
    }
    return false;
  };

  const saveShopBrands = async (nextBrands) => {
    if (!session) return;
    setSavingBrands(true);
    try {
      await saveShopProfilePatch({ brands: nextBrands });
    } finally {
      setSavingBrands(false);
    }
  };

  useEffect(() => {
    if (!session?.shopId) return;
    if (
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      setPushStatus('unsupported');
      return;
    }
    navigator.serviceWorker
      .register('/sw.js')
      .then(async (reg) => {
        if (Notification.permission === 'denied') {
          setPushStatus('denied');
          return;
        }
        const sub = await reg.pushManager.getSubscription();
        if (sub && Notification.permission === 'granted') {
          setPushStatus('granted');
          fetch('/api/seller/push-subscribe', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.sessionToken}`,
            },
            body: JSON.stringify({ subscription: sub.toJSON() }),
          }).catch(() => {});
        } else {
          setPushStatus('prompt');
        }
      })
      .catch(() => setPushStatus('unsupported'));
  }, [session?.shopId, session?.sessionToken]);

  const enableBackgroundPush = async () => {
    if (!session?.sessionToken) return;
    if (!('Notification' in window) || !('serviceWorker' in navigator)) return;
    setEnablingPush(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setPushStatus(perm === 'denied' ? 'denied' : 'prompt');
        return;
      }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const keyRes = await fetch('/api/push/vapid-public-key');
      const keyData = await keyRes.json();
      if (!keyData.publicKey) return;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
        });
      }
      await fetch('/api/seller/push-subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      setPushStatus('granted');
      playOrderBell();
      reg.showNotification('🔔 បានបើកកណ្តឹងដំណឹងក្រៅអេបរួចរាល់!', {
        body: 'ទោះមិននៅក្នុងអេប ក៏អ្នកនឹងទទួលដំណឹងពេលអតិថិជនកម្មង់ដែរ។',
        icon: '/app-logo.png',
      }).catch(() => {});
    } catch (err) {
      console.error('Push enable error:', err);
    } finally {
      setEnablingPush(false);
    }
  };

  const handleSelectTheme = async (themeId) => {
    setShopProfile((p) => ({ ...p, themeId }));
    setThemeMenuOpen(false);
    if (session) {
      await saveShopProfilePatch({ themeId });
    }
  };

  const handleSelectInvoiceStyle = async (invoiceStyleId) => {
    setShopProfile((p) => ({ ...p, invoiceStyleId }));
    if (session) {
      await saveShopProfilePatch({ invoiceStyleId });
    }
  };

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
  }, [shopProfile?.logo, shopProfile?.logoPresetId]);

  const handleSaveDeliveryConfig = async (e) => {
    e.preventDefault();
    if (!session) return;
    setSavingDeliveryCfg(true);
    setDeliveryCfgSavedMsg('');
    try {
      const normalized = {
        freeShippingMin: Math.max(0, Number(deliveryConfig.freeShippingMin) || 0),
        methods: (deliveryConfig.methods || []).map((m) => ({
          ...m,
          fee: Math.max(0, Number(m.fee) || 0),
        })),
      };
      const ok = await saveShopProfilePatch({ deliveryConfig: normalized });
      if (ok) {
        setDeliveryConfig(normalized);
        setDeliveryCfgSavedMsg('បានរក្សាទុកការកំណត់ដឹកជញ្ជូនរួចរាល់!');
        setTimeout(() => setDeliveryCfgSavedMsg(''), 3000);
      }
    } finally {
      setSavingDeliveryCfg(false);
    }
  };

  const filteredDeliveryOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === 'cancelled') return false;
      if (deliveryFilter !== 'all' && o.status !== deliveryFilter) return false;
      if (deliverySearch.trim()) {
        const q = deliverySearch.trim().toLowerCase();
        const match =
          o.invoiceNumber?.toLowerCase().includes(q) ||
          o.customer?.name?.toLowerCase().includes(q) ||
          o.customer?.phone?.toLowerCase().includes(q) ||
          o.customer?.province?.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [orders, deliveryFilter, deliverySearch]);

  const handleAddBrand = async () => {
    const clean = newBrandInput.trim();
    if (!clean) return;
    const current = Array.isArray(shopProfile?.brands) ? shopProfile.brands : [];
    if (!current.includes(clean)) {
      await saveShopBrands([...current, clean]);
    }
    setNewBrandInput('');
    setNewProdBrand(clean);
    setSellerBrandFilter(clean);
  };

  const handleRemoveBrand = async (brandName) => {
    const current = Array.isArray(shopProfile?.brands) ? shopProfile.brands : [];
    const next = current.filter((b) => b !== brandName);
    await saveShopBrands(next);
    if (sellerBrandFilter === brandName) setSellerBrandFilter('all');
  };

  const isLocalHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  const shareOrigin = isLocalHost && publicOrigin ? publicOrigin : window.location.origin;

  const privateBuyerUrl = session
    ? `${shareOrigin}/shop/${session.slug}#k=${session.catalogKeyB64Url}`
    : '';

  const handleCopyShopLink = async () => {
    if (!privateBuyerUrl) return;
    try {
      await navigator.clipboard.writeText(privateBuyerUrl);
      setCopiedShopLink(true);
      setTimeout(() => setCopiedShopLink(false), 2000);
    } catch {
      // ignore
    }
  };

  // Product & Order encrypted mutations
  const handleProductImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadingImage(true);
    try {
      const compressed = await compressImageToDataUrl(file, 640, 0.82);
      setNewProdImage(compressed);
    } catch (err) {
      setUploadError(err.message || 'មិនអាចអានរូបភាពបានទេ');
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const convertCurrencyInput = (val, nextCurrency) => {
    if (val === '' || val == null || Number.isNaN(Number(val))) return '';
    const cur = Number(val);
    if (cur <= 0) return '';
    return nextCurrency === 'KHR'
      ? String(Math.round(cur * EXCHANGE_RATE))
      : (cur / EXCHANGE_RATE).toFixed(2);
  };

  const parseOptionalUsd = (val, currency) => {
    const num = Number(val);
    if (!val || Number.isNaN(num) || num <= 0) return null;
    return currency === 'KHR'
      ? Number((num / EXCHANGE_RATE).toFixed(4))
      : Number(num.toFixed(2));
  };

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    const rawVal = Number(newProdPrice);
    if (!newProdTitle.trim() || !newProdPrice || Number.isNaN(rawVal) || rawVal <= 0 || !session) return;
    setCreatingProduct(true);
    try {
      const catalogKey = await importAesKeyB64Url(session.catalogKeyB64Url);
      const priceNum =
        priceCurrency === 'KHR'
          ? Number((rawVal / EXCHANGE_RATE).toFixed(4))
          : Number(rawVal.toFixed(2));
      const dozenPriceUsd = parseOptionalUsd(newProdDozenPrice, priceCurrency);
      const casePriceUsd = parseOptionalUsd(newProdCasePrice, priceCurrency);
      const rawQty = Math.max(0, Number(newProdStock) || 0);
      const packSize =
        stockUnit === 'piece' ? 1 : Math.max(1, Number(unitsPerPack) || 1);
      const totalRetailStock = rawQty * packSize;

      const trimmedBrand = newProdBrand.trim();
      const discountPct = Math.min(
        95,
        Math.max(0, Math.round(Number(newProdDiscount) || 0))
      );
      const productBody = {
        title: newProdTitle.trim(),
        subtitle: newProdSubtitle.trim(),
        category: newProdCategory,
        brand: trimmedBrand,
        price: priceNum,
        dozenPrice: dozenPriceUsd,
        casePrice: casePriceUsd,
        discountPercent: discountPct,
        originalPrice: priceNum,
        soldCount: 0,
        rating: 5.0,
        stock: totalRetailStock,
        stockUnit,
        unitsPerPack: packSize,
        shopName: shopProfile.name,
        badge: 'ស្តុកហាង',
        variants: ['ស្តង់ដារ'],
        image: newProdImage,
        active: true,
      };
      const encryptedData = await encryptJson(catalogKey, productBody);
      const res = await fetch('/api/seller/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({ encryptedData }),
      });
      if (res.ok) {
        const data = await res.json();
        setProducts((prev) => [
          { id: data.product.id, shopId: session.shopId, ...productBody },
          ...prev,
        ]);
        if (
          trimmedBrand &&
          !(shopProfile?.brands || []).includes(trimmedBrand)
        ) {
          saveShopBrands([...(shopProfile?.brands || []), trimmedBrand]);
        }
        setNewProdTitle('');
        setNewProdSubtitle('');
        setNewProdPrice('');
        setNewProdDozenPrice('');
        setNewProdCasePrice('');
        setNewProdDiscount('');
        setNewProdImage('');
        setProductAddedNotice(productBody.title);
      }
    } finally {
      setCreatingProduct(false);
    }
  };

  const updateEncryptedProduct = async (prod, patch) => {
    if (!session) return;
    const catalogKey = await importAesKeyB64Url(session.catalogKeyB64Url);
    const updatedBody = {
      title: prod.title,
      subtitle: prod.subtitle,
      category: prod.category,
      brand: prod.brand || '',
      price: prod.price,
      dozenPrice: prod.dozenPrice ?? null,
      casePrice: prod.casePrice ?? null,
      discountPercent: Number(prod.discountPercent || 0),
      originalPrice: prod.originalPrice,
      soldCount: prod.soldCount,
      rating: prod.rating,
      stock: prod.stock,
      stockUnit: prod.stockUnit || 'piece',
      unitsPerPack: prod.unitsPerPack || 1,
      shopName: shopProfile.name,
      badge: prod.badge,
      variants: prod.variants,
      image: prod.image,
      active: prod.active,
      ...patch,
    };
    const encryptedData = await encryptJson(catalogKey, updatedBody);
    const res = await fetch(`/api/seller/products/${prod.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.sessionToken}`,
      },
      body: JSON.stringify({ encryptedData }),
    });
    if (res.ok) {
      setProducts((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, ...updatedBody } : p))
      );
    }
  };

  const openEditProductModal = (prod) => {
    setEditingProduct(prod);
    setEditUploadError('');
    const unit = prod.stockUnit || 'piece';
    const perPack = unit === 'piece' ? 1 : Math.max(1, Number(prod.unitsPerPack || 1));
    const total = Math.max(0, Number(prod.stock || 0));
    const packQty = unit === 'piece' ? total : Math.floor(total / perPack);
    const remPieces = unit === 'piece' ? 0 : total % perPack;
    setEditProdForm({
      title: prod.title || '',
      subtitle: prod.subtitle || '',
      category: prod.category || categories[0]?.id || 'cosmetics',
      brand: prod.brand || '',
      price: prod.price != null ? String(Number(prod.price)) : '',
      dozenPrice: prod.dozenPrice > 0 ? String(Number(prod.dozenPrice)) : '',
      casePrice: prod.casePrice > 0 ? String(Number(prod.casePrice)) : '',
      discountPercent:
        Number(prod.discountPercent || 0) > 0
          ? String(Number(prod.discountPercent))
          : '',
      currency: 'USD',
      stock: String(packQty),
      extraPieces: String(remPieces),
      stockUnit: unit,
      unitsPerPack: String(perPack),
      image: prod.image || '',
    });
  };

  const handleEditProductImagePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditUploadError('');
    setUploadingEditImage(true);
    try {
      const compressed = await compressImageToDataUrl(file, 640, 0.82);
      setEditProdForm((prev) => ({ ...prev, image: compressed }));
    } catch (err) {
      setEditUploadError(err.message || 'មិនអាចអានរូបភាពបានទេ');
    } finally {
      setUploadingEditImage(false);
      if (editFileInputRef.current) editFileInputRef.current.value = '';
    }
  };

  const handleSaveEditProduct = async (e) => {
    e.preventDefault();
    if (!editingProduct || !session) return;
    const rawPrice = Number(editProdForm.price);
    if (!editProdForm.title.trim() || !editProdForm.price || Number.isNaN(rawPrice) || rawPrice <= 0) {
      return;
    }
    const priceUSD =
      editProdForm.currency === 'KHR'
        ? Number((rawPrice / EXCHANGE_RATE).toFixed(2))
        : Number(rawPrice.toFixed(2));
    const unit = editProdForm.stockUnit || 'piece';
    const perPack = unit === 'piece' ? 1 : Math.max(1, Number(editProdForm.unitsPerPack) || 1);
    const rawQty = Math.max(0, Number(editProdForm.stock) || 0);
    const extra = unit === 'piece' ? 0 : Math.max(0, Math.round(Number(editProdForm.extraPieces) || 0));
    const totalStock = unit === 'piece' ? Math.round(rawQty) : Math.round(rawQty * perPack) + extra;

    const trimmedEditBrand = (editProdForm.brand || '').trim();
    const editDozenUsd = parseOptionalUsd(editProdForm.dozenPrice, editProdForm.currency);
    const editCaseUsd = parseOptionalUsd(editProdForm.casePrice, editProdForm.currency);
    const editDiscountPct = Math.min(
      95,
      Math.max(0, Math.round(Number(editProdForm.discountPercent) || 0))
    );
    setSavingEditProduct(true);
    try {
      await updateEncryptedProduct(editingProduct, {
        title: editProdForm.title.trim(),
        subtitle: editProdForm.subtitle.trim(),
        category: editProdForm.category,
        brand: trimmedEditBrand,
        price: priceUSD,
        dozenPrice: editDozenUsd,
        casePrice: editCaseUsd,
        discountPercent: editDiscountPct,
        originalPrice: priceUSD,
        stock: totalStock,
        stockUnit: unit,
        unitsPerPack: perPack,
        image: editProdForm.image,
      });
      if (
        trimmedEditBrand &&
        !(shopProfile?.brands || []).includes(trimmedEditBrand)
      ) {
        saveShopBrands([...(shopProfile?.brands || []), trimmedEditBrand]);
      }
      setEditingProduct(null);
    } finally {
      setSavingEditProduct(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!session) return;
    const res = await fetch(`/api/seller/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session.sessionToken}` },
    });
    if (res.ok) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
    }
  };

  const handleApplyBulkDiscount = async (rawPct) => {
    if (!session || filteredSellerProducts.length === 0) return;
    const pct = Math.min(95, Math.max(0, Math.round(Number(rawPct) || 0)));
    setApplyingBulkDiscount(true);
    try {
      for (const prod of filteredSellerProducts) {
        await updateEncryptedProduct(prod, { discountPercent: pct });
      }
      setBulkDiscountInput(pct > 0 ? String(pct) : '');
    } finally {
      setApplyingBulkDiscount(false);
    }
  };

  const handleSelectOrder = async (order) => {
    setSelectedOrderId(order.id);
    if (!order.sellerRead && session) {
      const res = await fetch(`/api/seller/orders/${order.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({ sellerRead: true }),
      });
      if (res.ok) {
        const data = await res.json();
        setOrders((prev) =>
          prev.map((o) => (o.id === order.id ? { ...o, sellerRead: true } : o))
        );
        setUnreadCount(data.unreadCount);
      }
    }
  };

  const handleMarkAllRead = async () => {
    if (!session) return;
    await fetch('/api/seller/orders/mark-all-read', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.sessionToken}` },
    });
    setUnreadCount(0);
    setOrders((prev) => prev.map((o) => ({ ...o, sellerRead: true })));
    setBellPopupOpen(false);
  };

  const handleStatusChange = async (orderId, status) => {
    if (!session) return;
    const res = await fetch(`/api/seller/orders/${orderId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.sessionToken}`,
      },
      body: JSON.stringify({ status, sellerRead: true }),
    });
    if (res.ok) {
      const data = await res.json();
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId ? { ...o, status, sellerRead: true } : o
        )
      );
      setUnreadCount(data.unreadCount);
    }
  };

  const saveOrderDriverInfo = async (order, nextDriverText) => {
    if (!order || !session) return;
    const orderKey = await importAesKeyB64Url(order.orderKeyB64Url);
    const encryptedDeliveryUpdate = await encryptJson(orderKey, {
      driverInfo: nextDriverText,
    });
    const res = await fetch(`/api/seller/orders/${order.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.sessionToken}`,
      },
      body: JSON.stringify({ encryptedDeliveryUpdate }),
    });
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? { ...o, delivery: { ...o.delivery, driverInfo: nextDriverText } }
            : o
        )
      );
    }
  };

  const handleSaveDriverInfo = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !session) return;
    setSavingDriver(true);
    try {
      await saveOrderDriverInfo(selectedOrder, driverInput);
    } finally {
      setSavingDriver(false);
    }
  };

  const handleSaveCardDriverInfo = async (order) => {
    const nextText =
      driverDrafts[order.id] !== undefined
        ? driverDrafts[order.id]
        : order.delivery?.driverInfo || '';
    setSavingDriverId(order.id);
    try {
      await saveOrderDriverInfo(order, nextText);
      if (selectedOrder?.id === order.id) {
        setDriverInput(nextText);
      }
    } finally {
      setSavingDriverId(null);
    }
  };

  const handleSendInvoiceToCustomer = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !session) return;
    setSendingInvoice(true);
    try {
      const orderKey = await importAesKeyB64Url(selectedOrder.orderKeyB64Url);
      const sellerSecretKey = await importAesKeyB64Url(
        session.sellerSecretKeyB64Url
      );

      const sentAt = new Date().toISOString();
      const encryptedBankPayload = await encryptJson(orderKey, {
        bankInfo: { ...bankAccount },
        sentAt,
      });
      const updatedProfile = { ...shopProfile, publicBankAccount: { ...bankAccount } };
      const catalogKey = await importAesKeyB64Url(session.catalogKeyB64Url);
      const encryptedProfile = await encryptJson(catalogKey, updatedProfile);
      const encryptedBankAccount = await encryptJson(
        sellerSecretKey,
        bankAccount
      );

      // Save default bank account encrypted for seller + buyer-accessible QR copy + send wrapped payload
      await fetch('/api/seller/shop', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({ encryptedProfile, encryptedBankAccount }),
      });
      setShopProfile(updatedProfile);

      const res = await fetch(
        `/api/seller/orders/${selectedOrder.id}/send-invoice`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.sessionToken}`,
          },
          body: JSON.stringify({ encryptedBankPayload }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const updatedOrder = {
          ...selectedOrder,
          sentToCustomer: true,
          sentAt,
          paymentStatus:
            selectedOrder.paymentStatus === 'paid' ? 'paid' : 'awaiting_payment',
          bankInfo: { ...bankAccount },
        };
        setOrders((prev) =>
          prev.map((o) => (o.id === selectedOrder.id ? updatedOrder : o))
        );
        setUnreadCount(data.unreadCount ?? 0);
        setSendSuccessOrder(updatedOrder);
      }
    } finally {
      setSendingInvoice(false);
    }
  };

  const handlePaymentStatusUpdate = async (orderId, paymentStatus) => {
    if (!session) return;
    const res = await fetch(`/api/seller/orders/${orderId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.sessionToken}`,
      },
      body: JSON.stringify({ paymentStatus, sellerRead: true }),
    });
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, paymentStatus } : o))
      );
    }
  };

  const handleSendSellerMessage = async (order, msgPayload) => {
    if (!order || !session) return false;
    const orderKey = await importAesKeyB64Url(order.orderKeyB64Url);
    const plainMsg = {
      type: msgPayload.type || 'text',
      text: msgPayload.text || '',
      image: msgPayload.image || '',
      bankInfo: msgPayload.bankInfo || null,
    };
    const encryptedData = await encryptJson(orderKey, plainMsg);
    const nextPayStatus =
      msgPayload.type === 'bank_qr' &&
      (!order.paymentStatus || order.paymentStatus === 'unpaid')
        ? 'awaiting_payment'
        : undefined;

    const res = await fetch(
      `/api/seller/orders/${encodeURIComponent(order.id)}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({ encryptedData, paymentStatus: nextPayStatus }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'មិនអាចផ្ញើសារបានទេ');
    }

    const addedMsg = {
      id: data.message?.id || `local-${Date.now()}`,
      sender: 'seller',
      createdAt: data.message?.createdAt || new Date().toISOString(),
      ...plainMsg,
    };
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              paymentStatus: nextPayStatus || o.paymentStatus,
              messages: [...(o.messages || []), addedMsg],
            }
          : o
      )
    );
    return true;
  };

  const handleMarkPaidFromChat = async (orderId) => {
    await handlePaymentStatusUpdate(orderId, 'paid');
    const ord = orders.find((o) => o.id === orderId);
    if (ord) {
      await handleSendSellerMessage(ord, {
        type: 'text',
        text: '✓ ម្ចាស់ហាងបានបញ្ជាក់ថាបានទទួលប្រាក់រួចរាល់! សូមអរគុណច្រើន។',
      });
    }
  };

  const handleSaveShopSettings = async (e) => {
    e.preventDefault();
    if (!session) return;
    setSavingShop(true);
    setShopSavedMsg('');
    try {
      const catalogKey = await importAesKeyB64Url(session.catalogKeyB64Url);
      const sellerSecretKey = await importAesKeyB64Url(
        session.sellerSecretKeyB64Url
      );
      const nextProfile = { ...shopProfile, publicBankAccount: { ...bankAccount } };
      const encryptedProfile = await encryptJson(catalogKey, nextProfile);
      const encryptedBankAccount = await encryptJson(
        sellerSecretKey,
        bankAccount
      );
      const res = await fetch('/api/seller/shop', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.sessionToken}`,
        },
        body: JSON.stringify({ encryptedProfile, encryptedBankAccount }),
      });
      if (res.ok) {
        setShopProfile(nextProfile);
        setShopSavedMsg('បានអ៊ីនគ្រីប និងរក្សាទុកព័ត៌មានអាជីវកម្មរួចរាល់!');
        setTimeout(() => setShopSavedMsg(''), 3000);
      }
    } finally {
      setSavingShop(false);
    }
  };

  const buildOrderShareLink = (order) => {
    if (!session || !order) return '';
    return `${shareOrigin}/shop/${session.slug}?inv=${encodeURIComponent(
      order.id
    )}#k=${session.catalogKeyB64Url}&ok=${order.orderKeyB64Url}`;
  };

  const handleCopyShareMessage = async (order) => {
    const link = buildOrderShareLink(order);
    const text = buildInvoiceShareText(
      order,
      order.bankInfo || bankAccount,
      ''
    ) + `\n🔗 មើលវិក្កយបត្រ & ស្កេនបង់ប្រាក់: ${link}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShareText(true);
      setTimeout(() => setCopiedShareText(false), 2000);
    } catch {
      // ignore
    }
  };

  // ================= AUTHENTICATION GATE (PRIVATE SELLER ONLY) =================
  if (!session) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F6F4F0]">
        <div className="h-1.5 w-full khmer-border-strip" />
        <header className="bg-stone-900 text-white shadow">
          <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
            <button
              type="button"
              onClick={onNavigateHome}
              className="cursor-pointer text-left flex-1 min-w-0"
            >
              <KhmerLogo
                title="ហាងខ្មែរ"
                subtitle="ច្រកចូលឯកជនសម្រាប់អ្នកលក់"
                forceAppLogo
              />
            </button>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 bg-emerald-950/60 px-3 py-1.5 rounded-full border border-emerald-700/50">
              <ShieldCheck className="w-4 h-4" />
              E2EE Private Vault
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-xl border border-stone-200 overflow-hidden">
            {/* Mode Switcher: Create Shop first by default for new sellers */}
            <div className="grid grid-cols-2 bg-stone-100 p-1.5">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setAuthError('');
                }}
                className={`py-2.5 rounded-2xl text-sm font-extrabold transition cursor-pointer ${
                  authMode === 'register'
                    ? 'bg-white text-[var(--brand-primary)] shadow-xs'
                    : 'text-stone-600'
                }`}
              >
                + បង្កើតហាងឯកជនថ្មី
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setAuthError('');
                }}
                className={`py-2.5 rounded-2xl text-sm font-extrabold transition cursor-pointer ${
                  authMode === 'login'
                    ? 'bg-white text-[var(--brand-primary)] shadow-xs'
                    : 'text-stone-600'
                }`}
              >
                ចូលគណនីហាងរបស់ខ្ញុំ
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900 flex items-start gap-2">
                <Lock className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  ពាក្យសម្ងាត់របស់អ្នកមិនត្រូវបានផ្ញើទៅម៉ាស៊ីនមេទេ — ទិន្នន័យទាំងអស់ត្រូវបានអ៊ីនគ្រីបនៅលើឧបករណ៍អ្នកផ្ទាល់ ដើម្បីកុំឱ្យអ្នកណា (រួមទាំងអ្នកបង្កើតអេប) មើលឃើញឡើយ។
                </span>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                  {authError}
                </div>
              )}

              {authMode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      កូដលីងហាងរបស់អ្នក (Shop ID) *
                    </label>
                    <input
                      type="text"
                      required
                      value={loginSlug}
                      onChange={(e) => setLoginSlug(e.target.value)}
                      placeholder="ឧ. yeay-ny-cashew"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm font-mono focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      ពាក្យសម្ងាត់ដោះសោទិន្នន័យ *
                    </label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-3 rounded-2xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white font-extrabold text-sm shadow cursor-pointer flex items-center justify-center gap-2"
                  >
                    <KeyRound className="w-4 h-4" />
                    {authBusy ? 'កំពុងដោះសោទិន្នន័យ...' : 'ដោះសោ និងចូលផ្ទាំងលក់'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      ឈ្មោះអាជីវកម្មរបស់អ្នក *
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="ឧ. នំឃុកឃីចន្ទី កូនខ្មែរ"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      កូដលីងហាង (Shop ID - សម្រាប់ Login និងបង្កើតលីង /shop/...)
                    </label>
                    <input
                      type="text"
                      value={regSlug}
                      onChange={(e) => setRegSlug(e.target.value)}
                      placeholder="ឧ. cashew-kh (ទុកទទេនឹងបង្កើតអូតូ)"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-mono focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-stone-600 mb-1">
                        លេខទូរស័ព្ទទំនាក់ទំនងហាង *
                      </label>
                      <input
                        type="tel"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="ឧ. 012 345 678"
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-[var(--brand-primary)]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-600 mb-1">
                        អាសយដ្ឋាន / ទីតាំងហាង *
                      </label>
                      <input
                        type="text"
                        required
                        value={regAddress}
                        onChange={(e) => setRegAddress(e.target.value)}
                        placeholder="ឧ. ភ្នំពេញ / កំពង់ចាម"
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-[var(--brand-primary)]"
                      />
                    </div>
                  </div>

                  {/* Optional Logo upload */}
                  <div>
                    <input
                      ref={regLogoRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const dataUrl = await compressImageToDataUrl(f, 320, 0.8);
                        setRegLogo(dataUrl);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => regLogoRef.current?.click()}
                      className="w-full p-2.5 rounded-xl border border-dashed border-stone-300 hover:border-[var(--brand-primary)] flex items-center gap-2.5 text-xs font-bold text-stone-700 cursor-pointer"
                    >
                      {regLogo ? (
                        <img
                          src={regLogo}
                          alt="Logo"
                          className="w-9 h-9 rounded-lg object-cover"
                        />
                      ) : (
                        <ImagePlus className="w-4 h-4 text-[var(--brand-primary)]" />
                      )}
                      <span>ជ្រើសរូប Logo ហាងពីអាល់ប៊ុម (មិនបង្ខំ)</span>
                    </button>
                  </div>

                  {/* ABA / Bank QR Code Upload */}
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      រូបភាព QR Code ធនាគារ (ABA / KHQR) សម្រាប់ទទួលប្រាក់
                    </label>
                    <input
                      ref={regQrRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const dataUrl = await compressImageToDataUrl(f, 520, 0.85);
                        setRegQrImage(dataUrl);
                      }}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => regQrRef.current?.click()}
                        className="flex-1 p-2.5 rounded-xl border border-dashed border-amber-300 hover:border-[var(--brand-primary)] bg-amber-50/50 flex items-center gap-3 text-left cursor-pointer"
                      >
                        {regQrImage ? (
                          <img
                            src={regQrImage}
                            alt="ABA QR Code"
                            className="w-12 h-12 rounded-lg object-contain bg-white border border-stone-200 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                            <QrCode className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-[var(--brand-primary)]">
                            {regQrImage
                              ? 'ប្តូររូបភាព QR Code (ABA / KHQR)'
                              : 'ចុចជ្រើសរូប QR Code ធនាគារពីអាល់ប៊ុម'}
                          </div>
                          <div className="text-[11px] text-stone-500">
                            អតិថិជននឹងស្កេន QR នេះពេលទទួលវិក្កយបត្រ
                          </div>
                        </div>
                      </button>
                      {regQrImage && (
                        <button
                          type="button"
                          onClick={() => setRegQrImage('')}
                          className="px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          លុប
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      ពាក្យសម្ងាត់ផ្ទាល់ខ្លួន (កុំឱ្យភ្លេច!) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="យ៉ាងតិច ៤ ខ្ទង់"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full py-3 rounded-2xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white font-extrabold text-sm shadow cursor-pointer"
                  >
                    {authBusy
                      ? 'កំពុងបង្កើតសោរអ៊ីនគ្រីប...'
                      : 'បង្កើតហាងឯកជន & ទទួលលីងហាង ✓'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ================= UNLOCKED PRIVATE SELLER WORKSPACE =================
  return (
    <div
      style={activeTheme.cssVars}
      className="min-h-screen flex flex-col bg-[var(--brand-page-bg)]"
    >
      <div className="no-print h-1.5 w-full khmer-border-strip" />

      {/* Seller Top Header */}
      <header
        style={{ backgroundColor: 'var(--brand-seller-header)' }}
        className="no-print sticky top-0 z-30 text-white shadow-md border-b border-black/20"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-0 overflow-hidden">
            <KhmerLogo
              title="ហាងខ្មែរ"
              subtitle="ប្រព័ន្ធគ្រប់គ្រងហាងអនឡាញ"
              forceAppLogo
            />
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${
                sseConnected
                  ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60'
                  : 'bg-amber-950/70 text-amber-300 border-amber-700/60'
              }`}
            >
              <Radio className="w-3 h-3 animate-pulse" />
              Live
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Quick 6-Theme Switcher */}
            <div>
              <button
                type="button"
                onClick={() => {
                  setThemeMenuOpen((v) => !v);
                  setBellPopupOpen(false);
                }}
                className="p-2 rounded-xl border bg-white/10 hover:bg-white/20 text-amber-300 border-white/15 transition cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title="ជ្រើសពណ៌ & រចនាបទអេប (៦ ជម្រើស)"
              >
                <Palette className="w-4 h-4" />
                <span className="hidden sm:inline">ពណ៌អេប</span>
              </button>

              {themeMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 bg-black/35 z-40"
                    onClick={() => setThemeMenuOpen(false)}
                  />
                  <div className="fixed inset-x-3 top-16 sm:left-auto sm:right-6 sm:w-96 bg-white text-stone-900 rounded-2xl shadow-2xl border border-stone-200 overflow-hidden z-50">
                    <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 flex items-center justify-between">
                      <span className="font-extrabold text-xs sm:text-sm flex items-center gap-1.5">
                        <Palette className="w-4 h-4 text-[var(--brand-primary)]" />
                        ជម្រើសពណ៌អេប (៦ ជម្រើស)
                      </span>
                      <button
                        type="button"
                        onClick={() => setThemeMenuOpen(false)}
                        className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-2.5 space-y-1.5 max-h-[70vh] overflow-y-auto">
                      {APP_THEMES.map((theme) => {
                        const selected = activeTheme.id === theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => handleSelectTheme(theme.id)}
                            className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2.5 cursor-pointer ${
                              selected
                                ? 'border-[var(--brand-primary)] bg-amber-50/70 shadow-xs'
                                : 'border-stone-200 hover:border-stone-300 bg-white'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-extrabold text-stone-900 truncate">
                                  {theme.name}
                                </span>
                                {theme.isKhmerStyle && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold shrink-0">
                                    <Crown className="w-2.5 h-2.5" />
                                    ខ្មែរ
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-stone-500 truncate mt-0.5">
                                {theme.subtitle}
                              </div>
                            </div>
                            <div className="flex items-center -space-x-1 shrink-0">
                              {theme.swatches.map((hex, i) => (
                                <span
                                  key={i}
                                  style={{ backgroundColor: hex }}
                                  className="w-4 h-4 rounded-full border border-white shadow-xs"
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Ringing Notification Bell + Sound Settings */}
            <div>
              <button
                type="button"
                onClick={() => {
                  setBellPopupOpen((v) => !v);
                  setThemeMenuOpen(false);
                }}
                className={`relative p-2 rounded-xl border transition cursor-pointer ${
                  unreadCount > 0
                    ? 'bg-[var(--brand-primary)] text-white border-orange-400 shadow-lg shadow-orange-600/30'
                    : 'bg-stone-800 text-stone-200 border-stone-700 hover:bg-stone-700'
                }`}
                title="ដំណឹងការកម្មង់ & សំឡេង"
              >
                {unreadCount > 0 && (
                  <span className="absolute inset-0 rounded-xl bg-[var(--brand-primary)] animate-pulse-ring pointer-events-none" />
                )}
                {unreadCount > 0 ? (
                  <BellRing className="w-4 h-4 animate-bell-ring relative z-10" />
                ) : (
                  <Bell className="w-4 h-4 relative z-10" />
                )}
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-amber-300 text-stone-950 text-[11px] font-extrabold flex items-center justify-center shadow z-20">
                    {unreadCount}
                  </span>
                )}
              </button>

              {bellPopupOpen && (
                <>
                  <div
                    className="fixed inset-0 bg-black/35 z-40"
                    onClick={() => setBellPopupOpen(false)}
                  />
                  <div className="fixed inset-x-3 top-16 sm:left-auto sm:right-6 sm:w-80 bg-white text-stone-900 rounded-2xl shadow-2xl border border-stone-200 overflow-hidden z-50">
                  <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-sm">
                      ដំណឹង ({unreadCount} ថ្មី)
                    </span>
                    <div className="flex items-center gap-1.5">
                      {pushStatus === 'prompt' && (
                        <button
                          type="button"
                          disabled={enablingPush}
                          onClick={enableBackgroundPush}
                          className="text-[11px] font-bold px-2 py-1 rounded-lg bg-[var(--brand-primary)] text-white cursor-pointer"
                        >
                          {enablingPush ? '...' : '🔔 ដំណឹងក្រៅអេប'}
                        </button>
                      )}
                      {pushStatus === 'granted' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                          ✓ ក្រៅអេប
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const next = !soundEnabled;
                          setSoundEnabled(next);
                          if (next) playOrderBell();
                        }}
                        className="text-[11px] font-bold px-2 py-1 rounded-lg border border-stone-200 bg-white text-stone-700 hover:border-orange-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        {soundEnabled ? (
                          <Volume2 className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5 text-stone-400" />
                        )}
                        {soundEnabled ? 'បើក' : 'បិទ'}
                      </button>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-xs font-bold text-[var(--brand-primary)] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCheck className="w-3.5 h-3.5" />
                          អានអស់
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
                    {orders.slice(0, 6).map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => {
                          handleSelectOrder(ord);
                          setActiveTab('invoices');
                          setBellPopupOpen(false);
                        }}
                        className={`w-full text-left px-4 py-3 hover:bg-orange-50/70 transition cursor-pointer ${
                          !ord.sellerRead ? 'bg-orange-50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-stone-900 truncate">
                            បាន Order ពីឈ្មោះ {ord.customer?.name}
                          </span>
                          {!ord.sellerRead && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--brand-primary)] text-white font-bold shrink-0">
                              ថ្មី!
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5 flex items-center justify-between">
                          <span>{ord.items?.length} មុខ · {formatKhmerDate(ord.createdAt)}</span>
                          <span className="font-extrabold text-[var(--brand-primary)]">
                            {formatUSD(ord.grandTotal)}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                </>
              )}
            </div>

            <a
              href={privateBuyerUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-extrabold transition"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>ទំព័រទិញរបស់ហាង</span>
              <ExternalLink className="w-3 h-3" />
            </a>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-stone-800 hover:bg-rose-950 text-stone-200 hover:text-rose-200 border border-stone-700 text-xs font-bold cursor-pointer"
              title="ចាក់សោ និងចាកចេញ"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ចាក់សោ</span>
            </button>
          </div>
        </div>
      </header>

      {/* Incoming New Order Toast (Name-first, click to view items & invoice) */}
      {incomingAlert && (
        <div className="no-print fixed top-20 left-4 right-4 sm:left-auto z-50 sm:max-w-sm sm:w-full bg-white rounded-2xl shadow-2xl border-2 border-[var(--brand-primary)] p-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--brand-primary)] text-white flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 animate-bell-ring" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--brand-primary)]">
                  🔔 មានការកម្មង់ថ្មី!
                </span>
                <button
                  type="button"
                  onClick={() => setIncomingAlert(null)}
                  className="text-xs text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  បិទ
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = orders.find((o) => o.id === incomingAlert.id);
                  if (target) {
                    handleSelectOrder(target);
                  } else {
                    setSelectedOrderId(incomingAlert.id);
                  }
                  setActiveTab('invoices');
                  setIncomingAlert(null);
                }}
                className="mt-1 w-full text-left group cursor-pointer"
              >
                <div className="font-extrabold text-stone-900 text-sm group-hover:text-[var(--brand-primary)] transition">
                  បាន Order ពីឈ្មោះ «{incomingAlert.customer?.name}»
                </div>
                <div className="text-xs text-stone-500 mt-0.5 flex items-center justify-between">
                  <span>ចុចលើឈ្មោះដើម្បីមើលអីវ៉ាន់ & វិក្កយបត្រ</span>
                  <strong className="text-[var(--brand-primary)]">
                    {formatUSD(incomingAlert.grandTotal)}
                  </strong>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-4 space-y-4">
        {storageMode === 'ephemeral-tmp' && (
          <div className="no-print rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs text-amber-900 font-semibold">
            ⚠️ សម្គាល់៖ នៅលើ Vercel មិនទាន់បានភ្ជាប់ Database (Upstash Redis) ទេ — សូមចូល Vercel Project → Storage / Marketplace → បន្ថែម <strong>Upstash Redis</strong> រួច Redeploy!
          </div>
        )}
        {pushStatus === 'prompt' && (
          <div className="no-print rounded-2xl bg-white border border-[var(--brand-soft-border)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
            <div className="text-xs text-stone-700 font-semibold flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
              <span>
                ចង់ឱ្យលោតដំណឹង & សំឡេងកណ្តឹង <strong>ទោះបីមិននៅក្នុងអេប</strong> ឬកំពុងប្រើអេបផ្សេង?
              </span>
            </div>
            <button
              type="button"
              disabled={enablingPush}
              onClick={enableBackgroundPush}
              className="px-3.5 py-1.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-xs font-extrabold cursor-pointer shrink-0"
            >
              {enablingPush ? 'កំពុងភ្ជាប់...' : '🔔 បើកដំណឹងក្រៅអេបឥឡូវនេះ'}
            </button>
          </div>
        )}

        {/* Shop Identity Card (Shop Logo + Shop Name + Private Buyer Link) */}
        <section className="no-print bg-white rounded-2xl px-4 py-3.5 border border-[var(--brand-soft-border)] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={
                shopProfile.logo ||
                getAppLogo(shopProfile.logoPresetId)?.src ||
                '/app-logo.png'
              }
              alt={shopProfile.name || session.slug}
              className="w-12 h-12 rounded-2xl object-cover border border-stone-200 shadow-xs bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-extrabold text-base sm:text-lg text-stone-900 truncate">
                  {shopProfile.name || session.slug}
                </h1>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-soft-border)] shrink-0">
                  ហាងរបស់អ្នក
                </span>
              </div>
              <div className="text-xs text-stone-500 truncate mt-0.5">
                ID: {session.slug}
                {shopProfile.phone ? ` · ${shopProfile.phone}` : ''}
                {shopProfile.tagline ? ` · ${shopProfile.tagline}` : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-[var(--brand-soft)] border border-[var(--brand-soft-border)] rounded-xl px-3 py-2 min-w-0 lg:max-w-md w-full lg:w-auto">
            <Link2 className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
            <div className="text-xs font-mono font-bold text-stone-800 truncate flex-1 min-w-0">
              {privateBuyerUrl}
            </div>
            <button
              type="button"
              onClick={handleCopyShopLink}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-stone-50 border border-[var(--brand-soft-border)] text-[var(--brand-primary)] text-xs font-extrabold cursor-pointer shrink-0"
            >
              {copiedShopLink ? (
                <>
                  <Check className="w-3.5 h-3.5" /> ចម្លងរួច
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> ចម្លង
                </>
              )}
            </button>
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(
                privateBuyerUrl
              )}&text=${encodeURIComponent(
                `សូមស្វាគមន៍មកកាន់ ${shopProfile.name}! ចុចលីងខាងក្រោមដើម្បីកម្មង់ទំនិញ៖`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white shrink-0"
              title="ផ្ញើទៅ Telegram"
            >
              <Send className="w-3.5 h-3.5" />
            </a>
            <a
              href={privateBuyerUrl}
              target="_blank"
              rel="noreferrer"
              className="sm:hidden inline-flex items-center justify-center p-1.5 rounded-lg bg-[var(--brand-primary)] text-white shrink-0"
              title="បើកទំព័រទិញរបស់ហាង"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>

        {/* Clean 3-Card KPI Strip */}
        <section className="no-print grid grid-cols-3 gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`rounded-2xl px-3 sm:px-3.5 py-2.5 border shadow-xs text-left transition cursor-pointer ${
              unreadCount > 0
                ? 'bg-[var(--brand-soft)] border-[var(--brand-primary)]'
                : 'bg-white border-stone-200 hover:border-[var(--brand-soft-border)]'
            }`}
          >
            <div className="text-[11px] font-bold text-stone-500 flex items-center justify-between">
              <span>កម្មង់ថ្មី</span>
              <BellRing
                className={`w-3.5 h-3.5 ${
                  unreadCount > 0
                    ? 'text-[var(--brand-primary)] animate-bell-ring'
                    : 'text-stone-400'
                }`}
              />
            </div>
            <div className="text-lg font-extrabold text-[var(--brand-primary)] mt-0.5">
              {unreadCount}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('revenue')}
            className={`rounded-2xl px-3.5 py-2.5 border shadow-xs text-left transition cursor-pointer ${
              activeTab === 'revenue'
                ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-400/40'
                : 'bg-white border-stone-200 hover:border-emerald-400'
            }`}
          >
            <div className="text-[11px] font-bold text-stone-500 flex items-center justify-between">
              <span>ចំណូល</span>
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="flex items-baseline justify-between gap-1 mt-0.5">
              <div className="text-lg font-extrabold text-emerald-600">
                {formatUSD(totalRevenue)}
              </div>
              <span className="text-[10px] font-bold text-emerald-700/80">
                មើលលម្អិត →
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('delivery')}
            className="bg-white hover:border-blue-300 rounded-2xl px-3.5 py-2.5 border border-stone-200 shadow-xs text-left transition cursor-pointer"
          >
            <div className="text-[11px] font-bold text-stone-500 flex items-center justify-between">
              <span>កំពុងដឹក</span>
              <Truck className="w-3.5 h-3.5 text-blue-600" />
            </div>
            <div className="text-lg font-extrabold text-stone-900 mt-0.5">
              {activeDeliveries}
            </div>
          </button>
        </section>

        {/* Clean 4-Tab Workspace Navigation */}
        <section className="no-print flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto bg-white p-1 rounded-2xl border border-stone-200 shadow-xs gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('invoices')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                activeTab === 'invoices'
                  ? 'bg-[var(--brand-primary)] text-white shadow'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>វិក្កយបត្រ ({orders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('products');
                setProductSubTab('choose');
                setProductAddedNotice('');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                activeTab === 'products'
                  ? 'bg-[var(--brand-primary)] text-white shadow'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>ស្តុកទំនិញ ({products.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('delivery')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                activeTab === 'delivery'
                  ? 'bg-[var(--brand-primary)] text-white shadow'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>គ្រប់គ្រងដឹកជញ្ជូន ({activeDeliveries})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[var(--brand-primary)] text-white shadow'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>ហាង & ធនាគារ</span>
            </button>
          </div>

          {unreadCount > 0 && activeTab === 'invoices' && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-orange-50 text-[var(--brand-primary)] border border-orange-200 text-xs font-extrabold cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              សម្គាល់ថាបានអានទាំងអស់ ({unreadCount})
            </button>
          )}
        </section>

        {/* Tab 1: Orders List (Tap customer name to view items & invoice) */}
        {activeTab === 'invoices' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div
              className={`no-print min-w-0 lg:col-span-4 bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden ${
                selectedOrder ? 'hidden lg:block' : 'block'
              }`}
            >
              <div className="p-3.5 border-b border-stone-200 space-y-2.5 bg-stone-50">
                <div className="flex items-center bg-white rounded-xl border border-stone-200 px-3 py-1.5">
                  <Search className="w-4 h-4 text-stone-400 mr-2" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ស្វែងរកឈ្មោះអតិថិជន, ទូរស័ព្ទ..."
                    className="w-full text-xs focus:outline-none"
                  />
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {[
                    { id: 'all', label: 'ទាំងអស់' },
                    { id: 'pending', label: 'ថ្មី/រង់ចាំ' },
                    { id: 'preparing', label: 'រៀបចំ' },
                    { id: 'shipping', label: 'កំពុងដឹក' },
                    { id: 'delivered', label: 'រួចរាល់' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                        statusFilter === f.id
                          ? 'bg-stone-900 text-amber-300'
                          : 'bg-white text-stone-600 border border-stone-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-stone-100 max-h-[650px] overflow-y-auto">
                {filteredOrders.length === 0 ? (
                  <div className="p-8 text-center text-xs text-stone-500">
                    មិនទាន់មានការកម្មង់ចូលមកនៅឡើយទេ — សូមបញ្ចូលទំនិញក្នុងស្តុក រួចផ្ញើលីងហាងទៅអតិថិជន!
                  </div>
                ) : (
                  filteredOrders.map((ord) => {
                    const isSelected = selectedOrder?.id === ord.id;
                    const meta =
                      ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
                    return (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => handleSelectOrder(ord)}
                        className={`w-full text-left p-3.5 transition cursor-pointer border-l-4 ${
                          isSelected
                            ? 'bg-orange-50/80 border-l-[var(--brand-primary)]'
                            : !ord.sellerRead
                              ? 'bg-amber-50/60 border-l-amber-500 hover:bg-orange-50/40'
                              : 'bg-white border-l-transparent hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-extrabold text-sm text-stone-900 truncate">
                              បាន Order ពីឈ្មោះ {ord.customer?.name}
                            </span>
                            {!ord.sellerRead && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--brand-primary)] text-white text-[10px] font-extrabold animate-pulse shrink-0">
                                ថ្មី!
                              </span>
                            )}
                          </div>
                          <span className="text-sm font-extrabold text-[var(--brand-primary)] shrink-0">
                            {formatUSD(ord.grandTotal)}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-stone-500 flex items-center justify-between gap-2">
                          <span>
                            {ord.customer?.phone} · {ord.items?.length || 0} មុខ
                          </span>
                          <span className="text-[11px] font-bold text-stone-400">
                            {formatKhmerDate(ord.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.color}`}
                            >
                              {meta.label}
                            </span>
                            {(ord.messages || []).length > 0 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[10px] font-bold">
                                <MessageCircle className="w-2.5 h-2.5 text-[var(--brand-primary)]" />
                                {ord.messages.length}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-bold text-[var(--brand-primary)]">
                            ចុចមើល & ជជែក →
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div
              className={`min-w-0 lg:col-span-8 space-y-4 ${
                selectedOrder ? 'block' : 'hidden lg:block'
              }`}
            >
              {selectedOrder ? (
                <>
                  <div className="no-print flex items-center justify-between gap-2 bg-white rounded-2xl p-2.5 sm:px-4 sm:py-2.5 border border-stone-200 shadow-xs">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-extrabold text-[var(--brand-primary)] cursor-pointer shrink-0"
                    >
                      ← ត្រឡប់ទៅបញ្ជីឈ្មោះ
                    </button>
                    <span className="text-xs font-bold text-stone-600 truncate">
                      អតិថិជន៖ <strong className="text-stone-900">{selectedOrder.customer?.name}</strong>
                    </span>
                  </div>
                  <div className="no-print bg-white rounded-2xl p-4 border border-stone-200 shadow-xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs font-extrabold text-stone-700">
                        គ្រប់គ្រងស្ថានភាពការកម្មង់ & ដឹកជញ្ជូន:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(ORDER_STATUS_META).map(([key, meta]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() =>
                              handleStatusChange(selectedOrder.id, key)
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              selectedOrder.status === key
                                ? 'bg-stone-900 text-amber-300 border-stone-900 shadow-xs'
                                : 'bg-white text-stone-600 border-stone-200 hover:border-stone-400'
                            }`}
                          >
                            {meta.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <form
                      onSubmit={handleSaveDriverInfo}
                      className="pt-3 border-t border-stone-100 flex flex-col sm:flex-row gap-2"
                    >
                      <div className="flex-1 flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-2">
                        <Truck className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
                        <input
                          type="text"
                          value={driverInput}
                          onChange={(e) => setDriverInput(e.target.value)}
                          placeholder="បញ្ចូលឈ្មោះ/លេខអ្នកដឹក ឬលេខតាមដាន..."
                          className="w-full text-xs bg-transparent focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingDriver}
                        className="px-4 py-2 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        {savingDriver ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកព័ត៌មានដឹក'}
                      </button>
                    </form>

                    {selectedOrder.sentToCustomer && (
                      <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-stone-600 flex items-center gap-1.5">
                          <Landmark className="w-4 h-4 text-amber-600" />
                          ស្ថានភាពបាញ់ប្រាក់របស់អតិថិជន៖
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handlePaymentStatusUpdate(
                                selectedOrder.id,
                                'awaiting_payment'
                              )
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                              selectedOrder.paymentStatus === 'awaiting_payment'
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-white text-stone-600 border-stone-200'
                            }`}
                          >
                            រង់ចាំបាញ់ប្រាក់
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handlePaymentStatusUpdate(selectedOrder.id, 'paid')
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer inline-flex items-center gap-1 ${
                              selectedOrder.paymentStatus === 'paid'
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                            }`}
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            បានទទួលប្រាក់រួចរាល់ (Paid)
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <OrderChatBox
                    role="seller"
                    order={selectedOrder}
                    sellerBankAccount={bankAccount}
                    onSendMessage={(payload) =>
                      handleSendSellerMessage(selectedOrder, payload)
                    }
                    onMarkPaid={handleMarkPaidFromChat}
                  />

                  <InvoiceView
                    order={selectedOrder}
                    invoiceStyleId={shopProfile?.invoiceStyleId}
                  />
                </>
              ) : (
                <div className="bg-white rounded-2xl p-12 text-center border border-stone-200 text-stone-500 text-sm font-semibold">
                  {orders.length === 0
                    ? 'មិនទាន់មានវិក្កយបត្រនៅឡើយ — សូមបន្ថែមទំនិញក្នុង Tab «ស្តុកទំនិញ» រួចចម្លងលីងផ្ញើឱ្យអតិថិជនកម្មង់!'
                    : 'សូមចុចលើឈ្មោះអតិថិជននៅខាងឆ្វេង ដើម្បីមើលអីវ៉ាន់ដែលបានកម្មង់ និងវិក្កយបត្រ!'}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Tab 2: Product Stock (2 clean sub-choices: Add vs Stock List) */}
        {activeTab === 'products' && (
          <section className="space-y-4">
            {productSubTab === 'choose' ? (
              <div className="max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
                <button
                  type="button"
                  onClick={() => {
                    setProductSubTab('add');
                    setProductAddedNotice('');
                  }}
                  className="group text-left bg-white hover:bg-orange-50/50 rounded-3xl p-6 border-2 border-stone-200 hover:border-[var(--brand-primary)] shadow-sm hover:shadow-md transition cursor-pointer flex items-start gap-4"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-soft-border)] flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                    <Plus className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-stone-900 group-hover:text-[var(--brand-primary)]">
                      បញ្ចូលទំនិញ
                    </div>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      បន្ថែមទំនិញថ្មី កំណត់តម្លៃរាយ/ឡូ/កេស បញ្ចុះតម្លៃ និងរូបភាព
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProductSubTab('list');
                    setProductAddedNotice('');
                  }}
                  className="group text-left bg-white hover:bg-emerald-50/40 rounded-3xl p-6 border-2 border-stone-200 hover:border-[var(--brand-primary)] shadow-sm hover:shadow-md transition cursor-pointer flex items-start gap-4"
                >
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-stone-900 group-hover:text-[var(--brand-primary)]">
                      បញ្ជីស្តុកទំនិញ ({products.length})
                    </div>
                    <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                      មើលទំនិញក្នុងស្តុក កែប្រែតម្លៃ គ្រប់គ្រងប្រេន និងបញ្ចុះតម្លៃពិសេស
                    </p>
                  </div>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl p-2 border border-stone-200 shadow-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setProductSubTab('add');
                      setProductAddedNotice('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                      productSubTab === 'add'
                        ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                        : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>បញ្ចូលទំនិញ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProductSubTab('list');
                      setProductAddedNotice('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                      productSubTab === 'list'
                        ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                        : 'text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <Package className="w-4 h-4" />
                    <span>បញ្ជីស្តុកទំនិញ ({products.length})</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProductSubTab('choose');
                    setProductAddedNotice('');
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer"
                >
                  ← ត្រឡប់ទៅវិញ
                </button>
              </div>
            )}

            {productSubTab === 'add' && (
            <form
              onSubmit={handleCreateProduct}
              className="max-w-2xl mx-auto bg-white rounded-2xl p-5 sm:p-6 border border-stone-200 shadow-xs space-y-3.5"
            >
              {productAddedNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                  <span>✓ បានបញ្ចូល «{productAddedNotice}» ទៅក្នុងស្តុករួចរាល់!</span>
                  <button
                    type="button"
                    onClick={() => {
                      setProductSubTab('list');
                      setProductAddedNotice('');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                  >
                    មើលបញ្ជីស្តុកទំនិញ →
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2 font-extrabold text-stone-900">
                <Sparkles className="w-4 h-4 text-[var(--brand-primary)]" />
                <span>បញ្ចូលទំនិញក្នុងស្តុករបស់ហាង</span>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  ឈ្មោះទំនិញ *
                </label>
                <input
                  type="text"
                  required
                  value={newProdTitle}
                  onChange={(e) => setNewProdTitle(e.target.value)}
                  placeholder="ឧ. នំឃុកឃីចន្ទី"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  ការពិពណ៌នាខ្លី
                </label>
                <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                  <input
                    type="text"
                    value={newProdSubtitle}
                    onChange={(e) => setNewProdSubtitle(e.target.value)}
                    placeholder="ឧ. គុណភាពល្អ សាច់ក្រាស់"
                    className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                  />
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setNewProdSubtitle(e.target.value);
                    }}
                    className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-bold text-stone-700 focus:outline-none cursor-pointer shrink-0"
                    title="ជ្រើសការពិពណ៌នាស្រាប់"
                  >
                    <option value="">ជ្រើសស្រាប់</option>
                    {PRESET_DESCRIPTIONS.map((desc) => (
                      <option key={desc} value={desc}>
                        {desc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    តម្លៃលក់រាយ *
                  </label>
                  <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                    <input
                      type="number"
                      step={priceCurrency === 'USD' ? '0.01' : '100'}
                      min={priceCurrency === 'USD' ? '0.01' : '100'}
                      required
                      value={newProdPrice}
                      onChange={(e) => setNewProdPrice(e.target.value)}
                      placeholder={priceCurrency === 'USD' ? '2.50' : '10000'}
                      className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                    />
                    <select
                      value={priceCurrency}
                      onChange={(e) => {
                        const next = e.target.value;
                        setNewProdPrice((v) => convertCurrencyInput(v, next));
                        setNewProdDozenPrice((v) => convertCurrencyInput(v, next));
                        setNewProdCasePrice((v) => convertCurrencyInput(v, next));
                        setPriceCurrency(next);
                      }}
                      className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-extrabold text-[var(--brand-primary)] focus:outline-none cursor-pointer shrink-0"
                    >
                      <option value="USD">$</option>
                      <option value="KHR">៛</option>
                    </select>
                  </div>
                  {newProdPrice && !Number.isNaN(Number(newProdPrice)) && (
                    <div className="text-[11px] text-stone-500 mt-1 font-semibold">
                      {priceCurrency === 'USD'
                        ? `≈ ${formatKHR(Number(newProdPrice))}`
                        : `≈ ${formatUSD(Number(newProdPrice) / EXCHANGE_RATE)}`}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    ចំនួនស្តុកចូល *
                  </label>
                  <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                    <input
                      type="number"
                      min="0"
                      value={newProdStock}
                      onChange={(e) => setNewProdStock(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                    />
                    <select
                      value={stockUnit}
                      onChange={(e) => {
                        const next = e.target.value;
                        setStockUnit(next);
                        if (next === 'dozen') {
                          setUnitsPerPack('12');
                        } else if (next === 'case' && unitsPerPack === '12') {
                          setUnitsPerPack('24');
                        }
                      }}
                      className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-extrabold text-stone-800 focus:outline-none cursor-pointer shrink-0"
                    >
                      <option value="case">កេស</option>
                      <option value="dozen">ឡូ</option>
                      <option value="piece">រាយ</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    តម្លៃ ១ ឡូ ({priceCurrency === 'USD' ? '$' : '៛'})
                  </label>
                  <input
                    type="number"
                    step={priceCurrency === 'USD' ? '0.01' : '100'}
                    min="0"
                    value={newProdDozenPrice}
                    onChange={(e) => setNewProdDozenPrice(e.target.value)}
                    placeholder="តម្លៃបោះដុំ ឡូ"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                  />
                  {newProdDozenPrice && Number(newProdDozenPrice) > 0 && (
                    <div className="text-[11px] text-stone-500 mt-1 font-semibold">
                      {priceCurrency === 'USD'
                        ? `≈ ${formatKHR(Number(newProdDozenPrice))}`
                        : `≈ ${formatUSD(Number(newProdDozenPrice) / EXCHANGE_RATE)}`}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    តម្លៃ ១ កេស ({priceCurrency === 'USD' ? '$' : '៛'})
                  </label>
                  <input
                    type="number"
                    step={priceCurrency === 'USD' ? '0.01' : '100'}
                    min="0"
                    value={newProdCasePrice}
                    onChange={(e) => setNewProdCasePrice(e.target.value)}
                    placeholder="តម្លៃបោះដុំ កេស"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                  />
                  {newProdCasePrice && Number(newProdCasePrice) > 0 && (
                    <div className="text-[11px] text-stone-500 mt-1 font-semibold">
                      {priceCurrency === 'USD'
                        ? `≈ ${formatKHR(Number(newProdCasePrice))}`
                        : `≈ ${formatUSD(Number(newProdCasePrice) / EXCHANGE_RATE)}`}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  បញ្ចុះតម្លៃពិសេស (% បង្ហាញលើផ្ទាំងអតិថិជន)
                </label>
                <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                  <input
                    type="number"
                    min="0"
                    max="95"
                    value={newProdDiscount}
                    onChange={(e) => setNewProdDiscount(e.target.value)}
                    placeholder="0 (មិនបញ្ចុះ)"
                    className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                  />
                  <select
                    value={newProdDiscount || '0'}
                    onChange={(e) =>
                      setNewProdDiscount(e.target.value === '0' ? '' : e.target.value)
                    }
                    className="bg-stone-50 border-l border-stone-200 px-2.5 py-2 text-xs font-bold text-stone-700 focus:outline-none cursor-pointer shrink-0"
                  >
                    <option value="0">មិនបញ្ចុះ (0%)</option>
                    {[5, 10, 15, 20, 25, 30, 40, 50, 70].map((pct) => (
                      <option key={pct} value={String(pct)}>
                        បញ្ចុះ {pct}%
                      </option>
                    ))}
                  </select>
                </div>
                {Number(newProdDiscount) > 0 && Number(newProdPrice) > 0 && (() => {
                  const pct = Math.min(95, Math.max(0, Math.round(Number(newProdDiscount) || 0)));
                  const baseUsd =
                    priceCurrency === 'KHR'
                      ? Number(newProdPrice) / EXCHANGE_RATE
                      : Number(newProdPrice);
                  const saleUsd = Number((baseUsd * (1 - pct / 100)).toFixed(2));
                  return (
                    <div className="text-[11px] font-bold text-rose-600 mt-1">
                      តម្លៃពិសេសបញ្ចុះ {pct}%: {formatUSD(saleUsd)} (ដើម {formatUSD(baseUsd)})
                    </div>
                  );
                })()}
              </div>

              {stockUnit !== 'piece' && (
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    ចំនួនក្នុង ១ {stockUnit === 'case' ? 'កេស' : 'ឡូ'} (រាយ) *
                  </label>
                  <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                    <input
                      type="number"
                      min="1"
                      required
                      value={unitsPerPack}
                      onChange={(e) => setUnitsPerPack(e.target.value)}
                      placeholder="24"
                      className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                    />
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setUnitsPerPack(e.target.value);
                      }}
                      className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-bold text-stone-700 focus:outline-none cursor-pointer shrink-0"
                    >
                      <option value="">ជ្រើសស្រាប់</option>
                      {[6, 10, 12, 20, 24, 30, 48, 50, 100].map((n) => (
                        <option key={n} value={String(n)}>
                          {n} / {stockUnit === 'case' ? 'កេស' : 'ឡូ'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-1 font-bold">
                    {Number(newProdStock || 0)} {stockUnit === 'case' ? 'កេស' : 'ឡូ'} × {Number(unitsPerPack || 1)} = សរុប {(Number(newProdStock || 0) * Math.max(1, Number(unitsPerPack || 1)))} រាយ (ពេលលក់រាយ នឹងកាត់ចេញពី{stockUnit === 'case' ? 'កេស' : 'ឡូ'}អូតូ)
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  ប្រេន / បញ្ជីទំនិញ (Brand)
                </label>
                <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                  <input
                    type="text"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    placeholder="ឧ. ប្រេន ក ឬ Miss Sunflower"
                    className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                  />
                  {allBrands.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setNewProdBrand(e.target.value);
                      }}
                      className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-bold text-stone-700 focus:outline-none cursor-pointer shrink-0"
                    >
                      <option value="">ជ្រើសប្រេន</option>
                      {allBrands.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1.5">
                  រូបភាពទំនិញ (ជ្រើសពីអាល់ប៊ុមរបស់អ្នក — អ៊ីនគ្រីប 100%)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleProductImagePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImage}
                  className="w-full p-3 rounded-2xl border-2 border-dashed border-orange-300 hover:border-[var(--brand-primary)] bg-orange-50/50 hover:bg-orange-50 transition flex items-center gap-3.5 text-left cursor-pointer"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden border border-stone-200 bg-white shrink-0 flex items-center justify-center">
                    {newProdImage ? (
                      <img
                        src={newProdImage}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-6 h-6 text-[var(--brand-primary)]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-extrabold text-[var(--brand-primary)] flex items-center gap-1.5">
                      {uploadingImage ? (
                        <>
                          <Upload className="w-4 h-4 animate-bounce" />
                          <span>កំពុងបញ្ចូល & អ៊ីនគ្រីប...</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="w-4 h-4" />
                          <span>ចុចជ្រើសរូបពីអាល់ប៊ុមរបស់អ្នក</span>
                        </>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                      រូបភាពត្រូវបានអ៊ីនគ្រីបនៅលើឧបករណ៍អ្នកមុននឹងរក្សាទុក
                    </p>
                  </div>
                </button>
                {uploadError && (
                  <p className="text-[11px] text-rose-600 font-bold mt-1">
                    {uploadError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={creatingProduct}
                className="w-full py-2.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer shadow"
              >
                <Plus className="w-4 h-4" />
                {creatingProduct ? 'កំពុងបញ្ចូល...' : 'ដាក់លក់ក្នុងស្តុកហាង'}
              </button>
            </form>
            )}

            {productSubTab === 'list' && (
            <div className="w-full bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-stone-200 bg-stone-50 flex flex-wrap items-center justify-between gap-2">
                <span className="font-extrabold text-sm text-stone-900">
                  បញ្ជីស្តុកទំនិញរបស់ហាង ({filteredSellerProducts.length})
                </span>
                <span className="text-xs text-stone-500">
                  អ៊ីនគ្រីបសុវត្ថិភាព · បង្ហាញតែលើលីងហាងរបស់អ្នក
                </span>
              </div>

              {/* Seller Brand / List Management & Filter Bar */}
              <div className="px-5 py-3 border-b border-stone-100 bg-white space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-stone-700">
                    បញ្ជីប្រេនទំនិញ (Brand List) — ចុចជ្រើសដើម្បីមើលតាមប្រេន:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newBrandInput}
                      onChange={(e) => setNewBrandInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddBrand();
                        }
                      }}
                      placeholder="បន្ថែមប្រេនថ្មី..."
                      className="w-36 sm:w-44 px-2.5 py-1 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                    <button
                      type="button"
                      disabled={savingBrands || !newBrandInput.trim()}
                      onClick={handleAddBrand}
                      className="px-2.5 py-1 rounded-xl bg-stone-900 hover:bg-[var(--brand-primary)] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                    >
                      + បង្កើតប្រេន
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setSellerBrandFilter('all')}
                    className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap border cursor-pointer transition ${
                      sellerBrandFilter === 'all'
                        ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                        : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-orange-300'
                    }`}
                  >
                    ទាំងអស់ ({products.length})
                  </button>
                  {allBrands.map((brand) => {
                    const count = products.filter(
                      (p) => (p.brand || '').trim() === brand
                    ).length;
                    const active = sellerBrandFilter === brand;
                    return (
                      <div
                        key={brand}
                        className={`inline-flex items-center rounded-xl text-xs font-bold whitespace-nowrap border transition ${
                          active
                            ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:border-orange-300'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSellerBrandFilter(brand)}
                          className="pl-3 pr-2 py-1 cursor-pointer"
                        >
                          {brand} ({count})
                        </button>
                        {(shopProfile?.brands || []).includes(brand) && (
                          <button
                            type="button"
                            onClick={() => handleRemoveBrand(brand)}
                            title={`លុបប្រេន ${brand}`}
                            className={`pr-2 py-1 cursor-pointer ${
                              active
                                ? 'text-orange-100 hover:text-white'
                                : 'text-stone-400 hover:text-rose-600'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dedicated Discount / Promotion Section */}
              <div className="px-5 py-3 border-b border-rose-100 bg-rose-50/60 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
                    <Tag className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-rose-900">
                      កន្លែងលក់បញ្ចុះតម្លៃពិសេស (%)
                    </div>
                    <div className="text-[11px] text-rose-700">
                      បង្ហាញលើផ្ទាំងអតិថិជនថា «តម្លៃពិសេសបញ្ចុះ ...%» ({filteredSellerProducts.length} មុខ)
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[0, 10, 15, 20, 30, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      disabled={applyingBulkDiscount || filteredSellerProducts.length === 0}
                      onClick={() => handleApplyBulkDiscount(pct)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer transition disabled:opacity-40 ${
                        pct === 0
                          ? 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                          : 'bg-rose-600 text-white border-rose-600 hover:bg-rose-700'
                      }`}
                    >
                      {pct === 0 ? 'បិទបញ្ចុះ (0%)' : `បញ្ចុះ ${pct}%`}
                    </button>
                  ))}
                  <div className="inline-flex items-center rounded-lg border border-rose-300 bg-white overflow-hidden">
                    <input
                      type="number"
                      min="0"
                      max="95"
                      value={bulkDiscountInput}
                      onChange={(e) => setBulkDiscountInput(e.target.value)}
                      placeholder="%..."
                      className="w-12 px-2 py-1 text-xs font-bold focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={applyingBulkDiscount || bulkDiscountInput === '' || filteredSellerProducts.length === 0}
                      onClick={() => handleApplyBulkDiscount(bulkDiscountInput)}
                      className="px-2.5 py-1 bg-stone-900 text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
                    >
                      {applyingBulkDiscount ? '...' : 'អនុវត្ត'}
                    </button>
                  </div>
                </div>
              </div>

              {filteredSellerProducts.length === 0 ? (
                <div className="p-10 text-center text-xs text-stone-500">
                  {products.length === 0
                    ? 'មិនទាន់មានទំនិញក្នុងស្តុកទេ — សូមបញ្ចូលទំនិញដំបូងរបស់អ្នកនៅខាងឆ្វេង!'
                    : `មិនទាន់មានទំនិញក្នុងប្រេន "${sellerBrandFilter}" ទេ`}
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {filteredSellerProducts.map((prod) => (
                    <div
                      key={prod.id}
                      className="p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-stone-50/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-14 h-14 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {prod.image ? (
                            <img
                              src={prod.image}
                              alt={prod.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-6 h-6 text-stone-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-sm text-stone-900 truncate">
                              {prod.title}
                            </span>
                            {prod.brand && (
                              <span className="px-2 py-0.5 rounded-full bg-orange-50 text-[var(--brand-primary)] border border-orange-200 text-[10px] font-bold">
                                {prod.brand}
                              </span>
                            )}
                            {Number(prod.discountPercent || 0) > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                                តម្លៃពិសេសបញ្ចុះ {Number(prod.discountPercent)}%
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-stone-500 mt-0.5 flex flex-wrap items-center gap-2">
                            {Number(prod.discountPercent || 0) > 0 ? (
                              <>
                                <span className="font-extrabold text-rose-600">
                                  {formatUSD(Number((prod.price * (1 - Number(prod.discountPercent) / 100)).toFixed(2)))} / រាយ
                                </span>
                                <span className="line-through text-stone-400">
                                  {formatUSD(prod.price)}
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="font-extrabold text-[var(--brand-primary)]">
                                  {formatUSD(prod.price)} / រាយ
                                </span>
                                <span className="font-semibold text-stone-600">
                                  ({formatKHR(prod.price)})
                                </span>
                              </>
                            )}
                            {prod.dozenPrice > 0 && (
                              <span className="text-amber-700 font-bold">
                                · ឡូ {formatUSD(prod.dozenPrice)}
                              </span>
                            )}
                            {prod.casePrice > 0 && (
                              <span className="text-emerald-700 font-bold">
                                · កេស {formatUSD(prod.casePrice)}
                              </span>
                            )}
                            <span>· លក់បាន: {prod.soldCount || 0}</span>
                          </div>
                          {prod.stockUnit && prod.stockUnit !== 'piece' && (prod.unitsPerPack || 1) > 1 && (
                            <div className="text-[11px] font-bold text-emerald-700 mt-0.5">
                              {(() => {
                                const packSize = prod.unitsPerPack || 1;
                                const unitLabel = prod.stockUnit === 'case' ? 'កេស' : 'ឡូ';
                                const fullPacks = Math.floor((prod.stock || 0) / packSize);
                                const loose = (prod.stock || 0) % packSize;
                                return `សល់ ${fullPacks} ${unitLabel}${loose > 0 ? ` + ${loose} រាយ` : ''} (១ ${unitLabel} = ${packSize})`;
                              })()}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          aria-label="កំណត់បញ្ចុះតម្លៃ"
                          value={String(Number(prod.discountPercent || 0))}
                          onChange={(e) =>
                            updateEncryptedProduct(prod, {
                              discountPercent: Number(e.target.value) || 0,
                            })
                          }
                          className={`px-2 py-1.5 rounded-xl border text-[11px] font-extrabold cursor-pointer ${
                            Number(prod.discountPercent || 0) > 0
                              ? 'bg-rose-50 text-rose-700 border-rose-300'
                              : 'bg-stone-50 text-stone-600 border-stone-200'
                          }`}
                        >
                          <option value="0">0% ធម្មតា</option>
                          {[5, 10, 15, 20, 25, 30, 40, 50, 70].map((pct) => (
                            <option key={pct} value={String(pct)}>
                              បញ្ចុះ {pct}%
                            </option>
                          ))}
                        </select>
                        {prod.stockUnit && prod.stockUnit !== 'piece' && (prod.unitsPerPack || 1) > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateEncryptedProduct(prod, {
                                stock: (prod.stock || 0) + (prod.unitsPerPack || 1),
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-[var(--brand-primary)] border border-orange-200 text-[11px] font-extrabold cursor-pointer"
                            title={`ថែម ១ ${prod.stockUnit === 'case' ? 'កេស' : 'ឡូ'}`}
                          >
                            +១ {prod.stockUnit === 'case' ? 'កេស' : 'ឡូ'}
                          </button>
                        )}
                        <div className="inline-flex items-center rounded-xl border border-stone-200 bg-stone-50">
                          <button
                            type="button"
                            onClick={() =>
                              updateEncryptedProduct(prod, {
                                stock: Math.max(0, (prod.stock || 0) - 1),
                              })
                            }
                            className="p-1.5 text-stone-600 hover:text-[var(--brand-primary)] cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2 text-xs font-extrabold text-stone-800">
                            សរុប {prod.stock} រាយ
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateEncryptedProduct(prod, {
                                stock: (prod.stock || 0) + 1,
                              })
                            }
                            className="p-1.5 text-stone-600 hover:text-[var(--brand-primary)] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            updateEncryptedProduct(prod, {
                              active: prod.active === false,
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            prod.active !== false
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-stone-100 text-stone-500 border-stone-200'
                          }`}
                        >
                          {prod.active !== false ? (
                            <span className="inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              កំពុងលក់
                            </span>
                          ) : (
                            'ផ្អាកលក់'
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditProductModal(prod)}
                          title="កែប្រែទំនិញ & តម្លៃ"
                          className="p-2 rounded-xl text-stone-500 hover:text-[var(--brand-primary)] hover:bg-orange-50 cursor-pointer flex items-center gap-1 text-xs font-bold"
                        >
                          <Pencil className="w-4 h-4" />
                          <span className="hidden sm:inline">កែប្រែ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(prod.id)}
                          className="p-2 rounded-xl text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}
          </section>
        )}

        {/* Tab 3: Delivery Management */}
        {activeTab === 'delivery' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Delivery Dispatch & Tracking Queue */}
            <div className="min-w-0 lg:col-span-8 space-y-4">
              <div className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-extrabold text-stone-900 text-sm">
                    <Truck className="w-4 h-4 text-[var(--brand-primary)]" />
                    <span>តាមដាន & ចាត់ចែងការដឹកជញ្ជូន ({filteredDeliveryOrders.length})</span>
                  </div>
                  <div className="flex items-center bg-stone-50 rounded-xl border border-stone-200 px-3 py-1.5 w-full sm:w-64">
                    <Search className="w-3.5 h-3.5 text-stone-400 mr-2 shrink-0" />
                    <input
                      type="text"
                      value={deliverySearch}
                      onChange={(e) => setDeliverySearch(e.target.value)}
                      placeholder="ស្វែងរកអតិថិជន, ទូរស័ព្ទ, ខេត្ត..."
                      className="w-full text-xs bg-transparent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'all', label: `ទាំងអស់ (${orders.filter((o) => o.status !== 'cancelled').length})` },
                    { id: 'pending', label: `រង់ចាំ (${orders.filter((o) => o.status === 'pending').length})` },
                    { id: 'preparing', label: `កំពុងរៀបចំ (${orders.filter((o) => o.status === 'preparing').length})` },
                    { id: 'shipping', label: `កំពុងដឹក (${orders.filter((o) => o.status === 'shipping').length})` },
                    { id: 'delivered', label: `ដឹករួច (${orders.filter((o) => o.status === 'delivered').length})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDeliveryFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                        deliveryFilter === f.id
                          ? 'bg-stone-900 text-amber-300 border-stone-900'
                          : 'bg-stone-50 text-stone-600 border-stone-200 hover:border-orange-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDeliveryOrders.length === 0 ? (
                <div className="bg-white rounded-2xl p-10 text-center border border-stone-200 text-xs text-stone-500">
                  <Truck className="w-10 h-10 mx-auto mb-2 text-stone-300" />
                  មិនមានបញ្ជីដឹកជញ្ជូនក្នុងផ្នែកនេះទេ
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDeliveryOrders.map((ord) => {
                    const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.pending;
                    const draftVal =
                      driverDrafts[ord.id] !== undefined
                        ? driverDrafts[ord.id]
                        : ord.delivery?.driverInfo || '';
                    return (
                      <div
                        key={ord.id}
                        className="bg-white rounded-2xl p-4 border border-stone-200 shadow-xs space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-extrabold text-sm text-[var(--brand-primary)]">
                                {ord.invoiceNumber}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.color}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                                {meta.label}
                              </span>
                            </div>
                            <div className="text-xs text-stone-700 font-bold mt-1">
                              {ord.customer?.name} · <span className="text-[var(--brand-primary)]">{ord.customer?.phone}</span>
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-xs font-extrabold text-stone-900">
                              {ord.delivery?.methodName || 'ដឹកជញ្ជូន'}
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5">
                              ថ្លៃដឹក:{' '}
                              <strong className="text-emerald-700">
                                {Number(ord.deliveryFee || 0) === 0
                                  ? 'ឥតគិតថ្លៃ'
                                  : formatUSD(ord.deliveryFee)}
                              </strong>{' '}
                              · សរុប {formatUSD(ord.grandTotal)}
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl bg-stone-50 px-3 py-2 border border-stone-200/70 text-xs text-stone-700 space-y-1">
                          <div>
                            <span className="font-bold text-stone-500">ទីតាំងដឹក: </span>
                            [{ord.customer?.province}] {ord.customer?.address}
                          </div>
                          {ord.delivery?.note && (
                            <div className="text-amber-800">
                              <span className="font-bold">ចំណាំអតិថិជន: </span>
                              {ord.delivery.note}
                            </div>
                          )}
                        </div>

                        {/* Quick Delivery Status Buttons */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[
                            { id: 'pending', label: 'រង់ចាំ' },
                            { id: 'preparing', label: 'កំពុងរៀបចំ' },
                            { id: 'shipping', label: 'កំពុងដឹក' },
                            { id: 'delivered', label: 'ដឹករួចរាល់ ✓' },
                          ].map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => handleStatusChange(ord.id, st.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                                ord.status === st.id
                                  ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                                  : 'bg-white text-stone-600 border-stone-200 hover:border-orange-300'
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>

                        {/* Driver / Tracking Input + View Invoice */}
                        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-stone-100">
                          <div className="flex-1 flex items-center gap-2 bg-stone-50 border border-stone-200 rounded-xl px-3 py-1.5">
                            <Truck className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
                            <input
                              type="text"
                              value={draftVal}
                              onChange={(e) =>
                                setDriverDrafts((prev) => ({
                                  ...prev,
                                  [ord.id]: e.target.value,
                                }))
                              }
                              placeholder="ឈ្មោះអ្នកដឹក / លេខទូរស័ព្ទ / លេខតាមដាន (Tracking)..."
                              className="w-full text-xs bg-transparent focus:outline-none"
                            />
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={savingDriverId === ord.id}
                              onClick={() => handleSaveCardDriverInfo(ord)}
                              className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-[var(--brand-primary)] text-white text-xs font-bold cursor-pointer transition"
                            >
                              {savingDriverId === ord.id ? 'កំពុងរក្សា...' : 'រក្សាទុកអ្នកដឹក'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectOrder(ord);
                                setActiveTab('invoices');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-[var(--brand-primary)] border border-orange-200 text-xs font-bold cursor-pointer"
                            >
                              វិក្កយបត្រ
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Shop Delivery Settings (Rates & Carriers) */}
            <form
              onSubmit={handleSaveDeliveryConfig}
              className="min-w-0 lg:col-span-4 bg-white rounded-2xl p-5 border border-stone-200 shadow-xs space-y-4"
            >
              <div className="border-b border-stone-100 pb-3">
                <h3 className="font-extrabold text-stone-900 text-sm flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[var(--brand-primary)]" />
                  កំណត់សេវា & ថ្លៃដឹកជញ្ជូនហាង
                </h3>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  តម្លៃដឹកទាំងនេះនឹងបង្ហាញលើផ្ទាំងទិញរបស់អតិថិជន
                </p>
              </div>

              {deliveryCfgSavedMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{deliveryCfgSavedMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  ដឹកឥតគិតថ្លៃពេលទិញចាប់ពី ($)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={deliveryConfig.freeShippingMin ?? 35}
                  onChange={(e) =>
                    setDeliveryConfig((prev) => ({
                      ...prev,
                      freeShippingMin: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm font-bold focus:outline-none focus:border-[var(--brand-primary)]"
                />
                <p className="text-[10px] text-stone-400 mt-1">
                  ដាក់លេខ 0 ប្រសិនបើមិនមានការដឹកឥតគិតថ្លៃ
                </p>
              </div>

              <div className="space-y-3">
                {(deliveryConfig.methods || []).map((m, idx) => (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border space-y-2 ${
                      m.enabled !== false
                        ? 'bg-stone-50/70 border-stone-200'
                        : 'bg-stone-100/50 border-stone-200 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-stone-600">
                        ជម្រើសទី {idx + 1}
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={m.enabled !== false}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setDeliveryConfig((prev) => ({
                              ...prev,
                              methods: prev.methods.map((item) =>
                                item.id === m.id ? { ...item, enabled: checked } : item
                              ),
                            }));
                          }}
                          className="accent-[var(--brand-primary)]"
                        />
                        <span>{m.enabled !== false ? 'បើកប្រើ' : 'បិទ'}</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDeliveryConfig((prev) => ({
                          ...prev,
                          methods: prev.methods.map((item) =>
                            item.id === m.id ? { ...item, name: val } : item
                          ),
                        }));
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-bold"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-[10px] font-bold text-stone-500">
                          ថ្លៃដឹក ($)
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="0.25"
                          value={m.fee}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDeliveryConfig((prev) => ({
                              ...prev,
                              methods: prev.methods.map((item) =>
                                item.id === m.id ? { ...item, fee: val } : item
                              ),
                            }));
                          }}
                          className="w-full px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-xs font-bold"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-stone-500">
                          រយៈពេល
                        </span>
                        <input
                          type="text"
                          value={m.estimatedTime}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDeliveryConfig((prev) => ({
                              ...prev,
                              methods: prev.methods.map((item) =>
                                item.id === m.id
                                  ? { ...item, estimatedTime: val }
                                  : item
                              ),
                            }));
                          }}
                          className="w-full px-2.5 py-1 rounded-lg border border-stone-300 bg-white text-xs"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={savingDeliveryCfg}
                className="w-full py-2.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white font-extrabold text-xs sm:text-sm cursor-pointer shadow"
              >
                {savingDeliveryCfg ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកការកំណត់ដឹកជញ្ជូន'}
              </button>
            </form>
          </section>
        )}

        {/* Revenue Detail Tab (clicked from ចំណូល KPI button) */}
        {activeTab === 'revenue' && (
          <section className="space-y-4">
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-stone-900">
                      របាយការណ៍ចំណូលពីផលិតផល & កាលបរិច្ឆេទកម្មង់ទិញ
                    </h2>
                    <p className="text-xs text-stone-500">
                      បង្ហាញចំណូលលក់បានតាមផលិតផលនីមួយៗ និងកាលបរិច្ឆេទដែលអតិថិជនកម្មង់ទិញ
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('invoices')}
                  className="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-extrabold cursor-pointer"
                >
                  ← ត្រឡប់ទៅវិក្កយបត្រ
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3">
                  <div className="text-[11px] font-bold text-emerald-800">
                    ចំណូលសរុប (រួមទាំងដឹក)
                  </div>
                  <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
                    {formatUSD(revenueReport.grandTotalSum)}
                  </div>
                  <div className="text-[11px] text-emerald-700/80 font-semibold">
                    ≈ {formatKHR(revenueReport.grandTotalSum)}
                  </div>
                </div>

                <div className="rounded-2xl bg-orange-50/70 border border-orange-200 p-3">
                  <div className="text-[11px] font-bold text-stone-700">
                    ចំណូលពីផលិតផលសុទ្ធ
                  </div>
                  <div className="text-lg font-extrabold text-[var(--brand-primary)] mt-0.5">
                    {formatUSD(revenueReport.itemSubtotalSum)}
                  </div>
                  <div className="text-[11px] text-stone-500 font-semibold">
                    ≈ {formatKHR(revenueReport.itemSubtotalSum)}
                  </div>
                </div>

                <div className="rounded-2xl bg-blue-50/70 border border-blue-200 p-3">
                  <div className="text-[11px] font-bold text-blue-800">
                    ថ្លៃដឹកជញ្ជូនសរុប
                  </div>
                  <div className="text-lg font-extrabold text-blue-700 mt-0.5">
                    {formatUSD(revenueReport.deliveryFeeSum)}
                  </div>
                  <div className="text-[11px] text-blue-700/80 font-semibold">
                    ≈ {formatKHR(revenueReport.deliveryFeeSum)}
                  </div>
                </div>

                <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3">
                  <div className="text-[11px] font-bold text-stone-600">
                    ចំនួនការកម្មង់ជោគជ័យ
                  </div>
                  <div className="text-lg font-extrabold text-stone-900 mt-0.5">
                    {revenueReport.orderCount} វិក្កយបត្រ
                  </div>
                  <div className="text-[11px] text-stone-500 font-semibold">
                    {revenueReport.byProduct.length} មុខផលិតផល
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <div className="flex items-center bg-stone-50 rounded-xl border border-stone-200 px-3 py-1.5 flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-stone-400 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={revenueSearch}
                    onChange={(e) => setRevenueSearch(e.target.value)}
                    placeholder="ស្វែងរកតាមឈ្មោះផលិតផល ឈ្មោះអតិថិជន ឬលេខវិក្កយបត្រ..."
                    className="w-full text-xs bg-transparent focus:outline-none"
                  />
                  {revenueSearch && (
                    <button
                      type="button"
                      onClick={() => setRevenueSearch('')}
                      className="text-stone-400 hover:text-stone-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRevenueDateFilter('')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      revenueDateFilter === ''
                        ? 'bg-stone-900 text-white border-stone-900'
                        : 'bg-white text-stone-700 border-stone-200'
                    }`}
                  >
                    គ្រប់កាលបរិច្ឆេទ
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevenueDateFilter(revenueReport.todayKey)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      revenueDateFilter === revenueReport.todayKey
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-stone-700 border-stone-200'
                    }`}
                  >
                    ថ្ងៃនេះ
                  </button>
                  <input
                    type="date"
                    value={revenueDateFilter}
                    onChange={(e) => setRevenueDateFilter(e.target.value)}
                    className="px-2.5 py-1 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 bg-white cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Product Revenue Breakdown */}
            <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-stone-200 bg-stone-50 flex items-center justify-between">
                <span className="font-extrabold text-sm text-stone-900 flex items-center gap-2">
                  <Package className="w-4 h-4 text-[var(--brand-primary)]" />
                  ចំណូលតាមផលិតផលនីមួយៗ ({revenueReport.byProduct.length})
                </span>
              </div>

              {revenueReport.byProduct.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500">
                  មិនទាន់មានទិន្នន័យចំណូលពីផលិតផលទេ
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {revenueReport.byProduct.map((p) => (
                    <div key={p.key} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {p.image ? (
                              <img
                                src={p.image}
                                alt={p.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-stone-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-sm text-stone-900 truncate">
                              {p.title}
                            </div>
                            <div className="text-xs text-stone-500 mt-0.5">
                              លក់បានសរុប <strong className="text-stone-800">{p.totalQty}</strong> · ក្នុង{' '}
                              <strong className="text-stone-800">{p.orderCount}</strong> វិក្កយបត្រ
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-base font-extrabold text-emerald-600">
                            {formatUSD(p.totalRevenue)}
                          </div>
                          <div className="text-[11px] font-semibold text-stone-500">
                            ≈ {formatKHR(p.totalRevenue)}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pl-0 sm:pl-15">
                        {p.dates.map((d, idx) => (
                          <button
                            key={`${d.orderId}-${idx}`}
                            type="button"
                            onClick={() => {
                              setSelectedOrderId(d.orderId);
                              setActiveTab('invoices');
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-50 hover:bg-orange-50 border border-stone-200 hover:border-orange-300 text-[11px] text-stone-700 cursor-pointer transition"
                          >
                            <Calendar className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span className="font-bold">
                              {formatKhmerDate(d.createdAt)}
                            </span>
                            <span className="text-stone-400">·</span>
                            <span>{d.customerName}</span>
                            <span className="text-stone-400">·</span>
                            <span className="font-extrabold text-emerald-700">
                              ×{d.qty} ({formatUSD(d.lineTotal)})
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Chronological Order Date & Item Sales Log */}
            <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 border-b border-stone-200 bg-stone-50 flex items-center justify-between">
                <span className="font-extrabold text-sm text-stone-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  តារាងកាលបរិច្ឆេទកម្មង់ទិញតាមមុខទំនិញ ({revenueReport.saleLines.length})
                </span>
              </div>

              {revenueReport.saleLines.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500">
                  មិនមានប្រតិបត្តិការលក់នៅក្នុងលក្ខខណ្ឌស្វែងរកនេះទេ
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {revenueReport.saleLines.map((row) => (
                    <div
                      key={row.id}
                      onClick={() => {
                        setSelectedOrderId(row.orderId);
                        setActiveTab('invoices');
                      }}
                      className="p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-stone-50 cursor-pointer transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {row.image ? (
                            <img
                              src={row.image}
                              alt={row.productTitle}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Package className="w-4 h-4 text-stone-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-stone-900 truncate">
                            {row.productTitle}{' '}
                            {row.variant ? (
                              <span className="text-xs font-normal text-stone-500">
                                ({row.variant})
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-stone-500 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                              <Calendar className="w-3 h-3" />
                              {formatKhmerDate(row.createdAt)}
                            </span>
                            <span>·</span>
                            <span>អតិថិជន: {row.customerName}</span>
                            <span>·</span>
                            <span className="text-stone-400">
                              {row.invoiceNumber}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-extrabold text-emerald-600">
                          {formatUSD(row.lineTotal)}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          {formatUSD(row.unitPrice)} × {row.qty} ({formatKHR(row.lineTotal)})
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Tab 4: Shop Settings & Private Bank Account */}
        {activeTab === 'settings' && (
          <section className="max-w-3xl bg-white rounded-3xl p-6 border border-stone-200 shadow-xs">
            <form onSubmit={handleSaveShopSettings} className="space-y-5">
              <div className="border-b border-stone-200 pb-4">
                <h2 className="text-lg font-extrabold text-stone-900 flex items-center gap-2">
                  <Store className="w-5 h-5 text-[var(--brand-primary)]" />
                  ព័ត៌មានអាជីវកម្ម & គណនីធនាគារឯកជន
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  ទិន្នន័យទាំងអស់ត្រូវបានអ៊ីនគ្រីបមុននឹងរក្សាទុក — មានតែអ្នក និងអ្នកទិញដែលអ្នកផ្ញើលីងឱ្យប៉ុណ្ណោះអាចមើលឃើញ
                </p>
              </div>

              {shopSavedMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  {shopSavedMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    ឈ្មោះអាជីវកម្ម *
                  </label>
                  <input
                    type="text"
                    required
                    value={shopProfile.name}
                    onChange={(e) =>
                      setShopProfile((p) => ({ ...p, name: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    ពាក្យស្លោក ឬការពិពណ៌នា
                  </label>
                  <input
                    type="text"
                    value={shopProfile.tagline}
                    onChange={(e) =>
                      setShopProfile((p) => ({ ...p, tagline: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    លេខទូរស័ព្ទទំនាក់ទំនងហាង *
                  </label>
                  <input
                    type="tel"
                    required
                    value={shopProfile.phone}
                    onChange={(e) =>
                      setShopProfile((p) => ({ ...p, phone: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    អាសយដ្ឋានហាង *
                  </label>
                  <input
                    type="text"
                    required
                    value={shopProfile.address}
                    onChange={(e) =>
                      setShopProfile((p) => ({ ...p, address: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1.5">
                    រូបភាព Logo ហាងរបស់អ្នក (ជ្រើសពីអាល់ប៊ុម)
                  </label>
                  <input
                    ref={editShopLogoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const dataUrl = await compressImageToDataUrl(f, 320, 0.8);
                      setShopProfile((p) => ({
                        ...p,
                        logo: dataUrl,
                        logoPresetId: '',
                      }));
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => editShopLogoRef.current?.click()}
                      className="inline-flex items-center gap-3 p-3 rounded-2xl border-2 border-dashed border-stone-300 hover:border-[var(--brand-primary)] bg-stone-50 cursor-pointer"
                    >
                      {shopProfile.logo ? (
                        <img
                          src={shopProfile.logo}
                          alt="Logo"
                          className="w-12 h-12 rounded-xl object-cover border border-stone-200"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-orange-100 text-[var(--brand-primary)] flex items-center justify-center">
                          <ImagePlus className="w-5 h-5" />
                        </div>
                      )}
                      <span className="text-xs font-bold text-stone-700">
                        ចុចជ្រើសរូប Logo ហាងពីអាល់ប៊ុមរបស់អ្នក
                      </span>
                    </button>
                    {shopProfile.logo && (
                      <button
                        type="button"
                        onClick={() =>
                          setShopProfile((p) => ({ ...p, logo: '' }))
                        }
                        className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        លុបរូប
                      </button>
                    )}
                  </div>
                </div>

                {/* Invoice Template Style Picker (6 choices) */}
                <div className="pt-4 border-t border-stone-200 space-y-2.5">
                  <div>
                    <h3 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-[var(--brand-primary)]" />
                      ជម្រើសទម្រង់វិក្កយបត្រ (៦ ម៉ូត)
                    </h3>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      ជ្រើសរើសរូបរាងវិក្កយបត្រសម្រាប់បង្ហាញ ផ្ញើជូនអតិថិជន និងបោះពុម្ព (Print / PDF)
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {INVOICE_STYLES.map((style) => {
                      const selected =
                        (shopProfile.invoiceStyleId || 'modern_classic') ===
                        style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          onClick={() => handleSelectInvoiceStyle(style.id)}
                          className={`text-left p-3 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between gap-2 ${
                            selected
                              ? 'border-[var(--brand-primary)] bg-amber-50/50 shadow-sm'
                              : 'border-stone-200 bg-white hover:border-stone-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {style.previewColors.map((hex, i) => (
                                <span
                                  key={i}
                                  style={{ backgroundColor: hex }}
                                  className="w-4 h-4 rounded-md border border-stone-300 shadow-xs"
                                />
                              ))}
                            </div>
                            {style.isKhmerStyle ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                                <Crown className="w-3 h-3" />
                                ខ្មែរ
                              </span>
                            ) : selected ? (
                              <CheckCircle2 className="w-4 h-4 text-[var(--brand-primary)]" />
                            ) : null}
                          </div>
                          <div>
                            <div className="text-xs font-extrabold text-stone-900">
                              {style.name}
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                              {style.subtitle}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-stone-200 space-y-3">
                <h3 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-[var(--brand-primary)]" />
                  QR Code ធនាគារ (ABA / KHQR) របស់អ្នក (សម្រាប់ភ្ជាប់ក្នុងវិក្កយបត្រ)
                </h3>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={qrFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const dataUrl = await compressImageToDataUrl(f, 520, 0.85);
                      setBankAccount((prev) => ({ ...prev, qrImage: dataUrl }));
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => qrFileInputRef.current?.click()}
                    className="flex-1 min-w-[240px] p-3 rounded-2xl border-2 border-dashed border-amber-300 hover:border-[var(--brand-primary)] bg-amber-50/50 flex items-center gap-3 text-left cursor-pointer"
                  >
                    {bankAccount.qrImage ? (
                      <img
                        src={bankAccount.qrImage}
                        alt="KHQR"
                        className="w-16 h-16 object-contain rounded-xl bg-white border border-stone-200 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                        <QrCode className="w-7 h-7" />
                      </div>
                    )}
                    <div>
                      <div className="text-xs font-extrabold text-[var(--brand-primary)]">
                        {bankAccount.qrImage
                          ? 'ប្តូររូប QR Code (ABA / KHQR)'
                          : 'ចុចជ្រើសរូប QR Code ពីអាល់ប៊ុម'}
                      </div>
                      <div className="text-[11px] text-stone-500 mt-0.5">
                        បង្ហាញ QR Code នេះដោយស្វ័យប្រវត្តិពេលផ្ញើវិក្កយបត្រទៅអតិថិជន
                      </div>
                    </div>
                  </button>
                  {bankAccount.qrImage && (
                    <button
                      type="button"
                      onClick={() =>
                        setBankAccount((p) => ({ ...p, qrImage: '' }))
                      }
                      className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      លុប QR
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={bankAccount.bankName}
                    onChange={(e) =>
                      setBankAccount((p) => ({ ...p, bankName: e.target.value }))
                    }
                    placeholder="ABA Bank"
                    className="px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                  <input
                    type="text"
                    value={bankAccount.accountName}
                    onChange={(e) =>
                      setBankAccount((p) => ({
                        ...p,
                        accountName: e.target.value,
                      }))
                    }
                    placeholder="ឈ្មោះម្ចាស់គណនី (មិនបង្ខំ)"
                    className="px-3 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                  <input
                    type="text"
                    value={bankAccount.accountNumber}
                    onChange={(e) =>
                      setBankAccount((p) => ({
                        ...p,
                        accountNumber: e.target.value,
                      }))
                    }
                    placeholder="លេខគណនី (មិនបង្ខំ)"
                    className="px-3 py-2 rounded-xl border border-stone-300 text-sm font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingShop}
                  className="px-6 py-2.5 rounded-xl bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-sm font-extrabold shadow cursor-pointer"
                >
                  {savingShop ? 'កំពុងអ៊ីនគ្រីប & រក្សាទុក...' : 'រក្សាទុកព័ត៌មានអាជីវកម្ម'}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>

      {/* Send Invoice + Bank Account Modal */}
      {sendModalOpen && selectedOrder && (
        <div className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-stone-200 overflow-hidden my-6">
            <div className="px-6 py-4 bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-hover)] text-white flex items-center justify-between">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
                  <Landmark className="w-5 h-5" />
                  ផ្ញើវិក្កយបត្រ & កុងធនាគារទៅអតិថិជន
                </h2>
                <p className="text-xs text-orange-100">
                  វិក្កយបត្រ {selectedOrder.invoiceNumber} · សរុប{' '}
                  {formatUSD(selectedOrder.grandTotal)} ({formatKHR(selectedOrder.grandTotal)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSendModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSendInvoiceToCustomer}
              className="p-5 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto"
            >
              <div className="rounded-2xl bg-stone-50 p-3.5 border border-stone-200 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-stone-500">ផ្ញើជូនអតិថិជន: </span>
                  <strong className="text-stone-900 text-sm">
                    {selectedOrder.customer?.name}
                  </strong>
                  <span className="text-stone-500 ml-2">
                    ({selectedOrder.customer?.phone})
                  </span>
                </div>
                <span className="font-extrabold text-[var(--brand-primary)] text-sm">
                  {formatUSD(selectedOrder.grandTotal)}
                </span>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    ជ្រើសរើសធនាគារ (Bank)
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[
                      'ABA Bank',
                      'ACLEDA Bank',
                      'Wing Bank',
                      'Canadia Bank',
                      'Prince Bank',
                    ].map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() =>
                          setBankAccount((prev) => ({ ...prev, bankName: b }))
                        }
                        className={`px-3 py-1 rounded-xl text-xs font-bold border cursor-pointer ${
                          bankAccount.bankName === b
                            ? 'bg-stone-900 text-amber-300 border-stone-900'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-orange-300'
                        }`}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    required
                    value={bankAccount.bankName}
                    onChange={(e) =>
                      setBankAccount((prev) => ({
                        ...prev,
                        bankName: e.target.value,
                      }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      ឈ្មោះម្ចាស់គណនី (មិនបង្ខំបើមាន QR)
                    </label>
                    <input
                      type="text"
                      value={bankAccount.accountName}
                      onChange={(e) =>
                        setBankAccount((prev) => ({
                          ...prev,
                          accountName: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      លេខគណនីធនាគារ (មិនបង្ខំបើមាន QR)
                    </label>
                    <input
                      type="text"
                      value={bankAccount.accountNumber}
                      onChange={(e) =>
                        setBankAccount((prev) => ({
                          ...prev,
                          accountNumber: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    រូបភាព KHQR / QR Code (ជ្រើសពីអាល់ប៊ុម)
                  </label>
                  <input
                    ref={qrFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingQr(true);
                      try {
                        const dataUrl = await compressImageToDataUrl(f, 520, 0.85);
                        setBankAccount((prev) => ({ ...prev, qrImage: dataUrl }));
                      } finally {
                        setUploadingQr(false);
                        if (qrFileInputRef.current) qrFileInputRef.current.value = '';
                      }
                    }}
                    className="hidden"
                  />
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => qrFileInputRef.current?.click()}
                      disabled={uploadingQr}
                      className="flex-1 p-3 rounded-2xl border-2 border-dashed border-amber-300 hover:border-[var(--brand-primary)] bg-amber-50/50 flex items-center gap-3 text-left cursor-pointer"
                    >
                      {bankAccount.qrImage ? (
                        <img
                          src={bankAccount.qrImage}
                          alt="KHQR Preview"
                          className="w-14 h-14 object-contain rounded-xl bg-white border border-stone-200 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-amber-600 shrink-0">
                          <QrCode className="w-7 h-7" />
                        </div>
                      )}
                      <div>
                        <div className="text-xs font-extrabold text-[var(--brand-primary)]">
                          {uploadingQr
                            ? 'កំពុងបញ្ចូល QR...'
                            : bankAccount.qrImage
                              ? 'ប្តូររូបភាព QR Code ពីអាល់ប៊ុម'
                              : 'ចុចជ្រើសរូប KHQR ពីអាល់ប៊ុម'}
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5">
                          អ៊ីនគ្រីបសុវត្ថិភាពសម្រាប់តែអតិថិជននេះប៉ុណ្ណោះ
                        </div>
                      </div>
                    </button>
                    {bankAccount.qrImage && (
                      <button
                        type="button"
                        onClick={() =>
                          setBankAccount((prev) => ({ ...prev, qrImage: '' }))
                        }
                        className="px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        លុប QR
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    សារណែនាំសម្រាប់ការបាញ់ប្រាក់
                  </label>
                  <input
                    type="text"
                    value={bankAccount.note}
                    onChange={(e) =>
                      setBankAccount((prev) => ({ ...prev, note: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={sendingInvoice}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-hover)] text-white font-extrabold text-sm shadow-md hover:opacity-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                {sendingInvoice
                  ? 'កំពុងអ៊ីនគ្រីប & ផ្ញើទៅអតិថិជន...'
                  : 'ផ្ញើវិក្កយបត្រ & កុងធនាគារទៅអតិថិជនឥឡូវនេះ'}
              </button>

              {sendSuccessOrder && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    បានផ្ញើវិក្កយបត្រ {sendSuccessOrder.invoiceNumber} ទៅអតិថិជនរួចរាល់!
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyShareMessage(sendSuccessOrder)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 border border-emerald-300 text-emerald-900 text-xs font-bold cursor-pointer"
                    >
                      {copiedShareText ? (
                        <>
                          <Check className="w-3.5 h-3.5" /> បានចម្លងសារ & លីង!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> ចម្លងសារ + លេខកុង + លីង
                        </>
                      )}
                    </button>
                    <a
                      href={`https://t.me/share/url?url=${encodeURIComponent(
                        buildOrderShareLink(sendSuccessOrder)
                      )}&text=${encodeURIComponent(
                        buildInvoiceShareText(
                          sendSuccessOrder,
                          sendSuccessOrder.bankInfo,
                          ''
                        )
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
                    >
                      <Send className="w-3.5 h-3.5" /> ផ្ញើតាម Telegram
                    </a>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
          onClick={() => !savingEditProduct && setEditingProduct(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-stone-900 text-white px-5 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--brand-primary)] flex items-center justify-center">
                  <Pencil className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base">
                    កែប្រែទំនិញ & តម្លៃលក់
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    អាប់ដេតតម្លៃឡើង/ចុះ ស្តុក រូបភាព — អ៊ីនគ្រីប 100%
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !savingEditProduct && setEditingProduct(null)}
                className="p-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEditProduct}
              className="p-5 space-y-3.5 overflow-y-auto flex-1"
            >
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  ឈ្មោះទំនិញ *
                </label>
                <input
                  type="text"
                  required
                  value={editProdForm.title}
                  onChange={(e) =>
                    setEditProdForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  ការពិពណ៌នាខ្លី
                </label>
                <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                  <input
                    type="text"
                    value={editProdForm.subtitle}
                    onChange={(e) =>
                      setEditProdForm((prev) => ({
                        ...prev,
                        subtitle: e.target.value,
                      }))
                    }
                    placeholder="ឧ. គុណភាពល្អ 100%"
                    className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                  />
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        setEditProdForm((prev) => ({
                          ...prev,
                          subtitle: e.target.value,
                        }));
                      }
                    }}
                    className="bg-stone-50 border-l border-stone-200 px-2.5 py-2 text-xs font-bold text-stone-700 focus:outline-none cursor-pointer shrink-0"
                  >
                    <option value="">ជ្រើសស្រាប់</option>
                    {PRESET_DESCRIPTIONS.map((desc) => (
                      <option key={desc} value={desc}>
                        {desc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    តម្លៃលក់រាយ *
                  </label>
                  <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                    <input
                      type="number"
                      step={editProdForm.currency === 'USD' ? '0.01' : '100'}
                      min={editProdForm.currency === 'USD' ? '0.01' : '100'}
                      required
                      value={editProdForm.price}
                      onChange={(e) =>
                        setEditProdForm((prev) => ({
                          ...prev,
                          price: e.target.value,
                        }))
                      }
                      className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                    />
                    <select
                      value={editProdForm.currency}
                      onChange={(e) => {
                        const next = e.target.value;
                        setEditProdForm((prev) => ({
                          ...prev,
                          currency: next,
                          price: convertCurrencyInput(prev.price, next),
                          dozenPrice: convertCurrencyInput(prev.dozenPrice, next),
                          casePrice: convertCurrencyInput(prev.casePrice, next),
                        }));
                      }}
                      className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-extrabold text-[var(--brand-primary)] focus:outline-none cursor-pointer shrink-0"
                    >
                      <option value="USD">$</option>
                      <option value="KHR">៛</option>
                    </select>
                  </div>
                  {editProdForm.price && !Number.isNaN(Number(editProdForm.price)) && (
                    <div className="text-[11px] text-stone-500 mt-1 font-semibold">
                      {editProdForm.currency === 'USD'
                        ? `≈ ${formatKHR(Number(editProdForm.price))}`
                        : `≈ ${formatUSD(Number(editProdForm.price) / EXCHANGE_RATE)}`}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    ប្រេន / បញ្ជីទំនិញ (Brand)
                  </label>
                  <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                    <input
                      type="text"
                      value={editProdForm.brand}
                      onChange={(e) =>
                        setEditProdForm((prev) => ({
                          ...prev,
                          brand: e.target.value,
                        }))
                      }
                      placeholder="ឧ. ប្រេន ក"
                      className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                    />
                    {allBrands.length > 0 && (
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            setEditProdForm((prev) => ({
                              ...prev,
                              brand: e.target.value,
                            }));
                          }
                        }}
                        className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-bold text-stone-700 focus:outline-none cursor-pointer shrink-0"
                      >
                        <option value="">ជ្រើសប្រេន</option>
                        {allBrands.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    តម្លៃ ១ ឡូ ({editProdForm.currency === 'USD' ? '$' : '៛'})
                  </label>
                  <input
                    type="number"
                    step={editProdForm.currency === 'USD' ? '0.01' : '100'}
                    min="0"
                    value={editProdForm.dozenPrice}
                    onChange={(e) =>
                      setEditProdForm((prev) => ({
                        ...prev,
                        dozenPrice: e.target.value,
                      }))
                    }
                    placeholder="តម្លៃបោះដុំ ១ ឡូ"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                  />
                  {editProdForm.dozenPrice && Number(editProdForm.dozenPrice) > 0 && (
                    <div className="text-[11px] text-stone-500 mt-1 font-semibold">
                      {editProdForm.currency === 'USD'
                        ? `≈ ${formatKHR(Number(editProdForm.dozenPrice))}`
                        : `≈ ${formatUSD(Number(editProdForm.dozenPrice) / EXCHANGE_RATE)}`}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    តម្លៃ ១ កេស ({editProdForm.currency === 'USD' ? '$' : '៛'})
                  </label>
                  <input
                    type="number"
                    step={editProdForm.currency === 'USD' ? '0.01' : '100'}
                    min="0"
                    value={editProdForm.casePrice}
                    onChange={(e) =>
                      setEditProdForm((prev) => ({
                        ...prev,
                        casePrice: e.target.value,
                      }))
                    }
                    placeholder="តម្លៃបោះដុំ ១ កេស"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-[var(--brand-primary)]"
                  />
                  {editProdForm.casePrice && Number(editProdForm.casePrice) > 0 && (
                    <div className="text-[11px] text-stone-500 mt-1 font-semibold">
                      {editProdForm.currency === 'USD'
                        ? `≈ ${formatKHR(Number(editProdForm.casePrice))}`
                        : `≈ ${formatUSD(Number(editProdForm.casePrice) / EXCHANGE_RATE)}`}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  បញ្ចុះតម្លៃពិសេស (%)
                </label>
                <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                  <input
                    type="number"
                    min="0"
                    max="95"
                    value={editProdForm.discountPercent}
                    onChange={(e) =>
                      setEditProdForm((prev) => ({
                        ...prev,
                        discountPercent: e.target.value,
                      }))
                    }
                    placeholder="0 (មិនបញ្ចុះ)"
                    className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                  />
                  <select
                    value={editProdForm.discountPercent || '0'}
                    onChange={(e) =>
                      setEditProdForm((prev) => ({
                        ...prev,
                        discountPercent:
                          e.target.value === '0' ? '' : e.target.value,
                      }))
                    }
                    className="bg-stone-50 border-l border-stone-200 px-2.5 py-2 text-xs font-bold text-stone-700 focus:outline-none cursor-pointer shrink-0"
                  >
                    <option value="0">មិនបញ្ចុះ (0%)</option>
                    {[5, 10, 15, 20, 25, 30, 40, 50, 70].map((pct) => (
                      <option key={pct} value={String(pct)}>
                        បញ្ចុះ {pct}%
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    ចំនួនស្តុក ({editProdForm.stockUnit === 'case' ? 'កេស' : editProdForm.stockUnit === 'dozen' ? 'ឡូ' : 'រាយ'}) *
                  </label>
                  <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                    <input
                      type="number"
                      min="0"
                      value={editProdForm.stock}
                      onChange={(e) =>
                        setEditProdForm((prev) => ({
                          ...prev,
                          stock: e.target.value,
                        }))
                      }
                      className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                    />
                    <select
                      value={editProdForm.stockUnit}
                      onChange={(e) => {
                        const next = e.target.value;
                        setEditProdForm((prev) => {
                          const prevUnit = prev.stockUnit || 'piece';
                          const prevPack =
                            prevUnit === 'piece'
                              ? 1
                              : Math.max(1, Number(prev.unitsPerPack) || 1);
                          const currentTotal =
                            prevUnit === 'piece'
                              ? Math.max(0, Math.round(Number(prev.stock) || 0))
                              : Math.max(0, Math.round((Number(prev.stock) || 0) * prevPack)) +
                                Math.max(0, Math.round(Number(prev.extraPieces) || 0));
                          const nextPack =
                            next === 'dozen'
                              ? 12
                              : next === 'case'
                              ? prev.unitsPerPack === '1' || prev.unitsPerPack === '12'
                                ? 24
                                : Math.max(1, Number(prev.unitsPerPack) || 24)
                              : 1;
                          if (next === 'piece') {
                            return {
                              ...prev,
                              stockUnit: next,
                              unitsPerPack: '1',
                              stock: String(currentTotal),
                              extraPieces: '0',
                            };
                          }
                          return {
                            ...prev,
                            stockUnit: next,
                            unitsPerPack: String(nextPack),
                            stock: String(Math.floor(currentTotal / nextPack)),
                            extraPieces: String(currentTotal % nextPack),
                          };
                        });
                      }}
                      className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-extrabold text-stone-800 focus:outline-none cursor-pointer shrink-0"
                    >
                      <option value="case">កេស</option>
                      <option value="dozen">ឡូ</option>
                      <option value="piece">រាយ</option>
                    </select>
                  </div>
                </div>

                {editProdForm.stockUnit !== 'piece' && (
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      ក្នុង ១ {editProdForm.stockUnit === 'case' ? 'កេស' : 'ឡូ'} (រាយ) *
                    </label>
                    <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden focus-within:border-[var(--brand-primary)]">
                      <input
                        type="number"
                        min="1"
                        required
                        value={editProdForm.unitsPerPack}
                        onChange={(e) =>
                          setEditProdForm((prev) => ({
                            ...prev,
                            unitsPerPack: e.target.value,
                          }))
                        }
                        className="flex-1 min-w-0 px-3 py-2 text-sm focus:outline-none"
                      />
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            setEditProdForm((prev) => ({
                              ...prev,
                              unitsPerPack: e.target.value,
                            }));
                          }
                        }}
                        className="bg-stone-50 border-l border-stone-200 px-2 py-2 text-xs font-bold text-stone-700 focus:outline-none cursor-pointer shrink-0"
                      >
                        <option value="">ជ្រើសស្រាប់</option>
                        {[6, 10, 12, 20, 24, 30, 48, 50, 100].map((n) => (
                          <option key={n} value={String(n)}>
                            {n} / {editProdForm.stockUnit === 'case' ? 'កេស' : 'ឡូ'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {editProdForm.stockUnit !== 'piece' && (
                <div className="text-[11px] text-emerald-800 font-bold bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    {Number(editProdForm.stock || 0)}{' '}
                    {editProdForm.stockUnit === 'case' ? 'កេស' : 'ឡូ'} ×{' '}
                    {Math.max(1, Number(editProdForm.unitsPerPack || 1))}
                    {Number(editProdForm.extraPieces || 0) > 0
                      ? ` + ${Number(editProdForm.extraPieces)} រាយ`
                      : ''}
                    {' = '}
                    <span className="text-emerald-950 font-extrabold">
                      សរុប{' '}
                      {Math.round(
                        Math.max(0, Number(editProdForm.stock || 0)) *
                          Math.max(1, Number(editProdForm.unitsPerPack || 1))
                      ) + Math.max(0, Math.round(Number(editProdForm.extraPieces || 0)))}{' '}
                      រាយ
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-emerald-700">+ រាយសេស:</span>
                    <input
                      type="number"
                      min="0"
                      value={editProdForm.extraPieces}
                      onChange={(e) =>
                        setEditProdForm((prev) => ({
                          ...prev,
                          extraPieces: e.target.value,
                        }))
                      }
                      className="w-14 px-2 py-0.5 rounded-lg border border-emerald-300 bg-white text-center text-xs font-bold text-stone-800 focus:outline-none focus:border-[var(--brand-primary)]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1.5">
                  រូបភាពទំនិញ (ជ្រើសពីអាល់ប៊ុម)
                </label>
                <input
                  ref={editFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleEditProductImagePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => editFileInputRef.current?.click()}
                  disabled={uploadingEditImage}
                  className="w-full p-2.5 rounded-2xl border-2 border-dashed border-orange-300 hover:border-[var(--brand-primary)] bg-orange-50/50 hover:bg-orange-50 transition flex items-center gap-3 text-left cursor-pointer"
                >
                  <div className="w-14 h-14 rounded-xl overflow-hidden border border-stone-200 bg-white shrink-0 flex items-center justify-center">
                    {editProdForm.image ? (
                      <img
                        src={editProdForm.image}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-5 h-5 text-[var(--brand-primary)]" />
                    )}
                  </div>
                  <div className="text-xs font-extrabold text-[var(--brand-primary)]">
                    {uploadingEditImage
                      ? 'កំពុងអាប់ឡូត & អ៊ីនគ្រីប...'
                      : 'ចុចផ្លាស់ប្តូររូបភាពពីអាល់ប៊ុម'}
                  </div>
                </button>
                {editUploadError && (
                  <p className="text-[11px] text-rose-600 font-bold mt-1">
                    {editUploadError}
                  </p>
                )}
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={savingEditProduct}
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2.5 rounded-xl border border-stone-300 text-stone-700 font-bold text-sm hover:bg-stone-50 cursor-pointer"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  disabled={savingEditProduct}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[var(--brand-primary)] to-[#FF7A00] text-white font-extrabold text-sm shadow-md hover:opacity-95 cursor-pointer disabled:opacity-60"
                >
                  {savingEditProduct ? 'កំពុងរក្សាទុក...' : 'រក្សាទុកការកែប្រែ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
