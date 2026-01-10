// auth-manager.js - Sistema de AutenticaÃ§Ã£o VEO3 Automator
// Desenvolvido por: Nardoto
console.log("ðŸ” Auth Manager: Carregando...");

// ConfiguraÃ§Ã£o
const EXTENSION_ID = 'veo3-automator';
const REQUIRED_PLANS = ['basic', 'vip'];  // VEO3 estÃ¡ incluÃ­do em ambos os planos
const FREE_TRIAL_DAILY_LIMIT = 15;  // 15 envios grÃ¡tis por dia para usuÃ¡rios FREE

/**
 * Inicializa sistema de autenticaÃ§Ã£o
 */
async function initAuthSystem() {
  console.log("ðŸ” Inicializando sistema de autenticaÃ§Ã£o VEO3...");

  try {
    // Aguardar Firebase estar pronto
    const firebaseReady = await window.firebaseVEO3.initialize();
    if (!firebaseReady) {
      console.error("âŒ Firebase nÃ£o inicializou corretamente");
      return {
        success: false,
        isAuthenticated: false,
        hasAccess: false,
        message: "Erro ao conectar com servidor de autenticaÃ§Ã£o"
      };
    }

    const auth = window.firebaseVEO3.getAuth();

    // Aguardar estado de autenticaÃ§Ã£o
    return new Promise((resolve) => {
      let resolved = false;
      let unsubscribe = null;

      const resolveOnce = (result) => {
        if (resolved) return;
        resolved = true;
        if (unsubscribe) {
          try { unsubscribe(); } catch (e) {}
        }
        resolve(result);
      };

      unsubscribe = auth.onAuthStateChanged(async (user) => {
        if (resolved) return;

        console.log("ðŸ” onAuthStateChanged chamado, user:", user ? user.email : null);

        if (user) {
          console.log("âœ… UsuÃ¡rio autenticado:", user.email);
          console.log("ðŸ‘¤ UID:", user.uid);

          // Verificar acesso ao VEO3 Automator
          const accessCheck = await checkUserAccess(user.uid);

          resolveOnce({
            success: true,
            isAuthenticated: true,
            hasAccess: accessCheck.hasAccess,
            user: {
              uid: user.uid,
              email: user.email,
              displayName: user.displayName,
              photoURL: user.photoURL
            },
            plan: accessCheck.plan,
            features: accessCheck.features,
            message: accessCheck.message
          });
        } else {
          console.log("âš ï¸ Nenhum usuÃ¡rio autenticado");
          resolveOnce({
            success: true,
            isAuthenticated: false,
            hasAccess: false,
            plan: 'free',
            features: [],
            message: "FaÃ§a login para usar o VEO3 Automator"
          });
        }
      });

      // Timeout de seguranÃ§a (5 segundos)
      setTimeout(() => {
        console.warn("âš ï¸ Timeout na verificaÃ§Ã£o de autenticaÃ§Ã£o");
        resolveOnce({
          success: false,
          isAuthenticated: false,
          hasAccess: false,
          plan: 'free',
          features: [],
          message: "Timeout ao verificar autenticaÃ§Ã£o"
        });
      }, 5000);
    });

  } catch (error) {
    console.error("âŒ Erro ao inicializar autenticaÃ§Ã£o:", error);
    return {
      success: false,
      isAuthenticated: false,
      hasAccess: false,
      plan: 'free',
      features: [],
      message: "Erro ao verificar autenticaÃ§Ã£o"
    };
  }
}

/**
 * Verifica se usuÃ¡rio tem acesso ao VEO3 Automator
 */
