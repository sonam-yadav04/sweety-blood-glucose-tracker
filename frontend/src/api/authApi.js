import { apiRequest } from './apiClient.js';

export function loginUser(credentials) {
  return apiRequest('/auth/login', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(credentials),
  });
}

export function registerUser(userData) {
  return apiRequest('/auth/register', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(userData),
  });
}

export function getCurrentUser() {
  return apiRequest('/auth/me');
}
