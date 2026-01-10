// update-handler.js - Background Service Worker
// Gerencia atualizações e fluxo de autenticação OAuth
// Por Nardoto - VEO3 Automator

console.log("📦 Update Handler: Carregando...");

// Detectar quando a extensão é instalada ou atualizada
chrome.runtime.onInstalled.addListener((details) => {
  console.log("🔔 Evento de instalação detectado:", details.reason);

  if (details.reason === 'update') {
    const previousVersion = details.previousVersion;
    const currentVersion = chrome.runtime.getManifest().version;

    console.log(`✅ Extensão atualizada de ${previousVersion} para ${currentVersion}`);
    console.log("ℹ️ Novidades da atualização estão visíveis no popup de login");

    // Não abrimos popup separado - as novidades estão integradas no login
  }
  else if (details.reason === 'install') {
    console.log("🎉 Primeira instalação! Abrindo site Nardoto...");
    chrome.tabs.create({ url: 'https://nardoto.com.br/ferramentas.html' });
  }
});

// ==========================================
// FLUXO DE AUTENTICAÇÃO OAUTH VIA NARDOTO LABS
// ==========================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("📨 Background: Mensagem recebida:", message.type);

  if (message.type === 'START_LOGIN') {
    handleLogin()
      .then(result => {
        console.log("✅ Background: Login concluído com sucesso");
        sendResponse({ success: true, result });
      })
      .catch(error => {
        console.error("❌ Background: Erro no login:", error);
        sendResponse({ success: false, error: error.message });
      });

    return true; // Mantém o canal aberto para resposta assíncrona
  }

  if (message.type === 'CHECK_AUTH') {
    checkAuthStatus()
      .then(result => {
        sendResponse({ success: true, result });
      })
      .catch(error => {
        sendResponse({ success: false, error: error.message });
      });

    return true;
  }
});

async function handleLogin() {
  try {
    console.log("🔐 Background: Iniciando fluxo OAuth...");

    // Obter URL de redirect da extensão
    const redirectUrl = chrome.identity.getRedirectURL();
    console.log("🔗 Background: Redirect URL:", redirectUrl);

    // Construir URL do Nardoto Labs com redirect URL
    const authUrl = `https://nardoto-labs.web.app/auth/extension-login.html?extension=VEO3%20Automator&redirect=${encodeURIComponent(redirectUrl)}`;
    console.log("🔗 Background: Auth URL:", authUrl);

    // Abrir fluxo OAuth via chrome.identity
    const responseUrl = await chrome.identity.launchWebAuthFlow({
      url: authUrl,
      interactive: true
    });

    console.log("✅ Background: Response URL recebido:", responseUrl);

    // Extrair dados de autenticação da URL de resposta
    const url = new URL(responseUrl);
    const token = url.searchParams.get('token');
    const uid = url.searchParams.get('uid');
    const email = url.searchParams.get('email');
    const displayName = url.searchParams.get('displayName');
    const photoURL = url.searchParams.get('photoURL');

    if (!token || !uid || !email) {
      throw new Error('Dados de autenticação incompletos na resposta');
    }

    // Salvar sessão no chrome.storage.local
    const sessionData = {
      uid,
      email,
      displayName: displayName || email,
      photoURL: photoURL || '',
      idToken: token,  // Firebase ID Token (obrigatório para Firestore)
      savedAt: Date.now()
    };

    await chrome.storage.local.set({ firebase_session: sessionData });
    console.log("💾 Background: Sessão salva com sucesso");

    return { user: sessionData };

  } catch (error) {
    console.error("❌ Background: Erro no fluxo OAuth:", error);
    throw error;
  }
}

async function checkAuthStatus() {
  try {
    const result = await chrome.storage.local.get('firebase_session');
    const session = result.firebase_session;

    if (!session) {
      return { authenticated: false };
    }

    // Verificar se sessão não expirou (1 hora, pois Firebase ID Token expira em 1h)
    const oneHour = 60 * 60 * 1000;
    if (Date.now() - session.savedAt > oneHour) {
      console.log("⚠️ Background: Token expirado (1 hora)");
      await chrome.storage.local.remove('firebase_session');
      return { authenticated: false };
    }

    return {
      authenticated: true,
      user: {
        uid: session.uid,
        email: session.email,
        displayName: session.displayName,
        photoURL: session.photoURL
      }
    };
  } catch (error) {
    console.error("❌ Background: Erro ao verificar autenticação:", error);
    return { authenticated: false };
  }
}

console.log("✅ Update Handler: Pronto!");
