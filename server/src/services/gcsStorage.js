/**
 * GCS Storage helper — new uploads go to GCS (disk is a local fallback).
 *
 * Cloud Run: uses Application Default Credentials (attached service account).
 * Local: set GOOGLE_APPLICATION_CREDENTIALS to a key file, or rely on `gcloud auth
 * application-default login`. Always set GCS_BUCKET_NAME (+ GOOGLE_CLOUD_PROJECT).
 *
 * GCS prefix layout
 *   vendor-kyc/         ← vendor KYC documents
 *   purchase-orders/    ← PO PDFs, vendor acceptance, cancellation docs
 *   invoices/           ← accounts invoice files
 *   grn-attachments/    ← GRN line-item receipt / inspection files
 *   rfq-attachments/    ← vendor quotation uploads
 *   signatures/         ← SCM manager signatures
 *   pr-attachments/     ← FSD / PR attachment files
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Storage } from '@google-cloud/storage';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Prefer env on Cloud Run / personal projects. No hardcoded Refex defaults.
const DEFAULT_GCS_BUCKET_NAME = '';
const DEFAULT_GCS_PROJECT_ID = '';

let _bucket = null;
let _initError = '';

function getBucketName() {
  return String(process.env.GCS_BUCKET_NAME || DEFAULT_GCS_BUCKET_NAME).trim();
}

function getProjectId() {
  return String(
    process.env.GOOGLE_CLOUD_PROJECT ||
      process.env.GCLOUD_PROJECT ||
      process.env.GCP_PROJECT ||
      DEFAULT_GCS_PROJECT_ID
  ).trim();
}

function loadServiceAccountFromFile() {
  const candidates = [
    String(process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim(),
    path.resolve(__dirname, '../../p2p-app-sa-key.json'),
    path.resolve(__dirname, '../p2p-app-sa-key.json'),
  ].filter(Boolean);
  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) {
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (parsed?.client_email && parsed?.private_key) return parsed;
      }
    } catch {
      /* try next */
    }
  }
  return null;
}

/** Cloud Run sets K_SERVICE; prefer ADC there (or when GCS_USE_ADC=true). */
function preferApplicationDefaultCredentials() {
  return (
    process.env.GCS_USE_ADC === 'true' ||
    Boolean(String(process.env.K_SERVICE || '').trim()) ||
    Boolean(String(process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT || '').trim())
  );
}

function getStorage() {
  if (_bucket) return _bucket;
  const bucketName = getBucketName();
  if (!bucketName) return null;
  try {
    const projectId = getProjectId() || undefined;
    const fileCreds = loadServiceAccountFromFile();
    let storage;
    if (preferApplicationDefaultCredentials() && !fileCreds) {
      // Cloud Run / GCP: attached service account via ADC
      storage = new Storage(projectId ? { projectId } : undefined);
    } else if (fileCreds) {
      storage = new Storage({
        projectId: fileCreds.project_id || projectId,
        credentials: fileCreds,
      });
    } else {
      // Local fallback: ADC from `gcloud auth application-default login`
      storage = new Storage(projectId ? { projectId } : undefined);
    }
    _bucket = storage.bucket(bucketName);
    _initError = '';
    return _bucket;
  } catch (err) {
    _initError = err.message;
    console.warn('[GCS] client init failed:', err.message);
    return null;
  }
}

/**
 * Upload when GCS is enabled. Throws if upload is required but fails
 * (Cloud Run disk is ephemeral — silent disk-only saves lose files after deploy).
 * @returns {Promise<string|null>} gcsPath, or null when GCS is disabled
 */
export async function awaitGcsUpload(gcsPath, buffer, contentType = 'application/octet-stream', opts = {}) {
  if (!gcsEnabled()) return null;
  if (!gcsPath || !buffer?.length) {
    throw new Error('GCS upload requires a path and non-empty file');
  }
  const uploaded = await uploadToGcs(gcsPath, buffer, contentType, opts);
  if (!uploaded) {
    throw new Error(
      `GCS upload failed for ${gcsPath}${_initError ? `: ${_initError}` : ' (storage client not ready)'}`
    );
  }
  return uploaded;
}

