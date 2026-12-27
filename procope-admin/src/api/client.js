/**
 * Client HTTP JSON centralisé pour le back-office PROCOPE.
 * Base : VITE_API_BASE_URL (défaut https://api.procopeafrique.org).
 */

const DEFAULT_BASE = 'https://api.procopeafrique.org';

export function apiBaseUrl() {
  const raw = (import.meta.env.VITE_API_BASE_URL || DEFAULT_BASE).trim();
  return raw.replace(/\/+$/, '');
}

const TOKEN_KEY = 'procope_admin_token';
const USER_KEY = 'procope_admin_user';
const MOCK_KEY = 'procope_admin_mock';

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY) || '';
}

export function setSession(token, user) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
  if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  else sessionStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

export function isMockMode() {
  return sessionStorage.getItem(MOCK_KEY) === '1';
}

export function setMockMode(enabled) {
  if (enabled) sessionStorage.setItem(MOCK_KEY, '1');
  else sessionStorage.removeItem(MOCK_KEY);
}

export class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

function authHeaders(extra = {}) {
  const headers = { Accept: 'application/json', ...extra };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function shouldFallback(error) {
  if (!error) return false;
  if (error instanceof TypeError) return true;
  const status = error.status;
  return status === 0 || status === 404 || status === 405 || status === 501 || status === 502 || status === 503;
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

/**
 * Requête JSON. `body` peut être un objet (JSON) ou un FormData (multipart).
 */
export async function request(path, { method = 'GET', body, headers, query } = {}) {
  const url = new URL(path.startsWith('http') ? path : `${apiBaseUrl()}${path}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') url.searchParams.set(key, String(value));
    });
  }

  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const init = {
    method,
    headers: authHeaders(isForm ? headers : { 'Content-Type': 'application/json', ...headers }),
  };
  if (body !== undefined && body !== null) {
    init.body = isForm ? body : JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url.toString(), init);
  } catch (cause) {
    const error = new ApiError('Impossible de joindre l’API.', 0, { cause: String(cause) });
    error.network = true;
    throw error;
  }

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!response.ok) {
      throw new ApiError(`Erreur HTTP ${response.status}`, response.status, null);
    }
    return response;
  }

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    const message = payload?.error || payload?.message || `Erreur HTTP ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }
  return payload;
}

export async function download(path, { query, filename } = {}) {
  const url = new URL(path.startsWith('http') ? path : `${apiBaseUrl()}${path}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') url.searchParams.set(key, String(value));
    });
  }

  let response;
  try {
    response = await fetch(url.toString(), { headers: authHeaders({ Accept: '*/*' }) });
  } catch (cause) {
    const error = new ApiError('Téléchargement impossible.', 0, { cause: String(cause) });
    error.network = true;
    throw error;
  }

  if (!response.ok) {
    throw new ApiError(`Téléchargement refusé (${response.status})`, response.status, null);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename\*?=(?:UTF-8''|"?)([^";]+)/i);
  return {
    blob,
    filename: filename || (match ? decodeURIComponent(match[1].replace(/"/g, '')) : 'fichier'),
    mime: blob.type,
  };
}

export async function upload(path, formData, { method = 'POST' } = {}) {
  return request(path, { method, body: formData });
}

export { shouldFallback };
