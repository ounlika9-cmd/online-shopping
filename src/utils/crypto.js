// Zero-Knowledge Client-Side Cryptography (Web Crypto API)
// All seller business profiles, products, bank accounts, customer info, and invoices
// are encrypted in the browser BEFORE leaving to the server.

const te = new TextEncoder();
const td = new TextDecoder();

export function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function b64ToBuf(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

export function bufToB64Url(buf) {
  return bufToB64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64UrlToBuf(b64u) {
  const pad = b64u.length % 4 === 0 ? '' : '='.repeat(4 - (b64u.length % 4));
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return b64ToBuf(b64);
}

export function randomB64(byteLength = 16) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bufToB64(bytes.buffer);
}

export async function computeAuthToken(slug, password) {
  const normalized = `${String(slug).trim().toLowerCase()}:${password}`;
  const digest = await crypto.subtle.digest('SHA-256', te.encode(normalized));
  return bufToB64Url(digest);
}

export async function derivePasswordKey(password, saltB64) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    te.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: b64ToBuf(saltB64),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function generateAesKey() {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportAesKeyB64Url(key) {
  const raw = await crypto.subtle.exportKey('raw', key);
  return bufToB64Url(raw);
}

export async function importAesKeyB64Url(b64u) {
  return crypto.subtle.importKey(
    'raw',
    b64UrlToBuf(b64u),
    { name: 'AES-GCM' },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function encryptJson(aesKey, obj) {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encoded = te.encode(JSON.stringify(obj));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded
  );
  return {
    iv: bufToB64(iv.buffer),
    ct: bufToB64(ct),
  };
}

export async function decryptJson(aesKey, payload) {
  if (!payload?.iv || !payload?.ct) return null;
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: b64ToBuf(payload.iv) },
    aesKey,
    b64ToBuf(payload.ct)
  );
  return JSON.parse(td.decode(plain));
}

export async function generateSellerKeyPair() {
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKeyJwk, privateKeyJwk };
}

export async function wrapOrderKeyForSeller(publicKeyJwk, orderKeyB64Url) {
  const pubKey = await crypto.subtle.importKey(
    'jwk',
    publicKeyJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
  const encrypted = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    pubKey,
    te.encode(orderKeyB64Url)
  );
  return bufToB64(encrypted);
}

export async function unwrapOrderKeyAsSeller(privateKeyJwk, wrappedB64) {
  const privKey = await crypto.subtle.importKey(
    'jwk',
    privateKeyJwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );
  const decrypted = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    privKey,
    b64ToBuf(wrappedB64)
  );
  return td.decode(decrypted);
}

// Resize & compress image locally before encrypting so everything stays inside E2EE blobs
export function compressImageToDataUrl(file, maxDim = 680, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('សូមជ្រើសរើសឯកសាររូបភាពប៉ុណ្ណោះ'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('មិនអាចបើករូបភាពបានទេ'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('មិនអាចអានឯកសារបានទេ'));
    reader.readAsDataURL(file);
  });
}