/**
 * Upload a Buffer to GCS.
 * @param {string} gcsPath  e.g. "pr-attachments/12345_file.pdf"
 * @param {Buffer} buffer
 * @param {string} [contentType]
 * @param {{ skipIfExists?: boolean }} [opts]
 * @returns {Promise<string|null>} the gcsPath on success, null if GCS is not configured
 */
export async function uploadToGcs(gcsPath, buffer, contentType = 'application/octet-stream', opts = {}) {
  if (!gcsPath || !buffer) return null;
  const bucket = getStorage();
  if (!bucket) {
    console.warn('[GCS] upload skipped (client not initialized):', gcsPath, _initError || '');
    return null;
  }
  try {
    if (opts.skipIfExists) {
      const [exists] = await bucket.file(gcsPath).exists();
      if (exists) {
        console.log('[GCS] already exists, skip upload', gcsPath);
        return gcsPath;
      }
    }
    await bucket.file(gcsPath).save(buffer, {
      metadata: { contentType },
      resumable: false,
    });
    console.log('[GCS] uploaded', gcsPath);
    invalidateVendorKycIndex();
    return gcsPath;
  } catch (err) {
    console.warn('[GCS] upload failed for', gcsPath, ':', err.message);
    throw err;
  }
}

/** @param {string} gcsPath */
export async function gcsObjectExists(gcsPath) {
  const bucket = getStorage();
  if (!bucket || !gcsPath) return false;
  try {
    const [exists] = await bucket.file(gcsPath).exists();
    return Boolean(exists);
  } catch {
    return false;
  }
}

let _vendorKycIndex = null;
let _vendorKycIndexAt = 0;
const VENDOR_KYC_INDEX_TTL_MS = 5 * 60 * 1000;

export function invalidateVendorKycIndex() {
  _vendorKycIndex = null;
  _vendorKycIndexAt = 0;
}

async function loadVendorKycIndex() {
  const now = Date.now();
  if (_vendorKycIndex && now - _vendorKycIndexAt < VENDOR_KYC_INDEX_TTL_MS) {
    return _vendorKycIndex;
  }
  const keys = await listGcsKeys('vendor-kyc/', 20000);
  const byBase = new Map();
  const bySuffix = [];
  for (const key of keys) {
    const base = gcsBasename(key);
    byBase.set(base.toLowerCase(), key);
    bySuffix.push({ key, baseLower: base.toLowerCase() });
  }
  _vendorKycIndex = { byBase, bySuffix };
  _vendorKycIndexAt = now;
  return _vendorKycIndex;
}

/**
 * Reuse a vendor-kyc object already in the bucket (no re-upload).
 * @returns {Promise<string|null>} full key e.g. vendor-kyc/416_pan_x.pdf
 */
export async function findExistingVendorKycObject({ vendorId, docType, fileName }) {
  const originalName = String(fileName || '').trim();
  if (!originalName) return null;
  const safeOriginal = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const type = String(docType || 'other').trim() || 'other';
  const vid = Number(vendorId) || 0;
  if (!vid) return null;

  // Only exact keys for THIS vendor — never match another vendor's Scan.jpeg by filename alone
  const exactBase = `${vid}_${type}_${safeOriginal}`;
  const exactKey = `vendor-kyc/${exactBase}`;
  if (await gcsObjectExists(exactKey)) return exactKey;

  try {
    const index = await loadVendorKycIndex();
    const prefix = `${vid}_${type}_`.toLowerCase();
    const suffix = `_${safeOriginal}`.toLowerCase();
    // Prefer newest versioned object: {vendorId}_{docType}_{stamp}_{file}
    const matches = index.bySuffix.filter(
      (x) => x.baseLower.startsWith(prefix) && x.baseLower.endsWith(suffix)
    );
    if (matches.length) {
      matches.sort((a, b) => String(b.baseLower).localeCompare(String(a.baseLower)));
      return matches[0].key;
    }
    const hit = index.byBase.get(exactBase.toLowerCase());
    return hit || null;
  } catch (err) {
    console.warn('[GCS] vendor-kyc reuse lookup failed:', err.message);
    return null;
  }
}

