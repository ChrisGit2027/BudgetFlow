// BudgetFlow service worker: keeps the app files on the phone so it opens offline.
const CACHE = 'budgetflow-f79b1081fa';
const FILES = ["/BudgetFlow/assets/Budgets-B7T5w1IV.js","/BudgetFlow/assets/DailyBudgetHistory-DJyNwqKs.js","/BudgetFlow/assets/Dashboard-DNULTHOF.js","/BudgetFlow/assets/OverdueTransactions-D6jjseZH.js","/BudgetFlow/assets/Reports-CItdRkmc.js","/BudgetFlow/assets/SafetyNet-TspSJSh9.js","/BudgetFlow/assets/Settings-CZUxG9aC.js","/BudgetFlow/assets/TransactionForm-4CaqYBZk.js","/BudgetFlow/assets/Transactions-CbySbZDV.js","/BudgetFlow/assets/arrow-left-mwDMrf2H.js","/BudgetFlow/assets/calendar-days-Ch2xYPcL.js","/BudgetFlow/assets/checkbox-BwKAJspb.js","/BudgetFlow/assets/creditCards-Cxh6jCob.js","/BudgetFlow/assets/dist-NMlmYFxG.js","/BudgetFlow/assets/eye-BbJ1DgmQ.js","/BudgetFlow/assets/fixed-wa6Yca_h.js","/BudgetFlow/assets/html2canvas-DqK_pLzY.js","/BudgetFlow/assets/incomeCategories-BEEtOQcn.js","/BudgetFlow/assets/index-B19urmXQ.css","/BudgetFlow/assets/index-NAkNgRsJ.js","/BudgetFlow/assets/index.es-BhMZ-7ou.js","/BudgetFlow/assets/label-42KDkgon.js","/BudgetFlow/assets/overdue-BcAjcIqA.js","/BudgetFlow/assets/purify.es-BKhw-OoW.js","/BudgetFlow/assets/reportPdf-BXPmGkgS.js","/BudgetFlow/assets/savings-Dmx2qnbo.js","/BudgetFlow/assets/shield-Chu7SM5D.js","/BudgetFlow/assets/tabs-8sMGOwdz.js","/BudgetFlow/assets/transactionDates-kFTMjCnU.js","/BudgetFlow/icons/icon-192.png","/BudgetFlow/icons/icon-512.png","/BudgetFlow/icons/icon-maskable-512.png","/BudgetFlow/index.html","/BudgetFlow/manifest.webmanifest","/BudgetFlow/"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll((Array.isArray(FILES) ? FILES : []).map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // Open the newest app when online, the saved copy when offline.
    // Only a good answer replaces the saved copy; on a server error the saved copy is shown.
    e.respondWith(fetch(req).then((r) => {
      if (!r.ok) return caches.match(self.registration.scope).then((hit) => hit || r);
      const copy = r.clone(); caches.open(CACHE).then((c) => c.put(self.registration.scope, copy)); return r;
    }).catch(() => caches.match(self.registration.scope)));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })));
});
