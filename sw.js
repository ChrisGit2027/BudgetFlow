// BudgetFlow service worker: keeps the app files on the phone so it opens offline.
const CACHE = 'budgetflow-3.0.1';
const FILES = ["/BudgetFlow/assets/Budgets-Df8uIfTF.js","/BudgetFlow/assets/DailyBudgetHistory-C0KwKdfs.js","/BudgetFlow/assets/Dashboard-0bKghozF.js","/BudgetFlow/assets/OverdueTransactions-C_2h0ll5.js","/BudgetFlow/assets/Reports-C1IoCDUh.js","/BudgetFlow/assets/SafetyNet-C0XsShjk.js","/BudgetFlow/assets/Settings-BCUfT_g_.js","/BudgetFlow/assets/TransactionForm-u0LIb5VE.js","/BudgetFlow/assets/Transactions-PENoV4t0.js","/BudgetFlow/assets/arrow-left-DOWePOy8.js","/BudgetFlow/assets/calendar-days-DqvhjPor.js","/BudgetFlow/assets/checkbox-CvypbQrN.js","/BudgetFlow/assets/creditCards-CqOrK_yy.js","/BudgetFlow/assets/eye-Bsq3o7Yw.js","/BudgetFlow/assets/fixed-wa6Yca_h.js","/BudgetFlow/assets/html2canvas-CHLokjRi.js","/BudgetFlow/assets/incomeCategories-BEEtOQcn.js","/BudgetFlow/assets/index-B19urmXQ.css","/BudgetFlow/assets/index-DtsQj3JL.js","/BudgetFlow/assets/index.es-B34rKjPN.js","/BudgetFlow/assets/input-eRG3wsEh.js","/BudgetFlow/assets/label-BFOhE1-g.js","/BudgetFlow/assets/overdue-D_hwCDfr.js","/BudgetFlow/assets/purify.es-Bm9KFxER.js","/BudgetFlow/assets/reportPdf-BKaqus4Q.js","/BudgetFlow/assets/savings-Dmx2qnbo.js","/BudgetFlow/assets/shield-DxFlI_zC.js","/BudgetFlow/assets/tabs-DhpwIg3x.js","/BudgetFlow/assets/transactionDates--tTtrCty.js","/BudgetFlow/icons/icon-192.png","/BudgetFlow/icons/icon-512.png","/BudgetFlow/icons/icon-maskable-512.png","/BudgetFlow/index.html","/BudgetFlow/manifest.webmanifest","/BudgetFlow/"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
