import {
  request,
  download,
  upload,
  setSession,
  getStoredUser,
  getToken,
} from './client.js';

export async function apiGet(path, query) {
  return request(path, { query });
}

export async function apiPost(path, body) {
  return request(path, { method: 'POST', body });
}

export async function apiUpload(path, formData) {
  return upload(path, formData);
}

export async function apiDownload(path, query, filename) {
  return download(path, { query, filename });
}

export {
  setSession,
  getStoredUser,
  getToken,
};
