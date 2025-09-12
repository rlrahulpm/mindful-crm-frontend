import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals';

interface VitalsData {
  name: string;
  value: number;
  id: string;
  delta: number;
}

const sendToAnalytics = (metric: VitalsData) => {
  if (process.env.REACT_APP_ENABLE_ANALYTICS === 'true') {
    console.error('Performance metric:', metric);
  }
};

export const initPerformanceMonitoring = () => {
  if (process.env.NODE_ENV === 'production') {
    getCLS(sendToAnalytics);
    getFID(sendToAnalytics);
    getFCP(sendToAnalytics);
    getLCP(sendToAnalytics);
    getTTFB(sendToAnalytics);
  }
};

export const measureComponentRender = (componentName: string) => {
  const startTime = performance.now();
  
  return () => {
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    if (process.env.REACT_APP_ENABLE_DEBUG === 'true' && duration > 16) {
      console.warn(`Slow component render: ${componentName} took ${duration.toFixed(2)}ms`);
    }
  };
};

export const measureApiCall = (endpoint: string) => {
  const startTime = performance.now();
  
  return (success: boolean = true) => {
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    if (process.env.REACT_APP_ENABLE_DEBUG === 'true') {
      console.error(`API call to ${endpoint}: ${duration.toFixed(2)}ms (${success ? 'success' : 'failed'})`);
    }
    
    if (duration > 5000) {
      console.warn(`Slow API call: ${endpoint} took ${duration.toFixed(2)}ms`);
    }
  };
};