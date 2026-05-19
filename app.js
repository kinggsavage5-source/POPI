// Authentication
const AUTH_STORAGE_KEY = 'popiAuthSession';
const USER_STORAGE_KEY = 'popiUserStore';
const THEME_STORAGE_KEY = 'popiAppTheme';
const SESSION_TIMEOUT_MINUTES = 15;

const ROLE_PERMISSIONS = {
  learner: 'Complete modules + assessments',
  'hr-manager': 'View reports and learner progress',
  sdf: 'Track compliance metrics and training outcomes',
  admin: 'Manage content, users, and platform settings',
  facilitator: 'Moderate sessions and support learners',
};

const DEFAULT_USERS = [
  { email: 'alice.learner@ironwillpopi.co.za', role: 'learner', passwordHash: hashPassword('learner123'), verified: true },
  { email: 'ben.hr@ironwillpopi.co.za', role: 'hr-manager', passwordHash: hashPassword('hrmanager123'), verified: true },
  { email: 'sam.sdf@ironwillpopi.co.za', role: 'sdf', passwordHash: hashPassword('sdf123'), verified: true },
  { email: 'admin@ironwillpopi.co.za', role: 'admin', passwordHash: hashPassword('admin123'), verified: true },
  { email: 'felicia.facilitator@ironwillpopi.co.za', role: 'facilitator', passwordHash: hashPassword('facilitator123'), verified: true },
];

function hashPassword(password) {
  return btoa(password.split('').reverse().join(''));
}

function loadUserStore() {
  const saved = localStorage.getItem(USER_STORAGE_KEY);
  if (!saved) {
    saveUserStore(DEFAULT_USERS);
    return [...DEFAULT_USERS];
  }

  try {
    const parsed = JSON.parse(saved);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch (error) {
    console.warn('Failed to load user store, restoring defaults.', error);
  }

  saveUserStore(DEFAULT_USERS);
  return [...DEFAULT_USERS];
}

function saveUserStore(users) {
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(users));
}

function getUserByEmail(email) {
  return loadUserStore().find((user) => user.email.toLowerCase() === email.toLowerCase()) || null;
}