async function checkUserAccess(uid) {
  try {
    console.log("ðŸ” Verificando acesso do usuÃ¡rio no Firestore...");

    const db = window.firebaseVEO3.getDb();
    const userDoc = await db.collection('users').doc(uid).get();

    if (!userDoc.exists) {
      console.warn("âš ï¸ UsuÃ¡rio nÃ£o encontrado no Firestore");
      return {
        hasAccess: false,
        plan: 'free',
        features: [],
        message: "UsuÃ¡rio nÃ£o encontrado. FaÃ§a login no Tradutor AI primeiro."
      };
    }

    const userData = userDoc.data();
    const userPlan = userData.plan || 'free';
    const features = userData.features || [];

    console.log(`ðŸ“‹ Plano do usuÃ¡rio: ${userPlan}`);
    console.log(`ðŸŽ¯ Features: [${features.join(', ')}]`);

    // Verificar se tem acesso ao VEO3
    const hasAccess =
      features.includes(EXTENSION_ID) ||      // Tem feature especÃ­fica veo3-automator
      features.includes('all-features') ||     // Tem acesso total (VIP)
      REQUIRED_PLANS.includes(userPlan);       // Plano BÃSICO ou VIP

    if (hasAccess) {
      console.log("âœ… UsuÃ¡rio TEM acesso ao VEO3 Automator!");
      return {
        hasAccess: true,
        plan: userPlan,
        features: features,
        message: `Bem-vindo! Plano ${userPlan.toUpperCase()} ativo`,
        userData: userData,
        hasTrial: false,
        dailyLimit: -1,  // Ilimitado
        remainingSubmissions: -1  // Ilimitado
      };
    } else {
      // UsuÃ¡rio FREE - verificar trial gratuito (15 envios/dia)
      console.log("ðŸ’¡ UsuÃ¡rio FREE - Verificando trial gratuito...");

      const dailyUsage = await checkDailyUsage(uid, userData);
      const remainingSubmissions = FREE_TRIAL_DAILY_LIMIT - dailyUsage.count;
      const hasTrialAccess = remainingSubmissions > 0;

      if (hasTrialAccess) {
        console.log(`âœ… Trial ativo: ${remainingSubmissions}/${FREE_TRIAL_DAILY_LIMIT} envios restantes hoje`);
        return {
          hasAccess: true,  // Tem acesso via trial
          plan: userPlan,
          features: features,
          message: `Trial: ${remainingSubmissions} envios restantes hoje`,
          userData: userData,
          hasTrial: true,
          dailyLimit: FREE_TRIAL_DAILY_LIMIT,
          remainingSubmissions: remainingSubmissions
        };
      } else {
        console.log("âŒ Limite diÃ¡rio atingido (15 envios)");
        return {
          hasAccess: false,
          plan: userPlan,
          features: features,
          message: `Limite diÃ¡rio atingido. FaÃ§a upgrade para BÃSICO ou VIP!`,
          userData: userData,
          hasTrial: true,
          dailyLimit: FREE_TRIAL_DAILY_LIMIT,
          remainingSubmissions: 0
        };
      }
    }

  } catch (error) {
    console.error("âŒ Erro ao verificar acesso:", error);
    return {
      hasAccess: false,
      plan: 'free',
      features: [],
      message: "Erro ao verificar acesso"
    };
  }
}

/**
 * Faz login com Google (abre popup)
 */
async function loginWithGoogle() {
  try {
    console.log("ðŸ” Iniciando login com Google...");

    const auth = window.firebaseVEO3.getAuth();
    const provider = new auth.GoogleAuthProvider();

    // Configurar provedor
    provider.addScope('profile');
    provider.addScope('email');

    console.log("ðŸ“± Chamando signInWithPopup...");
    const result = await auth.signInWithPopup(provider);
    console.log("âœ… Login bem-sucedido:", result.user.email);

    // Criar/atualizar usuÃ¡rio no Firestore
    await createOrUpdateUser(result.user);

    return {
      success: true,
      user: result.user
    };

  } catch (error) {
    console.error("âŒ Erro no login:", error);
    return {
      success: false,
      error: error.code || 'unknown',
      message: error.message || 'Erro ao fazer login'
    };
  }
}

/**
 * Cria ou atualiza usuÃ¡rio no Firestore
 */
async function createOrUpdateUser(user) {
  try {
    console.log("ðŸ“ Criando/atualizando usuÃ¡rio no Firestore...");

    const db = window.firebaseVEO3.getDb();
    const userRef = db.collection('users').doc(user.uid);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      // Criar novo usuÃ¡rio
      console.log("âœ¨ Criando novo usuÃ¡rio...");
      await userRef.set({
        email: user.email,
        displayName: user.displayName || '',
        photoURL: user.photoURL || '',
        createdAt: 'SERVER_TIMESTAMP',
        plan: 'free',
        isPro: false,
        features: ['tradutor-ai-limited'],
        hasUsedTrial: false
      });

      console.log("âœ… Novo usuÃ¡rio criado no Firestore");

      // Verificar ativaÃ§Ãµes pendentes (compras antes do login)
      // TODO: Implementar checkPendingActivations quando Cloud Functions estiver pronta
      // await checkPendingActivations(user.email);
    } else {
      // Atualizar informaÃ§Ãµes
      console.log("ðŸ”„ Atualizando informaÃ§Ãµes do usuÃ¡rio...");
      await userRef.update({
        lastLoginAt: 'SERVER_TIMESTAMP',
        displayName: user.displayName || '',
        photoURL: user.photoURL || ''
      });

      console.log("âœ… InformaÃ§Ãµes do usuÃ¡rio atualizadas");
    }

  } catch (error) {
    console.error("âŒ Erro ao criar/atualizar usuÃ¡rio:", error);
  }
}

