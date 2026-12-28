const ua = navigator.userAgent;
export const isWeChat = /MicroMessenger/i.test(ua);
export const isApple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1); // iPads report themselves as Macs
export const isAndroid = /Android/i.test(ua);
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let lock: WakeLockSentinel | null = null;
export const canStayAwake = 'wakeLock' in navigator;
export async function stayAwake(on: boolean) {
  try { if (on) { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } else { await lock?.release(); lock = null; } } catch { /* refused, for example in low power mode */ }
}

interface InstallEvent extends Event { prompt(): Promise<void> }
export let installEvent: InstallEvent | null = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e as InstallEvent; dispatchEvent(new Event('p9-install')); });

/** Registers the offline worker. `idle` says whether it is a safe moment to switch to a new version. */
export function watchUpdates(idle: () => boolean): () => void {
  let waiting: ServiceWorker | null = null, reloading = false;
  const apply = () => { if (waiting && idle()) { waiting.postMessage('switch'); waiting = null; } };
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return apply;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloading) { reloading = true; location.reload(); } });
  void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').then(r => {
    const found = (w: ServiceWorker | null) => { if (w && navigator.serviceWorker.controller) { waiting = w; apply(); } };
    found(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') found(w); }); });
  }).catch(() => { /* the app still works online */ });
  return apply;
}