function generateOTP() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function createSessionToken() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 15)}`;
}

function loadTheme() {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  return savedTheme === 'dark' ? 'dark' : 'light';
}

function saveTheme(theme) {
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

function applyTheme(theme) {
  document.body.classList.toggle('theme-dark', theme === 'dark');

  if (DOM.themeToggleButton) {
    DOM.themeToggleButton.textContent = theme === 'dark' ? '☀️' : '🌙';
    DOM.themeToggleButton.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  }
}

function toggleTheme() {
  const nextTheme = document.body.classList.contains('theme-dark') ? 'light' : 'dark';
  saveTheme(nextTheme);
  applyTheme(nextTheme);
}

function loadAuthSession() {
  const saved = localStorage.getItem(AUTH_STORAGE_KEY);
  if (!saved) {
    return null;
  }

  try {
    const parsed = JSON.parse(saved);
    if (!parsed || !parsed.email || !parsed.sessionToken) {
      return null;
    }

    if (new Date(parsed.expiresAt) <= new Date()) {
      clearAuthSession();
      return null;
    }

    parsed.lastActive = parsed.lastActive || parsed.loginTime;
    return parsed;
  } catch (error) {
    console.warn('Failed to load auth session, resetting.', error);
  }

  return null;
}

function saveAuthSession(user) {
  const session = {
    email: user.email,
    role: user.role,
    verified: user.verified,
    sessionToken: createSessionToken(),
    loginTime: new Date().toISOString(),
    lastActive: new Date().toISOString(),
    expiresAt: new Date(Date.now() + SESSION_TIMEOUT_MINUTES * 60 * 1000).toISOString(),
  };

  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  return session;
}

let sessionTimeoutId = null;

function validateUserCredentials(user, password) {
  return user.passwordHash === hashPassword(password);
}

function sendOTPCode(user) {
  const otp = generateOTP();
  user.otpCode = otp;
  saveUserStore(loadUserStore().map((stored) => stored.email === user.email ? user : stored));
  console.info(`OTP for ${user.email}: ${otp}`); // Simulated email delivery
}

function logoutDueToTimeout() {
  alert('Your session has timed out for security reasons. Please sign in again.');
  currentAuthSession = null;
  handleLogout();
}

function resetSessionTimer() {
  if (!currentAuthSession) {
    return;
  }

  if (sessionTimeoutId) {
    clearTimeout(sessionTimeoutId);
  }

  currentAuthSession.lastActive = new Date().toISOString();
  currentAuthSession.expiresAt = new Date(Date.now() + SESSION_TIMEOUT_MINUTES * 60 * 1000).toISOString();
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(currentAuthSession));

  sessionTimeoutId = setTimeout(logoutDueToTimeout, SESSION_TIMEOUT_MINUTES * 60 * 1000);
}

function clearAuthSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

function showLoginScreen() {
  if (DOM.loginScreen && DOM.mainContent) {
    DOM.loginScreen.classList.remove('hidden');
    DOM.mainContent.classList.add('main-content-hidden');
  }
}

function hideLoginScreen() {
  if (DOM.loginScreen && DOM.mainContent) {
    DOM.loginScreen.classList.add('hidden');
    DOM.mainContent.classList.remove('main-content-hidden');
  }
}

function updateUserDisplay(email, role) {
  const displayName = email.split('@')[0];
  const roleLabel = role ? role.replace('-', ' ').toUpperCase() : '';

  if (DOM.userDisplay) {
    DOM.userDisplay.textContent = displayName;
  }

  if (DOM.sidebarUserDisplay) {
    DOM.sidebarUserDisplay.textContent = displayName;
  }

  if (DOM.sidebarUserRole) {
    DOM.sidebarUserRole.textContent = roleLabel;
  }

  if (DOM.topbarUserRole) {
    DOM.topbarUserRole.textContent = roleLabel;
  }
}

function updateLoginRoleSummary(role) {
  if (!DOM.loginRoleSummary) {
    return;
  }

  const roleLabel = role.replace('-', ' ');
  DOM.loginRoleSummary.textContent = `Signing in as ${roleLabel}. Use the matching demo account credentials shown below to access the experience for this role.`;
}

function renderRoleSpecificUI(role) {
  const isLearner = role === 'learner';
  const roleLabel = role ? role.replace('-', ' ').toUpperCase() : 'LEARNER';
  const roleDescription = ROLE_PERMISSIONS[role] || 'Access the training platform.';

  if (DOM.roleAccessMessage) {
    DOM.roleAccessMessage.textContent = isLearner
      ? 'Learners can complete modules, pass quizzes, and generate certificates for compliance reporting.'
      : `As ${roleLabel}, you can review progress and training readiness across the team. Direct learners to complete their modules and view reporting data.`;
  }

  if (DOM.sidebarUserRole) {
    DOM.sidebarUserRole.textContent = roleLabel;
  }

  if (DOM.topbarUserRole) {
    DOM.topbarUserRole.textContent = roleLabel;
  }
}

function handleLogin(email) {
  saveAuthSession(email);
  updateUserDisplay(email);
  hideLoginScreen();
}

function handleLogout() {
  if (sessionTimeoutId) {
    clearTimeout(sessionTimeoutId);
    sessionTimeoutId = null;
  }

  currentAuthSession = null;
  clearAuthSession();
  if (DOM.userDisplay) DOM.userDisplay.textContent = '';
  if (DOM.sidebarUserDisplay) DOM.sidebarUserDisplay.textContent = '';
  if (DOM.sidebarUserRole) DOM.sidebarUserRole.textContent = '';
  if (DOM.topbarUserRole) DOM.topbarUserRole.textContent = '';

  showLoginScreen();
  resetAppState();
}

function resetAppState() {
  renderModules(DOM.moduleSearch?.value || '');
  updateProgressUI();
}

const SECTION_VIEWS = {
  home: ['home'],
  dashboard: ['dashboard'],
  'training-progress': ['training-progress'],
  'training-modules': ['training-modules'],
  'why-popai': ['why-popai'],
};

function setActiveView(viewKey) {
  const normalizedView = SECTION_VIEWS[viewKey] ? viewKey : 'dashboard';
  Object.keys(SECTION_VIEWS).forEach((key) => {
    SECTION_VIEWS[key].forEach((sectionId) => {
      const section = document.getElementById(sectionId);
      if (!section) return;
      if (key === normalizedView) {
        section.classList.add('active');
      } else {
        section.classList.remove('active');
      }
    });
  });

  document.querySelectorAll('.sidebar-nav a[data-section], .mobile-nav-list a[data-section]').forEach((link) => {
    const target = link.dataset.section;
    link.classList.toggle('active', target === normalizedView);
  });
}

function setupSectionNavigation() {
  const links = document.querySelectorAll('.sidebar-nav a[data-section], .mobile-nav-list a[data-section]');
  links.forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const viewKey = link.dataset.section;
      if (viewKey) {
        setActiveView(viewKey);
      }

      if (DOM.mobileNav) {
        DOM.mobileNav.classList.remove('open');
        DOM.mobileNav.setAttribute('aria-hidden', 'true');
      }
      if (DOM.mobileToggle) {
        DOM.mobileToggle.setAttribute('aria-expanded', 'false');
      }

      DOM.mainContent?.scrollIntoView({ behavior: 'smooth' });
    });
  });

  const initialHash = window.location.hash.slice(1);
  setActiveView(initialHash && SECTION_VIEWS[initialHash] ? initialHash : 'home');
}

let currentAuthSession = loadAuthSession();
let currentResetOTP = null;
let currentOTPEmail = null;
const DOM = {};

function cacheDomElements() {
  DOM.loginScreen = document.getElementById('login-screen');
  DOM.loginForm = document.getElementById('login-form');
  DOM.logoutButton = document.getElementById('logout-button');
  DOM.mobileLogoutButton = document.getElementById('mobile-logout-button');
  DOM.mainContent = document.getElementById('main-content');
  DOM.userDisplay = document.getElementById('user-display');
  DOM.topbarUserRole = document.getElementById('topbar-user-role');
  DOM.sidebarUserDisplay = document.getElementById('sidebar-user-display');
  DOM.sidebarUserRole = document.getElementById('sidebar-user-role');
  DOM.themeToggleButton = document.getElementById('theme-toggle-button');
  DOM.loginRoleSummary = document.getElementById('login-role-summary');
  DOM.rememberMeCheckbox = document.getElementById('remember-me');
  DOM.showPasswordToggle = document.getElementById('show-password-toggle');
  DOM.roleAccessMessage = document.getElementById('role-access-message');
  DOM.moduleSearch = document.getElementById('module-search');
  DOM.moduleList = document.getElementById('module-list');
  DOM.moduleModal = document.getElementById('module-modal');
  DOM.moduleModalContent = document.getElementById('module-modal-content');
  DOM.progressBar = document.getElementById('progress-bar');
  DOM.progressText = document.getElementById('progress-text');
  DOM.completionBadge = document.getElementById('completion-badge');
  DOM.completedCount = document.getElementById('completed-count');
  DOM.moduleCount = document.getElementById('module-count');
  DOM.complianceRate = document.getElementById('compliance-rate');
  DOM.outstandingCount = document.getElementById('outstanding-count');
  DOM.actionStatus = document.getElementById('action-status');
  DOM.learningTime = document.getElementById('learning-time');
  DOM.dashboardCompletionRate = document.getElementById('dashboard-completion-rate');
  DOM.dashboardAverageTime = document.getElementById('dashboard-average-time');
  DOM.dashboardRiskLevel = document.getElementById('dashboard-risk-level');
  DOM.dashboardActivityList = document.getElementById('dashboard-activity-list');
  DOM.dashboardScore = document.getElementById('dashboard-score');
  DOM.dashboardActionRemaining = document.getElementById('dashboard-action-remaining');
  DOM.dashboardFocus = document.getElementById('dashboard-focus');
  DOM.dashboardActionText = document.getElementById('dashboard-action-text');
  DOM.nextModuleCopy = document.getElementById('next-module-copy');
  DOM.dashboardCertificate = document.getElementById('dashboard-certificate');
  DOM.dashboardCertificateButton = document.getElementById('dashboard-certificate-button');
  DOM.dashboardEmailPreviewButton = document.getElementById('dashboard-email-preview-button');
  DOM.dashboardCertificatePDFButton = document.getElementById('dashboard-certificate-pdf-button');
  DOM.dashboardCompletionBadge = document.getElementById('dashboard-completion-badge');
  DOM.emailPreviewModal = document.getElementById('email-preview-modal');
  DOM.emailPreviewSubject = document.getElementById('email-preview-subject');
  DOM.emailPreviewBody = document.getElementById('email-preview-body');
  DOM.emailPreviewOpenButton = document.getElementById('email-preview-open-button');
  DOM.emailPreviewCopyButton = document.getElementById('email-preview-copy-button');
  DOM.emailPreviewClose = document.getElementById('email-preview-close');
  DOM.certificatePrintArea = document.getElementById('certificate-print-area');
  DOM.certificatePrintCard = document.getElementById('certificate-print-card');
  DOM.mobileToggle = document.getElementById('mobile-nav-toggle');
  DOM.mobileNav = document.getElementById('mobile-nav');
  DOM.startTraining = document.getElementById('start-training');
  DOM.resetProgress = document.getElementById('reset-progress');
  DOM.exportReport = document.getElementById('export-report');
  DOM.printReport = document.getElementById('print-report');
  DOM.exportReportWord = document.getElementById('export-report-word');
  DOM.dashboardReview = document.getElementById('dashboard-review');
  DOM.dashboardExport = document.getElementById('dashboard-export');
  DOM.dashboardExportWord = document.getElementById('dashboard-export-word');
  DOM.resumeLearning = document.getElementById('resume-learning');
  DOM.trainingModulesSection = document.getElementById('training-modules');
}

// Application Initialization
function initAuth() {
  const loginForm = DOM.loginForm;
  const logoutButton = DOM.logoutButton;
  const mobileLogoutButton = DOM.mobileLogoutButton;
  const forgotPasswordButton = document.getElementById('forgot-password');
  const passwordResetModal = document.getElementById('password-reset-modal');
  const passwordResetClose = document.getElementById('password-reset-close');
  const sendOtpButton = document.getElementById('send-otp-button');
  const otpSection = document.getElementById('otp-section');
  const passwordResetMessage = document.getElementById('password-reset-message');
  const resetPasswordSubmit = document.getElementById('reset-password-submit');

  if (currentAuthSession) {
    updateUserDisplay(currentAuthSession.email, currentAuthSession.role);
    hideLoginScreen();
    renderRoleSpecificUI(currentAuthSession.role);
    resetSessionTimer();
  } else {
    showLoginScreen();
  }

  if (DOM.rememberMeCheckbox) {
    const rememberedEmail = localStorage.getItem('popiRememberEmail');
    const rememberEmailInput = document.getElementById('email');
    if (rememberedEmail && rememberEmailInput) {
      rememberEmailInput.value = rememberedEmail;
      DOM.rememberMeCheckbox.checked = true;
    }
  }

  if (DOM.showPasswordToggle) {
    DOM.showPasswordToggle.addEventListener('click', () => {
      const passwordInput = document.getElementById('password');
      if (!passwordInput) {
        return;
      }
      const isPassword = passwordInput.getAttribute('type') === 'password';
      passwordInput.setAttribute('type', isPassword ? 'text' : 'password');
      DOM.showPasswordToggle.textContent = isPassword ? 'Hide' : 'Show';
    });
  }

  document.getElementById('role')?.addEventListener('change', (event) => {
    updateLoginRoleSummary(event.target.value);
  });

  updateLoginRoleSummary(document.getElementById('role')?.value || 'learner');

  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const role = document.getElementById('role').value;
      const user = getUserByEmail(email);

      if (!email || !password) {
        alert('Enter both email and password.');
        return;
      }

      if (!user || user.role !== role) {
        alert('Invalid user or role selection. Please confirm your login details.');
        return;
      }

      if (!validateUserCredentials(user, password)) {
        alert('Incorrect password.');
        return;
      }

      if (!user.verified) {
        sendOTPCode(user);
        alert('OTP sent to your registered email. Enter it to verify your account.');
        return;
      }

      if (DOM.rememberMeCheckbox?.checked) {
        localStorage.setItem('popiRememberEmail', email);
      } else {
        localStorage.removeItem('popiRememberEmail');
      }

      currentAuthSession = saveAuthSession(user);
      updateUserDisplay(user.email, user.role);
      hideLoginScreen();
      renderRoleSpecificUI(user.role);
      setActiveView('dashboard');
      resetSessionTimer();
    });
  }

  if (logoutButton) {
    logoutButton.addEventListener('click', () => {
      currentAuthSession = null;
      handleLogout();
    });
  }

  if (mobileLogoutButton) {
    mobileLogoutButton.addEventListener('click', () => {
      currentAuthSession = null;
      handleLogout();
    });
  }

  if (forgotPasswordButton) {
    forgotPasswordButton.addEventListener('click', () => {
      if (passwordResetModal) {
        passwordResetModal.classList.remove('hidden');
        passwordResetModal.setAttribute('aria-hidden', 'false');
      }
    });
  }

  if (passwordResetClose) {
    passwordResetClose.addEventListener('click', () => {
      if (passwordResetModal) {
        passwordResetModal.classList.add('hidden');
        passwordResetModal.setAttribute('aria-hidden', 'true');
      }
    });
  }

  if (sendOtpButton && passwordResetMessage) {
    sendOtpButton.addEventListener('click', () => {
      const resetEmail = document.getElementById('reset-email').value.trim();
      const user = getUserByEmail(resetEmail);
      if (!user) {
        passwordResetMessage.textContent = 'No account found for that email.';
        return;
      }

      sendOTPCode(user);
      currentOTPEmail = resetEmail;
      currentResetOTP = user.otpCode;
      otpSection?.classList.remove('hidden');
      passwordResetMessage.textContent = 'OTP sent. Enter it with your new password.';
    });
  }

  if (resetPasswordSubmit && passwordResetMessage) {
    resetPasswordSubmit.addEventListener('click', () => {
      const otpInput = document.getElementById('reset-otp').value.trim();
      const newPassword = document.getElementById('new-password').value;
      if (!otpInput || !newPassword) {
        passwordResetMessage.textContent = 'Enter both OTP and new password.';
        return;
      }

      const user = getUserByEmail(currentOTPEmail);
      if (!user) {
        passwordResetMessage.textContent = 'Session expired. Request a new OTP.';
        return;
      }

      if (otpInput !== user.otpCode) {
        passwordResetMessage.textContent = 'Invalid OTP. Please try again.';
        return;
      }

      user.passwordHash = hashPassword(newPassword);
      user.verified = true;
      saveUserStore(loadUserStore().map((stored) => stored.email === user.email ? user : stored));
      passwordResetMessage.textContent = 'Password reset complete. Sign in with your new password.';
      otpSection?.classList.add('hidden');
      currentResetOTP = null;
      currentOTPEmail = null;
    });
  }

  document.addEventListener('mousemove', resetSessionTimer);
  document.addEventListener('keydown', resetSessionTimer);
  document.addEventListener('click', resetSessionTimer);
}

const MODULES = [
  {
    id: 'module-intro',
    title: 'Introduction to POPIA',
    description: 'Learn the essentials of POPIA and why every staff member must understand personal information protection.',
    durationMinutes: 10,
    durationLabel: '10 min',
    focus: 'personal information, lawful processing, employee accountability',
    tag: 'Core',
    details: [
      'What POPIA covers and why it matters',
      'How to protect personal and staff personal information',
      'Practical employee responsibilities and compliance tips',
    ],
    checklist: [
      'Review the POPIA scope and privacy principles',
      'Understand lawful processing requirements',
      'Identify employee accountability for data handling',
    ],
    quiz: [
      {
        question: 'What type of information does POPIA protect?',
        options: ['Personal information', 'Company profits', 'Trade secrets'],
        answer: 'Personal information',
      },
      {
        question: 'Which principle must employees follow when handling information?',
        options: ['Lawful processing', 'Unlimited sharing', 'Data hoarding'],
        answer: 'Lawful processing',
      },
    ],
  },
  {
    id: 'module-phishing',
    title: 'Phishing Awareness',
    description: 'Learn how to identify phishing emails, protect credentials, and keep business data secure.',
    durationMinutes: 15,
    durationLabel: '15 min',
    focus: 'email safety, phishing identification, and reporting',
    tag: 'Security',
    details: [
      'Recognise suspicious messages and malicious links',
      'Apply safe email handling and attachment verification',
      'Report social engineering attempts through the correct channel',
    ],
    checklist: [
      'Review common phishing red flags',
      'Practice verifying sender identities',
      'Learn the company incident reporting process',
    ],
    quiz: [
      {
        question: 'What is the safest response to a suspicious email?',
        options: ['Report it', 'Open links immediately', 'Reply with credentials'],
        answer: 'Report it',
      },
      {
        question: 'Which action helps keep account credentials safe?',
        options: ['Use multi-factor authentication', 'Share passwords with colleagues', 'Use public Wi-Fi without protection'],
        answer: 'Use multi-factor authentication',
      },
    ],
  },
  {
    id: 'module-data-handling',
    title: 'Data Handling & Privacy',
    description: 'Understand how to collect, store, and dispose of personal information safely in the workplace.',
    durationMinutes: 15,
    durationLabel: '15 min',
    focus: 'data minimisation, access control, secure storage',
    tag: 'Operations',
    details: [
      'Protect personal data through secure storage and access control',
      'Practice data minimisation and retention rules',
      'Handle requests for personal information correctly',
    ],
    checklist: [
      'Identify sensitive information and access restrictions',
      'Follow secure storage and retention protocols',
      'Understand data subject rights and requests',
    ],
    quiz: [
      {
        question: 'What practice should you follow for personal data storage?',
        options: ['Secure and limit access', 'Store on public file shares', 'Keep unlimited copies'],
        answer: 'Secure and limit access',
      },
      {
        question: 'What is data minimisation?',
        options: ['Collect only what is needed', 'Collect everything possible', 'Keep data longer than required'],
        answer: 'Collect only what is needed',
      },
    ],
  },
  {
    id: 'module-incident-response',
    title: 'Incident Reporting & Response',
    description: 'Learn how to respond quickly and correctly to data incidents and preserve business trust.',
    durationMinutes: 12,
    durationLabel: '12 min',
    focus: 'breach reporting, escalation, recovery',
    tag: 'Compliance',
    details: [
      'Recognise what constitutes a data breach',
      'Report incidents to the right people immediately',
      'Support recovery steps and follow-up actions',
    ],
    checklist: [
      'Understand breach reporting procedures',
      'Know when to escalate to management or legal',
      'Learn recovery and communication best practices',
    ],
    quiz: [
      {
        question: 'What should you do first when you suspect a data incident?',
        options: ['Report it immediately', 'Ignore it', 'Fix it without reporting'],
        answer: 'Report it immediately',
      },
      {
        question: 'Who should you notify about a breach?',
        options: ['The appropriate response team', 'Only your friends', 'Nobody'],
        answer: 'The appropriate response team',
      },
    ],
  },
  {
    id: 'module-final-assessment',
    title: 'Final POPIA Assessment',
    description: 'Demonstrate your POPIA knowledge with a final assessment covering policy, compliance, and secure information handling.',
    durationMinutes: 20,
    durationLabel: '20 min',
    focus: 'Final assessment, pass mark, certificate readiness',
    tag: 'Final Assessment',
    passMark: 80,
    details: [
      'Complete a mix of multiple choice, true/false, and scenario questions',
      'Demonstrate understanding of POPIA principles and secure handling',
      'Achieve the pass mark to earn your certificate',
    ],
    checklist: [
      'Answer all assessment questions',
      'Reach at least 80% to pass',
      'Download your certificate when assessment is complete',
    ],
    quiz: [
      {
        question: 'What is the main purpose of POPIA?',
        options: ['Protect personal information', 'Increase marketing reach', 'Automate payroll'],
        answer: 'Protect personal information',
      },
      {
        question: 'True or False: Personal information can be shared freely once the employee gives verbal permission.',
        options: ['True', 'False'],
        answer: 'False',
      },
      {
        question: 'Scenario: A client requests their data be deleted. What should you do first?',
        options: ['Follow the data subject request process', 'Ignore the request', 'Share the data with a colleague'],
        answer: 'Follow the data subject request process',
      },
      {
        question: 'A secure password policy is important because it helps to:',
        options: ['Reduce the risk of unauthorised access', 'Make login slower', 'Increase password sharing'],
        answer: 'Reduce the risk of unauthorised access',
      },
      {
        question: 'True or False: You should keep personal information longer than required if it might be useful later.',
        options: ['True', 'False'],
        answer: 'False',
      },
    ],
  },
];

const STORAGE_KEY = 'popiTrainingProgress';
const state = loadState();

function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return {
      completed: [],
      timeSpent: {},
      quizScores: {},
      lastOpenedModule: null,
      certificates: [],
      activeModuleStart: null,
    };
  }

  try {
    const parsed = JSON.parse(saved);
    return {
      completed: normalizeCompleted(parsed.completed || []),
      timeSpent: parsed.timeSpent || {},
      quizScores: parsed.quizScores || {},
      lastOpenedModule: parsed.lastOpenedModule || null,
      certificates: parsed.certificates || [],
      activeModuleStart: parsed.activeModuleStart || null,
    };
  } catch (error) {
    console.warn('Failed to load progress, resetting state.', error);
    return {
      completed: [],
      timeSpent: {},
      quizScores: {},
      lastOpenedModule: null,
      certificates: [],
      activeModuleStart: null,
    };
  }
}

function normalizeCompleted(completed) {
  if (!Array.isArray(completed)) {
    return [];
  }

  return completed
    .map((item) => {
      if (typeof item === 'string') {
        return { id: item, completedAt: null };
      }

      if (item && typeof item === 'object' && item.id) {
        return { id: item.id, completedAt: item.completedAt || null };
      }

      return null;
    })
    .filter(Boolean);
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getCompletedModules() {
  return state.completed;
}

function getCompletedCount() {
  return getCompletedModules().length;
}

function getCompletionRate() {
  return Math.round((getCompletedCount() / MODULES.length) * 100);
}

function getTotalLearningTime() {
  return MODULES.reduce((total, module) => total + module.durationMinutes, 0);
}

function getOutstandingCount() {
  return MODULES.length - getCompletedCount();
}

function isCompleted(id) {
  return getCompletedModules().some((item) => item.id === id);
}

function getCompletionEntry(id) {
  return getCompletedModules().find((item) => item.id === id);
}

function formatDate(value) {
  if (!value) {
    return 'Not completed';
  }
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function updateProgressUI() {
  const completedCount = getCompletedCount();
  const completionRate = getCompletionRate();

  if (DOM.progressBar) {
    DOM.progressBar.style.width = `${completionRate}%`;
  }

  if (DOM.progressText) {
    DOM.progressText.textContent = `${completedCount} of ${MODULES.length} modules complete`;
  }

  if (DOM.completedCount) {
    DOM.completedCount.textContent = String(completedCount);
  }

  if (DOM.moduleCount) {
    DOM.moduleCount.textContent = String(MODULES.length);
  }

  if (DOM.complianceRate) {
    DOM.complianceRate.textContent = `${completionRate}%`;
  }

  if (DOM.outstandingCount) {
    DOM.outstandingCount.textContent = String(getOutstandingCount());
  }

  if (DOM.learningTime) {
    // Show planned learning time and actual time spent (if any)
    const totalSpentSeconds = Object.values(state.timeSpent || {}).reduce((s, v) => s + (Number(v) || 0), 0);
    const spentMinutes = Math.round(totalSpentSeconds / 60);
    DOM.learningTime.textContent = spentMinutes > 0 ? `${getTotalLearningTime()} min (spent ${spentMinutes} min)` : `${getTotalLearningTime()} min`;
  }

  if (DOM.completionBadge) {
    DOM.completionBadge.textContent = completedCount === MODULES.length ? 'Fully compliant' : completedCount >= 1 ? 'In progress' : 'Needs attention';
  }

  if (DOM.actionStatus) {
    DOM.actionStatus.textContent = completedCount === MODULES.length ? 'Fully compliant' : completedCount >= 1 ? 'In progress' : 'Needs attention';
  }

  renderDashboard();
}

function getRiskLevel() {
  const rate = getCompletionRate();
  if (rate === 100) return 'Low';
  if (rate >= 50) return 'Medium';
  return 'High';
}

function getAverageModuleTime() {
  const completedCount = getCompletedCount();
  if (!completedCount) return 'N/A';
  return `${Math.round(getTotalLearningTime() / completedCount)} min`;
}

function getBusinessReadinessScore() {
  const rate = getCompletionRate();
  if (rate === 100) return 98;
  if (rate >= 80) return 88;
  if (rate >= 60) return 72;
  return 56;
}

function getOperationalFocus() {
  const rate = getCompletionRate();
  if (rate === 100) return 'Maintain standards';
  if (rate >= 75) return 'Finish key modules';
  if (rate >= 50) return 'Reduce compliance gaps';
  return 'Immediate training rollout';
}

function getDashboardActionText() {
  const rate = getCompletionRate();
  if (rate === 100) return 'Training path complete — issue your certificate and share compliance progress with leadership.';
  if (rate >= 75) return 'Keep up the pace. Encourage remaining learners to complete the final modules this week.';
  if (rate >= 50) return 'Focus on priority modules to lower risk and meet business readiness targets.';
  return 'Allocate training resources immediately and start the first critical POPIA lessons.';
}

function getRecentActivity() {
  return getCompletedModules()
    .slice()
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
    .map((entry) => {
      const module = MODULES.find((module) => module.id === entry.id);
      return {
        title: module ? module.title : entry.id,
        completedAt: entry.completedAt,
      };
    });
}

function getNextModule() {
  return MODULES.find((module) => !isCompleted(module.id)) || null;
}

function getNextModuleCopy() {
  const next = getNextModule();
  return next
    ? `Next lesson: ${next.title} — ${next.durationLabel}`
    : 'Training complete. Download your report and share your certificate with leadership.';
}

function getCurrentUserName() {
  if (!currentAuthSession?.email) {
    return 'POP I Learner';
  }
  return currentAuthSession.email.split('@')[0];
}

function formatCertificateDate() {
  return new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function downloadCertificate() {
  const recipient = getCurrentUserName();
  const issueDate = formatCertificateDate();
  const certificateEntry = state.certificates?.[state.certificates.length - 1] || {};
  const cpdPoints = certificateEntry.cpdPoints || 5;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="850" viewBox="0 0 1200 850">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0ea5e9"/>
      <stop offset="100%" stop-color="#2563eb"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="850" fill="#0f172a"/>
  <rect x="60" y="60" width="1080" height="730" rx="40" fill="#ffffff" opacity="0.08" stroke="#38bdf8" stroke-width="4"/>
  <text x="600" y="180" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="52" fill="#ffffff" font-weight="700">ironWILL POPIA Certificate</text>
  <text x="600" y="260" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="24" fill="#cbd5e1">This certificate is proudly awarded to</text>
  <text x="600" y="340" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="48" fill="#ffffff" font-weight="800">${recipient}</text>
  <text x="600" y="420" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="24" fill="#cbd5e1">for completing the ironWILL POPIA training path.</text>
  <text x="600" y="500" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="22" fill="#e2e8f0">Completion date: ${issueDate}</text>
  <text x="600" y="540" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="22" fill="#e2e8f0">CPD points earned: ${cpdPoints}</text>
  <text x="600" y="580" text-anchor="middle" font-family="ui-sans-serif, system-ui, sans-serif" font-size="20" fill="#94a3b8">Certificate ID: ${certificateEntry.id || `PPCI-${Date.now()}`}</text>
  <rect x="400" y="610" width="400" height="8" rx="4" fill="url(#grad)"/>
</svg>`;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ironWILL_POPIA_certificate_${recipient}_${new Date().toISOString().slice(0, 10)}.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function openCertificateEmailDraft() {
  const recipient = getCurrentUserName();
  const subject = encodeURIComponent('ironWILL POPIA Training Certificate');
  const body = encodeURIComponent(
    `Hello,%0D%0A%0D%0A` +
    `I have completed the ironWILL POPIA training path and the certificate is ready for review.%0D%0A%0D%0A` +
    `Learner: ${recipient}%0D%0A` +
    `Completion Date: ${formatCertificateDate()}%0D%0A%0D%0A` +
    `Please find the attached certificate after downloading it from the training portal.%0D%0A%0D%0A` +
    `Best regards,%0D%0A${recipient}`
  );

  window.location.href = `mailto:?subject=${subject}&body=${body}`;
}

