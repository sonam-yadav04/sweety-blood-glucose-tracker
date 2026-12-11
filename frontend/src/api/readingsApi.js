import { apiRequest } from './apiClient.js';

export function getReadings({ date = '', page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));

  if (date) {
    params.set('date', date);
  }

  return apiRequest(`/readings?${params.toString()}`);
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
