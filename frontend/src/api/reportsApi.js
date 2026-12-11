import { apiRequest } from './apiClient.js';

export function getDailyReport(date) {
  return apiRequest(`/reports/daily?date=${encodeURIComponent(date)}`);
}

export function getMonthToDateReport(date) {
  return apiRequest(`/reports/month-to-date?date=${encodeURIComponent(date)}`);
}

export function getMonthlyReport(date) {
  return apiRequest(`/reports/monthly?date=${encodeURIComponent(date)}`);
}

export function getMonthlyReadingsReport(month) {
  return apiRequest(
    `/reports/monthly-readings?month=${encodeURIComponent(month)}`
  );
}