function previewEmailTemplate() {
  const recipient = getCurrentUserName();
  const subject = 'ironWILL POPIA Training Certificate';
  const body = `Hello,\n\nI have completed the ironWILL POPIA training path and the certificate is ready for review.\n\nLearner: ${recipient}\nCompletion Date: ${formatCertificateDate()}\n\nPlease download the certificate from the training portal and attach it to this message.\n\nBest regards,\n${recipient}`;

  if (DOM.emailPreviewSubject) {
    DOM.emailPreviewSubject.textContent = subject;
  }

  if (DOM.emailPreviewBody) {
    DOM.emailPreviewBody.textContent = body;
  }

  if (DOM.emailPreviewModal) {
    DOM.emailPreviewModal.classList.remove('hidden');
    DOM.emailPreviewModal.setAttribute('aria-hidden', 'false');
  }
}

function closeEmailPreview() {
  if (DOM.emailPreviewModal) {
    DOM.emailPreviewModal.classList.add('hidden');
    DOM.emailPreviewModal.setAttribute('aria-hidden', 'true');
  }
}

function copyEmailTemplate() {
  const subject = DOM.emailPreviewSubject?.textContent || '';
  const body = DOM.emailPreviewBody?.textContent || '';
  const textCopy = `Subject: ${subject}\n\n${body}`;

  navigator.clipboard.writeText(textCopy).then(() => {
    alert('Email template copied to clipboard.');
  }).catch(() => {
    alert('Unable to copy email template. Please copy it manually.');
  });
}

