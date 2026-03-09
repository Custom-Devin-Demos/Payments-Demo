export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3124';
export const FRONTEND_URL = import.meta.env.VITE_FRONTEND_URL || 'http://localhost:3000';

export const API_ENDPOINTS = {
  PAYMENTS: `${API_BASE_URL}/api/v1/payments`,
  PAYMENT_3DS: `${API_BASE_URL}/api/v1/payments/3ds`,
} as const;
