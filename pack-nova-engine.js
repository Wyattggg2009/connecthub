/* NOVA RELIABILITY ENGINE
   Small, bounded network helpers shared by messaging and realtime recovery.
   No message contents or call media are sent to a third-party service. */
(function () {
  'use strict';

  const network = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
  let realtime = 'starting';

  function connectionInfo() {
    const online = navigator.onLine !== false;
    const effectiveType = String(network?.effectiveType || 'unknown').toLowerCase();
    const downlink = Number(network?.downlink);
    const rtt = Number(network?.rtt);
    const saveData = network?.saveData === true;
    let tier = 'normal';
    if (!online) tier = 'offline';
    else if (saveData || ['slow-2g', '2g'].includes(effectiveType) || (Number.isFinite(downlink) && downlink > 0 && downlink < 0.8)) tier = 'conserve';
    else if (effectiveType === '3g' || (Number.isFinite(downlink) && downlink > 0 && downlink < 2) || (Number.isFinite(rtt) && rtt > 450)) tier = 'limited';
    return { online, effectiveType, downlink: Number.isFinite(downlink) ? downlink : null, rtt: Number.isFinite(rtt) ? rtt : null, saveData, tier };
  }

  function isTransient(error) {
    const status = Number(error?.status || error?.statusCode || error?.httpStatus);
    if ([408, 425, 429].includes(status) || status >= 500) return true;
    if (error?.name === 'AbortError' || error?.name === 'TimeoutError' || error?.name === 'NetworkError') return true;
    if (error instanceof TypeError) return true;
    const code = String(error?.code || '').toUpperCase();
    if (['PGRST000', 'PGRST001', 'PGRST002', 'PT503', '57014'].includes(code)) return true;
    const message = String(error?.message || error || '');
    return /failed to fetch|network error|network request failed|connection (?:lost|closed|reset|interrupted)|timed? ?out|temporarily unavailable|websocket.*(?:closed|error)|load failed/i.test(message);
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function retry(task, options) {
    if (typeof task !== 'function') throw new TypeError('Nova retry requires a request function.');
    const opts = options || {};
    const retries = Math.max(0, Math.min(4, Number.isInteger(opts.retries) ? opts.retries : 3));
    const baseDelay = Math.max(100, Math.min(1500, Number(opts.baseDelay) || 350));
    const maxDelay = Math.max(baseDelay, Math.min(5000, Number(opts.maxDelay) || 1800));
    for (let attempt = 0; ; attempt++) {
      if (navigator.onLine === false) throw new Error('You are offline. Your text remains in the composer; reconnect to send.');
      try {
        return await task(attempt + 1);
      } catch (error) {
        if (attempt >= retries || !isTransient(error)) throw error;
        const delay = Math.min(maxDelay, baseDelay * Math.pow(2, attempt));
        if (typeof opts.onRetry === 'function') {
          try { opts.onRetry(attempt + 1, error, delay); } catch (_) {}
        }
        await wait(delay);
      }
    }
  }

  function paintStatus() {
    const el = document.getElementById('status');
    if (!el || realtime === 'starting') return;
    const info = connectionInfo();
    if (!info.online) el.textContent = 'Nova · Offline · drafts stay on this device';
    else if (realtime === 'live') el.textContent = info.tier === 'normal' ? 'Nova · Live connection' : 'Nova · Live · conserving data';
    else if (realtime === 'recovering') el.textContent = 'Nova · Reconnecting · messages syncing';
    else el.textContent = 'Nova · Syncing messages';
  }

  function setRealtime(state) {
    realtime = state === true || state === 'live' ? 'live' : state === 'recovering' ? 'recovering' : 'polling';
    paintStatus();
  }

  function refreshStatus() {
    paintStatus();
  }

  window.addEventListener('online', refreshStatus);
  window.addEventListener('offline', refreshStatus);
  if (network?.addEventListener) network.addEventListener('change', refreshStatus);
  else if (network?.addListener) network.addListener(refreshStatus);

  window.PackNova = Object.freeze({
    connectionInfo,
    isTransient,
    retry,
    setRealtime,
    refreshStatus
  });
})();