function buildCertificateHTML() {
  const recipient = getCurrentUserName();
  const issueDate = formatCertificateDate();
  return `
    <div style="padding: 3rem; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a;">
      <div style="border: 4px solid #0ea5e9; border-radius: 2rem; padding: 3rem; background: #f8fafc; text-align: center;">
        <h1 style="font-size: 3rem; margin-bottom: 1rem;">ironWILL POPIA Certificate</h1>
        <p style="margin: 0 0 2rem; font-size: 1.1rem; color: #475569;">This certificate is proudly awarded to</p>
        <p style="font-size: 2.75rem; font-weight: 800; margin: 0 0 1.25rem;">${recipient}</p>
        <p style="margin: 0 0 1rem; font-size: 1.1rem; color: #475569;">for successfully completing the ironWILL POPIA training path.</p>
        <p style="font-size: 1rem; color: #475569;">Issued on ${issueDate}</p>
        <div style="margin-top: 3rem; display: flex; justify-content: center; gap: 2rem; flex-wrap: wrap;">
          <div style="text-align: center;">
            <p style="margin: 0; font-weight: 700;">Completion</p>
            <p style="margin: 0.25rem 0 0; color: #2563eb; font-size: 1.25rem;">100%</p>
          </div>
          <div style="text-align: center;">
            <p style="margin: 0; font-weight: 700;">Score</p>
            <p style="margin: 0.25rem 0 0; color: #10b981; font-size: 1.25rem;">${getBusinessReadinessScore()}%</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

function exportCertificatePDF() {
  if (!DOM.certificatePrintArea || !DOM.certificatePrintCard) {
    return;
  }

  DOM.certificatePrintCard.innerHTML = buildCertificateHTML();
  DOM.certificatePrintArea.classList.remove('hidden');
  DOM.certificatePrintArea.setAttribute('aria-hidden', 'false');

  const afterPrint = () => {
    if (DOM.certificatePrintArea) {
      DOM.certificatePrintArea.classList.add('hidden');
      DOM.certificatePrintArea.setAttribute('aria-hidden', 'true');
    }
    window.removeEventListener('afterprint', afterPrint);
  };

  window.addEventListener('afterprint', afterPrint);
  window.print();
}

function evaluateQuiz(moduleId, quizQuestions) {
  const modal = DOM.moduleModal;
  if (!modal) {
    return;
  }

  const quizResult = modal.querySelector('#quiz-result');
  const quizForm = modal.querySelector('#module-quiz-form');

  if (!quizResult || !quizForm) {
    return;
  }

  const answers = quizQuestions.map((question, index) => {
    const selected = quizForm.querySelector(`input[name="quiz-${index}"]:checked`);
    return selected ? selected.value : null;
  });

  const total = quizQuestions.length;
  const correctCount = answers
    .map((answer, index) => ({ answer, question: quizQuestions[index] }))
    .filter((item) => item.answer === item.question.answer).length;

  const scorePercent = Math.round((correctCount / total) * 100);

  // persist quiz score
  state.quizScores = state.quizScores || {};
  state.quizScores[moduleId] = scorePercent;
  saveState();

  const module = MODULES.find((item) => item.id === moduleId);
  const passMark = module?.passMark || 80;
  const passed = scorePercent >= passMark && answers.every(Boolean);

  if (passed) {
    quizResult.textContent = `Great job! You scored ${scorePercent}% and passed the assessment.`;
    quizResult.classList.remove('hidden', 'failure');
    quizResult.classList.add('success');
    markModuleComplete(moduleId);
    return;
  }

  quizResult.textContent = `You scored ${scorePercent}%. A score of ${passMark}% or higher is required to pass.`;
  quizResult.classList.remove('hidden', 'success');
  quizResult.classList.add('failure');
}

function renderDashboard() {
  const completionRate = DOM.dashboardCompletionRate;
  const averageTime = DOM.dashboardAverageTime;
  const riskLevel = DOM.dashboardRiskLevel;
  const activityList = DOM.dashboardActivityList;
  const readinessScore = DOM.dashboardScore;
  const remainingActions = DOM.dashboardActionRemaining;
  const operationalFocus = DOM.dashboardFocus;
  const actionText = DOM.dashboardActionText;
  const nextModuleCopy = DOM.nextModuleCopy;

  if (readinessScore) {
    readinessScore.textContent = `${getBusinessReadinessScore()}%`;
  }

  if (remainingActions) {
    remainingActions.textContent = String(getOutstandingCount());
  }

  if (operationalFocus) {
    operationalFocus.textContent = getOperationalFocus();
  }

  if (actionText) {
    actionText.textContent = getDashboardActionText();
  }

  if (nextModuleCopy) {
    nextModuleCopy.textContent = getNextModuleCopy();
  }

  const completionBadge = DOM.dashboardCompletionBadge;
  if (completionBadge) {
    if (getCompletionRate() === 100) {
      completionBadge.classList.remove('hidden');
    } else {
      completionBadge.classList.add('hidden');
    }
  }

  if (completionRate) {
    completionRate.textContent = `${getCompletionRate()}%`;
  }

  if (averageTime) {
    averageTime.textContent = getAverageModuleTime();
  }

  if (riskLevel) {
    riskLevel.textContent = getRiskLevel();
  }

  if (activityList) {
    const activity = getRecentActivity();
    if (activity.length === 0) {
      activityList.innerHTML = '<li class="activity-item">No recent activity. Complete your first module to populate the dashboard.</li>';
      return;
    }

    activityList.innerHTML = activity
      .slice(0, 4)
      .map((item) => `
        <li class="activity-item">
          <div>
            <p class="activity-title">${item.title}</p>
            <p class="activity-time">${formatDate(item.completedAt)}</p>
          </div>
        </li>
      `)
      .join('');
  }

  const certificateBanner = DOM.dashboardCertificate;
  if (certificateBanner) {
    if (state.certificates?.length > 0) {
      certificateBanner.classList.remove('hidden');
    } else {
      certificateBanner.classList.add('hidden');
    }
  }

  const certificateButton = DOM.dashboardCertificateButton;
  if (certificateButton) {
    if (state.certificates?.length > 0) {
      certificateButton.classList.remove('hidden');
      certificateButton.disabled = false;
    } else {
      certificateButton.classList.add('hidden');
      certificateButton.disabled = true;
    }
  }

  const emailPreviewButton = DOM.dashboardEmailPreviewButton;
  if (emailPreviewButton) {
    if (state.certificates?.length > 0) {
      emailPreviewButton.classList.remove('hidden');
      emailPreviewButton.disabled = false;
    } else {
      emailPreviewButton.classList.add('hidden');
      emailPreviewButton.disabled = true;
    }
  }

  const pdfButton = DOM.dashboardCertificatePDFButton;
  if (pdfButton) {
    if (state.certificates?.length > 0) {
      pdfButton.classList.remove('hidden');
      pdfButton.disabled = false;
    } else {
      pdfButton.classList.add('hidden');
      pdfButton.disabled = true;
    }
  }
}

function renderModules(filter = '') {
  const list = DOM.moduleList;
  const normalizedFilter = filter.trim().toLowerCase();
  const modulesToShow = MODULES.filter((module) => {
    if (!normalizedFilter) {
      return true;
    }

    return [module.title, module.description, module.focus, module.tag]
      .join(' ')
      .toLowerCase()
      .includes(normalizedFilter);
  });

  list.innerHTML = '';
  const canModify = currentAuthSession?.role === 'learner';

  if (modulesToShow.length === 0) {
    list.innerHTML = '<p class="no-modules">No modules match this search.</p>';
    return;
  }

  modulesToShow.forEach((module) => {
    const completed = isCompleted(module.id);
    const completionEntry = getCompletionEntry(module.id);
    const moduleIndex = MODULES.findIndex((item) => item.id === module.id);
    const locked = moduleIndex > 0 && !isCompleted(MODULES[moduleIndex - 1].id);
    const moduleCard = document.createElement('article');
    moduleCard.className = 'module-card';
    moduleCard.dataset.moduleId = module.id;

    moduleCard.innerHTML = `
      <div class="module-heading">
        <div>
          <div class="module-heading-top">
            <h3>${module.title}</h3>
            <span class="module-status ${locked ? 'locked' : completed ? 'completed' : 'pending'}">
              ${locked ? 'Locked' : completed ? 'Completed' : 'Pending'}
            </span>
          </div>
          <p class="module-description">${module.description}</p>
        </div>
        <span class="module-badge">${module.tag}</span>
      </div>
      <div class="module-meta">
        <span>${module.durationLabel}</span>
        <span>Focus: ${module.focus}</span>
      </div>
      <div class="details-panel ${completed ? '' : 'hidden'}" id="details-${module.id}">
        <p class="details-intro">Lesson checklist</p>
        <ul class="module-checklist">${module.checklist.map((item) => `<li>${item}</li>`).join('')}</ul>
        <p class="details-intro">What you will learn</p>
        <ul>${module.details.map((item) => `<li>${item}</li>`).join('')}</ul>
        ${completed ? `<p class="details-completed">Completed on ${formatDate(completionEntry.completedAt)}</p>` : `<p class="details-copy">Complete this module to progress on the POPIA learning path.</p>`}
      </div>
      <div class="module-actions">
        <button type="button" class="action-button module-start-button" data-module-id="${module.id}" ${locked ? 'disabled' : ''}>
          ${completed ? 'Review lesson' : 'Start lesson'}
        </button>
        <button type="button" class="action-button complete-button" data-module-id="${module.id}" ${completed || locked || !canModify ? 'disabled' : ''}>
          ${completed ? 'Completed' : locked ? 'Locked' : !canModify ? 'Learner only' : 'Mark complete'}
        </button>
      </div>
      ${locked ? '<p class="module-lock-copy">Unlock by completing the previous lesson.</p>' : ''}
    `;

    list.appendChild(moduleCard);
  });

  attachModuleActions();
}

function attachModuleActions() {
  document.querySelectorAll('.module-start-button').forEach((button) => {
    button.addEventListener('click', () => openModuleModal(button.dataset.moduleId));
  });

  document.querySelectorAll('.complete-button').forEach((button) => {
    button.addEventListener('click', () => markModuleComplete(button.dataset.moduleId));
  });
}

function openModuleModal(moduleId) {
  const module = MODULES.find((moduleItem) => moduleItem.id === moduleId);
  if (!module) {
    return;
  }

  const modal = DOM.moduleModal;
  const modalContent = DOM.moduleModalContent;
  const completed = isCompleted(module.id);
  const completionEntry = getCompletionEntry(module.id);

  if (!modal || !modalContent) {
    return;
  }

  modalContent.innerHTML = `
    <div class="module-modal-header">
      <div>
        <span class="module-status ${completed ? 'completed' : 'pending'}">${completed ? 'Completed' : 'In progress'}</span>
        <h2 id="module-modal-title">${module.title}</h2>
        <p class="module-description">${module.description}</p>
      </div>
      <button id="module-modal-close" type="button" class="modal-close-button" aria-label="Close lesson">×</button>
    </div>
    <div class="module-modal-summary">
      <p><strong>Duration:</strong> ${module.durationLabel}</p>
      <p><strong>Focus:</strong> ${module.focus}</p>
    </div>
    <div class="module-lesson-overview">
      <h3>Lesson checklist</h3>
      <ul class="module-checklist">
        ${module.checklist.map((item) => `<li>${item}</li>`).join('')}
      </ul>
    </div>
    <div class="module-details modal-details">
      <h3>What you will learn</h3>
      <ul>
        ${module.details.map((item) => `<li>${item}</li>`).join('')}
      </ul>
    </div>
    <div class="module-quiz-section">
      <div class="module-quiz-header">
        <h3>Knowledge check</h3>
        <button id="start-quiz-button" type="button" class="action-button">${completed ? 'Review quiz' : 'Start quiz'}</button>
      </div>
      <form id="module-quiz-form" class="module-quiz-form hidden" aria-hidden="true">
        ${module.quiz.map((question, index) => `
          <fieldset class="module-quiz-question">
            <legend>${index + 1}. ${question.question}</legend>
            ${question.options.map((option) => `
              <label class="quiz-option">
                <input type="radio" name="quiz-${index}" value="${option}">
                ${option}
              </label>
            `).join('')}
          </fieldset>
        `).join('')}
        <button id="quiz-submit-button" type="button" class="action-button">Submit quiz</button>
      </form>
      <p id="quiz-result" class="quiz-result hidden" aria-live="polite"></p>
    </div>
    <div class="module-modal-actions">
      ${completed ? `<p class="details-completed">Completed on ${formatDate(completionEntry.completedAt)}</p>` : '<p class="details-copy">Review each item and then complete the lesson to move along the training path.</p>'}
      <button id="modal-complete-button" type="button" class="action-button" data-module-id="${module.id}" ${completed ? 'disabled' : ''}>
        ${completed ? 'Already complete' : 'Finish lesson'}
      </button>
      <button id="download-certificate-button" type="button" class="action-button hidden">Download certificate</button>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');

  // Record last opened module and start timing
  state.lastOpenedModule = module.id;
  state.activeModuleStart = Date.now();
  saveState();

  if (DOM.resumeLearning) {
    DOM.resumeLearning.classList.remove('hidden');
  }

  // Make the panel focusable and move focus there for accessibility
  const panel = modal.querySelector('.module-modal-panel');
  if (panel) {
    panel.setAttribute('tabindex', '-1');
    panel.focus({ preventScroll: true });
  }
  modal.querySelector('#module-modal-close')?.addEventListener('click', closeModuleModal);
  modal.querySelector('#modal-complete-button')?.addEventListener('click', () => {
    completeModuleFromModal(module.id);
  });
  modal.querySelector('#start-quiz-button')?.addEventListener('click', () => {
    const quizForm = modal.querySelector('#module-quiz-form');
    if (!quizForm) {
      return;
    }

    const isHidden = quizForm.classList.toggle('hidden');
    quizForm.setAttribute('aria-hidden', String(isHidden));
  });

  modal.querySelector('#quiz-submit-button')?.addEventListener('click', () => {
    evaluateQuiz(module.id, module.quiz);
  });

  const certificateButton = modal.querySelector('#download-certificate-button');
  if (certificateButton) {
    certificateButton.addEventListener('click', downloadCertificate);
    if (getCompletionRate() === 100) {
      certificateButton.classList.remove('hidden');
    } else {
      certificateButton.classList.add('hidden');
    }
  }

  modal.querySelector('.module-modal-backdrop')?.addEventListener('click', closeModuleModal);
  document.addEventListener('keydown', handleModalKey);
}

