import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CATEGORIES, DELIVERY_METHODS, EXCHANGE_RATE } from './seed.js';
import {
  createSession,
  deleteSession,
  getPublicOriginFromFile,
  getSessionShopId,
  getStorageMode,
  loadStore,
  saveStore,
} from './storage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '../dist');

const app = express();
app.use(express.json({ limit: '4mb' }));

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function sanitizeSlug(rawInput) {
  const cleaned = String(rawInput || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || `shop-${crypto.randomBytes(3).toString('hex')}`;
}

// SSE live notification stream (local dev & persistent server; Vercel also uses fast polling)
const sseClients = new Set();

function broadcastEvent(eventName, payload) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

app.get('/api/notifications/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  sseClients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(`event: ping\ndata: ${JSON.stringify({ t: Date.now() })}\n\n`);
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

// Metadata (categories, delivery methods, exchange rate, storage mode, optional public origin)
app.get('/api/meta', (_req, res) => {
  res.json({
    exchangeRate: EXCHANGE_RATE,
    categories: CATEGORIES,
    deliveryMethods: DELIVERY_METHODS,
    publicOrigin: getPublicOriginFromFile(),
    storageMode: getStorageMode(),
  });
});

// Middleware: authenticate private Seller requests
async function requireSellerAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const shopId = await getSessionShopId(token);
    if (!token || !shopId) {
      return res.status(401).json({ error: 'សូមចូលគណនីអ្នកលក់ជាមុនសិន' });
    }
    req.authShopId = shopId;
    next();
  } catch (err) {
    console.error('Auth error:', err);
    res.status(500).json({ error: 'មានបញ្ហាក្នុងការផ្ទៀងផ្ទាត់គណនី' });
  }
}

