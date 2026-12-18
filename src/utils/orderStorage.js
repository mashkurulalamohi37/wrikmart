/**
 * Resilient Order Storage Engine for WrikMart
 * 
 * Provides two-tier persistence:
 * 1. Synchronous localStorage for instant UI bootstrapping.
 * 2. High-capacity IndexedDB (hundreds of MBs capacity) for durable storage
 *    even when orders contain images or when localStorage quota is exceeded.
 */

const DB_NAME = 'wrikmart_db';
const DB_VERSION = 1;
const STORE_NAME = 'orders_store';
const ORDERS_KEY = 'all_orders';

/**
 * Open or create the WrikMart IndexedDB database
 */
const openDB = () => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return reject(new Error('IndexedDB not supported in this environment'));
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      reject(event.target.error || new Error('Failed to open IndexedDB'));
    };
  });
};

/**
 * Persist orders array into IndexedDB
 */
export const saveOrdersToIndexedDB = async (orders) => {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const putRequest = store.put(orders, ORDERS_KEY);

      putRequest.onsuccess = () => resolve(true);
      putRequest.onerror = (e) => {
        console.warn('[WrikMart DB Warning] Could not put orders to IndexedDB:', e);
        reject(e);
      };
    });
  } catch (err) {
    console.warn('[WrikMart DB Error] saveOrdersToIndexedDB failed:', err);
    return false;
  }
};

/**
 * Retrieve orders array from IndexedDB
 */
export const loadOrdersFromIndexedDB = async () => {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const getRequest = store.get(ORDERS_KEY);

      getRequest.onsuccess = (event) => {
        const result = event.target.result;
        if (Array.isArray(result) && result.length > 0) {
          resolve(result);
        } else {
          resolve(null);
        }
      };

      getRequest.onerror = () => {
        resolve(null);
      };
    });
  } catch (err) {
    return null;
  }
};

/**
 * Creates a lightweight copy of orders with large base64 images stripped/minified
 * to ensure localStorage write succeeds even when storage is nearly full.
 */
export const createLightweightOrders = (orders) => {
  if (!Array.isArray(orders)) return [];
  return orders.map(order => ({
    ...order,
    items: (order.items || []).map(item => ({
      ...item,
      // If image is a huge data URL (> 20KB), keep fallback to prevent quota exhaustion
      image: (item.image && item.image.startsWith('data:') && item.image.length > 20000)
        ? (item.url || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&auto=format&fit=crop&q=80')
        : item.image,
      receiptImage: (item.receiptImage && item.receiptImage.startsWith('data:') && item.receiptImage.length > 20000)
        ? null
        : item.receiptImage
    }))
  }));
};