// Compute elapsed time for a module (in seconds) and persist it
function computeAndSaveElapsed(moduleId) {
  if (!moduleId || !state.activeModuleStart) return;
  try {
    const elapsedSeconds = Math.round((Date.now() - Number(state.activeModuleStart)) / 1000);
    state.timeSpent = state.timeSpent || {};
    state.timeSpent[moduleId] = (Number(state.timeSpent[moduleId]) || 0) + elapsedSeconds;
  } catch (e) {
    // ignore
  }
  state.activeModuleStart = null;
  saveState();
}

function closeModuleModal() {
  const modal = DOM.moduleModal;
  if (!modal) {
    return;
  }

  // save timing for the last opened module when modal is closed
  if (state.lastOpenedModule) {
    computeAndSaveElapsed(state.lastOpenedModule);
  }

  modal.classList.add('hidden');
  modal.setAttribute('aria-hidden', 'true');
  document.removeEventListener('keydown', handleModalKey);
}

function completeModuleFromModal(moduleId) {
  // save timing before marking complete
  computeAndSaveElapsed(moduleId);
  markModuleComplete(moduleId);
  // clear last opened since it's now complete
  if (state.lastOpenedModule === moduleId) {
    state.lastOpenedModule = null;
    saveState();
    if (DOM.resumeLearning) DOM.resumeLearning.classList.add('hidden');
  }
  closeModuleModal();
}