/**
 * Download a file from GCS into a Buffer.
 * @param {string} gcsPath
 * @returns {Promise<Buffer|null>}
 */
export async function downloadFromGcs(gcsPath) {
  const bucket = getStorage();
  if (!bucket || !gcsPath) return null;
  try {
    const [data] = await bucket.file(gcsPath).download();
    return data;
  } catch (err) {
    const code = err?.code || err?.message || '';
    if (!/404|No such object|not found/i.test(String(code))) {
      console.warn('[GCS] download failed for', gcsPath, ':', err.message);
    }
    return null;
  }
}

function gcsBasename(stored) {
  const s = String(stored || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const i = s.lastIndexOf('/');
  return i >= 0 ? s.slice(i + 1) : s;
}

/**
 * Resolve a stored upload from GCS using common folder prefixes.
 * @param {string} storedPath  DB file_path (basename or folder/name)
 * @param {string[]} folders   e.g. ['pr-attachments']
 */
export async function downloadStoredUpload(storedPath, folders = []) {
  const stored = String(storedPath || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
  if (!stored) return null;
  const base = gcsBasename(stored);
  const keys = [];
  if (stored.includes('/')) keys.push(stored);
  for (const folder of folders) {
    if (!folder) continue;
    keys.push(`${folder}/${base}`);
    if (stored !== base) keys.push(`${folder}/${stored}`);
  }
  keys.push(base);
  for (const key of [...new Set(keys.filter(Boolean))]) {
    const buf = await downloadFromGcs(key);
    if (buf?.length) return buf;
  }
  return null;
}

/**
 * List object keys under a prefix (used to recover files stored under a renamed path).
 * @param {string} prefix
 * @param {number} [maxResults]
 * @returns {Promise<string[]>}
 */
export async function listGcsKeys(prefix, maxResults = 50) {
  const bucket = getStorage();
  if (!bucket || !prefix) return [];
  try {
    const [files] = await bucket.getFiles({ prefix, maxResults });
    return (files || []).map((f) => f.name).filter(Boolean);
  } catch (err) {
    console.warn('[GCS] list failed for', prefix, ':', err.message);
    return [];
  }
}

/**
 * Generate a short-lived signed URL (15 min) for direct browser download.
 * @param {string} gcsPath
 * @param {string} [fileName]  content-disposition filename
 * @returns {Promise<string|null>}
 */
export async function signedDownloadUrl(gcsPath, fileName) {
  const bucket = getStorage();
  if (!bucket) return null;
  try {
    const options = {
      version: 'v4',
      action: 'read',
      expires: Date.now() + 15 * 60 * 1000,
    };
    if (fileName) {
      options.responseDisposition = `attachment; filename="${fileName.replace(/"/g, '')}"`;
    }
    const [url] = await bucket.file(gcsPath).getSignedUrl(options);
    return url;
  } catch (err) {
    console.warn('[GCS] signed URL failed for', gcsPath, ':', err.message);
    return null;
  }
}

/**
 * Whether GCS is enabled (requires GCS_BUCKET_NAME or a non-empty default).
 */
export function gcsEnabled() {
  return Boolean(getBucketName());
}

/** New uploads go to GCS only (no MySQL LONGBLOB). */
export function useGcsForNewUploads() {
  return gcsEnabled();
}

/** Startup check: confirm object upload/download works (SA may lack buckets.get). */
export async function pingGcs() {
  const bucketName = getBucketName();
  const bucket = getStorage();
  if (!bucket) {
    console.warn(`[GCS] not initialized for bucket ${bucketName}${_initError ? `: ${_initError}` : ''}`);
    return false;
  }
  try {
    const probe = `_health/p2p-gcs-ping.txt`;
    const uploaded = await uploadToGcs(probe, Buffer.from('ok'), 'text/plain');
    if (!uploaded) {
      console.warn(`[GCS] upload probe failed for gs://${bucketName}`);
      return false;
    }
    console.log(`[GCS] connected to gs://${bucketName} as ${loadServiceAccount().client_email}`);
    return true;
  } catch (err) {
    console.warn(`[GCS] ping failed for gs://${bucketName}:`, err.message);
    return false;
  }
}
