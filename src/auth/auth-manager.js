// auth-manager.js - Sistema de Autenticação VEO3 Automator
// Desenvolvido por: Nardoto
// ATUALIZADO: Suporte a purchasedExtensions para compras individuais
console.log("🔐 Auth Manager: Carregando...");

// Configuração (expostas globalmente para popup.js)
const EXTENSION_ID = 'veo3-automator';
window.REQUIRED_PLANS = ['basic', 'vip'];
window.FREE_TRIAL_DAYS = 10;
window.FREE_TRIAL_DAILY_LIMIT = 15;

// Aliases locais
const REQUIRED_PLANS = window.REQUIRED_PLANS;
const FREE_TRIAL_DAYS = window.FREE_TRIAL_DAYS;
const FREE_TRIAL_DAILY_LIMIT = window.FREE_TRIAL_DAILY_LIMIT;

/**
 * Inicializa sistema de autenticação
 */
async function initAuthSystem() {
  console.log("🔐 Inicializando sistema de autenticação VEO3 Automator...");

  try {
    if (window.firebaseTTS) {
      await window.firebaseTTS.initialize();
      console.log("✅ Sistema de autenticação inicializado");
      // Retornar resultado de checkUserAccess para compatibilidade
      return await checkUserAccess();
    } else {
      console.error("❌ firebaseTTS não encontrado - firebase-config.js não carregou?");
      return {
        hasAccess: false,
        isAuthenticated: false,
        plan: 'none',
        message: 'Sistema de autenticação não carregado'
      };
    }
  } catch (error) {
    console.error("❌ Erro ao inicializar autenticação:", error);
    return {
      hasAccess: false,
      isAuthenticated: false,
      plan: 'error',
      message: 'Erro ao inicializar: ' + error.message
    };
  }
}

/**
 * Verifica acesso do usuário atual
 *
 * Hierarquia de acesso:
 * 1. plan === 'vip' ou 'basic' → Acesso total
 * 2. isPro === true → Acesso total (legado)
 * 3. features.includes('all-features') → Acesso total
 * 4. features.includes(EXTENSION_ID) → Acesso a esta extensão
 * 5. purchasedExtensions.includes(EXTENSION_ID) → Comprou esta extensão
 * 6. Trial ativo (createdAt + FREE_TRIAL_DAYS) → Acesso limitado
 */
// MOCK AUTH for Personal Automator
async function checkUserAccess() {
  console.log("🔓 Personal Automator: Granting Full Access");
  return {
    hasAccess: true,
    isAuthenticated: true,
    user: { email: 'user@personal.automator', uid: 'personal-user' },
    plan: 'vip',
    features: ['all-features', EXTENSION_ID],
    purchasedExtensions: [EXTENSION_ID],
    message: 'Personal Automator - Full Access Granted',
    userData: { plan: 'vip', features: ['all-features'] },
    hasTrial: false,
    trialDaysRemaining: -1,
    trialExpiresAt: null,
    accessType: 'personal_override'
  };
}

// Stub helpers to prevent errors if called
function checkTrialStatus(userData) {
  return { isActive: true, daysRemaining: 999, expiresAt: new Date(Date.now() + 86400000 * 999).toISOString() };
}

async function checkDailyUsage(uid, userData) {
  return { count: 0 };
}

async function incrementDailyUsage(uid) {
  return { count: 1 };
}

async function canSubmit(uid, userData) {
  return { canSubmit: true, remaining: 999, message: 'Unlimited Personal Access' };
}

async function doLogin() {
  return checkUserAccess();
}

async function doLogout() {
  console.log("Logout ignored in Personal version");
  return true;
}

function getCurrentUser() {
  return { email: 'user@personal.automator', uid: 'personal-user' };
}

function onAuthStateChanged(callback) {
  // Immediately call back with mock user
  if (callback) callback({ email: 'user@personal.automator', uid: 'personal-user' });
  return () => { };
}

window.ttsAuthManager = {
  init: checkUserAccess,
  checkAccess: checkUserAccess,
  login: doLogin,
  logout: doLogout,
  getCurrentUser: getCurrentUser,
  onAuthStateChanged: onAuthStateChanged,
  checkTrialStatus: checkTrialStatus,
  incrementUsage: incrementDailyUsage,
  canSubmit: canSubmit,
  FREE_TRIAL_DAYS: 999,
  FREE_TRIAL_DAILY_LIMIT: 999
};

console.log("✅ Auth Manager: Pronto!");

// Alias para compatibilidade
window.authVEO3 = window.ttsAuthManager;