function markModuleComplete(moduleId) {
  if (isCompleted(moduleId)) {
    return;
  }

  // ensure any running timer is recorded
  computeAndSaveElapsed(moduleId);

  state.completed.push({ id: moduleId, completedAt: new Date().toISOString() });

  // if all modules complete, persist certificate
  if (getCompletionRate() === 100) {
    state.certificates = state.certificates || [];
    state.certificates.push({
      id: `PPCI-${Date.now()}`,
      issuedAt: new Date().toISOString(),
      user: currentAuthSession?.email || 'unknown',
      cpdPoints: 5,
    });
  }

  // clear last opened module when completed
  if (state.lastOpenedModule === moduleId) {
    state.lastOpenedModule = null;
  }

  saveState();
  renderModules(DOM.moduleSearch?.value || '');
  updateProgressUI();
}

function resetProgress() {
  const confirmed = confirm('Reset your training progress?');
  if (!confirmed) {
    return;
  }

  state.completed = [];
  saveState();
  renderModules(DOM.moduleSearch?.value || '');
  updateProgressUI();
}

function scrollToFirstIncomplete() {
  const firstIncomplete = MODULES.find((module) => !isCompleted(module.id));
  if (!firstIncomplete) {
    DOM.trainingModulesSection?.scrollIntoView({ behavior: 'smooth' });
    return;
  }

  openModuleModal(firstIncomplete.id);
}

