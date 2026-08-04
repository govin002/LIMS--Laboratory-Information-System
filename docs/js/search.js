/**
 * LIMS Docs — Full-Text Search Engine
 * Zero-dependency, works on any static hosting.
 * Index is pre-built — no server needed.
 */

(function () {
  'use strict';

  // ── Search Index ─────────────────────────────────────────────
  // Each entry: { id, title, page, section, text, keywords, path }
  const SEARCH_INDEX = [
    // ── Home ───────────────────────────────────────────────────
    {
      id: 'home',
      title: 'Home — Documentation Overview',
      page: 'Home',
      section: 'Overview',
      text: 'LIMS Enterprise Documentation — Complete Reference for the Laboratory Information Management System. Includes user manual, API reference, and system report.',
      keywords: ['home', 'overview', 'documentation', 'lims', 'enterprise', 'reference', 'manual', 'api', 'system'],
      path: 'index.html',
    },
    {
      id: 'home-quickstart',
      title: 'Quick Start Guide',
      page: 'Home',
      section: 'Quick Start',
      text: 'Register a patient, create a bill with tests, collect samples, enter results, and dispatch reports.',
      keywords: ['quickstart', 'quick', 'start', 'guide', 'steps', 'workflow', 'patient', 'bill', 'sample', 'result'],
      path: 'index.html',
    },

    // ── User Manual ────────────────────────────────────────────
    {
      id: 'manual-login',
      title: 'Login',
      page: 'User Manual',
      section: 'Getting Started',
      text: 'Open the application URL and enter your username and password. If credentials are forgotten, contact the system administrator to reset your password.',
      keywords: ['login', 'signin', 'sign in', 'log in', 'password', 'credential', 'username', 'authentication'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-dashboard',
      title: 'Dashboard Overview',
      page: 'User Manual',
      section: 'Getting Started',
      text: 'After login, you will see the dashboard with KPIs including todays sample count, pending reports, revenue, and patient registrations. Quick action buttons provide one-click access to common tasks.',
      keywords: ['dashboard', 'kpi', 'overview', 'metrics', 'statistics', 'samples', 'revenue', 'reports', 'pending'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-navigation',
      title: 'Sidebar Navigation',
      page: 'User Manual',
      section: 'Getting Started',
      text: 'Use the sidebar to navigate between modules including Dashboard, Registration, Patient List, Billing, Sample Collection, Results, and Settings.',
      keywords: ['navigation', 'sidebar', 'menu', 'modules', 'dashboard', 'registration', 'billing', 'samples', 'results', 'settings'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-register-patient',
      title: 'Register a New Patient',
      page: 'User Manual',
      section: 'Patient Management',
      text: 'Navigate to Registration in the sidebar. Fill in patient details: name, age, sex, mobile number, and address. Patient ID is auto-generated based on the current year e.g. 26-100001. After saving, you can immediately proceed to billing.',
      keywords: ['register', 'registration', 'new patient', 'create patient', 'patient id', 'demographics', 'name', 'age', 'mobile', 'address'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-patient-search',
      title: 'Patient Search',
      page: 'User Manual',
      section: 'Patient Management',
      text: 'Use the Patient List page to search by name, mobile number, or patient ID. Filter by registration date using the Nepali date picker. Click on a patient row to view details or create a new bill.',
      keywords: ['search', 'patient search', 'filter', 'patient list', 'find patient', 'nepali date', 'browse'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-billing',
      title: 'Billing — Select Patient & Add Tests',
      page: 'User Manual',
      section: 'Billing',
      text: 'On the Billing page, select an existing patient or register a new one. Search and add tests from the catalog. The system shows test name, department, and price. You can add multiple tests and apply discounts per item.',
      keywords: ['billing', 'bill', 'invoice', 'tests', 'catalog', 'price', 'discount', 'add test', 'payment', 'select patient'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-payment',
      title: 'Billing — Enter Payment & Generate Invoice',
      page: 'User Manual',
      section: 'Billing',
      text: 'Enter the amount paid and payment mode: Cash, Card, QR, etc. The system automatically computes change and payment status: PAID, PARTIAL, or UNPAID. Preview the invoice before finalizing with lab logo, letterhead, and test details.',
      keywords: ['payment', 'pay', 'cash', 'card', 'qr', 'change', 'paid', 'partial', 'unpaid', 'invoice', 'receipt', 'print'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-sample-collection',
      title: 'Sample Collection',
      page: 'User Manual',
      section: 'Sample Collection',
      text: 'The Sample Collection page shows all bills with pending sample collection. Scan the barcode on the sample tube or enter the lab number manually. Click the collect button to mark the sample as collected with timestamp and collector name.',
      keywords: ['sample', 'collection', 'specimen', 'barcode', 'scan', 'lab number', 'collect', 'pending', 'tube'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-result-entry',
      title: 'Result Entry & Verification',
      page: 'User Manual',
      section: 'Result Entry',
      text: 'Navigate to Results. The page shows all collected samples awaiting result entry. For each parameter, enter the numeric value or select from predefined options. The system marks abnormal values outside reference range with flags.',
      keywords: ['result', 'entry', 'test result', 'parameter', 'value', 'abnormal', 'flag', 'reference range', 'enter result'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-result-workflow',
      title: 'Verification, Authorization & Dispatch',
      page: 'User Manual',
      section: 'Result Entry',
      text: 'Results go through a workflow: Completed, Verified, Authorized, Dispatched. Each step can be assigned to different roles: Lab Tech, Senior Tech, Pathologist. Once dispatched, the report can be printed or emailed with letterhead and signatures.',
      keywords: ['workflow', 'verify', 'verify result', 'authorize', 'dispatch', 'print', 'email', 'report', 'signature', 'pathologist', 'lab tech'],
      path: 'pages/user-manual.html',
    },
    {
      id: 'manual-settings',
      title: 'Settings & Configuration',
      page: 'User Manual',
      section: 'Settings',
      text: 'Configure test catalog with parameters, reference ranges, and units. Register lab analyzers and map analyte codes. Upload branding assets: logo, letterhead, watermark. Create staff accounts with role-based access permissions.',
      keywords: ['settings', 'configuration', 'test catalog', 'parameters', 'analyzers', 'branding', 'logo', 'letterhead', 'watermark', 'users', 'roles', 'permissions'],
      path: 'pages/user-manual.html',
    },

    // ── API Reference ──────────────────────────────────────────
    {
      id: 'api-auth',
      title: 'Authentication API Endpoints',
      page: 'API Reference',
      section: 'Authentication',
      text: 'POST /auth/login — authenticate user, returns user data plus sets cookies. POST /auth/refresh — refresh access token. POST /auth/logout — clear auth cookies. GET /auth/me — get current user. POST /auth/change-password — change password. JWT with httpOnly cookies and CSRF protection.',
      keywords: ['auth', 'login', 'logout', 'refresh', 'token', 'jwt', 'cookie', 'csrf', 'password', 'api', 'authentication'],
      path: 'pages/api-docs.html',
    },
    {
      id: 'api-patients',
      title: 'Patients API Endpoints',
      page: 'API Reference',
      section: 'Patients',
      text: 'GET /patients — list patients paginated. GET /patients/search — search by name, mobile or ID. GET /patients/:id — get patient with bill history. POST /patients — create or update patient. PATCH /patients/:id — update details.',
      keywords: ['patient', 'patients', 'api', 'crud', 'create', 'update', 'search', 'list', 'paginated'],
      path: 'pages/api-docs.html',
    },
    {
      id: 'api-bills',
      title: 'Bills API Endpoints',
      page: 'API Reference',
      section: 'Bills',
      text: 'GET /bills — list bills paginated. GET /bills/:id — get bill with items and payments. POST /bills — create bill with items and payments. POST /bills/collect/:itemId — collect sample. POST /bills/undo-collect — undo collection. POST /bills/cancel-item — cancel with refund. GET /bills/cancelled — cancelled items. GET /bills/counters — get counters. POST /bills/counters — set counters.',
      keywords: ['bill', 'bills', 'api', 'invoice', 'collect', 'sample', 'cancel', 'refund', 'counter', 'billing'],
      path: 'pages/api-docs.html',
    },
    {
      id: 'api-results',
      title: 'Results API Endpoints',
      page: 'API Reference',
      section: 'Results',
      text: 'POST /results/:billItemId — upsert test result with parameters. GET /results/bill/:billId — get results for a bill. GET /results/patient/:patientId — get results for a patient. POST /results/:billItemId/reopen — reopen dispatched result. POST /results/:billItemId/retest — create retest. GET /results/history/:billItemId — status change history.',
      keywords: ['result', 'results', 'api', 'test', 'parameter', 'reopen', 'retest', 'history', 'status', 'dispatched'],
      path: 'pages/api-docs.html',
    },
    {
      id: 'api-analyzers',
      title: 'Analyzers & Mappings API Endpoints',
      page: 'API Reference',
      section: 'Analyzers',
      text: 'GET /analyzers — list all analyzers. POST /analyzers — register a new analyzer. GET /analyte-codes — list all analyte codes. POST /analyte-codes — create an analyte code. GET /analyte-mappings — list all analyzer-code mappings. POST /analyte-mappings — create a mapping between analyzer and code.',
      keywords: ['analyzer', 'analyzers', 'analyte', 'mapping', 'code', 'api', 'instrument', 'register'],
      path: 'pages/api-docs.html',
    },
    {
      id: 'api-email',
      title: 'Email Reports API Endpoints',
      page: 'API Reference',
      section: 'Email',
      text: 'POST /email/send-report — send lab report via email with PDF attached. POST /email/test — send test email to verify SMTP configuration.',
      keywords: ['email', 'report', 'send', 'pdf', 'smtp', 'test', 'mail', 'api'],
      path: 'pages/api-docs.html',
    },
    {
      id: 'api-settings-endpoints',
      title: 'Settings API Endpoints',
      page: 'API Reference',
      section: 'Settings',
      text: 'GET /site-settings — get all site settings. PATCH /site-settings — update a setting key-value. POST /site-settings/logo — upload logo. POST /site-settings/letterhead — upload letterhead. POST /site-settings/footer — upload footer image. POST /site-settings/watermark — upload watermark.',
      keywords: ['settings', 'api', 'site', 'logo', 'letterhead', 'footer', 'watermark', 'upload', 'image'],
      path: 'pages/api-docs.html',
    },
    {
      id: 'api-errors',
      title: 'Error Responses Format',
      page: 'API Reference',
      section: 'Error Handling',
      text: 'All API errors follow a standard JSON format with statusCode, message, and error fields. Mutating requests require X-CSRF-Token header from the csrf_token cookie.',
      keywords: ['error', 'errors', 'response', 'format', 'json', 'validation', 'csr', 'token', 'header'],
      path: 'pages/api-docs.html',
    },

    // ── Workflows ──────────────────────────────────────────────
    {
      id: 'workflows-overview',
      title: 'Workflows — End-to-End Guides',
      page: 'Workflows',
      section: 'Overview',
      text: 'Complete end-to-end workflow guides for common laboratory tasks: patient registration to billing to sample collection, result entry to dispatch, outsource workflow, and analyzer integration.',
      keywords: ['workflow', 'workflows', 'end to end', 'process', 'guide', 'flow', 'step by step'],
      path: 'pages/workflows.html',
    },
    {
      id: 'workflows-reg-to-dispatch',
      title: 'Patient Registration to Dispatch Workflow',
      page: 'Workflows',
      section: 'Core Workflow',
      text: 'Complete workflow from patient registration through billing, payment, sample collection, result entry, verification, authorization, and final report dispatch.',
      keywords: ['registration', 'billing', 'payment', 'sample collection', 'result entry', 'verification', 'dispatch', 'workflow'],
      path: 'pages/workflows.html',
    },
    {
      id: 'workflows-analyzer',
      title: 'Analyzer Integration Workflow',
      page: 'Workflows',
      section: 'Analyzer Integration',
      text: 'Configure the analyzer in settings, map analyzer external codes to internal analyte codes, set up API integration for automatic result import, and monitor analyzer performance.',
      keywords: ['analyzer', 'analyte', 'mapping', 'integration', 'api', 'performance', 'workflow', 'instrument'],
      path: 'pages/workflows.html',
    },
    {
      id: 'workflows-outsource',
      title: 'Outsource Lab Workflow',
      page: 'Workflows',
      section: 'Outsource',
      text: 'Send tests to external laboratories. Create outsource samples, track status from Sent to Received in Lab to Completed, import results, and manage billing for outsourced tests.',
      keywords: ['outsource', 'external lab', 'referral', 'send out', 'reference lab', 'workflow'],
      path: 'pages/workflows.html',
    },
    {
      id: 'workflows-reporting',
      title: 'Reporting & Data Export Workflow',
      page: 'Workflows',
      section: 'Reporting',
      text: 'Daily monitoring dashboard for test volumes and trends. Generate turnaround time TAT reports. Export results as CSV or JSON. Email finalized reports to patients and doctors.',
      keywords: ['reporting', 'export', 'csv', 'json', 'tat', 'turnaround', 'dashboard', 'monitoring', 'email'],
      path: 'pages/workflows.html',
    },

    // ── FAQ ────────────────────────────────────────────────────
    {
      id: 'faq-general',
      title: 'FAQ — General Questions',
      page: 'FAQ',
      section: 'General',
      text: 'What is LIMS Enterprise, what browsers are supported, is there a mobile app, and how to get technical support.',
      keywords: ['faq', 'frequently asked', 'questions', 'general', 'browser', 'mobile', 'support', 'lims'],
      path: 'pages/faq.html',
    },
    {
      id: 'faq-accounts',
      title: 'FAQ — User Accounts & Roles',
      page: 'FAQ',
      section: 'User Accounts',
      text: 'How to create users, reset passwords, what roles and permissions are available, and whether accounts can be shared.',
      keywords: ['user', 'account', 'role', 'permission', 'password', 'reset', 'admin', 'technician', 'pathologist'],
      path: 'pages/faq.html',
    },
    {
      id: 'faq-billing',
      title: 'FAQ — Billing & Payments',
      page: 'FAQ',
      section: 'Billing',
      text: 'How to apply discounts, supported payment modes, cancelling bills, and handling partial payments.',
      keywords: ['billing', 'bill', 'payment', 'discount', 'cancel', 'partial', 'refund', 'invoice'],
      path: 'pages/faq.html',
    },
    {
      id: 'faq-samples',
      title: 'FAQ — Samples & Results',
      page: 'FAQ',
      section: 'Samples & Results',
      text: 'How lab numbers are generated, undoing a sample collection, how reference ranges work, and bulk importing results.',
      keywords: ['sample', 'lab number', 'barcode', 'reference range', 'abnormal', 'bulk import', 'result'],
      path: 'pages/faq.html',
    },
    {
      id: 'faq-settings',
      title: 'FAQ — Settings & Administration',
      page: 'FAQ',
      section: 'Administration',
      text: 'How to add tests to the catalog, configure analyzers, print on letterhead paper, and backup the database.',
      keywords: ['settings', 'admin', 'test catalog', 'analyzer', 'letterhead', 'backup', 'database', 'configuration'],
      path: 'pages/faq.html',
    },
    {
      id: 'faq-api',
      title: 'FAQ — API & Integration',
      page: 'FAQ',
      section: 'API',
      text: 'How to get API access, integrate with existing HMS or EHR systems, and supported data export formats.',
      keywords: ['api', 'integration', 'hms', 'ehr', 'export', 'json', 'csv', 'rest', 'swagger'],
      path: 'pages/faq.html',
    },

    // ── Troubleshooting ────────────────────────────────────────
    {
      id: 'trouble-login',
      title: 'Troubleshooting — Login Issues',
      page: 'Troubleshooting',
      section: 'Login',
      text: 'Cannot log in due to invalid credentials, session expires too quickly, or cannot log out. Check username, password, idle timeout settings, and browser cookies.',
      keywords: ['troubleshooting', 'login', 'password', 'session', 'timeout', 'logout', 'credential', 'error'],
      path: 'pages/troubleshooting.html',
    },
    {
      id: 'trouble-patient',
      title: 'Troubleshooting — Patient Registration',
      page: 'Troubleshooting',
      section: 'Registration',
      text: 'Patient ID not generating or cannot find existing patient. Check counters in settings and try different search terms or date filters.',
      keywords: ['patient', 'registration', 'id', 'search', 'counter', 'nepali date', 'not found'],
      path: 'pages/troubleshooting.html',
    },
    {
      id: 'trouble-billing',
      title: 'Troubleshooting — Billing Issues',
      page: 'Troubleshooting',
      section: 'Billing',
      text: 'Bill number not generating, invoice preview shows incorrect data, or payment status incorrectly shows UNPAID. Check counters, branding settings, and payment amount.',
      keywords: ['billing', 'bill number', 'invoice', 'payment', 'unpaid', 'counter', 'branding'],
      path: 'pages/troubleshooting.html',
    },
    {
      id: 'trouble-sample',
      title: 'Troubleshooting — Sample Collection',
      page: 'Troubleshooting',
      section: 'Sample Collection',
      text: 'Sample not appearing in collection page, barcode scanner not working, or lab number already in use error. Verify bill status, scanner connection, and counters.',
      keywords: ['sample', 'collection', 'barcode', 'scanner', 'lab number', 'duplicate', 'not appearing'],
      path: 'pages/troubleshooting.html',
    },
    {
      id: 'trouble-results',
      title: 'Troubleshooting — Result Entry',
      page: 'Troubleshooting',
      section: 'Results',
      text: 'Result not saving, abnormal flag not showing, cannot verify or authorize, or dispatched report needs correction. Check validation, reference ranges, permissions, and reopen feature.',
      keywords: ['result', 'entry', 'save', 'abnormal', 'flag', 'reference range', 'verify', 'authorize', 'reopen', 'retest', 'dispatch'],
      path: 'pages/troubleshooting.html',
    },
    {
      id: 'trouble-email',
      title: 'Troubleshooting — Email & Reports',
      page: 'Troubleshooting',
      section: 'Email & Reports',
      text: 'Email not sending, report PDF looks wrong, or report not generating. Check SMTP settings, branding image sizes, backend logs, and template configuration.',
      keywords: ['email', 'smtp', 'report', 'pdf', 'letterhead', 'watermark', 'branding', 'template', 'generation'],
      path: 'pages/troubleshooting.html',
    },
    {
      id: 'trouble-performance',
      title: 'Troubleshooting — Performance & System',
      page: 'Troubleshooting',
      section: 'Performance',
      text: 'Application is slow, page not loading or blank screen, or database connection error. Check indexes, browser console, backend logs, and database connectivity.',
      keywords: ['performance', 'slow', 'loading', 'blank', 'error', 'database', 'connection', 'index', 'optimization'],
      path: 'pages/troubleshooting.html',
    },

    // ── System Report ──────────────────────────────────────────
    {
      id: 'system-overview',
      title: 'System Report — Overview',
      page: 'System Report',
      section: 'Overview',
      text: 'Live system health and status information. Shows application name, version, environment, uptime, and database type.',
      keywords: ['system', 'report', 'health', 'status', 'uptime', 'version', 'environment', 'live'],
      path: 'pages/system-report.html',
    },
    {
      id: 'system-db-stats',
      title: 'Database Statistics',
      page: 'System Report',
      section: 'Database',
      text: 'Live database statistics including total patients, total bills, active users, test catalog items, and registered analyzers.',
      keywords: ['database', 'stats', 'statistics', 'patients', 'bills', 'users', 'tests', 'analyzers', 'count'],
      path: 'pages/system-report.html',
    },
  ];

  // ── Search Engine ─────────────────────────────────────────────

  const DocsSearch = {
    /** Modal state */
    dialog: null,
    input: null,
    results: null,
    selectedIndex: -1,

    /** Score a single index entry against a query */
    score(entry, query) {
      const q = query.toLowerCase().trim();
      if (!q) return 0;
      let score = 0;
      const words = q.split(/\s+/).filter(Boolean);

      // Title match (highest weight)
      const titleLower = entry.title.toLowerCase();
      if (titleLower === q) score += 100;
      else if (titleLower.startsWith(q)) score += 80;
      else if (titleLower.includes(q)) score += 50;

      // Keyword match (medium weight)
      for (const kw of entry.keywords) {
        const kwLower = kw.toLowerCase();
        if (kwLower === q) score += 40;
        else if (kwLower.includes(q)) score += 20;
        else if (words.some(w => kwLower.includes(w))) score += 10;
      }

      // Section match
      const sectionLower = entry.section.toLowerCase();
      if (sectionLower.includes(q)) score += 30;
      if (words.some(w => sectionLower.includes(w))) score += 15;

      // Full text match (lower weight)
      const textLower = entry.text.toLowerCase();
      if (textLower.includes(q)) score += 15;
      for (const w of words) {
        if (textLower.includes(w)) score += 5;
      }

      // Boost: shorter queries get exact-match bonus
      const exactKeyword = entry.keywords.some(k => k.toLowerCase() === q);
      if (exactKeyword) score += 25;

      return score;
    },

    /** Search the index and return sorted results */
    search(query) {
      const scored = SEARCH_INDEX
        .map(entry => ({ entry, score: this.score(entry, query) }))
        .filter(item => item.score > 5)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);

      return scored;
    },

    /** Build highlighting around matched text */
    highlight(text, query) {
      if (!query.trim()) return text;
      const words = query.trim().split(/\s+/).filter(Boolean);
      let result = text.slice(0, 200);
      for (const w of words) {
        const regex = new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        result = result.replace(regex, '<mark>$1</mark>');
      }
      if (text.length > 200) result += '...';
      return result;
    },

    /** Open the search dialog */
    open() {
      this.dialog.classList.add('open');
      this.dialog.style.display = 'flex';
      setTimeout(() => this.input.focus(), 100);
      document.body.style.overflow = 'hidden';
    },

    /** Close the search dialog */
    close() {
      this.dialog.classList.remove('open');
      this.dialog.style.display = 'none';
      document.body.style.overflow = '';
      this.input.value = '';
      this.results.innerHTML = '';
      this.selectedIndex = -1;
    },

    /** Render results list */
    renderResults(results) {
      this.results.innerHTML = '';
      this.selectedIndex = -1;

      if (results.length === 0) {
        this.results.innerHTML = `
          <div class="search-empty">
            <span class="search-empty-icon">🔍</span>
            <p>No results found for "<strong>${this.escapeHtml(this.input.value)}</strong>"</p>
            <p class="search-empty-hint">Try different keywords or browse the sidebar</p>
          </div>`;
        return;
      }

      results.forEach((item, i) => {
        const entry = item.entry;
        const div = document.createElement('div');
        div.className = 'search-result-item';
        div.dataset.index = i;

        div.innerHTML = `
          <div class="search-result-icon">${this.getPageIcon(entry.page)}</div>
          <div class="search-result-content">
            <div class="search-result-title">${this.escapeHtml(entry.title)}</div>
            <div class="search-result-snippet">${this.highlight(entry.text, this.input.value)}</div>
            <div class="search-result-meta">
              <span class="search-result-page">${this.escapeHtml(entry.page)}</span>
              <span class="search-result-sep">·</span>
              <span class="search-result-section">${this.escapeHtml(entry.section)}</span>
            </div>
          </div>
          <div class="search-result-score">${Math.round(item.score)}%</div>
        `;

        div.addEventListener('click', () => this.goTo(entry));
        div.addEventListener('mouseenter', () => {
          this.selectedIndex = i;
          this.updateSelection();
        });

        this.results.appendChild(div);
      });

      this.selectedIndex = 0;
      this.updateSelection();
    },

    /** Navigate to a search result page */
    goTo(entry) {
      // Derive base path from the script's own location
      const script = document.querySelector('script[src*="search.js"]');
      const scriptSrc = script ? script.getAttribute('src') : 'js/search.js';
      const jsIdx = scriptSrc.lastIndexOf('/js/');
      const base = jsIdx >= 0 ? scriptSrc.substring(0, jsIdx + 1) : '';
      window.location.href = base + entry.path;
    },

    /** Navigate to current selection */
    goToSelected() {
      const selected = this.results.querySelector('.search-result-item.selected');
      if (selected) {
        const idx = parseInt(selected.dataset.index);
        const item = this.results.querySelectorAll('.search-result-item')[idx];
        if (item) item.click();
      } else {
        const first = this.results.querySelector('.search-result-item');
        if (first) first.click();
      }
    },

    /** Update visual selection */
    updateSelection() {
      this.results.querySelectorAll('.search-result-item').forEach((el, i) => {
        el.classList.toggle('selected', i === this.selectedIndex);
        if (i === this.selectedIndex) {
          el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      });
    },

    /** Keyboard navigation handler */
    handleKeydown(e) {
      const items = this.results.querySelectorAll('.search-result-item');
      if (items.length === 0 && e.key === 'Enter') {
        this.close();
        return;
      }

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          this.selectedIndex = Math.min(this.selectedIndex + 1, items.length - 1);
          this.updateSelection();
          break;
        case 'ArrowUp':
          e.preventDefault();
          this.selectedIndex = Math.max(this.selectedIndex - 1, 0);
          this.updateSelection();
          break;
        case 'Enter':
          e.preventDefault();
          this.goToSelected();
          break;
        case 'Escape':
          e.preventDefault();
          this.close();
          break;
      }
    },

    /** Build and inject the search dialog HTML */
    buildDialog() {
      const dialog = document.createElement('div');
      dialog.className = 'search-dialog';
      dialog.style.display = 'none';
      dialog.innerHTML = `
        <div class="search-overlay"></div>
        <div class="search-modal">
          <div class="search-header">
            <span class="search-icon">🔍</span>
            <input type="text" class="search-input" placeholder="Search documentation..." autocomplete="off" spellcheck="false" />
            <button class="search-close" aria-label="Close search">&times;</button>
          </div>
          <div class="search-results"></div>
          <div class="search-footer">
            <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
            <span><kbd>↵</kbd> Open</span>
            <span><kbd>Esc</kbd> Close</span>
          </div>
        </div>
      `;
      document.body.appendChild(dialog);

      this.dialog = dialog;
      this.input = dialog.querySelector('.search-input');
      this.results = dialog.querySelector('.search-results');

      // Overlay click to close
      dialog.querySelector('.search-overlay').addEventListener('click', () => this.close());

      // Close button
      dialog.querySelector('.search-close').addEventListener('click', () => this.close());

      // Input handler with debounce
      let debounceTimer;
      this.input.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          const q = this.input.value.trim();
          if (q.length < 2) {
            this.results.innerHTML = '';
            return;
          }
          const results = this.search(q);
          this.renderResults(results);
        }, 150);
      });

      // Keyboard events on input
      this.input.addEventListener('keydown', (e) => this.handleKeydown(e));

      // Keyboard shortcut: Ctrl+K or / to open
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          this.open();
        }
        if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
          e.preventDefault();
          this.open();
        }
      });
    },

    /** Create the inline search bar for each page */
    createSearchBar() {
      const searchBar = document.createElement('div');
      searchBar.className = 'docs-search-bar';
      searchBar.innerHTML = `
        <span class="docs-search-bar-icon">🔍</span>
        <span class="docs-search-bar-text">Search documentation...</span>
        <span class="docs-search-bar-shortcut"><kbd>Ctrl</kbd>+<kbd>K</kbd></span>
      `;
      searchBar.addEventListener('click', () => this.open());

      // Insert at the top of the content area
      const content = document.querySelector('.content');
      if (content) {
        content.insertBefore(searchBar, content.firstChild);
      }
    },

    /** Utility: escape HTML */
    escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    },

    /** Utility: get emoji icon for a page */
    getPageIcon(page) {
      const icons = {
        'Home': '🏠',
        'User Manual': '📖',
        'Workflows': '🔄',
        'FAQ': '❓',
        'Troubleshooting': '🛠️',
        'API Reference': '🔌',
        'System Report': '📊',
      };
      return icons[page] || '📄';
    },

    /** Initialize everything */
    init() {
      this.buildDialog();
      this.createSearchBar();
    },
  };

  // ── Initialize (DOMContentLoaded or immediate) ───────────────
  // The script tag uses 'defer', so DOM is already parsed.
  // But we keep the guard for safety with other loading modes.
  DocsSearch.init();
})();