// 1. Private Seller Registration
app.post('/api/auth/register', async (req, res) => {
  try {
    const store = await loadStore();
    const {
      slug: rawSlug,
      salt,
      authToken,
      encryptedVault,
      publicKeyJwk,
      encryptedProfile,
      encryptedBankAccount,
    } = req.body || {};

    if (!salt || !authToken || !encryptedVault || !publicKeyJwk || !encryptedProfile) {
      return res.status(400).json({ error: 'ទិន្នន័យអ៊ីនគ្រីបមិនគ្រប់គ្រាន់' });
    }

    let slug = sanitizeSlug(rawSlug);
    while (store.shops.some((s) => s.slug.toLowerCase() === slug)) {
      slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const newShop = {
      id: `shop-${crypto.randomUUID()}`,
      slug,
      salt,
      authVerifier: hashToken(authToken),
      encryptedVault,
      publicKeyJwk,
      encryptedProfile,
      encryptedBankAccount: encryptedBankAccount || null,
      invoiceCounter: 0,
      createdAt: new Date().toISOString(),
    };

    store.shops.push(newShop);
    await saveStore(store);

    const sessionToken = await createSession(newShop.id);

    res.status(201).json({
      sessionToken,
      shop: {
        id: newShop.id,
        slug: newShop.slug,
        salt: newShop.salt,
        encryptedVault: newShop.encryptedVault,
        publicKeyJwk: newShop.publicKeyJwk,
        encryptedProfile: newShop.encryptedProfile,
        encryptedBankAccount: newShop.encryptedBankAccount,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'មានបញ្ហាក្នុងការបង្កើតគណនី' });
  }
});

// 2. Seller Login Challenge + Verification
app.get('/api/auth/challenge/:slug', async (req, res) => {
  try {
    const store = await loadStore();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const shop = store.shops.find((s) => s.slug.toLowerCase() === slug);
    if (!shop) {
      return res.status(404).json({ error: 'លេខសម្គាល់ហាង ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ' });
    }
    res.json({ salt: shop.salt, slug: shop.slug });
  } catch (err) {
    console.error('Challenge error:', err);
    res.status(500).json({ error: 'មានបញ្ហាប្រព័ន្ធ' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const store = await loadStore();
    const { slug, authToken } = req.body || {};
    const shop = store.shops.find(
      (s) => s.slug.toLowerCase() === String(slug || '').trim().toLowerCase()
    );
    if (!shop || !authToken || hashToken(authToken) !== shop.authVerifier) {
      return res.status(401).json({ error: 'លេខសម្គាល់ហាង ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ' });
    }

    const sessionToken = await createSession(shop.id);

    res.json({
      sessionToken,
      shop: {
        id: shop.id,
        slug: shop.slug,
        salt: shop.salt,
        encryptedVault: shop.encryptedVault,
        publicKeyJwk: shop.publicKeyJwk,
        encryptedProfile: shop.encryptedProfile,
        encryptedBankAccount: shop.encryptedBankAccount,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'មានបញ្ហាក្នុងការចូលគណនី' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (token) await deleteSession(token);
    res.json({ ok: true });
  } catch {
    res.json({ ok: true });
  }
});

// 3. Authenticated Seller Endpoints
app.get('/api/seller/me', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const shop = store.shops.find((s) => s.id === req.authShopId);
  if (!shop) return res.status(404).json({ error: 'រកមិនឃើញគណនី' });
  res.json({
    shop: {
      id: shop.id,
      slug: shop.slug,
      salt: shop.salt,
      encryptedVault: shop.encryptedVault,
      publicKeyJwk: shop.publicKeyJwk,
      encryptedProfile: shop.encryptedProfile,
      encryptedBankAccount: shop.encryptedBankAccount,
    },
  });
});

app.patch('/api/seller/shop', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const shop = store.shops.find((s) => s.id === req.authShopId);
  if (!shop) return res.status(404).json({ error: 'រកមិនឃើញគណនី' });

  const { encryptedProfile, encryptedBankAccount } = req.body || {};
  if (encryptedProfile !== undefined) shop.encryptedProfile = encryptedProfile;
  if (encryptedBankAccount !== undefined) shop.encryptedBankAccount = encryptedBankAccount;

  await saveStore(store);
  broadcastEvent('shop-updated', { shopId: shop.id });
  res.json({
    shop: {
      id: shop.id,
      slug: shop.slug,
      salt: shop.salt,
      encryptedVault: shop.encryptedVault,
      publicKeyJwk: shop.publicKeyJwk,
      encryptedProfile: shop.encryptedProfile,
      encryptedBankAccount: shop.encryptedBankAccount,
    },
  });
});

app.get('/api/seller/products', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const products = store.products.filter((p) => p.shopId === req.authShopId);
  res.json({ products });
});

app.post('/api/seller/products', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const { encryptedData } = req.body || {};
  if (!encryptedData?.iv || !encryptedData?.ct) {
    return res.status(400).json({ error: 'ទិន្នន័យទំនិញត្រូវតែអ៊ីនគ្រីបជាមុន' });
  }
  const newProduct = {
    id: `prod-${crypto.randomUUID()}`,
    shopId: req.authShopId,
    encryptedData,
    createdAt: new Date().toISOString(),
  };
  store.products.unshift(newProduct);
  await saveStore(store);
  broadcastEvent('products-updated', { shopId: req.authShopId });
  res.status(201).json({ product: newProduct });
});

app.patch('/api/seller/products/:id', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const product = store.products.find(
    (p) => p.id === req.params.id && p.shopId === req.authShopId
  );
  if (!product) return res.status(404).json({ error: 'រកមិនឃើញទំនិញទេ' });

  if (req.body?.encryptedData) {
    product.encryptedData = req.body.encryptedData;
  }
  await saveStore(store);
  broadcastEvent('products-updated', { shopId: req.authShopId });
  res.json({ product });
});

app.delete('/api/seller/products/:id', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const idx = store.products.findIndex(
    (p) => p.id === req.params.id && p.shopId === req.authShopId
  );
  if (idx === -1) return res.status(404).json({ error: 'រកមិនឃើញទំនិញទេ' });
  store.products.splice(idx, 1);
  await saveStore(store);
  broadcastEvent('products-updated', { shopId: req.authShopId });
  res.json({ ok: true });
});

app.get('/api/seller/orders', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const orders = store.orders
    .filter((o) => o.shopId === req.authShopId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const unreadCount = orders.filter((o) => !o.sellerRead).length;
  res.json({ orders, unreadCount });
});

app.post('/api/seller/orders/mark-all-read', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  for (const order of store.orders) {
    if (order.shopId === req.authShopId) {
      order.sellerRead = true;
    }
  }
  await saveStore(store);
  broadcastEvent('orders-read', { shopId: req.authShopId, unreadCount: 0 });
  res.json({ ok: true, unreadCount: 0 });
});