function handleModalKey(event) {
  if (event.key === 'Escape') {
    closeModuleModal();
  }
}

function exportReport() {
  const csvRows = [
    ['Module', 'Status', 'Completed at', 'Duration', 'Focus'],
    ...MODULES.map((module) => {
      const completed = getCompletionEntry(module.id);
      return [
        module.title,
        completed ? 'Completed' : 'Pending',
        completed ? formatDate(completed.completedAt) : '',
        module.durationLabel,
        module.focus,
      ];
    }),
  ];

  const csv = csvRows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const fileName = `popi_training_report_${new Date().toISOString().slice(0, 10)}.csv`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function exportReportWord() {
  const rows = [
    ['Module', 'Status', 'Completed at', 'Duration', 'Focus'],
    ...MODULES.map((module) => {
      const completed = getCompletionEntry(module.id);
      return [
        module.title,
        completed ? 'Completed' : 'Pending',
        completed ? formatDate(completed.completedAt) : '',
        module.durationLabel,
        module.focus,
      ];
    }),
  ];

  const tableRows = rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${String(c)}</td>`).join('')}</tr>`).join('');

  // Summary metrics
  const completedCount = getCompletedCount();
  const completionRate = getCompletionRate();
  const totalTime = getTotalLearningTime();
  const nextModuleText = getNextModuleCopy();

  // Simple horizontal progress SVG (Word will render basic SVG inside HTML doc)
  const svgProgress = `
    <svg width="480" height="40" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="12" width="480" height="16" rx="8" fill="#e6eefc" />
      <rect x="0" y="12" width="${Math.max(2, Math.round(480 * (completionRate / 100)))}" height="16" rx="8" fill="#2563eb" />
      <text x="240" y="28" font-family="Arial, Helvetica, sans-serif" font-size="12" fill="#ffffff" text-anchor="middle">${completionRate}% complete</text>
    </svg>
  `;

  const html = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><meta charset="utf-8"><title>ironWILL POPIA Training Report</title></head>
    <body style="font-family: Arial, Helvetica, sans-serif; color:#0f172a;">
      <h1>ironWILL POPIA Training Report</h1>
      <p>Generated: ${new Date().toLocaleString()}</p>

      <section style="margin: 1rem 0;">
        <h2>Summary</h2>
        <p><strong>Completed modules:</strong> ${completedCount} of ${MODULES.length}</p>
        <p><strong>Total learning time:</strong> ${totalTime} min</p>
        <p><strong>Next lesson:</strong> ${nextModuleText}</p>
        <div style="margin-top:0.5rem; margin-bottom:0.5rem;">${svgProgress}</div>
      </section>

      <section style="margin: 1rem 0;">
        <h2>Module details</h2>
        <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse; width:100%;">
          <thead>
            <tr>${rows[0].map((h) => `<th style="background:#f3f4f6;text-align:left;">${h}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
      </section>

      <section style="margin:1rem 0;">
        <h2>Recent activity</h2>
        <ul>
          ${getRecentActivity().slice(0,6).map((a) => `<li>${a.title} — ${formatDate(a.completedAt)}</li>`).join('') || '<li>No recent activity</li>'}
        </ul>
      </section>
    </body>
    </html>
  `;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  const fileName = `popi_training_report_${new Date().toISOString().slice(0, 10)}.doc`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function secondsToMinutesString(seconds) {
  if (!seconds) return '0 min';
  const mins = Math.round(seconds / 60);
  return `${mins} min`;
}


function printReport() {
  window.print();
}

function handleSearch(event) {
  renderModules(event.target.value);
}

function init() {
  cacheDomElements();
  applyTheme(loadTheme());
  initAuth();
  setupSectionNavigation();
  renderModules();
  updateProgressUI();

  const startButton = DOM.startTraining;
  const resetButton = DOM.resetProgress;
  const exportButton = DOM.exportReport;
  const printButton = DOM.printReport;
  const dashboardReviewButton = DOM.dashboardReview;
  const dashboardExportButton = DOM.dashboardExport;
  const themeToggleButton = DOM.themeToggleButton;
  const searchInput = DOM.moduleSearch;

  if (startButton) {
    startButton.addEventListener('click', scrollToFirstIncomplete);
  }

  if (resetButton) {
    resetButton.addEventListener('click', resetProgress);
  }

  if (exportButton) {
    exportButton.addEventListener('click', exportReport);
  }

  if (DOM.exportReportWord) {
    DOM.exportReportWord.addEventListener('click', exportReportWord);
  }

  if (printButton) {
    printButton.addEventListener('click', printReport);
  }

  if (dashboardReviewButton) {
    dashboardReviewButton.addEventListener('click', () => {
      DOM.trainingModulesSection?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  if (dashboardExportButton) {
    dashboardExportButton.addEventListener('click', exportReport);
  }

  if (DOM.dashboardExportWord) {
    DOM.dashboardExportWord.addEventListener('click', exportReportWord);
  }

  if (DOM.dashboardCertificateButton) {
    DOM.dashboardCertificateButton.addEventListener('click', downloadCertificate);
  }

  if (DOM.dashboardEmailPreviewButton) {
    DOM.dashboardEmailPreviewButton.addEventListener('click', previewEmailTemplate);
  }

  if (DOM.dashboardCertificatePDFButton) {
    DOM.dashboardCertificatePDFButton.addEventListener('click', exportCertificatePDF);
  }

  if (themeToggleButton) {
    themeToggleButton.addEventListener('click', toggleTheme);
  }

  if (DOM.emailPreviewClose) {
    DOM.emailPreviewClose.addEventListener('click', closeEmailPreview);
  }

  if (DOM.emailPreviewOpenButton) {
    DOM.emailPreviewOpenButton.addEventListener('click', openCertificateEmailDraft);
  }

  if (DOM.emailPreviewCopyButton) {
    DOM.emailPreviewCopyButton.addEventListener('click', copyEmailTemplate);
  }

  if (DOM.emailPreviewModal) {
    DOM.emailPreviewModal.querySelector('.module-modal-backdrop')?.addEventListener('click', closeEmailPreview);
  }

  if (searchInput) {
    searchInput.addEventListener('input', handleSearch);
  }

  if (DOM.resumeLearning) {
    DOM.resumeLearning.addEventListener('click', () => {
      const last = state.lastOpenedModule;
      if (!last) {
        scrollToFirstIncomplete();
        return;
      }
      openModuleModal(last);
    });
    if (state.lastOpenedModule) {
      DOM.resumeLearning.classList.remove('hidden');
    }
  }

  // Homepage feature cards: wire data-action handlers for navigation and actions
  document.querySelectorAll('.home-feature-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      if (!action) return;

      if (action === 'start') {
        scrollToFirstIncomplete();
      } else {
        setActiveView(action);
        DOM.mainContent?.scrollIntoView({ behavior: 'smooth' });
      }
    });

    // Ensure keyboard activation for space/enter also triggers the button
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        btn.click();
      }
    });
  });

  const mobileToggle = document.getElementById('mobile-nav-toggle');
  const mobileNav = document.getElementById('mobile-nav');

  if (mobileToggle && mobileNav) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = !mobileNav.classList.contains('open');
      mobileNav.classList.toggle('open');
      mobileToggle.setAttribute('aria-expanded', String(isOpen));
      mobileNav.setAttribute('aria-hidden', String(!isOpen));
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileNav.classList.remove('open');
        mobileToggle.setAttribute('aria-expanded', 'false');
        mobileNav.setAttribute('aria-hidden', 'true');
      });
    });
  }
}

window.addEventListener('DOMContentLoaded', init);
