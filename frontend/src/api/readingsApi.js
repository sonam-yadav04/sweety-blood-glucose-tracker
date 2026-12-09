import { apiRequest } from './apiClient.js';

export function getReadings(date = '') {
  const endpoint = date
    ? `/readings?date=${encodeURIComponent(date)}`
    : '/readings';
  return apiRequest(endpoint);
}

export function createReading(readingData) {
  return apiRequest('/readings', {
    method: 'POST',
    body: JSON.stringify(readingData),
  });
}

export function updateReading(id, readingData) {
  return apiRequest(`/readings/${id}`, {
    method: 'PUT',
    body: JSON.stringify(readingData),
  });
}

export function deleteReading(id) {
  return apiRequest(`/readings/${id}`, {
    method: 'DELETE',
  });
}