app.post('/api/seller/orders/:id/send-invoice', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const order = store.orders.find(
    (o) => o.id === req.params.id && o.shopId === req.authShopId
  );
  if (!order) return res.status(404).json({ error: 'រកមិនឃើញវិក្កយបត្រទេ' });

  const { encryptedBankPayload } = req.body || {};
  if (!encryptedBankPayload?.iv || !encryptedBankPayload?.ct) {
    return res.status(400).json({ error: 'សូមភ្ជាប់ព័ត៌មានកុងធនាគារអ៊ីនគ្រីប' });
  }

  order.sentToCustomer = true;
  order.sentAt = new Date().toISOString();
  order.encryptedBankPayload = encryptedBankPayload;
  if (!order.paymentStatus || order.paymentStatus === 'unpaid') {
    order.paymentStatus = 'awaiting_payment';
  }
  order.sellerRead = true;

  await saveStore(store);
  const unreadCount = store.orders.filter(
    (o) => o.shopId === req.authShopId && !o.sellerRead
  ).length;
  broadcastEvent('invoice-sent', { shopId: req.authShopId, orderId: order.id });
  broadcastEvent('order-updated', { shopId: req.authShopId, orderId: order.id, unreadCount });
  res.json({ order, unreadCount });
});

app.patch('/api/seller/orders/:id', requireSellerAuth, async (req, res) => {
  const store = await loadStore();
  const order = store.orders.find(
    (o) => o.id === req.params.id && o.shopId === req.authShopId
  );
  if (!order) return res.status(404).json({ error: 'រកមិនឃើញវិក្កយបត្រទេ' });

  const { status, sellerRead, paymentStatus, encryptedDeliveryUpdate } = req.body || {};
  if (status !== undefined) order.status = status;
  if (sellerRead !== undefined) order.sellerRead = Boolean(sellerRead);
  if (paymentStatus !== undefined) order.paymentStatus = String(paymentStatus);
  if (encryptedDeliveryUpdate !== undefined) {
    order.encryptedDeliveryUpdate = encryptedDeliveryUpdate;
  }

  await saveStore(store);
  const unreadCount = store.orders.filter(
    (o) => o.shopId === req.authShopId && !o.sellerRead
  ).length;
  broadcastEvent('order-updated', { shopId: req.authShopId, orderId: order.id, unreadCount });
  res.json({ order, unreadCount });
});

// 4. Public Blind Storefront Endpoints
app.get('/api/public/shop/:slug', async (req, res) => {
  const store = await loadStore();
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const shop = store.shops.find((s) => s.slug.toLowerCase() === slug);
  if (!shop) {
    return res.status(404).json({ error: 'រកមិនឃើញហាងនេះទេ' });
  }
  const products = store.products.filter((p) => p.shopId === shop.id);
  res.json({
    shop: {
      id: shop.id,
      slug: shop.slug,
      publicKeyJwk: shop.publicKeyJwk,
      encryptedProfile: shop.encryptedProfile,
    },
    products,
  });
});

