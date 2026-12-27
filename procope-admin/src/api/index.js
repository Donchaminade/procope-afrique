import {
  request,
  download,
  upload,
  shouldFallback,
  isMockMode,
  setMockMode,
  setSession,
  getStoredUser,
  getToken,
} from './client.js';
import { mockRequest } from './mock.js';

async function withFallback(liveFn, mockFn) {
  if (isMockMode()) return mockFn();
  try {
    return await liveFn();
  } catch (error) {
    if (shouldFallback(error) || error.network) {
      setMockMode(true);
      return mockFn();
    }
    throw error;
  }
}

export async function apiGet(path, query) {
  return withFallback(
    () => request(path, { query }),
    () => mockRequest('GET', path, { query }),
  );
}

export async function apiPost(path, body) {
  return withFallback(
    () => request(path, { method: 'POST', body }),
    () => mockRequest('POST', path, { body }),
  );
}

export async function apiUpload(path, formData) {
  return withFallback(
    () => upload(path, formData),
    () => mockRequest('POST', path, { body: formData }),
  );
}

export async function apiDownload(path, query, filename) {
  return withFallback(
    () => download(path, { query, filename }),
    () => mockRequest('GET', path, { query }),
  );
}

export async function probeApi() {
  try {
    await request('/api/admin/me');
    return true;
  } catch (error) {
    return !(shouldFallback(error) || error.network);
  }
}

export {
  isMockMode,
  setMockMode,
  setSession,
  getStoredUser,
  getToken,
};
