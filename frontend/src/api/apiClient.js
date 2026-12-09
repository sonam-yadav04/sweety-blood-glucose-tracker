const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export async function apiRequest(endpoint, options = {}) {
  const { auth = true, headers = {}, ...fetchOptions } = options;

  const requestHeaders = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (auth) {
    const token = localStorage.getItem('token');
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers: requestHeaders,
    });
  } catch {
    throw new Error(
      'Unable to connect to the server. Please make sure the backend is running.'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response body; keep data as null
  }

  if (!response.ok) {
    const error = new Error(
      data?.message || 'Something went wrong. Please try again.'
    );
    error.status = response.status;
    error.errors = data?.errors || [];
    throw error;
  }

  return data;
}