app.post('/api/public/orders', async (req, res) => {
  const store = await loadStore();
  const {
    shopId,
    encryptedOrder,
    encryptedOrderKeyForSeller,
    productUpdates = [],
  } = req.body || {};

  const shop = store.shops.find((s) => s.id === shopId);
  if (!shop) {
    return res.status(404).json({ error: 'រកមិនឃើញហាងនេះទេ' });
  }
  if (!encryptedOrder?.iv || !encryptedOrder?.ct || !encryptedOrderKeyForSeller) {
    return res.status(400).json({ error: 'ទិន្នន័យការកម្មង់ត្រូវតែអ៊ីនគ្រីបជាមុន' });
  }

  if (Array.isArray(productUpdates)) {
    for (const upd of productUpdates) {
      const prod = store.products.find(
        (p) => p.id === upd.productId && p.shopId === shop.id
      );
      if (prod && upd.encryptedData?.iv && upd.encryptedData?.ct) {
        prod.encryptedData = upd.encryptedData;
      }
    }
  }

  shop.invoiceCounter = (shop.invoiceCounter || 0) + 1;
  const padded = String(shop.invoiceCounter).padStart(4, '0');
  const invoiceNumber = `INV-${new Date().getFullYear()}-${padded}`;

  const newOrder = {
    id: `ord-${crypto.randomUUID()}`,
    shopId: shop.id,
    invoiceNumber,
    createdAt: new Date().toISOString(),
    status: 'pending',
    paymentStatus: 'unpaid',
    sellerRead: false,
    sentToCustomer: false,
    encryptedOrder,
    encryptedOrderKeyForSeller,
    encryptedBankPayload: null,
    encryptedDeliveryUpdate: null,
    encryptedPaymentProof: null,
  };

  store.orders.unshift(newOrder);
  await saveStore(store);

  const unreadCount = store.orders.filter(
    (o) => o.shopId === shop.id && !o.sellerRead
  ).length;
  broadcastEvent('new-order', { shopId: shop.id, orderId: newOrder.id, unreadCount });
  if (Array.isArray(productUpdates) && productUpdates.length > 0) {
    broadcastEvent('products-updated', { shopId: shop.id });
  }

  res.status(201).json({ order: newOrder });
});

app.get('/api/public/orders/:orderId', async (req, res) => {
  const store = await loadStore();
  const order = store.orders.find((o) => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'រកមិនឃើញការកម្មង់ទេ' });
  res.json({
    order: {
      id: order.id,
      shopId: order.shopId,
      invoiceNumber: order.invoiceNumber,
      createdAt: order.createdAt,
      status: order.status,
      paymentStatus: order.paymentStatus,
      sentToCustomer: order.sentToCustomer,
      sentAt: order.sentAt,
      encryptedOrder: order.encryptedOrder,
      encryptedBankPayload: order.encryptedBankPayload,
      encryptedDeliveryUpdate: order.encryptedDeliveryUpdate,
      encryptedPaymentProof: order.encryptedPaymentProof,
    },
  });
});

app.post('/api/public/orders/:orderId/payment-proof', async (req, res) => {
  const store = await loadStore();
  const order = store.orders.find((o) => o.id === req.params.orderId);
  if (!order) return res.status(404).json({ error: 'រកមិនឃើញការកម្មង់ទេ' });

  const { encryptedPaymentProof } = req.body || {};
  if (!encryptedPaymentProof?.iv || !encryptedPaymentProof?.ct) {
    return res.status(400).json({ error: 'ទិន្នន័យស្លីបបាញ់ប្រាក់ត្រូវតែអ៊ីនគ្រីបជាមុន' });
  }

  order.paymentStatus = 'proof_submitted';
  order.encryptedPaymentProof = encryptedPaymentProof;
  order.sellerRead = false;

  await saveStore(store);
  const unreadCount = store.orders.filter(
    (o) => o.shopId === order.shopId && !o.sellerRead
  ).length;
  broadcastEvent('payment-submitted', {
    shopId: order.shopId,
    orderId: order.id,
    unreadCount,
  });
  broadcastEvent('order-updated', {
    shopId: order.shopId,
    orderId: order.id,
    unreadCount,
  });
  res.json({ ok: true, orderId: order.id });
});

// Serve built frontend locally (on Vercel, CDN serves dist/ and rewrites handle SPA)
if (!process.env.VERCEL && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`Hang Kon Khmer E2EE server running on http://localhost:${PORT}`);
  });
}

export default app;