/**
 * Verifica ativaÃ§Ãµes pendentes (compras feitas antes do login)
 */
async function checkPendingActivations(email) {
  try {
    console.log("ðŸ” Verificando ativaÃ§Ãµes pendentes...");

    const functions = window.firebaseVEO3.getFunctions();
    const checkPending = functions.httpsCallable('checkPendingActivations');

    const result = await checkPending();

    if (result.data && result.data.activated) {
      console.log("ðŸŽ‰ AtivaÃ§Ã£o pendente processada!");
      console.log("âœ… Plano ativado automaticamente");
      return true;
    }

    console.log("â„¹ï¸ Nenhuma ativaÃ§Ã£o pendente");
    return false;

  } catch (error) {
    console.warn("âš ï¸ Erro ao verificar ativaÃ§Ãµes pendentes:", error);
    // NÃ£o Ã© crÃ­tico, apenas continuar
    return false;
  }
}

/**
 * Faz logout
 */
async function logout() {
  try {
    console.log("ðŸ‘‹ Fazendo logout...");

    const auth = window.firebaseVEO3.getAuth();
    await auth.signOut();

    console.log("âœ… Logout realizado com sucesso");
    return { success: true };

  } catch (error) {
    console.error("âŒ Erro no logout:", error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Verifica uso diÃ¡rio do usuÃ¡rio (para trial gratuito)
 */
async function checkDailyUsage(uid, userData) {
  try {
    const today = new Date().toISOString().split('T')[0];  // YYYY-MM-DD
    const dailyUsage = userData.dailyUsage || { date: '', count: 0 };

    // Se Ã© um novo dia, resetar contador
    if (dailyUsage.date !== today) {
      console.log(`ðŸ”„ Novo dia detectado. Resetando contador de trial.`);
      return { date: today, count: 0 };
    }

    console.log(`ðŸ“Š Uso hoje (${today}): ${dailyUsage.count}/${FREE_TRIAL_DAILY_LIMIT}`);
    return dailyUsage;

  } catch (error) {
    console.error("âŒ Erro ao verificar uso diÃ¡rio:", error);
    return { date: '', count: 0 };
  }
}

/**
 * Incrementa contador de uso diÃ¡rio
 */
async function incrementDailyUsage(uid) {
  try {
    const today = new Date().toISOString().split('T')[0];
    const db = window.firebaseVEO3.getDb();
    const userRef = db.collection('users').doc(uid);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      console.warn("âš ï¸ UsuÃ¡rio nÃ£o existe para incrementar uso");
      return false;
    }

    const userData = userDoc.data();
    const dailyUsage = userData.dailyUsage || { date: '', count: 0 };

    // Se Ã© um novo dia, resetar contador
    if (dailyUsage.date !== today) {
      await userRef.update({
        dailyUsage: { date: today, count: 1 }
      });
      console.log(`âœ… Novo dia: contador resetado e incrementado (1/${FREE_TRIAL_DAILY_LIMIT})`);
    } else {
      // Incrementar contador do dia atual
      const newCount = (dailyUsage.count || 0) + 1;
      await userRef.update({
        dailyUsage: { date: today, count: newCount }
      });
      console.log(`âœ… Uso incrementado: ${newCount}/${FREE_TRIAL_DAILY_LIMIT} hoje`);
    }

    return true;

  } catch (error) {
    console.error("âŒ Erro ao incrementar uso diÃ¡rio:", error);
    return false;
  }
}

/**
 * ObtÃ©m usuÃ¡rio atual
 */
function getCurrentUser() {
  const auth = window.firebaseVEO3.getAuth();
  return auth ? auth.currentUser : null;
}

/**
 * Verifica se usuÃ¡rio estÃ¡ autenticado (sÃ­ncrono)
 */
function isAuthenticated() {
  const user = getCurrentUser();
  return user !== null;
}

// Exportar para uso global
window.authVEO3 = {
  init: initAuthSystem,
  login: loginWithGoogle,
  logout: logout,
  checkAccess: checkUserAccess,
  incrementUsage: incrementDailyUsage,
  getCurrentUser: getCurrentUser,
  isAuthenticated: isAuthenticated
};

console.log("âœ… Auth Manager: Pronto!");
