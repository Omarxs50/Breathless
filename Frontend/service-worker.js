const CACHE_NAME     = 'breathless-cache-v1';
const API_CACHE_NAME = 'breathless-api-cache-v1';
const SYNC_TAG       = 'sync-residuos';

// ── Archivos estáticos a cachear ──────────────────────────────────────
const STATIC_ASSETS = [
  '/login.html',
  '/index.html',
  '/colaborador.html',
  '/registro_residuos.html',
  '/manifest.json',
  '/js/login.js',
  '/images/logo.jpg',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&display=swap',
];

// ── Endpoints de API a cachear (Network First) ────────────────────────
const API_CACHE_ROUTES = [
  '/api/residuos',
  '/api/reportes-residuos/residuos',
];

// ─────────────────────────────────────────────
// INSTALL
// ─────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        STATIC_ASSETS.map(url => cache.add(url).catch(() => null))
      )
    )
  );
  self.skipWaiting();
});

// ─────────────────────────────────────────────
// ACTIVATE — limpiar cachés viejos
// ─────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.map(key => {
          if (key !== CACHE_NAME && key !== API_CACHE_NAME) {
            return caches.delete(key);
          }
        })
      )
    )
  );
  self.clients.claim();
});

// ─────────────────────────────────────────────
// FETCH — estrategia por tipo de recurso
// ─────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Solo manejar GET
  if (request.method !== 'GET') return;

  // Ignorar rutas de autenticación — siempre van a la red
  // para que el servidor decida si la sesión es válida
  if (url.pathname.startsWith('/api/auth/')) return;

  // API: Network First con fallback a caché
  if (url.pathname.startsWith('/api/') && shouldCacheAPI(url.pathname)) {
    event.respondWith(networkFirstAPI(request));
    return;
  }

  // Navegación HTML: Network First con fallback a login
  if (request.mode === 'navigate') {
    event.respondWith(networkFirstHTML(request));
    return;
  }

  // Estáticos (CSS, JS, imágenes): Cache First
  event.respondWith(cacheFirst(request));
});

// ─────────────────────────────────────────────
// ESTRATEGIAS
// ─────────────────────────────────────────────

async function cacheFirst(request) {
  if (!request.url.startsWith('http')) return fetch(request);
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response('Recurso no disponible offline', { status: 503 });
  }
}

async function networkFirstHTML(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    const fallback = await caches.match('/login.html');
    return fallback || new Response('<h1>Sin conexión</h1>', {
      headers: { 'Content-Type': 'text/html' }
    });
  }
}

async function networkFirstAPI(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(API_CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request, { cacheName: API_CACHE_NAME });
    if (cached) {
      const body = await cached.json();
      return new Response(JSON.stringify({ ...body, _offline: true }), {
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response(JSON.stringify({ error: 'Sin conexión', _offline: true }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

function shouldCacheAPI(pathname) {
  return API_CACHE_ROUTES.some(route => pathname.startsWith(route));
}

// ─────────────────────────────────────────────
// BACKGROUND SYNC — enviar residuos pendientes
// ─────────────────────────────────────────────
self.addEventListener('sync', event => {
  if (event.tag === SYNC_TAG) {
    event.waitUntil(sincronizarResiduosPendientes());
  }
});

async function sincronizarResiduosPendientes() {
  const db      = await abrirIndexedDB();
  const pending = await obtenerPendientes(db);

  for (const item of pending) {
    try {
      const res = await fetch('/api/residuos', {   // ← ruta relativa, no localhost hardcodeado
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(item.data),
      });

      if (res.ok) {
        await eliminarPendiente(db, item.id);
        const clients = await self.clients.matchAll();
        clients.forEach(client => client.postMessage({
          type:    'SYNC_SUCCESS',
          message: '✅ Registro enviado correctamente',
        }));
      }
    } catch {
      // Se reintentará en el próximo sync
    }
  }
}

// ─────────────────────────────────────────────
// INDEXEDDB — cola de registros offline
// ─────────────────────────────────────────────
function abrirIndexedDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('breathless-offline', 1);
    req.onupgradeneeded = e => {
      e.target.result.createObjectStore('pendientes', {
        keyPath: 'id', autoIncrement: true,
      });
    };
    req.onsuccess = e => resolve(e.target.result);
    req.onerror   = e => reject(e.target.error);
  });
}

function obtenerPendientes(db) {
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('pendientes', 'readonly');
    const store = tx.objectStore('pendientes');
    const req   = store.getAll();
    req.onsuccess = e => resolve(e.target.result);
    req.onerror   = e => reject(e.target.error);
  });
}

function eliminarPendiente(db, id) {
  return new Promise((resolve, reject) => {
    const tx    = db.transaction('pendientes', 'readwrite');
    const store = tx.objectStore('pendientes');
    const req   = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror   = e => reject(e.target.error);
  });
}

// ─────────────────────────────────────────────
// MENSAJE DESDE EL FRONTEND — guardar offline
// ─────────────────────────────────────────────
self.addEventListener('message', async event => {
  if (event.data?.type === 'GUARDAR_OFFLINE') {
    const db    = await abrirIndexedDB();
    const tx    = db.transaction('pendientes', 'readwrite');
    const store = tx.objectStore('pendientes');
    store.add({ data: event.data.payload, timestamp: Date.now() });
  }
});