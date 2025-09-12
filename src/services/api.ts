import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8081/api';
const API_TIMEOUT = Number(process.env.REACT_APP_API_TIMEOUT) || 30000;
const RETRY_ATTEMPTS = Number(process.env.REACT_APP_RETRY_ATTEMPTS) || 3;
const RETRY_DELAY = Number(process.env.REACT_APP_RETRY_DELAY) || 1000;

interface RetryConfig extends AxiosRequestConfig {
  _retry?: number;
  _retryDelay?: number;
}

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const isRetryableError = (error: AxiosError): boolean => {
  if (!error.response) {
    return true;
  }
  
  const retryableStatuses = [408, 429, 500, 502, 503, 504];
  return retryableStatuses.includes(error.response.status);
};

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('crm_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    if (!config.headers['X-Request-ID']) {
      config.headers['X-Request-ID'] = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetryConfig;
    
    if (error.response?.status === 401) {
      localStorage.removeItem('crm_token');
      localStorage.removeItem('crm_user');
      
      const sessionTimeout = Number(process.env.REACT_APP_SESSION_TIMEOUT) || 1800000;
      const lastActivity = localStorage.getItem('crm_last_activity');
      const isSessionExpired = lastActivity && 
        (Date.now() - Number(lastActivity)) > sessionTimeout;
      
      if (isSessionExpired) {
        window.location.href = '/login?reason=session_expired';
      } else {
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }
    
    if (config && isRetryableError(error)) {
      config._retry = config._retry || 0;
      
      if (config._retry < RETRY_ATTEMPTS) {
        config._retry++;
        
        const delay = config._retryDelay || RETRY_DELAY;
        config._retryDelay = delay * 2;
        
        if (process.env.REACT_APP_ENABLE_DEBUG === 'true') {
          console.warn(`Retrying request (attempt ${config._retry}/${RETRY_ATTEMPTS})`, {
            url: config.url,
            method: config.method,
            delay
          });
        }
        
        await sleep(delay);
        return api(config);
      }
    }
    
    if (process.env.REACT_APP_ENABLE_DEBUG === 'true') {
      console.error('API Error:', {
        url: error.config?.url,
        method: error.config?.method,
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
    }
    
    return Promise.reject(error);
  }
);

api.interceptors.request.use((config) => {
  localStorage.setItem('crm_last_activity', Date.now().toString());
  return config;
});

export default api;