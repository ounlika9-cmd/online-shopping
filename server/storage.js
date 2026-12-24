import { Redis } from '@upstash/redis';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_VERCEL = Boolean(process.env.VERCEL);
const LOCAL_DATA_DIR = path.join(__dirname, 'data');
const FILE_DIR = IS_VERCEL ? '/tmp/hang-kon-khmer' : LOCAL_DATA_DIR;
const STORE_PATH = path.join(FILE_DIR, 'vault-store.json');
const SESSIONS_PATH = path.join(FILE_DIR, 'sessions.json');

const STORE_KEY = 'hkk:vault_store:v1';
const SESSION_PREFIX = 'hkk:session:';
const VAPID_KEY = 'hkk:vapid:v1';
const PUSH_SUBS_PREFIX = 'hkk:push_subs:';
const VAPID_PATH = path.join(FILE_DIR, 'vapid.json');
const PUSH_SUBS_PATH = path.join(FILE_DIR, 'push-subs.json');

let _redisClient = null;

function getRedisClient() {
  if (_redisClient) return _redisClient;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    _redisClient = new Redis({ url, token });
    return _redisClient;
  }
  return null;
}

export function getStorageMode() {
  if (getRedisClient()) return 'upstash-redis';
  if (IS_VERCEL) return 'ephemeral-tmp';
  return 'local-file';
}

function ensureFileDir() {
  if (!fs.existsSync(FILE_DIR)) {
    fs.mkdirSync(FILE_DIR, { recursive: true });
  }
}

function normalizeStore(parsed) {
  return {
    shops: Array.isArray(parsed?.shops) ? parsed.shops : [],
    products: Array.isArray(parsed?.products) ? parsed.products : [],
    orders: Array.isArray(parsed?.orders) ? parsed.orders : [],
  };
}

export async function loadStore() {
  const redis = getRedisClient();
  if (redis) {
    const data = await redis.get(STORE_KEY);
    return normalizeStore(data);
  }

  ensureFileDir();
  if (!fs.existsSync(STORE_PATH)) {
    const initial = { shops: [], products: [], orders: [] };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    return normalizeStore(JSON.parse(raw));
  } catch {
    return { shops: [], products: [], orders: [] };
  }
}

export async function saveStore(store) {
  const normalized = normalizeStore(store);
  const redis = getRedisClient();
  if (redis) {
    await redis.set(STORE_KEY, normalized);
    return;
  }

  ensureFileDir();
  fs.writeFileSync(STORE_PATH, JSON.stringify(normalized, null, 2), 'utf8');
}

function loadLocalSessions() {
  ensureFileDir();
  if (!fs.existsSync(SESSIONS_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(SESSIONS_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveLocalSessions(mapObj) {
  ensureFileDir();
  fs.writeFileSync(SESSIONS_PATH, JSON.stringify(mapObj, null, 2), 'utf8');
}

export async function createSession(shopId) {
  const token = crypto.randomBytes(32).toString('hex');
  const redis = getRedisClient();
  if (redis) {
    // Keep seller bound permanently until explicit logout or Home Screen removal
    await redis.set(`${SESSION_PREFIX}${token}`, shopId);
    return token;
  }

  const sessions = loadLocalSessions();
  sessions[token] = shopId;
  saveLocalSessions(sessions);
  return token;
}

export async function getSessionShopId(token) {
  if (!token) return null;
  const redis = getRedisClient();
  if (redis) {
    return await redis.get(`${SESSION_PREFIX}${token}`);
  }
  const sessions = loadLocalSessions();
  return sessions[token] || null;
}

export async function deleteSession(token) {
  if (!token) return;
  const redis = getRedisClient();
  if (redis) {
    await redis.del(`${SESSION_PREFIX}${token}`);
    return;
  }
  const sessions = loadLocalSessions();
  delete sessions[token];
  saveLocalSessions(sessions);
}

export function getPublicOriginFromFile() {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL;
  if (IS_VERCEL) return '';
  const publicUrlFile = path.join(LOCAL_DATA_DIR, 'public-url.txt');
  if (fs.existsSync(publicUrlFile)) {
    return fs.readFileSync(publicUrlFile, 'utf8').trim();
  }
  return '';
}

export async function getOrCreateVapidKeys(generatorFn) {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    };
  }
  const redis = getRedisClient();
  if (redis) {
    const existing = await redis.get(VAPID_KEY);
    if (existing?.publicKey && existing?.privateKey) return existing;
    const created = generatorFn();
    await redis.set(VAPID_KEY, created);
    return created;
  }

  ensureFileDir();
  if (fs.existsSync(VAPID_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(VAPID_PATH, 'utf8'));
      if (parsed?.publicKey && parsed?.privateKey) return parsed;
    } catch {
      // regenerate
    }
  }
  const created = generatorFn();
  fs.writeFileSync(VAPID_PATH, JSON.stringify(created, null, 2), 'utf8');
  return created;
}

export async function loadPushSubs(shopId) {
  if (!shopId) return [];
  const redis = getRedisClient();
  if (redis) {
    const subs = await redis.get(`${PUSH_SUBS_PREFIX}${shopId}`);
    return Array.isArray(subs) ? subs : [];
  }
  ensureFileDir();
  if (!fs.existsSync(PUSH_SUBS_PATH)) return [];
  try {
    const all = JSON.parse(fs.readFileSync(PUSH_SUBS_PATH, 'utf8'));
    return Array.isArray(all?.[shopId]) ? all[shopId] : [];
  } catch {
    return [];
  }
}

export async function savePushSubs(shopId, subs) {
  if (!shopId) return;
  const list = Array.isArray(subs) ? subs : [];
  const redis = getRedisClient();
  if (redis) {
    await redis.set(`${PUSH_SUBS_PREFIX}${shopId}`, list);
    return;
  }
  ensureFileDir();
  let all = {};
  if (fs.existsSync(PUSH_SUBS_PATH)) {
    try {
      all = JSON.parse(fs.readFileSync(PUSH_SUBS_PATH, 'utf8')) || {};
    } catch {
      all = {};
    }
  }
  all[shopId] = list;
  fs.writeFileSync(PUSH_SUBS_PATH, JSON.stringify(all, null, 2), 'utf8');
}
