// content.js - Versão Final com Modais de Doação e Instruções

// Função auxiliar para obter o tempo de pausa entre lotes
function getBatchPauseTime() {
    const saved = localStorage.getItem('veo3_batch_delay_seconds');
    return saved ? parseInt(saved, 10) : 60;
}

// Função para pular a espera entre lotes
function skipBatchWait() {
    if (batchPauseCountdownInterval) {
        clearInterval(batchPauseCountdownInterval);
        batchPauseCountdownInterval = null;

        // Disparar evento para destravar o loop de espera na automação
        document.dispatchEvent(new CustomEvent('veo3SkipBatchWait'));
        console.log('⏭️ Espera entre lotes pulada pelo usuário');
    }
}
function cleanTextFormatting(text) {
    if (!text) return '';

    return text
        // Remove APENAS os asteriscos (negrito, itálico markdown)
        .replace(/\*/g, '')
        // MANTÉM todos os outros caracteres especiais: _ ~ ` # @ ! $ % etc.
        // Remove apenas múltiplos espaços em branco (mantém quebras de linha)
        .replace(/[ \t]+/g, ' ')
        // Remove espaços no início e fim de cada linha (mantém quebras de linha)
        .split('\n').map(line => line.trim()).join('\n')
        // Remove linhas vazias duplicadas (mantém uma quebra de linha entre prompts)
        .replace(/\n\s*\n\s*\n/g, '\n\n')
        // Remove espaços no início e fim do texto completo
        .trim();
}

// Função para detectar e exibir quantidade de vídeos automaticamente
function detectAndShowVideos() {
    const textarea = document.getElementById('inputText');
    const videoDetection = document.getElementById('videoDetection');
    const detectedCount = document.getElementById('detectedCount');
    const detectedTime = document.getElementById('detectedTime');

    if (!textarea || !videoDetection) return;

    const text = textarea.value.trim();

    if (!text) {
        // Esconder se não tiver texto
        videoDetection.classList.add('hidden');
        return;
    }

    // Detectar vídeos usando a mesma lógica de parseVideoText
    const videos = parseVideoText(text);

    if (videos.length > 0) {
        // Calcular tempo estimado
        const timeEstimate = calculateEstimatedTime(videos.length);

        // Atualizar interface
        detectedCount.textContent = `${videos.length} vídeo${videos.length > 1 ? 's' : ''} detectado${videos.length > 1 ? 's' : ''}`;
        detectedTime.textContent = `Tempo estimado: ${timeEstimate.formatted}`;
        videoDetection.classList.remove('hidden');
    } else {
        videoDetection.classList.add('hidden');
    }
}

// Função para aplicar limpeza automática na textarea
function setupTextareaCleaning() {
    const textarea = document.getElementById('inputText');
    if (!textarea) return;

    // Limpa formatação quando cola texto
    textarea.addEventListener('paste', function (e) {
        // Pequeno delay para garantir que o texto foi colado
        setTimeout(() => {
            const currentText = textarea.value;
            const cleanedText = cleanTextFormatting(currentText);
            if (cleanedText !== currentText) {
                // Mostra no console o que foi removido (para debug)
                console.log('VEO3 Automator: Texto limpo automaticamente');
                console.log('Antes:', currentText);
                console.log('Depois:', cleanedText);

                textarea.value = cleanedText;
                // Dispara evento de input para notificar mudanças
                textarea.dispatchEvent(new Event('input', { bubbles: true }));
            }

            // Detectar vídeos automaticamente após colar
            detectAndShowVideos();
        }, 10);
    });

    // Detectar vídeos automaticamente ao digitar (sem limpeza de formatação)
    // A limpeza automática em tempo real foi removida para permitir edição normal
    textarea.addEventListener('input', function (e) {
        // Detectar vídeos automaticamente ao digitar (com debounce)
        clearTimeout(textarea.detectTimeout);
        textarea.detectTimeout = setTimeout(() => {
            detectAndShowVideos();
        }, 500); // Espera 500ms após parar de digitar
    });
}

console.log("VEO3 Automator: content.js injetado!");

// =======================================================
// 🔐 AUTENTICAÇÃO FIREBASE - Sistema Novo
// =======================================================

// Variável global para controlar o status de autenticação
let authStatus = {
    isAuthenticated: false,
    hasAccess: false,
    isChecking: true,
    user: null,
    plan: 'free',
    features: [],
    message: '',
    hasTrial: false,
    trialDaysRemaining: -1,
    trialExpiresAt: null
};

// Estado global salvo para acesso posterior
let globalAuthState = null;

// Verifica autenticação e SEMPRE inicializa a interface
(async function checkAuth() {
    console.log("🔐 Verificando autenticação Firebase...");

    try {
        // Aguardar sistema de auth inicializar
        const authResult = await window.authVEO3.init();

        authStatus = {
            isAuthenticated: authResult.isAuthenticated,
            hasAccess: authResult.hasAccess,
            isChecking: false,
            user: authResult.user || null,
            plan: authResult.plan || 'free',
            features: authResult.features || [],
            message: authResult.message,
            hasTrial: authResult.hasTrial || false,
            trialDaysRemaining: authResult.trialDaysRemaining || -1,
            trialExpiresAt: authResult.trialExpiresAt || null
        };

        // Salvar estado global
        globalAuthState = authResult;

        if (authResult.hasAccess) {
            if (authResult.hasTrial) {
                console.log(`✅ Trial gratuito ativo: ${authResult.trialDaysRemaining} dias restantes`);
            } else {
                console.log("✅ Usuário autenticado e com acesso ao VEO3 Automator!");
                console.log(`📋 Plano: ${authResult.plan.toUpperCase()}`);
            }
            console.log(`👤 Usuário: ${authResult.user?.email || 'Desconhecido'}`);
        } else if (authResult.isAuthenticated) {
            if (authResult.hasTrial && authResult.remainingSubmissions === 0) {
                console.log("❌ Limite diário atingido (15 envios)");
                console.log("💡 Faça upgrade para BÁSICO ou VIP para continuar!");
            } else {
                console.log("⚠️ Usuário autenticado mas sem plano ativo");
                console.log(`📋 Plano atual: ${authResult.plan.toUpperCase()}`);
                console.log("💡 Necessário Plano BÁSICO ou VIP para usar o VEO3 Automator");
            }
        } else {
            console.log("⚠️ Usuário não autenticado");
            console.log("💡 Faça login para usar o VEO3 Automator");
        }

    } catch (error) {
        console.error("❌ Erro ao verificar autenticação:", error);
        authStatus = {
            isAuthenticated: false,
            hasAccess: false,
            isChecking: false,
            user: null,
            plan: 'free',
            features: [],
            message: 'Erro ao verificar autenticação'
        };
    }

    // SEMPRE inicializa a extensão (com ou sem acesso)
    initializeExtension();
})();

function initializeExtension() {
    console.log("🚀 Iniciando VEO3 Automator...");

    // Inicializa a interface da extensão
    checkAndInitialize();

    // Configura observador de URL (para SPAs)
    setupUrlObserver();
}

function setupUrlObserver() {
    // Observador de mudanças de URL (para SPAs que não recarregam a página)
    const urlObserver = new MutationObserver(() => {
        checkAndInitialize();
    });

    // Observar mudanças no DOM que podem indicar navegação
    urlObserver.observe(document.body, {
        childList: true,
        subtree: true
    });

    // Também observar mudanças de histórico (pushState/replaceState)
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = function () {
        originalPushState.apply(this, arguments);
        checkAndInitialize();
    };

    history.replaceState = function () {
        originalReplaceState.apply(this, arguments);
        checkAndInitialize();
    };

    console.log("🔍 Observador de URL configurado");
}

// =======================================================

let songQueue = [];
let isAutomating = false;
let isPaused = false; // Estado de pausa
let currentAutoIndex = 0;
let timeUpdateInterval = null; // Intervalo para atualizar tempo decorrido/restante
let realtimeTimerInterval = null; // Timer em tempo real (1 segundo)
let automationStartTime = 0; // Timestamp do início da automação
let pausedElapsedTime = 0; // Tempo decorrido antes da pausa
let generatedVideos = new Set(); // Índices dos vídeos já gerados
let errorVideos = new Set(); // Índices dos vídeos com erro
let autoSaveInterval = null; // Intervalo para auto-save
let batchPauseCountdownInterval = null; // Intervalo para o countdown de pausa entre lotes

// Função auxiliar para obter o tempo de pausa entre lotes
function getBatchPauseTime() {
    const saved = localStorage.getItem('veo3_batch_delay_seconds');
    return saved ? parseInt(saved, 10) : 60;
}

// Função para pular a espera entre lotes
function skipBatchWait() {
    const miniSkipBtn = document.getElementById('miniSkipWaitBtn');
    if (miniSkipBtn) {
        miniSkipBtn.classList.add('hidden');
    }

    // Apenas define uma flag global que o loop de espera vai verificar
    window.isBatchWaitSkipped = true;
    console.log('⏭️ Espera entre lotes solicitada para pular...');
}

// --- PARTE 1: LÓGICA DA INTERFACE ---



// Função para verificar se estamos na página do VEO3/Flow
function isVEO3Page() {
    // Verificar se estamos na URL do Flow (VEO3) APENAS
    return window.location.href.includes('/tools/flow/');
}

function initializeUI() {
    // Verificar se estamos na página do VEO3/Flow ou Whisk - se não estiver, não inicializar
    if (!isVEO3Page()) {
        console.log("🎯 VEO3 Automator: Não é página do VEO3/Flow/Whisk, não será inicializado aqui");
        return;
    }

    // Se já foi inicializado, não fazer nada
    if (isInitialized) {
        console.log("🎯 VEO3 Automator: Já inicializado, pulando...");
        return;
    }

    console.log("🎯 VEO3 Automator: Inicializando...");
    isInitialized = true;

    // SIDEBAR FIXA - Nao precisa mais de botao toggle
    const sidebarContainer = document.createElement('div');
    sidebarContainer.id = 'veo3-automator-sidebar';
    sidebarContainer.classList.add('open'); // Sempre aberta
    document.body.appendChild(sidebarContainer);

    // Sempre adicionar classe ao body para empurrar conteudo
    document.body.classList.add('veo3-automator-sidebar-open');

    fetch(chrome.runtime.getURL('src/interface/sidebar.html'))
        .then(response => response.text())
        .then(html => {
            sidebarContainer.innerHTML = html;
            console.log("VEO3 Automator: Sidebar FIXA injetada.");
            attachSidebarListeners();
            loadSavedState();
            loadSavedDelay();
            updateLicenseStatusIndicator(); // Atualizar indicador de licença

            // Ativar sistema de persistência
            setupReloadProtection();
            setupBackgroundSupport();
            startAutoSave();
            console.log("💾 Sistema de persistência ativado!");

            // Inicializar módulos de download (integrado do VEO3 Downloader)
            initDownloadSection();
        }).catch(error => console.error("VEO3 Automator: Erro ao carregar sidebar.html:", error));
}

function toggleSidebar() {
    const sidebar = document.getElementById('veo3-automator-sidebar');
    if (!sidebar) return;
    sidebar.classList.contains('open') ? closeSidebar() : openSidebar();
}

function openSidebar() {
    const sidebar = document.getElementById('veo3-automator-sidebar');
    if (!sidebar) return;
    sidebar.classList.add('open');
    document.body.classList.add('veo3-automator-sidebar-open');
    try {
        if (chrome.runtime && chrome.runtime.id) {
            chrome.storage.local.set({ sidebarOpen: true });
        }
    } catch (error) {
        console.warn('VEO3 Automator: Erro ao salvar estado da sidebar:', error.message);
    }
}

function closeSidebar() {
    const sidebar = document.getElementById('veo3-automator-sidebar');
    if (!sidebar) return;
    sidebar.classList.remove('open');
    document.body.classList.remove('veo3-automator-sidebar-open');
    try {
        if (chrome.runtime && chrome.runtime.id) {
            chrome.storage.local.set({ sidebarOpen: false });
        }
    } catch (error) {
        console.warn('VEO3 Automator: Erro ao salvar estado da sidebar:', error.message);
    }
}

// Variável para rastrear se já inicializamos
let isInitialized = false;
let currentUrl = window.location.href;

// Função para limpar UI existente antes de reinicializar
function cleanupUI() {
    const existingToggle = document.getElementById('suno-automator-toggle');
    const existingSidebar = document.getElementById('veo3-automator-sidebar');

    if (existingToggle) existingToggle.remove();
    if (existingSidebar) existingSidebar.remove();

    document.body.classList.remove('veo3-automator-sidebar-open');
    isInitialized = false;
}

// Função para verificar e reinicializar se necessário
function checkAndInitialize() {
    const newUrl = window.location.href;

    // Se mudou de URL
    if (newUrl !== currentUrl) {
        console.log("🔄 VEO3 Automator: URL mudou de", currentUrl, "para", newUrl);
        currentUrl = newUrl;

        // Se saiu de uma página válida para outra, limpar e reinicializar
        if (isVEO3Page()) {
            cleanupUI();
            initializeUI();
        } else if (isInitialized) {
            // Se saiu de uma página válida, apenas limpar
            cleanupUI();
        }
    } else if (isVEO3Page() && !isInitialized) {
        // Se está na página certa mas não inicializou ainda
        initializeUI();
    }
}

// =======================================================
// OBSERVADOR DE URL - MOVIDO PARA DENTRO DE initializeExtension()
// Não remover este comentário - o código agora está em setupUrlObserver()
// =======================================================

// --- PARTE 2: LÓGICA DO CÉREBRO DA SIDEBAR ---

function attachSidebarListeners() {
    const processBtn = document.getElementById('processBtn');
    const songCardList = document.getElementById('song-card-list');
    const autoInsertBtn = document.getElementById('autoInsertBtn');
    const stopAutoBtn = document.getElementById('stopAutoBtn');
    const delayInput = document.getElementById('delayInput');
    // Corrige o seletor: o HTML usa id="clearTextBtn"
    const clearTextBtn = document.getElementById('clearTextBtn');
    const inputText = document.getElementById('inputText');
    // Seletor para o botão de instruções
    const openInstructionsBtn = document.getElementById('openInstructionsModalBtn');

    if (processBtn) processBtn.addEventListener('click', processAndRenderCards);
    if (songCardList) songCardList.addEventListener('click', handleCardButtonClick);
    if (autoInsertBtn) autoInsertBtn.addEventListener('click', startAutomation);
    if (stopAutoBtn) stopAutoBtn.addEventListener('click', () => {
        isAutomating = false;
        // IMPORTANTE: Também parar scene extension se estiver rodando
        if (typeof window.stopSceneExtension === 'function') {
            window.stopSceneExtension();
        }
        stopAutomation();
        updateStatus('⏹️ Automação cancelada pelo usuário.', true);
    });
    if (delayInput) delayInput.addEventListener('change', saveDelay);
    // Reseta toda a interface ao clicar em "Limpar"
    if (clearTextBtn) clearTextBtn.addEventListener('click', clearAllUI);
    // Removido auto-select no focus para permitir digitação normal com Enter

    // Listener para o botão de instruções
    if (openInstructionsBtn) openInstructionsBtn.addEventListener('click', openInstructionsModal);

    // Configura limpeza automática da textarea
    setupTextareaCleaning();

    // Configurar funcionalidade de localizar e substituir usando módulo compartilhado
    setupFindReplaceListeners();

    // Configurar botões de minimizar/maximizar sidebar
    setupMinimizeButtons();

    // Configurar overlay de bloqueio baseado no status de autenticação
    setupRestrictedOverlay();
}

// ===== CONTROLE DO OVERLAY DE BLOQUEIO =====
function setupRestrictedOverlay() {
    const restrictedOverlay = document.getElementById('restricted-overlay');
    const restrictedLoginBtn = document.getElementById('restricted-login-btn');

    if (!restrictedOverlay) {
        console.warn("⚠️ Overlay de bloqueio não encontrado");
        return;
    }

    // Controlar visibilidade baseado no acesso
    if (authStatus.hasAccess) {
        restrictedOverlay.classList.add('hidden');
        console.log('✅ Overlay de bloqueio removido - usuário tem acesso');
    } else {
        restrictedOverlay.classList.remove('hidden');
        console.log('🔒 Overlay de bloqueio exibido - usuário sem acesso');
    }

    // Listener para botão de login no overlay
    if (restrictedLoginBtn) {
        restrictedLoginBtn.addEventListener('click', async () => {
            console.log('🔐 Botão de login do overlay clicado');
            restrictedLoginBtn.disabled = true;
            const originalHTML = restrictedLoginBtn.innerHTML;
            restrictedLoginBtn.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 18 18">
                    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"></path>
                    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"></path>
                    <path fill="#FBBC05" d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z"></path>
                    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"></path>
                </svg>
                Aguarde...
            `;

            try {
                // Iniciar login via background script (OAuth via chrome.identity)
                console.log('🔐 Enviando START_LOGIN para background...');
                const response = await chrome.runtime.sendMessage({ type: 'START_LOGIN' });

                if (response && response.success) {
                    console.log('✅ Login via background bem-sucedido');

                    // Reinicializar autenticação para verificar acesso
                    const authResult = await window.authVEO3.init();

                    if (authResult && authResult.hasAccess) {
                        // Atualizar status global
                        authStatus.isAuthenticated = true;
                        authStatus.hasAccess = true;
                        authStatus.user = authResult.user;
                        authStatus.plan = authResult.plan;

                        // Esconder overlay
                        restrictedOverlay.classList.add('hidden');
                        console.log('✅ Login realizado com sucesso - overlay removido');

                        // Atualizar UI de licença
                        updateLicenseStatusIndicator();
                    } else {
                        // Logado mas sem acesso
                        alert('Você não possui um plano ativo. Adquira um plano para usar a extensão.');
                        restrictedLoginBtn.disabled = false;
                        restrictedLoginBtn.innerHTML = originalHTML;
                    }
                } else {
                    throw new Error(response?.error || 'Login cancelado ou falhou');
                }
            } catch (error) {
                console.error('❌ Erro no login:', error);
                restrictedLoginBtn.disabled = false;
                restrictedLoginBtn.innerHTML = originalHTML;
            }
        });
        console.log("✅ Listener do botão de login do overlay configurado");
    }
}

// ===== NOVAS FUNÇÕES PARA OS MODAIS ADICIONADAS AQUI =====
function openInstructionsModal() {
    if (document.getElementById('veo3-automator-modal-bg')) return;
    const modalHTML = `
        <div id="veo3-automator-modal-bg">
            <div class="veo3-automator-modal">
                <h2>📖 Como Usar o VEO3 Automator v3.3</h2>

                <p style="text-align: left; font-size: 0.95rem; margin-bottom: 15px;">
                    <strong>🎬 Passo a Passo:</strong>
                </p>

                <p style="text-align: left; font-size: 0.9rem; margin-bottom: 12px;">
                    <strong>1. Cole seus prompts</strong><br>
                    • Não há formato específico necessário<br>
                    • Basta separar cada prompt com uma linha vazia ou espaço<br>
                    • Exemplo:<br>
                    <code style="display: block; padding: 8px; background: #f5f5f5; border-radius: 4px; margin-top: 5px;">
                    Prompt do primeiro vídeo aqui...<br><br>
                    Prompt do segundo vídeo aqui...<br><br>
                    Prompt do terceiro vídeo aqui...
                    </code>
                </p>

                <p style="text-align: left; font-size: 0.9rem; margin-bottom: 12px;">
                    <strong>2. Processar prompts</strong><br>
                    • Clique em "Processar Prompts"<br>
                    • A extensão organiza automaticamente em cards
                </p>

                <p style="text-align: left; font-size: 0.9rem; margin-bottom: 12px;">
                    <strong>3. 🖼️ Modo Imagem (Frame-to-Video)</strong><br>
                    • Ative o toggle "Modo Imagem" se quiser usar imagens<br>
                    • Arraste imagens para os cards ou clique para selecionar<br>
                    • Suporta: JPG, PNG, GIF, WebP até 10MB
                </p>

                <p style="text-align: left; font-size: 0.9rem; margin-bottom: 15px;">
                    <strong>4. Gerar vídeos</strong><br>
                    • Individual: Clique em "Gerar" em cada card<br>
                    • Automático: Clique em "Gerar Todos" (processa em lote)
                </p>

                <p style="text-align: left; font-size: 0.85rem; color: #666; border-top: 1px solid #e0e0e0; padding-top: 12px;">
                    <strong>✨ Recursos v3.3:</strong><br>
                    • Botão minimizar para ocultar/mostrar extensão<br>
                    • Remove apenas asteriscos (*) dos prompts<br>
                    • Sistema de licenciamento aprimorado<br>
                    • Detecção automática de vídeos<br>
                    • Estimativa de tempo de geração<br>
                    • Localizar e substituir em prompts<br>
                    • Automação inteligente com delays configuráveis
                </p>

                <button class="modal-close-btn" id="modal-close">Entendido</button>
            </div>
        </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    document.getElementById('modal-close').addEventListener('click', () => document.getElementById('veo3-automator-modal-bg').remove());
}

// Função openDonationModal removida - não é mais necessária
// =======================================================

// ===== MINI PAINEL FLUTUANTE DE PROGRESSO =====
function createMiniProgressPanel() {
    // Remover painel existente se houver
    const existingPanel = document.getElementById('veo3-mini-progress-panel');
    if (existingPanel) existingPanel.remove();

    // Criar mini painel flutuante
    const miniPanel = document.createElement('div');
    miniPanel.id = 'veo3-mini-progress-panel';
    miniPanel.className = 'veo3-mini-panel';
    miniPanel.innerHTML = `
        <div class="mini-panel-header" id="miniPanelHeader">
            <span class="mini-panel-title">🎬 VEO3 Automator</span>
            <button class="mini-panel-expand" id="expandPanelBtn" title="Expandir sidebar">▶</button>
        </div>
        <div class="mini-panel-body">
            <div class="mini-progress-item">
                <span class="mini-label">Processando:</span>
                <span class="mini-value" id="miniCurrentPrompt">-</span>
            </div>
            <div class="mini-progress-stats">
                <div class="mini-stat">
                    <span class="mini-stat-label">Progresso:</span>
                    <span class="mini-stat-value" id="miniProgress">0 de 0</span>
                </div>
                <div class="mini-stat">
                    <span class="mini-stat-label">Lote:</span>
                    <span class="mini-stat-value" id="miniBatch">0 de 0</span>
                </div>
            </div>
            <div class="mini-time-stats">
                <div class="mini-time-item">
                    <span class="mini-time-label">⏱️ Tempo decorrido:</span>
                    <span class="mini-time-value" id="miniElapsedTime">0s</span>
                </div>
                <div class="mini-time-item">
                    <span class="mini-time-label">⏳ Tempo restante:</span>
                    <span class="mini-time-value" id="miniRemainingTime">-</span>
                    <button class="mini-control-btn skip-btn hidden" id="miniSkipWaitBtn" title="Pular espera">
                    <span class="btn-icon">⏭️</span>
                </button>
            </div>
            </div>
            <div class="mini-pause-countdown hidden" id="miniPauseCountdown">
                <span class="pause-icon">⏳</span>
                <span class="pause-text">Pausa entre lotes</span>
                <span class="pause-timer" id="miniPauseTimer">60s</span>
            </div>
            <div class="mini-status-indicator" id="miniStatusIndicator">
                <span class="status-dot running"></span>
                <span class="status-text">Em execução</span>
            </div>
            <div class="mini-control-buttons" id="miniControlButtons">
                <button class="mini-control-btn pause-btn" id="miniPauseBtn" title="Pausar automação">
                    <span class="btn-icon">⏸</span>
                </button>
                <button class="mini-control-btn continue-btn hidden" id="miniContinueBtn" title="Continuar automação">
                    <span class="btn-icon">▶</span>
                </button>
                <button class="mini-control-btn stop-btn" id="miniStopBtn" title="Parar automação">
                    <span class="btn-icon">⏹</span>
                </button>
                <button class="mini-control-btn skip-btn hidden" id="miniSkipWaitBtn" title="Pular espera">
                    <span class="btn-icon">⏭️</span>
                </button>
            </div>
            <div class="mini-completion-msg hidden" id="miniCompletionMsg">
                <span class="completion-icon">🎉</span>
                <span class="completion-text">Concluído!</span>
            </div>
        </div>
    `;

    // Estilos inline (garantir que funcione) - CENTRALIZADO NA PÁGINA
    miniPanel.style.cssText = `
        position: fixed !important;
        top: 50% !important;
        left: 50% !important;
        transform: translate(-50%, -50%) !important;
        width: 300px !important;
        background: linear-gradient(135deg, #1a1a1a 0%, #000000 100%) !important;
        border: 2px solid #404040 !important;
        border-radius: 12px !important;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.8), 0 0 20px rgba(255, 255, 255, 0.1) !important;
        z-index: 999999 !important;
        color: #ffffff !important;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
        backdrop-filter: blur(10px) !important;
        display: flex !important;
        flex-direction: column !important;
        overflow: hidden !important;
        transition: all 0.3s ease !important;
    `;

    // Inserir no body
    document.body.appendChild(miniPanel);

    // Adicionar estilos aos elementos internos
    const header = miniPanel.querySelector('.mini-panel-header');
    header.style.cssText = `
        background: rgba(255, 255, 255, 0.05) !important;
        padding: 12px 16px !important;
        display: flex !important;
        justify-content: space-between !important;
        align-items: center !important;
        cursor: grab !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1) !important;
        user-select: none !important;
    `;

    const body = miniPanel.querySelector('.mini-panel-body');
    body.style.cssText = `
        padding: 16px !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 12px !important;
    `;

    const title = miniPanel.querySelector('.mini-panel-title');
    title.style.cssText = `
        font-size: 14px !important;
        font-weight: 700 !important;
        color: #ffffff !important;
    `;

    const expandBtn = miniPanel.querySelector('.mini-panel-expand');
    expandBtn.style.cssText = `
        background: rgba(255, 255, 255, 0.1) !important;
        border: 1px solid rgba(255, 255, 255, 0.2) !important;
        color: #ffffff !important;
        padding: 6px 12px !important;
        border-radius: 6px !important;
        cursor: pointer !important;
        font-size: 14px !important;
        transition: all 0.2s ease !important;
    `;

    // Tornar painel arrastável pelo header
    let isDragging = false;
    let currentX;
    let currentY;
    let initialX;
    let initialY;
    let xOffset = 0;
    let yOffset = 0;

    header.addEventListener('mousedown', (e) => {
        // Não arrastar se clicar no botão expandir
        if (e.target.closest('.mini-panel-expand')) return;

        isDragging = true;

        // Obter posição atual do painel
        const rect = miniPanel.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        // Calcular offset baseado na posição centralizada
        xOffset = rect.left - (viewportWidth / 2) + (rect.width / 2);
        yOffset = rect.top - (viewportHeight / 2) + (rect.height / 2);

        initialX = e.clientX - xOffset;
        initialY = e.clientY - yOffset;

        header.style.cursor = 'grabbing !important';
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;

        e.preventDefault();

        currentX = e.clientX - initialX;
        currentY = e.clientY - initialY;

        xOffset = currentX;
        yOffset = currentY;

        // Calcular nova posição mantendo o transform translate
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const newLeft = 50 + (xOffset / viewportWidth) * 100;
        const newTop = 50 + (yOffset / viewportHeight) * 100;

        miniPanel.style.left = `${newLeft}%`;
        miniPanel.style.top = `${newTop}%`;
    });

    document.addEventListener('mouseup', () => {
        if (isDragging) {
            isDragging = false;
            header.style.cursor = 'grab !important';
        }
    });

    // Indicador visual de que pode arrastar
    header.addEventListener('mouseenter', () => {
        if (!isDragging) {
            header.style.background = 'rgba(255, 255, 255, 0.08) !important';
        }
    });
    header.addEventListener('mouseleave', () => {
        if (!isDragging) {
            header.style.background = 'rgba(255, 255, 255, 0.05) !important';
        }
    });

    // Botão pular espera
    const skipBtn = miniPanel.querySelector('#miniSkipWaitBtn');
    if (skipBtn) {
        skipBtn.addEventListener('click', skipBatchWait);
    }

    // Botão expandir
    expandBtn.addEventListener('click', () => {
        reopenSidebarFromAutomation();
        miniPanel.remove();
    });

    // Hover no botão expandir
    expandBtn.addEventListener('mouseenter', () => {
        expandBtn.style.background = 'rgba(255, 255, 255, 0.2) !important';
        expandBtn.style.borderColor = 'rgba(255, 255, 255, 0.4) !important';
    });
    expandBtn.addEventListener('mouseleave', () => {
        expandBtn.style.background = 'rgba(255, 255, 255, 0.1) !important';
        expandBtn.style.borderColor = 'rgba(255, 255, 255, 0.2) !important';
    });

    // Estilos do indicador de status
    const statusIndicator = miniPanel.querySelector('.mini-status-indicator');
    statusIndicator.style.cssText = `
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 8px !important;
        padding: 8px 12px !important;
        background: rgba(255, 255, 255, 0.05) !important;
        border-radius: 8px !important;
        margin-bottom: 8px !important;
    `;

    const statusDot = statusIndicator.querySelector('.status-dot');
    statusDot.style.cssText = `
        width: 8px !important;
        height: 8px !important;
        border-radius: 50% !important;
        animation: pulse 2s ease-in-out infinite !important;
    `;

    const statusText = statusIndicator.querySelector('.status-text');
    statusText.style.cssText = `
        font-size: 12px !important;
        font-weight: 600 !important;
        color: #ffffff !important;
    `;

    // Adicionar animação de pulso
    const style = document.createElement('style');
    style.textContent = `
        @keyframes pulse {
            0%, 100% {
                opacity: 1;
                transform: scale(1);
            }
            50% {
                opacity: 0.5;
                transform: scale(1.2);
            }
        }
        .status-dot.running {
            background: #4CAF50 !important;
            box-shadow: 0 0 10px rgba(76, 175, 80, 0.8) !important;
        }
        .status-dot.paused {
            background: #FFA500 !important;
            box-shadow: 0 0 10px rgba(255, 165, 0, 0.8) !important;
            animation: none !important;
        }
    `;
    document.head.appendChild(style);

    // Estilos dos botões de controle - DESIGN LIMPO E MODERNO
    const controlButtonsContainer = miniPanel.querySelector('.mini-control-buttons');
    controlButtonsContainer.style.cssText = `
        display: flex !important;
        gap: 6px !important;
        justify-content: center !important;
    `;

    const pauseBtn = document.getElementById('miniPauseBtn');
    const continueBtn = document.getElementById('miniContinueBtn');
    const stopBtn = document.getElementById('miniStopBtn');

    // Estilo base para todos os botões - CIRCULAR E MINIMALISTA
    const baseButtonStyle = `
        width: 44px !important;
        height: 44px !important;
        border-radius: 12px !important;
        border: 2px solid !important;
        cursor: pointer !important;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        position: relative !important;
        overflow: hidden !important;
    `;

    const iconStyle = `
        font-size: 18px !important;
        position: relative !important;
        z-index: 1 !important;
    `;

    // Botão Pausar - Estilo elegante laranja
    pauseBtn.style.cssText = baseButtonStyle + `
        background: linear-gradient(135deg, rgba(255, 165, 0, 0.15) 0%, rgba(255, 165, 0, 0.05) 100%) !important;
        border-color: rgba(255, 165, 0, 0.4) !important;
        color: #FFA500 !important;
    `;
    pauseBtn.querySelector('.btn-icon').style.cssText = iconStyle;

    // Botão Continuar - Estilo elegante verde
    continueBtn.style.cssText = baseButtonStyle + `
        background: linear-gradient(135deg, rgba(76, 175, 80, 0.15) 0%, rgba(76, 175, 80, 0.05) 100%) !important;
        border-color: rgba(76, 175, 80, 0.4) !important;
        color: #4CAF50 !important;
    `;
    continueBtn.querySelector('.btn-icon').style.cssText = iconStyle;

    // Botão Parar - Estilo elegante vermelho
    stopBtn.style.cssText = baseButtonStyle + `
        background: linear-gradient(135deg, rgba(244, 67, 54, 0.15) 0%, rgba(244, 67, 54, 0.05) 100%) !important;
        border-color: rgba(244, 67, 54, 0.4) !important;
        color: #f44336 !important;
    `;
    stopBtn.querySelector('.btn-icon').style.cssText = iconStyle;

    // Event listeners dos botões com atualização de status
    pauseBtn.addEventListener('click', () => {
        pauseAutomation();
        pauseBtn.classList.add('hidden');
        continueBtn.classList.remove('hidden');

        // Atualizar indicador de status
        statusDot.classList.remove('running');
        statusDot.classList.add('paused');
        statusText.textContent = 'Pausado';
    });

    continueBtn.addEventListener('click', () => {
        resumeAutomation();
        continueBtn.classList.add('hidden');
        pauseBtn.classList.remove('hidden');

        // Atualizar indicador de status
        statusDot.classList.remove('paused');
        statusDot.classList.add('running');
        statusText.textContent = 'Em execução';
    });

    stopBtn.addEventListener('click', () => {
        if (confirm('⚠️ Tem certeza que deseja parar a automação?')) {
            // IMPORTANTE: Também parar scene extension se estiver rodando
            if (typeof window.stopSceneExtension === 'function') {
                window.stopSceneExtension();
            }
            stopAutomation();
            miniPanel.remove();
            reopenSidebarFromAutomation();
        }
    });

    // Hover effects modernos - brilho e escala
    pauseBtn.addEventListener('mouseenter', () => {
        pauseBtn.style.transform = 'scale(1.08) !important';
        pauseBtn.style.borderColor = 'rgba(255, 165, 0, 0.8) !important';
        pauseBtn.style.boxShadow = '0 4px 12px rgba(255, 165, 0, 0.3) !important';
    });
    pauseBtn.addEventListener('mouseleave', () => {
        pauseBtn.style.transform = 'scale(1) !important';
        pauseBtn.style.borderColor = 'rgba(255, 165, 0, 0.4) !important';
        pauseBtn.style.boxShadow = 'none !important';
    });

    continueBtn.addEventListener('mouseenter', () => {
        continueBtn.style.transform = 'scale(1.08) !important';
        continueBtn.style.borderColor = 'rgba(76, 175, 80, 0.8) !important';
        continueBtn.style.boxShadow = '0 4px 12px rgba(76, 175, 80, 0.3) !important';
    });
    continueBtn.addEventListener('mouseleave', () => {
        continueBtn.style.transform = 'scale(1) !important';
        continueBtn.style.borderColor = 'rgba(76, 175, 80, 0.4) !important';
        continueBtn.style.boxShadow = 'none !important';
    });

    stopBtn.addEventListener('mouseenter', () => {
        stopBtn.style.transform = 'scale(1.08) !important';
        stopBtn.style.borderColor = 'rgba(244, 67, 54, 0.8) !important';
        stopBtn.style.boxShadow = '0 4px 12px rgba(244, 67, 54, 0.3) !important';
    });
    stopBtn.addEventListener('mouseleave', () => {
        stopBtn.style.transform = 'scale(1) !important';
        stopBtn.style.borderColor = 'rgba(244, 67, 54, 0.4) !important';
        stopBtn.style.boxShadow = 'none !important';
    });

    console.log('✅ Mini painel de progresso criado!');
}

// Função para atualizar mini painel com progresso em tempo real
function updateMiniProgressPanel(data) {
    const miniCurrentPrompt = document.getElementById('miniCurrentPrompt');
    const miniProgress = document.getElementById('miniProgress');
    const miniBatch = document.getElementById('miniBatch');
    const miniElapsedTime = document.getElementById('miniElapsedTime');
    const miniRemainingTime = document.getElementById('miniRemainingTime');
    const miniPauseCountdown = document.getElementById('miniPauseCountdown');
    const miniPauseTimer = document.getElementById('miniPauseTimer');
    const miniCompletionMsg = document.getElementById('miniCompletionMsg');

    if (!miniCurrentPrompt) return; // Painel não existe

    if (data.currentPrompt) {
        const truncated = data.currentPrompt.length > 40
            ? data.currentPrompt.substring(0, 40) + '...'
            : data.currentPrompt;
        miniCurrentPrompt.textContent = truncated;
        miniCurrentPrompt.title = data.currentPrompt; // Tooltip com texto completo
    }

    if (data.progress !== undefined && data.total !== undefined) {
        miniProgress.textContent = `${data.progress} de ${data.total}`;
    }

    if (data.currentBatch !== undefined && data.totalBatches !== undefined) {
        miniBatch.textContent = `${data.currentBatch} de ${data.totalBatches}`;
    }

    if (data.elapsedTime !== undefined) {
        miniElapsedTime.textContent = data.elapsedTime;
    }

    if (data.remainingTime !== undefined) {
        miniRemainingTime.textContent = data.remainingTime;
    }

    if (data.isPausing && data.pauseSeconds !== undefined) {
        if (miniPauseCountdown) miniPauseCountdown.classList.remove('hidden');
        if (miniPauseTimer) miniPauseTimer.textContent = `${data.pauseSeconds}s`;
    } else {
        if (miniPauseCountdown) miniPauseCountdown.classList.add('hidden');
    }

    if (data.isCompleted) {
        if (miniCompletionMsg) miniCompletionMsg.classList.remove('hidden');
        setTimeout(() => {
            const panel = document.getElementById('veo3-mini-progress-panel');
            if (panel) {
                panel.style.transition = 'opacity 0.5s ease';
                panel.style.opacity = '0';
                setTimeout(() => panel.remove(), 500);
            }
            reopenSidebarFromAutomation();
        }, 3000); // Remove após 3 segundos
    }
}

// Função para minimizar sidebar durante automação
function minimizeSidebarForAutomation() {
    const sidebar = document.getElementById('veo3-automator-sidebar');
    const reopenBtn = document.getElementById('veo3-reopen-btn');

    if (!sidebar) return;

    sidebar.classList.remove('open');
    sidebar.classList.add('minimized');
    document.body.classList.remove('veo3-automator-sidebar-open');
    document.body.classList.add('veo3-automator-sidebar-minimized');

    // Esconder botão de reabrir (mini painel tem seu próprio botão)
    if (reopenBtn) {
        reopenBtn.style.display = 'none';
    }

    console.log('📦 Sidebar auto-minimizada para automação');
}

// Função para reabrir sidebar após automação
function reopenSidebarFromAutomation() {
    const sidebar = document.getElementById('veo3-automator-sidebar');
    const reopenBtn = document.getElementById('veo3-reopen-btn');

    if (!sidebar) return;

    sidebar.classList.remove('minimized');
    sidebar.classList.add('open');
    document.body.classList.add('veo3-automator-sidebar-open');
    document.body.classList.remove('veo3-automator-sidebar-minimized');

    console.log('📂 Sidebar reaberta após automação');
}

// Função para tornar elemento draggable
function makeDraggable(element, handle) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;

    handle.onmousedown = dragMouseDown;

    function dragMouseDown(e) {
        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
        handle.style.cursor = 'grabbing';
    }

    function elementDrag(e) {
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        element.style.top = (element.offsetTop - pos2) + "px";
        element.style.right = "auto";
        element.style.left = (element.offsetLeft - pos1) + "px";
    }

    function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
        handle.style.cursor = 'grab';
    }
}
// =======================================================

// ===== FUNÇÃO PARA MINIMIZAR/MAXIMIZAR SIDEBAR =====
function setupMinimizeButtons() {
    const minimizeBtn = document.getElementById('minimizeSidebarBtn');
    const sidebar = document.getElementById('veo3-automator-sidebar');

    if (!minimizeBtn || !sidebar) {
        console.warn('⚠️ Botão de minimizar não encontrado');
        return;
    }

    // Criar botão flutuante FORA da sidebar (no body da página)
    let reopenBtn = document.getElementById('veo3-reopen-btn');

    if (!reopenBtn) {
        reopenBtn = document.createElement('button');
        reopenBtn.id = 'veo3-reopen-btn';
        reopenBtn.className = 'veo3-reopen-sidebar-btn hidden';
        reopenBtn.title = 'Clique para abrir VEO3 Automator';
        reopenBtn.innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; gap: 4px; pointer-events: none;">
                <span style="font-size: 24px; font-weight: bold;">▶</span>
                <span style="font-size: 10px; font-weight: 600; text-align: center; line-height: 1.2;">VEO3<br>Automator</span>
            </div>
        `;
        reopenBtn.style.cssText = `
            position: fixed !important;
            top: 50% !important;
            right: 16px !important;
            transform: translateY(-50%) !important;
            background: linear-gradient(135deg, #1a1a1a 0%, #000000 100%) !important;
            color: #ffffff !important;
            border: 2px solid #404040 !important;
            border-radius: 12px !important;
            width: 70px !important;
            height: 100px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            cursor: pointer !important;
            z-index: 999998 !important;
            box-shadow: -6px 0 30px rgba(0, 0, 0, 0.7), 0 0 15px rgba(255, 255, 255, 0.1) !important;
            transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
            padding: 8px !important;
            backdrop-filter: blur(10px) !important;
        `;

        // Adicionar hover via JavaScript - MAIS EVIDENTE
        reopenBtn.addEventListener('mouseenter', () => {
            reopenBtn.style.background = 'linear-gradient(135deg, #2a2a2a 0%, #1a1a1a 100%) !important';
            reopenBtn.style.borderColor = '#b3b3b3 !important';
            reopenBtn.style.transform = 'translateY(-50%) scale(1.1) !important';
            reopenBtn.style.boxShadow = '-8px 0 40px rgba(255, 255, 255, 0.2), 0 0 25px rgba(255, 255, 255, 0.15) !important';
        });

        reopenBtn.addEventListener('mouseleave', () => {
            reopenBtn.style.background = 'linear-gradient(135deg, #1a1a1a 0%, #000000 100%) !important';
            reopenBtn.style.borderColor = '#404040 !important';
            reopenBtn.style.transform = 'translateY(-50%) !important';
            reopenBtn.style.boxShadow = '-6px 0 30px rgba(0, 0, 0, 0.7), 0 0 15px rgba(255, 255, 255, 0.1) !important';
        });

        // Inserir no body da página (não dentro da sidebar!)
        document.body.appendChild(reopenBtn);
        console.log('✅ Botão flutuante criado no body da página');
    }

    // Função para minimizar sidebar
    const minimizeSidebar = () => {
        // Remover classe 'open' que pode estar conflitando
        sidebar.classList.remove('open');
        sidebar.classList.add('minimized');
        document.body.classList.remove('veo3-automator-sidebar-open');
        document.body.classList.add('veo3-automator-sidebar-minimized');

        // 🎯 Se automação está rodando, mostrar mini painel ao invés do botão flutuante
        if (isAutomating) {
            reopenBtn.style.display = 'none';
            // Verificar se mini painel existe, se não, criar
            if (!document.getElementById('veo3-mini-progress-panel')) {
                createMiniProgressPanel();
            }
            console.log('📦 Sidebar minimizada durante automação - mostrando mini painel');
        } else {
            reopenBtn.classList.remove('hidden');
            reopenBtn.style.display = 'flex';
            console.log('📦 Sidebar minimizada - mostrando botão flutuante');
        }

        console.log('📋 Classes da sidebar:', sidebar.className);
        console.log('📋 Estilo computed da sidebar:', window.getComputedStyle(sidebar).transform);

        // Salvar estado no storage
        try {
            if (chrome.runtime && chrome.runtime.id) {
                chrome.storage.local.set({ sidebarMinimized: true });
            }
        } catch (error) {
            console.warn('VEO3 Automator: Erro ao salvar estado minimizado:', error.message);
        }
    };

    // Função para reabrir sidebar
    const reopenSidebar = () => {
        sidebar.classList.remove('minimized');
        sidebar.classList.add('open');
        document.body.classList.add('veo3-automator-sidebar-open');
        document.body.classList.remove('veo3-automator-sidebar-minimized');
        reopenBtn.classList.add('hidden');
        reopenBtn.style.display = 'none';

        console.log('📂 Sidebar reaberta');
        console.log('📋 Classes da sidebar:', sidebar.className);

        // Salvar estado no storage
        try {
            if (chrome.runtime && chrome.runtime.id) {
                chrome.storage.local.set({ sidebarMinimized: false });
            }
        } catch (error) {
            console.warn('VEO3 Automator: Erro ao salvar estado reaberto:', error.message);
        }
    };

    // Event listeners
    minimizeBtn.addEventListener('click', minimizeSidebar);
    reopenBtn.addEventListener('click', reopenSidebar);

    // Restaurar estado salvo
    try {
        if (chrome.runtime && chrome.runtime.id) {
            chrome.storage.local.get(['sidebarMinimized'], (result) => {
                if (result.sidebarMinimized === true) {
                    minimizeSidebar();
                }
            });
        }
    } catch (error) {
        console.warn('VEO3 Automator: Erro ao restaurar estado da sidebar:', error.message);
    }

    console.log('✅ Botões de minimizar/maximizar configurados');
}
// =======================================================

// Função para calcular estimativa de tempo de geração
function calculateEstimatedTime(videoCount) {
    // Baseado nos dados fornecidos:
    // - 12 min para 35 vídeos = ~21 segundos/vídeo
    // - 5 min para 13 vídeos = ~23 segundos/vídeo
    // - Média: ~25 segundos por vídeo (estimativa conservadora)
    const SECONDS_PER_VIDEO = 25;

    const totalSeconds = videoCount * SECONDS_PER_VIDEO;
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    // Formatar a string de tempo
    let timeString = '';
    if (hours > 0) {
        timeString += `${hours}h `;
    }
    if (minutes > 0 || hours > 0) {
        timeString += `${minutes}min`;
    }
    if (hours === 0 && minutes === 0) {
        timeString = `${seconds}s`;
    }

    return {
        totalSeconds: totalSeconds,
        formatted: timeString.trim(),
        hours: hours,
        minutes: minutes,
        seconds: seconds
    };
}

// Função para formatar tempo em formato legível
function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);

    if (hours > 0) {
        return `${hours}h ${minutes}min`;
    } else if (minutes > 0) {
        return `${minutes}min ${secs}s`;
    } else {
        return `${secs}s`;
    }
}

async function processAndRenderCards() {
    // Processar NÃO verifica acesso - apenas organiza os prompts
    console.log("📝 Processando prompts (organização apenas)...");

    // Verificar se tem acesso para mostrar aviso visual
    if (!authStatus.hasAccess) {
        const message = authStatus.isAuthenticated
            ? `⚠️ Plano ${authStatus.plan.toUpperCase()} - Upgrade necessário`
            : '⚠️ Faça login para usar';
        updateStatus(message, true);
    }

    const fullText = document.getElementById('inputText').value;
    if (!fullText.trim()) {
        updateStatus("⚠️ Por favor, cole um texto para analisar.", true);
        document.getElementById('inputText').focus();
        return;
    }
    saveState();
    songQueue = parseVideoText(fullText);
    if (songQueue.length === 0) {
        updateStatus("❌ Nenhum vídeo encontrado no formato esperado. Verifique o formato do texto.", true);
        return;
    }
    renderSongCards(songQueue);

    // Calcular e exibir estimativa de tempo
    const timeEstimate = calculateEstimatedTime(songQueue.length);
    console.log('⏱️ Tempo estimado calculado:', timeEstimate);
    updateStatus(`✅ ${songQueue.length} vídeos prontos para serem gerados! ⏱️ Tempo estimado: ${timeEstimate.formatted}`, true);

    // Atualizar o contador total na seção de progresso
    const totalCount = document.getElementById('totalCount');
    if (totalCount) {
        totalCount.textContent = songQueue.length;
    }
}

function renderSongCards(songs) {
    const songListElement = document.getElementById('song-card-list');
    if (!songListElement) return;
    songListElement.innerHTML = '';
    songs.forEach((song, index) => {
        const card = document.createElement('div');
        card.className = 'song-card';
        card.id = `song-card-${index}`;
        card.innerHTML = `
            <button class="delete-card-btn" data-card-index="${index}" style="
                position: absolute;
                top: 8px;
                right: 8px;
                width: 20px;
                height: 20px;
                background: #ffffff;
                color: #000000;
                border: 1px solid #e0e0e0;
                border-radius: 3px;
                cursor: pointer;
                font-size: 12px;
                font-weight: bold;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 0;
                line-height: 1;
                transition: all 0.2s ease;
                z-index: 10;
            " title="Remover este prompt">×</button>
            <div class="card-style" title="${song.prompt}" style="white-space: pre-wrap; color: #202124;">${song.prompt.substring(0, 200)}${song.prompt.length > 200 ? '...' : ''}</div>
            <button class="insert-btn" data-song-index="${index}" style="background: #2196F3; color: white; border: none; padding: 8px 16px; border-radius: 4px; cursor: pointer; font-size: 14px;">Gerar no VEO3</button>
        `;
        songListElement.appendChild(card);
    });
    const automationContainer = document.getElementById('automationContainer');
    if (automationContainer && songs.length > 0) {
        automationContainer.classList.remove('hidden');
        document.getElementById('totalCount').textContent = songs.length;
    }

    // Mostrar/ocultar título da seção de prompts
    const promptsSectionTitle = document.getElementById('promptsSectionTitle');
    if (promptsSectionTitle) {
        if (songs.length > 0) {
            promptsSectionTitle.classList.remove('hidden');
        } else {
            promptsSectionTitle.classList.add('hidden');
        }
    }
}

// Verificar se algum prompt tem imagem
function checkIfAnyPromptsHaveImages() {
    try {
        // Verificar se o imageManager existe (do image-automator.js)
        if (typeof window.imageManager !== 'undefined' && window.imageManager) {
            // Verificar todos os prompts se têm imagem
            for (let i = 0; i < songQueue.length; i++) {
                if (window.imageManager.hasImage(i)) {
                    console.log(`📸 Imagem detectada no prompt ${i}`);
                    return true;
                }
            }
        }

        // Verificar também pelos elementos visuais na interface
        const imagePreviewsVisible = document.querySelectorAll('.image-preview[style*="display: block"], .image-preview-container[style*="display: block"]').length > 0;
        if (imagePreviewsVisible) {
            console.log("📸 Imagens detectadas visualmente na interface");
            return true;
        }

        return false;
    } catch (error) {
        console.warn("⚠️ Erro ao verificar imagens:", error);
        return false;
    }
}

// Verificar se o botão "Frames para vídeo" está ativo
function isFrameToVideoModeActive() {
    try {
        // Procurar pelo botão específico com as classes corretas que você forneceu
        const frameButton = document.querySelector('button[role="combobox"][class*="sc-d6df593a-1"][class*="csfEZL"]');

        if (frameButton) {
            const buttonText = frameButton.textContent.trim();
            console.log("🔍 Texto do botão de modo (seletor específico):", buttonText);

            if (buttonText.includes('Frames para vídeo') || buttonText.includes('Frame para vídeo') ||
                buttonText.includes('Frames to video') || buttonText.includes('Frame to video') ||
                buttonText.includes('Frames to Video')) {
                console.log("✅ Modo 'Frame para vídeo' / 'Frames to Video' está ativo");
                return true;
            }
        } else {
            console.log("⚠️ Botão com seletor específico não encontrado");
        }

        // Estratégia 2: Procurar por qualquer botão que contenha "Frames para vídeo" ou "Frames to video"
        const allButtons = document.querySelectorAll('button[role="combobox"]');
        console.log(`🔍 Encontrados ${allButtons.length} botões combobox na página`);

        for (let i = 0; i < allButtons.length; i++) {
            const button = allButtons[i];
            const buttonText = button.textContent.trim();
            console.log(`  🔍 Botão ${i + 1}: "${buttonText}"`);

            if (buttonText.includes('Frames para vídeo') || buttonText.includes('Frame para vídeo') ||
                buttonText.includes('Frames to video') || buttonText.includes('Frame to video') ||
                buttonText.includes('Frames to Video')) {
                console.log("✅ Modo 'Frame para vídeo' / 'Frames to Video' encontrado em botão:", buttonText);
                return true;
            }
        }

        // Estratégia 3: Verificação por texto visível na página
        const pageText = document.body.textContent || document.body.innerText;
        const lowerPageText = pageText.toLowerCase();

        console.log("🔍 Verificando texto da página...");
        console.log(`  📄 Contém "Frames para vídeo": ${pageText.includes('Frames para vídeo')}`);
        console.log(`  📄 Contém "Frames to Video": ${pageText.includes('Frames to Video')}`);
        console.log(`  📄 Contém "Frames to video": ${pageText.includes('Frames to video')}`);
        console.log(`  📄 Contém "frames to video" (lowercase): ${lowerPageText.includes('frames to video')}`);
        console.log(`  📄 Contém "Texto para vídeo": ${pageText.includes('Texto para vídeo')}`);
        console.log(`  📄 Contém "Text to video": ${pageText.includes('Text to video')}`);

        if ((pageText.includes('Frames para vídeo') && !pageText.includes('Texto para vídeo')) ||
            (pageText.includes('Frames to Video') && !pageText.includes('Text to Video')) ||
            (pageText.includes('Frames to video') && !pageText.includes('Text to video')) ||
            (lowerPageText.includes('frames to video') && !lowerPageText.includes('text to video'))) {
            console.log("✅ Modo 'Frame para vídeo' / 'Frames to Video' detectado por texto da página");
            return true;
        }

        console.log("⚠️ Modo 'Frame para vídeo' / 'Frames to Video' não está ativo");
        return false;
    } catch (error) {
        console.warn("⚠️ Erro ao verificar modo do VEO3:", error);
        return false; // Em caso de erro, assumir que não está no modo correto para segurança
    }
}

async function startAutomation() {
    if (isAutomating || songQueue.length === 0) return;

    // Verificar se scene extension já está rodando
    if (typeof window.isSceneExtensionRunning === 'function' && window.isSceneExtensionRunning()) {
        console.log('[Scene-Ext] Automação já em execução - ignorando clique');
        return;
    }

    // Verificação de autenticação antes de iniciar automação (ENVIO)
    console.log("🔐 Verificando acesso antes de ENVIAR vídeos...");

    if (!authStatus.hasAccess) {
        if (!authStatus.isAuthenticated) {
            // Não está logado
            const login = confirm(
                "Você precisa fazer login para usar esta funcionalidade.\n\n" +
                "Fazer login agora?"
            );
            if (login) {
                // Abrir popup do Nardoto Labs (usar .web.app até SSL estar pronto)
                window.open(
                    'https://nardoto-labs.web.app/auth/extension-login.html?extension=VEO3%20Automator',
                    'Nardoto Labs Login',
                    'width=500,height=700,left=100,top=100'
                );
                // Recarregar após alguns segundos para verificar autenticação
                setTimeout(() => location.reload(), 3000);
            }
        } else {
            // Logado mas sem plano
            const upgrade = confirm(
                `Você precisa do Plano BÁSICO ou VIP para usar esta extensão.\n\n` +
                `Plano atual: ${authStatus.plan.toUpperCase()}\n\n` +
                `Deseja ver os planos disponíveis?`
            );
            if (upgrade) {
                window.open('https://nardoto-labs.web.app/dashboard.html', '_blank');
            }
        }
        updateStatus("🚫 Acesso bloqueado - Faça login ou adquira um plano!", true);
        return;
    }

    // Acesso já foi verificado no início da função
    // Se chegou aqui, o usuário tem acesso

    // Incrementar contador de uso diário (para usuários trial)
    if (authStatus.hasTrial && authStatus.user) {
        console.log("📊 Incrementando contador de uso diário (trial)...");
        await window.authVEO3.incrementUsage(authStatus.user.uid);

        // Atualizar contador local
        authStatus.remainingSubmissions = Math.max(0, authStatus.remainingSubmissions - 1);
        console.log(`📉 Envios restantes hoje: ${authStatus.remainingSubmissions}/${authStatus.dailyLimit}`);
    }

    // =====================================================
    // VERIFICAR SE MODO DE EXTENSAO DE CENA ESTA ATIVO
    // =====================================================
    if (typeof window.isSceneExtensionEnabled === 'function' && window.isSceneExtensionEnabled()) {
        console.log('[Scene-Ext] Modo de Extensao de Cena ATIVO - usando fluxo especial');

        // Extrair apenas os textos dos prompts da songQueue
        const prompts = songQueue.map(song => song.style || song.title || '').filter(p => p.trim());

        if (prompts.length === 0) {
            alert('Nenhum prompt valido para extensao de cena.');
            return;
        }

        console.log(`[Scene-Ext] Iniciando extensao com ${prompts.length} prompts`);

        // Chamar a funcao de extensao de cena
        await window.runSceneExtensionAutomation(prompts);

        // Finalizar - nao continua com o fluxo normal
        return;
    }

    // Verificar se há imagens e se o modo está correto
    const hasAnyImages = checkIfAnyPromptsHaveImages();
    if (hasAnyImages) {
        // Aguardar um pouco para a interface carregar completamente
        await new Promise(resolve => setTimeout(resolve, 1000));

        const isFrameMode = isFrameToVideoModeActive();
        console.log(`🔍 Verificação de modo: Imagens=${hasAnyImages}, FrameMode=${isFrameMode}`);

        if (!isFrameMode) {
            const alertMessage = `🚨 ATENÇÃO / ATTENTION: Modo incorreto detectado / Wrong mode detected!\n\n` +
                `📸 Você tem prompts com imagens, mas o VEO3 está no modo "Texto para vídeo".\n` +
                `📸 You have prompts with images, but VEO3 is in "Text to Video" mode.\n\n` +
                `⚠️ NECESSÁRIO / REQUIRED: Mude para o modo "Frame para vídeo" / "Frames to Video" antes de continuar.\n\n` +
                `🔄 Procure pelo botão "Frames para vídeo" / "Frames to Video" e clique nele.\n` +
                `🔄 Look for the "Frames to Video" button and click it.\n\n` +
                `A automação será cancelada. Mude o modo e tente novamente.\n` +
                `Automation will be canceled. Change the mode and try again.`;

            alert(alertMessage);
            return; // Cancela a automação
        } else {
            console.log("✅ Modo correto detectado, prosseguindo com automação...");
        }
    }

    isAutomating = true;
    currentAutoIndex = 0;
    const delaySeconds = parseInt(document.getElementById('delayInput').value) || 3;

    // Disparar evento de início de automação (para wake lock)
    document.dispatchEvent(new Event('automationStart'));

    // 🎯 AUTO-MINIMIZAR e MOSTRAR MINI PAINEL FLUTUANTE
    createMiniProgressPanel();
    minimizeSidebarForAutomation();
    const delayMs = delaySeconds * 1000;
    const autoBtn = document.getElementById('autoInsertBtn');
    const stopBtn = document.getElementById('stopAutoBtn');
    const progressInfo = document.getElementById('progressInfo');
    autoBtn.classList.add('hidden');
    stopBtn.classList.remove('hidden');
    progressInfo.classList.remove('hidden');

    // Iniciar contador de tempo em tempo real
    automationStartTime = Date.now();
    pausedElapsedTime = 0;
    isPaused = false;

    const totalVideos = songQueue.length;
    const estimatedTime = calculateEstimatedTime(totalVideos);

    // Atualizar tempo restante inicial
    const remainingTimeElement = document.getElementById('remainingTime');
    if (remainingTimeElement) {
        remainingTimeElement.textContent = estimatedTime.formatted;
    }

    // Iniciar timer em tempo real (atualiza a cada 1 segundo)
    startRealtimeTimer();

    // NOVO: Processar em lotes de 5 vídeos
    const BATCH_SIZE = 4;  // Reduzido de 5 para 4 (limite do Google)
    const totalBatches = Math.ceil(totalVideos / BATCH_SIZE);

    console.log(`🔄 Iniciando processamento em lotes: ${totalBatches} lotes de até ${BATCH_SIZE} vídeos cada`);

    // Atualizar interface com informações dos lotes
    const currentBatchElement = document.getElementById('currentBatch');
    const totalBatchesElement = document.getElementById('totalBatches');
    if (currentBatchElement) currentBatchElement.textContent = '0';
    if (totalBatchesElement) totalBatchesElement.textContent = totalBatches.toString();

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
        if (!isAutomating) break;

        // Verificar acesso a cada lote (exceto o primeiro, já verificado no início)
        if (batchIndex > 0) {
            console.log(`🔐 Verificando acesso antes do lote ${batchIndex + 1}...`);
            updateStatus(`🔐 Verificando acesso antes do lote ${batchIndex + 1}...`, true);

            // Re-verificar se ainda tem acesso (com verificação de segurança)
            try {
                if (!authStatus || !authStatus.hasAccess) {
                    console.warn(`⚠️ authStatus não disponível ou sem acesso, continuando mesmo assim...`);
                    // Não bloquear - apenas logar e continuar
                }
            } catch (authCheckError) {
                console.warn(`⚠️ Erro ao verificar authStatus, continuando: ${authCheckError.message}`);
            }

            console.log(`✅ Continuando com lote ${batchIndex + 1}`);
        }

        const startIndex = batchIndex * BATCH_SIZE;
        const endIndex = Math.min(startIndex + BATCH_SIZE, totalVideos);
        const batchVideos = songQueue.slice(startIndex, endIndex);

        console.log(`📦 Processando lote ${batchIndex + 1}/${totalBatches} (vídeos ${startIndex + 1}-${endIndex})`);
        updateStatus(`📦 Processando lote ${batchIndex + 1}/${totalBatches} (${batchVideos.length} vídeos)`, true);

        // Atualizar interface com lote atual
        if (currentBatchElement) currentBatchElement.textContent = (batchIndex + 1).toString();

        // Processar vídeos do lote atual
        for (let i = 0; i < batchVideos.length; i++) {
            if (!isAutomating) break;

            // Aguardar enquanto estiver pausado
            while (isPaused && isAutomating) {
                await new Promise(resolve => setTimeout(resolve, 500));
            }

            if (!isAutomating) break;

            const globalIndex = startIndex + i;
            currentAutoIndex = globalIndex;
            const song = batchVideos[i];
            const card = document.getElementById(`song-card-${globalIndex}`);
            const button = card?.querySelector('.insert-btn');

            if (button && !button.disabled) {
                document.getElementById('currentSong').textContent = song.title;
                document.getElementById('progressCount').textContent = globalIndex + 1;
                if (card) card.classList.add('processing');
                button.disabled = true;
                button.textContent = 'Enviando...';

                // 🎯 Atualizar mini painel
                updateMiniProgressPanel({
                    currentPrompt: song.title,
                    progress: globalIndex + 1,
                    total: totalVideos,
                    currentBatch: batchIndex + 1,
                    totalBatches: totalBatches,
                    elapsedTime: document.getElementById('elapsedTime')?.textContent || '0s',
                    remainingTime: document.getElementById('remainingTime')?.textContent || '-'
                });

                await populateVEO3AndCreate(song);

                // Aguardar entre vídeos do mesmo lote (delay configurável)
                if (i < batchVideos.length - 1 && isAutomating) {
                    updateStatus(`⏳ Aguardando ${delaySeconds} segundos antes do próximo vídeo...`, true);
                    await new Promise(resolve => setTimeout(resolve, delayMs));
                }
            }
            if (card) card.classList.remove('processing');
        }

        // Aguardar tempo configurável entre lotes (exceto no último lote)
        if (batchIndex < totalBatches - 1 && isAutomating) {
            const PAUSE_DURATION = getBatchPauseTime();
            console.log(`⏰ Lote ${batchIndex + 1} concluído. Aguardando ${PAUSE_DURATION} segundos antes do próximo lote...`);
            updateStatus(`⏰ Lote ${batchIndex + 1}/${totalBatches} concluído! Aguardando ${PAUSE_DURATION} segundos antes do próximo lote...`, true);

            // Mostrar countdown visual
            const countdownElement = document.getElementById('batchPauseCountdown');
            const countdownTimerElement = document.getElementById('pauseCountdownTimer');
            const miniSkipBtn = document.getElementById('miniSkipWaitBtn');

            if (countdownElement) {
                countdownElement.classList.remove('hidden');
            }
            if (miniSkipBtn) {
                miniSkipBtn.classList.remove('hidden'); // Mostrar botão de pular no mini painel
            }

            // Resetar flag de pulo
            window.isBatchWaitSkipped = false;

            // Countdown configurável
            const lastProcessedIndex = Math.min((batchIndex + 1) * BATCH_SIZE, totalVideos);

            for (let secondsLeft = PAUSE_DURATION; secondsLeft > 0 && isAutomating; secondsLeft--) {
                // Verificar se usuário pulou a espera
                if (window.isBatchWaitSkipped) {
                    console.log('⏭️ Pulo detectado no loop de espera!');
                    break;
                }

                if (countdownTimerElement) {
                    countdownTimerElement.textContent = `${secondsLeft}s`;
                }

                // 🎯 Atualizar mini painel com countdown de pausa
                updateMiniProgressPanel({
                    currentPrompt: `Pausa entre lotes...`,
                    progress: lastProcessedIndex,
                    total: totalVideos,
                    currentBatch: batchIndex + 1,
                    totalBatches: totalBatches,
                    elapsedTime: document.getElementById('elapsedTime')?.textContent || '0s',
                    remainingTime: document.getElementById('remainingTime')?.textContent || '-',
                    isPausing: true,
                    pauseSeconds: secondsLeft
                });

                await new Promise(resolve => setTimeout(resolve, 1000));
            }

            // Esconder countdown e botão
            if (countdownElement) {
                countdownElement.classList.add('hidden');
            }
            if (miniSkipBtn) {
                miniSkipBtn.classList.add('hidden');
            }
        }
    }

    stopAutomation();
    updateStatus(`🎉 Automação concluída! ${currentAutoIndex + 1} vídeos processados em ${totalBatches} lotes!`, true);

    // 🎯 Atualizar mini painel - CONCLUÍDO
    updateMiniProgressPanel({
        currentPrompt: 'Todos os vídeos foram processados!',
        progress: totalVideos,
        total: totalVideos,
        currentBatch: totalBatches,
        totalBatches: totalBatches,
        elapsedTime: document.getElementById('elapsedTime')?.textContent || '0s',
        remainingTime: '0s',
        isCompleted: true
    });
}

function stopAutomation() {
    isAutomating = false;

    // Disparar evento de parada de automação (para wake lock)
    document.dispatchEvent(new Event('automationStop'));

    // Limpar o intervalo de atualização de tempo
    if (timeUpdateInterval) {
        clearInterval(timeUpdateInterval);
        timeUpdateInterval = null;
    }

    const autoBtn = document.getElementById('autoInsertBtn');
    const stopBtn = document.getElementById('stopAutoBtn');
    const progressInfo = document.getElementById('progressInfo');
    const elapsedTimeElement = document.getElementById('elapsedTime');
    const remainingTimeElement = document.getElementById('remainingTime');
    const countdownElement = document.getElementById('batchPauseCountdown');

    if (autoBtn) autoBtn.classList.remove('hidden');
    if (stopBtn) stopBtn.classList.add('hidden');
    if (progressInfo) progressInfo.classList.add('hidden');
    if (countdownElement) countdownElement.classList.add('hidden'); // Esconder countdown

    // Resetar contadores de tempo
    if (elapsedTimeElement) elapsedTimeElement.textContent = '0s';
    if (remainingTimeElement) remainingTimeElement.textContent = '-';

    document.querySelectorAll('.song-card.processing').forEach(card => card.classList.remove('processing'));

    // Limpar timer em tempo real
    if (realtimeTimerInterval) {
        clearInterval(realtimeTimerInterval);
        realtimeTimerInterval = null;
    }

    // Resetar variáveis de tempo
    automationStartTime = 0;
    pausedElapsedTime = 0;
    isPaused = false;
}

// Função para pausar automação
function pauseAutomation() {
    if (!isAutomating || isPaused) return;

    isPaused = true;

    // Salvar tempo decorrido até agora
    if (automationStartTime > 0) {
        pausedElapsedTime += Math.floor((Date.now() - automationStartTime) / 1000);
    }

    // Parar timer em tempo real
    if (realtimeTimerInterval) {
        clearInterval(realtimeTimerInterval);
        realtimeTimerInterval = null;
    }

    updateStatus('⏸️ Automação pausada', true);
    console.log('⏸️ Automação pausada');
}

// Função para continuar automação
function resumeAutomation() {
    if (!isAutomating || !isPaused) return;

    isPaused = false;

    // Reiniciar o timestamp
    automationStartTime = Date.now();

    // Reiniciar timer em tempo real
    startRealtimeTimer();

    updateStatus('▶️ Automação retomada', true);
    console.log('▶️ Automação retomada');
}

// Timer em tempo real que atualiza a cada 1 segundo
function startRealtimeTimer() {
    // Limpar timer anterior se existir
    if (realtimeTimerInterval) {
        clearInterval(realtimeTimerInterval);
    }

    realtimeTimerInterval = setInterval(() => {
        if (!isAutomating || isPaused) {
            clearInterval(realtimeTimerInterval);
            realtimeTimerInterval = null;
            return;
        }

        // Calcular tempo decorrido total
        const currentElapsed = pausedElapsedTime + Math.floor((Date.now() - automationStartTime) / 1000);

        // Atualizar UI
        const elapsedTimeElement = document.getElementById('elapsedTime');
        const miniElapsedTime = document.getElementById('miniElapsedTime');

        const formattedTime = formatTime(currentElapsed);

        if (elapsedTimeElement) {
            elapsedTimeElement.textContent = formattedTime;
        }

        if (miniElapsedTime) {
            miniElapsedTime.textContent = formattedTime;
        }

        // Atualizar tempo restante também
        const totalVideos = songQueue.length;
        const videosCompleted = currentAutoIndex;
        const videosRemaining = totalVideos - videosCompleted;
        const estimatedRemaining = calculateEstimatedTime(videosRemaining);

        const remainingTimeElement = document.getElementById('remainingTime');
        const miniRemainingTime = document.getElementById('miniRemainingTime');

        if (remainingTimeElement) {
            remainingTimeElement.textContent = estimatedRemaining.formatted;
        }

        if (miniRemainingTime) {
            miniRemainingTime.textContent = estimatedRemaining.formatted;
        }

    }, 1000); // Atualizar a cada 1 segundo
}

function handleCardButtonClick(event) {
    // Verificar se clicou no botão de deletar
    if (event.target && event.target.classList.contains('delete-card-btn')) {
        const button = event.target;
        const cardIndex = parseInt(button.dataset.cardIndex, 10);

        if (!isNaN(cardIndex)) {
            // Remover o card do DOM
            const card = document.getElementById(`song-card-${cardIndex}`);
            if (card) {
                card.remove();
            }

            // Remover imagem associada e atualizar índices no imageManager
            if (window.imageManager) {
                window.imageManager.removeImage(cardIndex);
                window.imageManager.shiftIndicesAfterDeletion(cardIndex);
            }

            // Remover do songQueue
            songQueue.splice(cardIndex, 1);

            // Re-renderizar todos os cards com índices atualizados
            renderSongCards(songQueue);

            // IMPORTANTE: Restaurar os previews de imagem após re-render
            if (window.imageManager) {
                // Aguardar um pouco para o DOM atualizar
                setTimeout(() => {
                    window.imageManager.restoreAllPreviews();
                }, 100);
            }

            // Atualizar contadores
            const totalCount = document.getElementById('totalCount');
            if (totalCount) {
                totalCount.textContent = songQueue.length;
            }

            console.log(`🗑️ Card ${cardIndex} removido. Total restante: ${songQueue.length}`);
        }
        return;
    }

    if (event.target && event.target.classList.contains('insert-btn')) {
        const button = event.target;
        const songIndex = parseInt(button.dataset.songIndex, 10);
        if (!isNaN(songIndex) && songQueue[songIndex]) {
            const songData = songQueue[songIndex];

            // Verificar se é um retry (botão "Enviar Novamente")
            if (button.textContent.includes('Enviar Novamente')) {
                retryPrompt(songIndex);
                return;
            }

            // Envio normal
            button.disabled = true;
            button.textContent = 'Enviando...';
            populateVEO3AndCreate(songData);
        }
    }
}

// Novo: limpa texto, lista de cards, status, automação e estado salvo
function clearAllUI() {
    try {
        // 1) Texto
        const inputText = document.getElementById('inputText');
        if (inputText) {
            inputText.value = '';
        }

        // 2) Lista de músicas
        const songListElement = document.getElementById('song-card-list');
        if (songListElement) songListElement.innerHTML = '';

        // 3) Containers de automação e progresso
        const automationContainer = document.getElementById('automationContainer');
        const progressInfo = document.getElementById('progressInfo');
        const autoBtn = document.getElementById('autoInsertBtn');
        const stopBtn = document.getElementById('stopAutoBtn');
        const currentSong = document.getElementById('currentSong');
        const progressCount = document.getElementById('progressCount');
        const totalCount = document.getElementById('totalCount');

        if (isAutomating) stopAutomation();
        if (automationContainer) automationContainer.classList.add('hidden');
        if (progressInfo) progressInfo.classList.add('hidden');
        if (autoBtn) autoBtn.classList.remove('hidden');
        if (stopBtn) stopBtn.classList.add('hidden');
        if (currentSong) currentSong.textContent = '-';
        if (progressCount) progressCount.textContent = '0';
        if (totalCount) totalCount.textContent = '0';

        // Limpar informações dos lotes
        const currentBatch = document.getElementById('currentBatch');
        const totalBatches = document.getElementById('totalBatches');
        if (currentBatch) currentBatch.textContent = '-';
        if (totalBatches) totalBatches.textContent = '-';

        // Limpar contadores de tempo
        const elapsedTimeElement = document.getElementById('elapsedTime');
        const remainingTimeElement = document.getElementById('remainingTime');
        if (elapsedTimeElement) elapsedTimeElement.textContent = '0s';
        if (remainingTimeElement) remainingTimeElement.textContent = '-';

        // Esconder countdown de pausa
        const countdownElement = document.getElementById('batchPauseCountdown');
        if (countdownElement) countdownElement.classList.add('hidden');

        // Limpar detecção automática de vídeos
        const videoDetection = document.getElementById('videoDetection');
        if (videoDetection) videoDetection.classList.add('hidden');

        // 4) Status
        const statusContainer = document.getElementById('statusContainer');
        const statusText = document.getElementById('statusText');
        if (statusText) statusText.textContent = 'Aguardando...';
        if (statusContainer) statusContainer.classList.add('hidden');

        // 5) Estado interno e persistência
        songQueue = [];
        isAutomating = false;
        try {
            if (chrome.runtime && chrome.runtime.id) {
                chrome.storage.local.set({ veo3Automator_savedText: '' });
            }
        } catch (error) {
            console.warn('VEO3 Automator: Erro ao limpar estado persistente:', error.message);
        }

        // NOVO: Limpar sessão salva completa
        clearSavedSession();

        console.log('VEO3 Automator: Interface limpa com sucesso.');
    } catch (e) {
        console.warn('VEO3 Automator: falha ao limpar a interface:', e);
    }
}

function parseVideoText(rawText) {
    const videos = [];

    // NOVO: Reconhece formato "Scene X — Título" com prompts VEO3
    const sceneBlocks = rawText.split(/(?=Scene \d+\s*—)/i).filter(block => block.trim() !== '');

    if (sceneBlocks.length > 1) {
        for (const block of sceneBlocks) {
            const sceneMatch = block.match(/Scene\s+(\d+)\s*—\s*(.+?)(?:\s*\([^)]*\))?\s*\n([\s\S]*)/i);
            if (sceneMatch) {
                const sceneNumber = sceneMatch[1];
                const sceneTitle = sceneMatch[2].trim();
                const content = sceneMatch[3];

                // Procura pelo prompt VEO3 no conteúdo e captura até o final do bloco
                const veoPromptMatch = content.match(/Veo\s*3\s*Prompt[^:]*:\s*\n([\s\S]*?)(?=(?:\n\s*Scene \d+\s*—|\n\s*$|$))/i);
                if (veoPromptMatch) {
                    const prompt = veoPromptMatch[1].trim();
                    videos.push({
                        title: `Scene ${sceneNumber} — ${sceneTitle}`,
                        prompt: prompt
                    });
                }
            }
        }

        // Se encontrou cenas, retorna
        if (videos.length > 0) {
            return videos;
        }
    }

    // Tenta dividir por quebra de linha dupla (parágrafo + enter + novo parágrafo)
    const paragraphs = rawText.split(/\n\s*\n/).filter(block => block.trim() !== '');

    // Se encontrou múltiplos parágrafos separados por quebra dupla
    if (paragraphs.length > 1) {
        for (const paragraph of paragraphs) {
            const content = paragraph.trim();
            if (content) {
                // Usar todo o bloco como prompt completo (sem dividir título)
                // O título é apenas um preview dos primeiros 50 caracteres
                videos.push({
                    title: content.substring(0, 50) + (content.length > 50 ? '...' : ''),
                    prompt: content  // Todo o conteúdo, incluindo primeira linha
                });
            }
        }

        // Se encontrou vídeos pelo método de quebra dupla, retorna
        if (videos.length > 0) {
            return videos;
        }
    }

    // Fallback: mantém a lógica antiga para compatibilidade
    // Suporta tanto o formato antigo (LETRA) quanto novos formatos para vídeo
    const videoBlocks = rawText.split(/(?:LETRA \d+|VIDEO \d+|PROMPT \d+)\s*\n/i).filter(block => block.trim() !== '');

    for (const block of videoBlocks) {
        // Formato original (músicas convertidas para vídeo)
        let match = block.match(/LYRICS:\s*\n(?<lyrics>[\s\S]*?)\s*STYLES:\s*(?<style>.*?)\s*Song Title:\s*(?<title>.*)/i);
        if (match && match.groups) {
            videos.push({
                title: match.groups.title.trim(),
                prompt: `Create a music video with the following style: ${match.groups.style.trim()}\n\nLyrics:\n${match.groups.lyrics.trim()}`
            });
            continue;
        }

        // Novo formato específico para vídeos
        match = block.match(/PROMPT:\s*\n(?<prompt>[\s\S]*?)\s*TITLE:\s*(?<title>.*)/i);
        if (match && match.groups) {
            videos.push({
                title: match.groups.title.trim(),
                prompt: match.groups.prompt.trim()
            });
            continue;
        }

        // Formato simples: usar todo o bloco como prompt
        const content = block.trim();
        if (content) {
            videos.push({
                title: content.substring(0, 50) + (content.length > 50 ? '...' : ''),
                prompt: content  // Todo o conteúdo, sem dividir
            });
        }
    }
    return videos;
}

async function populateVEO3AndCreate(videoData) {
    try {
        // Incrementar contador de envios se licença estiver revogada
        // Nota: usando typeof para evitar ReferenceError se função não existir
        if (typeof incrementSubmissionCount === 'function') {
            const canContinue = await incrementSubmissionCount();
            if (!canContinue) {
                console.error("❌ Limite de envios esgotado!");
                updateStatus("🚫 Limite de envios esgotado! Recarregando...", true);
                setTimeout(() => window.location.reload(), 3000);
                return;
            }
        }

        // Verificar se estamos na página do VEO3/Flow - se não estiver, não executar
        if (!isVEO3Page()) {
            console.log("🎯 VEO3 Automator: Não é página do VEO3/Flow, automação VEO3 não será executada");
            return;
        }

        // Verificar se está no modo "Frames para vídeo" e tem imagem para este prompt
        const isFrameMode = isFrameToVideoModeActive();
        const promptIndex = songQueue.findIndex(song =>
            song.title === videoData.title && song.prompt === videoData.prompt
        );

        // Se está no modo frame E tem imagem, usar o fluxo com imagem
        if (isFrameMode && typeof window.imageManager !== 'undefined' &&
            window.imageManager && window.imageManager.hasImage(promptIndex)) {
            console.log(`🖼️ Modo 'Frames para vídeo' ativo e imagem detectada. Usando fluxo com imagem para prompt ${promptIndex}`);

            // Usar o processamento com imagem do image-automator.js
            if (typeof window.processPromptWithImage === 'function') {
                return await window.processPromptWithImage(promptIndex, videoData);
            }
        }

        console.log("=== 🤖 INICIANDO AUTOMAÇÃO VEO3 (modo texto) ===");
        const textArea = document.querySelector('#PINHOLE_TEXT_AREA_ELEMENT_ID');

        if (!textArea) {
            throw new Error("Campo de texto do VEO3 não encontrado");
        }

        // Enviar apenas o conteúdo bruto do prompt (sem duplicar título)
        const fullPrompt = videoData.prompt;
        console.log("📝 Preenchendo campo com:", fullPrompt);

        // Guardar o valor original para verificação
        const originalValue = textArea.value;

        await fillField(textArea, fullPrompt);

        await new Promise(resolve => setTimeout(resolve, 1000));

        // Estratégia 1: Tentar encontrar e clicar no botão de envio
        let submitButton = findSubmitButton();

        // Estratégia 2: Procurar por formulários
        const form = textArea.closest('form') || document.querySelector('form');

        let submissionSuccess = false;

        // Tentar enviar via botão
        if (submitButton) {
            console.log("🔘 Tentando enviar via botão:", submitButton);
            try {
                submitButton.click();
                submissionSuccess = true;
                console.log("✅ Envio via botão bem-sucedido");
            } catch (error) {
                console.warn("⚠️ Falha no clique do botão:", error);
            }
        }

        // Se o botão falhou, tentar via formulário
        if (!submissionSuccess && form) {
            console.log("📋 Tentando enviar via formulário:", form);
            try {
                // Simular submit do formulário
                const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
                form.dispatchEvent(submitEvent);
                submissionSuccess = true;
                console.log("✅ Envio via formulário bem-sucedido");
            } catch (error) {
                console.warn("⚠️ Falha no submit do formulário:", error);
            }
        }

        // Se ainda não funcionou, tentar simular Enter na textarea
        if (!submissionSuccess) {
            console.log("⌨️ Tentando enviar via tecla Enter");
            try {
                // Simular pressionar Enter
                const enterEvent = new KeyboardEvent('keydown', {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true
                });
                textArea.dispatchEvent(enterEvent);

                // Também simular keypress e keyup
                const keypressEvent = new KeyboardEvent('keypress', {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true
                });
                textArea.dispatchEvent(keypressEvent);

                const keyupEvent = new KeyboardEvent('keyup', {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true
                });
                textArea.dispatchEvent(keyupEvent);

                submissionSuccess = true;
                console.log("✅ Envio via Enter bem-sucedido");
            } catch (error) {
                console.warn("⚠️ Falha no envio via Enter:", error);
            }
        }

        // Verificar se o envio foi realmente bem-sucedido
        if (submissionSuccess) {
            const isSuccess = await checkSubmissionSuccess(textArea, fullPrompt);
            if (isSuccess) {
                handleAutomationResponse({ success: true, title: videoData.title });
                return;
            } else {
                console.warn("⚠️ Envio não confirmado, tentando novamente...");
                // Tentar novamente com Enter
                await new Promise(resolve => setTimeout(resolve, 1000));
                const enterEvent = new KeyboardEvent('keydown', {
                    key: 'Enter',
                    code: 'Enter',
                    keyCode: 13,
                    which: 13,
                    bubbles: true,
                    cancelable: true
                });
                textArea.dispatchEvent(enterEvent);

                // Verificar novamente
                await new Promise(resolve => setTimeout(resolve, 2000));
                const finalCheck = await checkSubmissionSuccess(textArea, fullPrompt);
                if (finalCheck) {
                    handleAutomationResponse({ success: true, title: videoData.title });
                    return;
                }
            }
        }

        // Última tentativa: envio direto via Enter
        console.log("🔄 Tentando envio direto como última opção...");
        const directSuccess = await tryDirectSubmission(textArea);
        if (directSuccess) {
            await new Promise(resolve => setTimeout(resolve, 3000));
            const finalDirectCheck = await checkSubmissionSuccess(textArea, fullPrompt);
            if (finalDirectCheck) {
                handleAutomationResponse({ success: true, title: videoData.title });
                return;
            }
        }

        throw new Error("Todas as estratégias de envio falharam");

    } catch (error) {
        console.error("❌ Erro na automação VEO3:", error);
        handleAutomationResponse({ success: false, error: error.message, title: videoData.title });
    }
}

async function fillField(element, value) {
    if (!element) throw new Error("Elemento não fornecido");

    console.log("🔧 Preenchendo campo:", element);

    // Focar no elemento
    element.focus();
    element.click();

    // Limpar o campo
    element.value = '';

    // Aguardar um pouco
    await new Promise(r => setTimeout(r, 100));

    // Definir o valor
    element.value = value;

    // Disparar todos os eventos necessários para simular digitação real
    const events = [
        new Event('input', { bubbles: true, cancelable: true }),
        new Event('change', { bubbles: true, cancelable: true }),
        new Event('keydown', { bubbles: true, cancelable: true }),
        new Event('keypress', { bubbles: true, cancelable: true }),
        new Event('keyup', { bubbles: true, cancelable: true }),
        new Event('compositionstart', { bubbles: true, cancelable: true }),
        new Event('compositionend', { bubbles: true, cancelable: true })
    ];

    // Disparar eventos sequencialmente
    for (const event of events) {
        element.dispatchEvent(event);
        await new Promise(r => setTimeout(r, 10)); // Pequena pausa entre eventos
    }

    // Aguardar um pouco mais
    await new Promise(r => setTimeout(r, 200));

    // Remover foco
    element.blur();

    console.log("✅ Campo preenchido com sucesso");
}

// Função auxiliar para encontrar botões de envio
function findSubmitButton() {
    // Primeiro, procurar especificamente pelo botão arrow_forward do VEO3
    const allIcons = document.querySelectorAll('i.google-symbols, i.material-icons');
    for (const icon of allIcons) {
        if (icon.textContent.trim() === 'arrow_forward') {
            console.log("🔍 Botão arrow_forward encontrado!", icon);
            // Retornar o elemento clicável (pode ser o próprio ícone ou seu pai button)
            const parentButton = icon.closest('button');
            return parentButton || icon;
        }
    }

    const selectors = [
        // Seletores específicos do VEO3 - removido o seletor genérico que estava pegando edit
        '[data-testid="submit-button"]',
        '[data-testid="create-button"]',

        // Seletores genéricos de botões de envio
        'button[type="submit"]',
        'input[type="submit"]',
        'button.submit',
        'button.create',
        'button.send',

        // Procurar por classes que podem indicar botão de envio
        '.submit-btn',
        '.create-btn',
        '.send-btn',
        '.action-button',
        '.primary-button'
    ];

    for (const selector of selectors) {
        try {
            const button = document.querySelector(selector);
            if (button && button.offsetParent !== null) { // Verifica se está visível
                console.log(`🔍 Botão encontrado com seletor: ${selector}`, button);
                return button;
            }
        } catch (error) {
            // Ignora seletores inválidos
            continue;
        }
    }

    // Se não encontrar com seletores específicos, procurar por botões visíveis
    const allButtons = document.querySelectorAll('button');
    for (const button of allButtons) {
        if (button.offsetParent !== null &&
            (button.textContent.toLowerCase().includes('enviar') ||
                button.textContent.toLowerCase().includes('submit') ||
                button.textContent.toLowerCase().includes('create') ||
                button.textContent.toLowerCase().includes('send') ||
                button.textContent.toLowerCase().includes('gerar'))) {
            console.log("🔍 Botão encontrado com texto:", button);
            return button;
        }
    }

    console.warn("⚠️ Nenhum botão de envio encontrado");
    return null;
}



// Função para verificar se o envio foi bem-sucedido
async function checkSubmissionSuccess(textArea, originalValue) {
    console.log("🔍 Verificando se o envio foi bem-sucedido...");
    console.log("📝 Valor atual da textarea:", textArea.value);
    console.log("📝 Valor original:", originalValue);

    // Aguardar um pouco para que a página possa processar
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Verificar se o campo foi limpo (indicando que foi enviado)
    if (textArea.value !== originalValue) {
        console.log("✅ Campo foi limpo - envio provavelmente bem-sucedido");
        return true;
    }

    // Verificar se apareceu alguma mensagem de sucesso
    const successIndicators = [
        'success',
        'sucesso',
        'created',
        'criado',
        'generated',
        'gerado',
        'processing',
        'processando'
    ];

    for (const indicator of successIndicators) {
        const elements = document.querySelectorAll(`[class*="${indicator}"], [id*="${indicator}"], [data-testid*="${indicator}"]`);
        for (const element of elements) {
            if (element.offsetParent !== null && element.textContent.toLowerCase().includes(indicator)) {
                console.log(`✅ Indicador de sucesso encontrado: ${indicator}`, element);
                return true;
            }
        }
    }

    // Verificar se o botão mudou de estado
    const submitButton = findSubmitButton();
    if (submitButton && (submitButton.disabled || submitButton.textContent.toLowerCase().includes('processando') || submitButton.textContent.toLowerCase().includes('processing'))) {
        console.log("✅ Botão mudou de estado - envio em andamento");
        return true;
    }

    console.log("⚠️ Não foi possível confirmar o sucesso do envio");
    return false;
}

// Função para tentar envio direto via Enter na textarea
async function tryDirectSubmission(textArea) {
    console.log("🎯 Tentando envio direto via Enter...");

    try {
        // Focar na textarea
        textArea.focus();

        // Simular pressionar Enter com todos os eventos necessários
        const events = [
            new KeyboardEvent('keydown', {
                key: 'Enter',
                code: 'Enter',
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true
            }),
            new KeyboardEvent('keypress', {
                key: 'Enter',
                code: 'Enter',
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true
            }),
            new KeyboardEvent('keyup', {
                key: 'Enter',
                code: 'Enter',
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true
            })
        ];

        for (const event of events) {
            textArea.dispatchEvent(event);
            await new Promise(r => setTimeout(r, 50));
        }

        console.log("✅ Eventos de Enter disparados com sucesso");
        return true;
    } catch (error) {
        console.error("❌ Erro no envio direto:", error);
        return false;
    }
}

function handleAutomationResponse(response) {
    const processedSongIndex = songQueue.findIndex(song => song.title === response.title);
    if (processedSongIndex === -1) return;
    const card = document.getElementById(`song-card-${processedSongIndex}`);
    const button = card ? card.querySelector('.insert-btn') : null;

    if (response.success) {
        updateStatus(`✅ "${response.title}" foi processado com sucesso!`, true);
        if (card) card.classList.add('processed');
        if (button) {
            button.textContent = '✅ Sucesso';
            button.disabled = true;
            button.style.background = '#4CAF50';
        }

        // NOVO: Marcar como gerado no tracking
        markVideoAsGenerated(processedSongIndex);
        console.log(`💾 Vídeo ${processedSongIndex + 1} salvo como gerado`);
    } else {
        updateStatus(`❌ Erro ao processar "${response.title}": ${response.error}`, true);
        if (button) {
            button.disabled = false;
            button.textContent = '🔄 Enviar Novamente';
            button.style.background = '#FF9800';
            button.title = 'Clique para tentar enviar novamente';

            // Adicionar event listener para retry se não existir
            if (!button.hasAttribute('data-retry-listener')) {
                button.addEventListener('click', () => {
                    retryPrompt(processedSongIndex);
                });
                button.setAttribute('data-retry-listener', 'true');
            }
        }

        // NOVO: Marcar como erro no tracking
        markVideoAsError(processedSongIndex);
        console.log(`💾 Vídeo ${processedSongIndex + 1} salvo como erro`);
    }
}

// Função para tentar enviar novamente um prompt que falhou
async function retryPrompt(promptIndex) {
    if (promptIndex < 0 || promptIndex >= songQueue.length) {
        console.error('❌ Índice de prompt inválido para retry:', promptIndex);
        return;
    }

    const song = songQueue[promptIndex];
    const card = document.getElementById(`song-card-${promptIndex}`);
    const button = card ? card.querySelector('.insert-btn') : null;

    if (!song || !card || !button) {
        console.error('❌ Elementos não encontrados para retry do prompt:', promptIndex);
        return;
    }

    console.log(`🔄 Tentando enviar novamente o prompt ${promptIndex}: "${song.title}"`);

    // Atualizar interface para mostrar que está tentando novamente
    if (card) card.classList.add('processing');
    if (button) {
        button.disabled = true;
        button.textContent = '🔄 Enviando...';
        button.style.background = '#2196F3';
    }

    updateStatus(`🔄 Tentando enviar novamente: "${song.title}"`, true);

    try {
        // Tentar enviar o prompt novamente
        await populateVEO3AndCreate(song);

        // Se chegou até aqui sem erro, considerar sucesso
        handleAutomationResponse({ success: true, title: song.title });

    } catch (error) {
        console.error(`❌ Erro no retry do prompt ${promptIndex}:`, error);
        handleAutomationResponse({
            success: false,
            error: error.message,
            title: song.title
        });
    } finally {
        // Remover classe de processamento
        if (card) card.classList.remove('processing');
    }
}

function saveState() {
    try {
        if (!chrome.runtime || !chrome.runtime.id) {
            console.warn('VEO3 Automator: Contexto da extensão invalidado, não é possível salvar estado.');
            return;
        }

        const inputText = document.getElementById('inputText');
        const sessionData = {
            savedText: inputText ? inputText.value : '',
            songQueue: songQueue || [],
            generatedVideos: Array.from(generatedVideos),
            errorVideos: Array.from(errorVideos),
            currentAutoIndex: currentAutoIndex || 0,
            isAutomating: isAutomating || false,
            timestamp: new Date().toISOString()
        };

        chrome.storage.local.set({ veo3Automator_session: sessionData }, () => {
            console.log('💾 Sessão salva:', {
                prompts: sessionData.songQueue.length,
                gerados: sessionData.generatedVideos.length,
                erros: sessionData.errorVideos.length
            });
        });
    } catch (error) {
        console.warn('VEO3 Automator: Erro ao salvar estado:', error.message);
    }
}

function loadSavedState() {
    try {
        if (!chrome.runtime || !chrome.runtime.id) {
            console.warn('VEO3 Automator: Contexto da extensão invalidado, não é possível carregar estado.');
            return;
        }

        chrome.storage.local.get(['veo3Automator_session'], function (result) {
            if (chrome.runtime.lastError) {
                console.warn('VEO3 Automator: Erro ao carregar estado:', chrome.runtime.lastError.message);
                return;
            }

            const session = result.veo3Automator_session;
            if (!session) return;

            console.log('🔄 Sessão anterior encontrada:', {
                prompts: session.songQueue?.length || 0,
                gerados: session.generatedVideos?.length || 0,
                erros: session.errorVideos?.length || 0,
                data: session.timestamp
            });

            // Restaurar texto
            const inputText = document.getElementById('inputText');
            if (inputText && session.savedText) {
                inputText.value = session.savedText;
            }

            // Restaurar songQueue e estado
            if (session.songQueue && session.songQueue.length > 0) {
                songQueue = session.songQueue;
                generatedVideos = new Set(session.generatedVideos || []);
                errorVideos = new Set(session.errorVideos || []);
                currentAutoIndex = session.currentAutoIndex || 0;

                // Re-renderizar cards
                renderSongCards(songQueue);

                // Marcar vídeos gerados e com erro nos cards
                markGeneratedAndErrorCards();

                // Mostrar notificação de recuperação
                const totalPrompts = songQueue.length;
                const generated = generatedVideos.size;
                const errors = errorVideos.size;
                const pending = totalPrompts - generated;

                let message = `🔄 Sessão restaurada!\n`;
                message += `📊 Total: ${totalPrompts} prompts\n`;
                if (generated > 0) message += `✅ Gerados: ${generated}\n`;
                if (errors > 0) message += `❌ Erros: ${errors}\n`;
                message += `⏳ Pendentes: ${pending}`;

                updateStatus(message, true);
                console.log('✅ Sessão completamente restaurada!');
            }
        });
    } catch (error) {
        console.warn('VEO3 Automator: Erro ao carregar estado:', error.message);
    }
}

// Função para marcar cards como gerados ou com erro
function markGeneratedAndErrorCards() {
    generatedVideos.forEach(index => {
        const card = document.getElementById(`song-card-${index}`);
        if (card) {
            card.style.opacity = '0.6';
            card.style.borderLeft = '4px solid #4CAF50';
            const btn = card.querySelector('.insert-btn');
            if (btn) {
                btn.textContent = '✅ Gerado';
                btn.style.background = '#4CAF50';
                btn.disabled = false; // Permitir re-gerar
            }
        }
    });

    errorVideos.forEach(index => {
        const card = document.getElementById(`song-card-${index}`);
        if (card) {
            card.style.borderLeft = '4px solid #f44336';
            const btn = card.querySelector('.insert-btn');
            if (btn) {
                btn.textContent = '❌ Erro - Tentar Novamente';
                btn.style.background = '#f44336';
                btn.disabled = false;
            }
        }
    });
}

function saveDelay() {
    try {
        if (!chrome.runtime || !chrome.runtime.id) {
            console.warn('VEO3 Automator: Contexto da extensão invalidado, não é possível salvar delay.');
            return;
        }
        const delay = document.getElementById('delayInput').value;
        chrome.storage.local.set({ veo3Automator_delay: delay });
    } catch (error) {
        console.warn('VEO3 Automator: Erro ao salvar delay:', error.message);
    }
}

function loadSavedDelay() {
    try {
        if (!chrome.runtime || !chrome.runtime.id) {
            console.warn('VEO3 Automator: Contexto da extensão invalidado, não é possível carregar delay.');
            return;
        }
        chrome.storage.local.get(['veo3Automator_delay'], function (result) {
            if (chrome.runtime.lastError) {
                console.warn('VEO3 Automator: Erro ao carregar delay:', chrome.runtime.lastError.message);
                return;
            }
            if (result.veo3Automator_delay) {
                const delayInput = document.getElementById('delayInput');
                if (delayInput) {
                    delayInput.value = result.veo3Automator_delay;
                }
            }
        });
    } catch (error) {
        console.warn('VEO3 Automator: Erro ao carregar delay:', error.message);
    }
}

function updateStatus(message, show = true) {
    const statusContainer = document.getElementById('statusContainer');
    const statusTextElem = document.getElementById('statusText');
    if (statusTextElem && statusContainer) {
        statusTextElem.textContent = message;
        if (show) statusContainer.classList.remove('hidden');
        else statusContainer.classList.add('hidden');
    }
}

/**
 * Atualiza o indicador visual de status da licença na sidebar
 */
function updateLicenseStatusIndicator() {
    try {
        const userDisplay = document.getElementById('userDisplay');
        const headerUserName = document.getElementById('headerUserName');
        const sidebar = document.getElementById('veo3-automator-sidebar');

        // Elementos do header compacto
        const loginBtn = document.getElementById('loginBtn');
        const authLoggedIn = document.getElementById('authLoggedIn');
        const logoutBtnTop = document.getElementById('logoutBtnTop');

        // Elementos do painel de configurações
        const settingsLicenseStatus = document.getElementById('settingsLicenseStatus');
        const settingsUserName = document.getElementById('settingsUserName');
        const settingsPlanName = document.getElementById('settingsPlanName');

        // Atualizar baseado no status global de autenticação
        if (authStatus.isChecking) {
            // Ainda verificando
            if (settingsLicenseStatus) {
                settingsLicenseStatus.textContent = '🔄 Verificando...';
                settingsLicenseStatus.className = 'info-value';
            }
            // Esconder tudo enquanto verifica
            if (loginBtn) loginBtn.classList.add('hidden');
            if (authLoggedIn) authLoggedIn.classList.add('hidden');
            if (logoutBtnTop) logoutBtnTop.classList.add('hidden');
        } else if (authStatus.isAuthenticated) {
            // Usuário AUTENTICADO (com ou sem plano)

            // Atualizar informações do usuário
            if (settingsUserName) {
                settingsUserName.textContent = authStatus.user?.displayName || authStatus.user?.email || 'Usuário';
            }

            if (settingsPlanName) {
                // Determinar nome do plano baseado no tipo de acesso
                let planNameSettings;
                if (authStatus.accessType === 'purchased' || authStatus.plan === 'pro') {
                    planNameSettings = 'Plano PRO';
                } else if (authStatus.hasTrial) {
                    planNameSettings = `🎁 Trial - ${authStatus.trialDaysRemaining} dias`;
                } else if (authStatus.plan === 'vip') {
                    planNameSettings = '⭐ Plano VIP';
                } else if (authStatus.plan === 'basic') {
                    planNameSettings = 'Plano BÁSICO';
                } else {
                    planNameSettings = `Plano ${authStatus.plan.toUpperCase()}`;
                }
                settingsPlanName.textContent = planNameSettings;
            }

            // Header compacto - mostrar usuário logado, esconder login
            if (loginBtn) loginBtn.classList.add('hidden');
            if (logoutBtnTop) logoutBtnTop.classList.remove('hidden');

            // Mostrar área de usuário logado
            if (authLoggedIn) {
                authLoggedIn.classList.remove('hidden');

                // Atualizar informações do usuário
                const authUserPhoto = document.getElementById('authUserPhoto');
                const authUserName = document.getElementById('authUserName');
                const authUserPlan = document.getElementById('authUserPlan');

                if (authUserPhoto && authStatus.user?.photoURL) {
                    authUserPhoto.src = authStatus.user.photoURL;
                    authUserPhoto.alt = authStatus.user.displayName || 'Foto';
                }

                if (authUserName && authStatus.user) {
                    authUserName.textContent = authStatus.user.displayName || authStatus.user.email || 'Usuário';
                }

                if (authUserPlan) {
                    // Determinar nome do plano baseado no tipo de acesso
                    let planName;
                    if (authStatus.accessType === 'purchased' || authStatus.plan === 'pro') {
                        planName = 'PRO';
                    } else if (authStatus.hasTrial) {
                        planName = `TRIAL`;
                    } else if (authStatus.plan === 'vip') {
                        planName = 'VIP';
                    } else if (authStatus.plan === 'basic') {
                        planName = 'BÁSICO';
                    } else {
                        planName = authStatus.plan.toUpperCase();
                    }
                    authUserPlan.textContent = planName;
                }
            }

            // Atualizar status nas configurações
            if (settingsLicenseStatus) {
                if (authStatus.hasAccess) {
                    settingsLicenseStatus.textContent = '✅ Ativo';
                    settingsLicenseStatus.className = 'info-value status-active';
                } else {
                    settingsLicenseStatus.textContent = `⚠️ Plano ${authStatus.plan.toUpperCase()}`;
                    settingsLicenseStatus.className = 'info-value status-inactive';
                }
            }

            // Remover classe no-license do sidebar se tiver acesso
            if (authStatus.hasAccess && sidebar) {
                const content = sidebar.querySelector('#veo3-flow-content');
                if (content) {
                    content.classList.remove('no-license');
                }
            }
        } else {
            // Usuário NÃO AUTENTICADO

            // Esconder nome do usuário
            if (userDisplay) {
                userDisplay.classList.add('hidden');
            }

            // Header compacto - mostrar login, esconder usuário
            if (loginBtn) loginBtn.classList.remove('hidden');
            if (authLoggedIn) authLoggedIn.classList.add('hidden');
            if (logoutBtnTop) logoutBtnTop.classList.add('hidden');

            // Atualizar status nas configurações
            if (settingsLicenseStatus) {
                settingsLicenseStatus.textContent = '⚠️ Não autenticado';
                settingsLicenseStatus.className = 'info-value status-inactive';
            }

            if (settingsUserName) {
                settingsUserName.textContent = '-';
            }

            if (settingsPlanName) {
                settingsPlanName.textContent = 'free';
            }
        }

        // Configurar botões de autenticação
        setupAuthActionButtons();

        // Configurar botões do painel de configurações
        setupSettingsPanel();

    } catch (error) {
        console.error('Erro ao atualizar indicador de licença:', error);
    }
}

/**
 * Configura os botões de ação de autenticação
 */
function setupAuthActionButtons() {
    const loginBtn = document.getElementById('loginBtn');
    const logoutBtnTop = document.getElementById('logoutBtnTop');
    const logoutBtn = document.getElementById('logoutBtn');

    // Botão de login com Google
    if (loginBtn && !loginBtn.hasListener) {
        loginBtn.hasListener = true;
        loginBtn.addEventListener('click', async () => {
            console.log('🔐 Content Script: Botão de login clicado - Enviando mensagem ao background...');

            try {
                // Desabilitar botão durante o processo
                loginBtn.disabled = true;
                loginBtn.textContent = 'Conectando...';

                // Enviar mensagem ao background script para iniciar OAuth
                const response = await chrome.runtime.sendMessage({ type: 'START_LOGIN' });

                console.log('📨 Content Script: Resposta do background:', response);

                if (response.success) {
                    console.log('✅ Content Script: Login realizado com sucesso!');
                    console.log('🔄 Content Script: Recarregando página...');

                    // Pequeno delay para garantir que o storage foi atualizado
                    setTimeout(() => location.reload(), 300);
                } else {
                    throw new Error(response.error || 'Erro desconhecido no login');
                }

            } catch (error) {
                console.error('❌ Content Script: Erro no login:', error);

                // Re-habilitar botão
                loginBtn.disabled = false;
                loginBtn.innerHTML = `
                    <svg width="14" height="14" viewBox="0 0 18 18">
                        <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/>
                        <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"/>
                        <path fill="#FBBC05" d="M3.964 10.71c-.18-.54-.282-1.117-.282-1.71s.102-1.17.282-1.71V4.958H.957C.347 6.173 0 7.548 0 9s.348 2.827.957 4.042l3.007-2.332z"/>
                        <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"/>
                    </svg>
                    <span>Entrar</span>
                `;

                if (error.message && error.message.includes('canceled')) {
                    console.log('ℹ️ Content Script: Login cancelado pelo usuário');
                } else {
                    alert('Erro ao fazer login: ' + error.message);
                }
            }
        });
    }

    // Botão de logout (topo)
    if (logoutBtnTop && !logoutBtnTop.hasListener) {
        logoutBtnTop.hasListener = true;
        logoutBtnTop.addEventListener('click', async () => {
            console.log('🚪 Logout clicado');
            if (confirm('Deseja realmente sair?')) {
                try {
                    await window.authVEO3.logout();
                    location.reload();
                } catch (error) {
                    console.error('Erro ao fazer logout:', error);
                    alert('Erro ao fazer logout. Tente novamente.');
                }
            }
        });
    }

    // Botão de logout (dropdown)
    if (logoutBtn && !logoutBtn.hasListener) {
        logoutBtn.hasListener = true;
        logoutBtn.addEventListener('click', async () => {
            console.log('🚪 Logout clicado (dropdown)');
            if (confirm('Deseja realmente sair?')) {
                try {
                    await window.authVEO3.logout();
                    location.reload();
                } catch (error) {
                    console.error('Erro ao fazer logout:', error);
                    alert('Erro ao fazer logout. Tente novamente.');
                }
            }
        });
    }
}

/**
 * Configura o painel de configurações
 */
function setupSettingsPanel() {
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsPanel = document.getElementById('settingsPanel');
    const closeSettingsBtn = document.getElementById('closeSettingsBtn');
    const settingsDelay = document.getElementById('settingsDelay');

    if (settingsBtn && !settingsBtn.hasListener) {
        settingsBtn.hasListener = true;
        settingsBtn.addEventListener('click', () => {
            if (settingsPanel) {
                settingsPanel.classList.toggle('hidden');

                // Atualizar valor do delay
                if (settingsDelay) {
                    const savedDelay = localStorage.getItem('veo3_delay_seconds') || '3';
                    settingsDelay.value = savedDelay;
                }
            }
        });
    }

    if (closeSettingsBtn && !closeSettingsBtn.hasListener) {
        closeSettingsBtn.hasListener = true;
        closeSettingsBtn.addEventListener('click', () => {
            if (settingsPanel) {
                settingsPanel.classList.add('hidden');
            }
        });
    }

    // Salvar delay quando mudar
    if (settingsDelay && !settingsDelay.hasListener) {
        settingsDelay.hasListener = true;
        settingsDelay.addEventListener('change', (e) => {
            const value = e.target.value;
            localStorage.setItem('veo3_delay_seconds', value);

            // Atualizar também o input de delay principal se existir
            const delayInput = document.getElementById('delayInput');
            if (delayInput) {
                delayInput.value = value;
            }
        });
    }

    // Configuração de Pausa entre Lotes
    const settingsBatchDelay = document.getElementById('settingsBatchDelay');
    if (settingsBatchDelay && !settingsBatchDelay.hasListener) {
        settingsBatchDelay.hasListener = true;

        // Carregar valor salvo
        const savedBatchDelay = localStorage.getItem('veo3_batch_delay_seconds') || '60';
        settingsBatchDelay.value = savedBatchDelay;

        settingsBatchDelay.addEventListener('change', (e) => {
            const value = e.target.value;
            localStorage.setItem('veo3_batch_delay_seconds', value);
            console.log(`⏱️ Pausa entre lotes atualizada para ${value}s`);
        });
    }
}

// Atualizar indicador periodicamente
setInterval(updateLicenseStatusIndicator, 5000); // Atualiza a cada 5 segundos

function waitForElement(selector, timeout = 5000) {
    return new Promise((resolve, reject) => {
        const element = document.querySelector(selector);
        if (element) return resolve(element);
        const observer = new MutationObserver(() => {
            const element = document.querySelector(selector);
            if (element) {
                observer.disconnect();
                resolve(element);
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => {
            observer.disconnect();
            reject(new Error(`Elemento não encontrado: ${selector}`));
        }, timeout);
    });
}

// --- Find and Replace Functionality (usando módulo compartilhado) ---

let findReplaceManager = null;

function setupFindReplaceListeners() {
    // Usar o módulo compartilhado FindReplaceManager
    if (typeof FindReplaceManager !== 'undefined') {
        findReplaceManager = new FindReplaceManager({
            textareaId: 'inputText',
            findInputId: 'findInput',
            replaceInputId: 'replaceInput',
            findBarId: 'findReplaceBar',
            findPrevBtnId: 'findPrevBtn',
            findNextBtnId: 'findNextBtn',
            replaceBtnId: 'replaceBtn',
            replaceAllBtnId: 'replaceAllBtn',
            closeBtnId: 'closeFindBtn',
            findCountId: 'findCount',
            toggleBtnId: 'findReplaceBtn'
        });
        console.log("✅ Find & Replace Manager inicializado no VEO3 Automator");
    } else {
        console.warn("⚠️ FindReplaceManager não está disponível");
    }
}

// ========================================
// SISTEMA DE PERSISTÊNCIA DE SESSÃO
// ========================================

// Iniciar auto-save periódico
function startAutoSave() {
    // Auto-save a cada 30 segundos durante automação
    if (autoSaveInterval) {
        clearInterval(autoSaveInterval);
    }

    autoSaveInterval = setInterval(() => {
        if (isAutomating || songQueue.length > 0) {
            saveState();
        }
    }, 30000); // 30 segundos

    console.log('💾 Auto-save ativado (a cada 30s)');
}

// Parar auto-save
function stopAutoSave() {
    if (autoSaveInterval) {
        clearInterval(autoSaveInterval);
        autoSaveInterval = null;
        console.log('💾 Auto-save desativado');
    }
}

// Marcar vídeo como gerado com sucesso
function markVideoAsGenerated(videoIndex) {
    generatedVideos.add(videoIndex);

    // Atualizar visual do card
    const card = document.getElementById(`song-card-${videoIndex}`);
    if (card) {
        card.style.opacity = '0.6';
        card.style.borderLeft = '4px solid #4CAF50';
        const btn = card.querySelector('.insert-btn');
        if (btn) {
            btn.textContent = '✅ Gerado';
            btn.style.background = '#4CAF50';
            btn.disabled = false;
        }
    }

    // Salvar estado
    saveState();
    console.log(`✅ Vídeo ${videoIndex + 1} marcado como gerado`);
}

// Marcar vídeo como erro
function markVideoAsError(videoIndex) {
    errorVideos.add(videoIndex);

    // Atualizar visual do card
    const card = document.getElementById(`song-card-${videoIndex}`);
    if (card) {
        card.style.borderLeft = '4px solid #f44336';
        const btn = card.querySelector('.insert-btn');
        if (btn) {
            btn.textContent = '❌ Erro - Tentar Novamente';
            btn.style.background = '#f44336';
            btn.disabled = false;
        }
    }

    // Salvar estado
    saveState();
    console.log(`❌ Vídeo ${videoIndex + 1} marcado com erro`);
}

// Proteção contra reload acidental
function setupReloadProtection() {
    window.addEventListener('beforeunload', (e) => {
        // Avisar apenas se houver automação em andamento
        if (isAutomating) {
            const message = '⚠️ Há uma automação em andamento! Você tem certeza que deseja sair?';
            e.preventDefault();
            e.returnValue = message;
            return message;
        }
    });

    console.log('🛡️ Proteção contra reload ativada');
}

// Garantir funcionamento em background (quando usuário muda de aba)
function setupBackgroundSupport() {
    // Prevenir que a página pause quando não está visível
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            console.log('📱 Página em background - automação continua rodando...');
        } else {
            console.log('👁️ Página visível novamente');
        }
    });

    // Manter a página "ativa" mesmo em background
    // Isso evita que o Chrome throttle os timers quando a aba não está visível
    let wakeLockInterval = null;

    const startWakeLock = () => {
        if (wakeLockInterval) return;

        // Intervalo de "heartbeat" para manter a aba ativa
        wakeLockInterval = setInterval(() => {
            if (isAutomating && !isPaused) {
                // Pequena operação para manter a aba ativa (evita throttling do Chrome)
                void Date.now();
            }
        }, 5000); // A cada 5 segundos

        console.log('⏰ Wake lock iniciado - página permanecerá ativa em background');
    };

    const stopWakeLock = () => {
        if (wakeLockInterval) {
            clearInterval(wakeLockInterval);
            wakeLockInterval = null;
            console.log('⏰ Wake lock removido');
        }
    };

    // Iniciar wake lock quando automação começar
    document.addEventListener('automationStart', startWakeLock);
    document.addEventListener('automationStop', stopWakeLock);

    console.log('🌐 Suporte a background ativado');
}

// Limpar sessão salva
function clearSavedSession() {
    try {
        if (!chrome.runtime || !chrome.runtime.id) return;

        chrome.storage.local.remove(['veo3Automator_session'], () => {
            console.log('🗑️ Sessão salva removida');
        });

        generatedVideos.clear();
        errorVideos.clear();
    } catch (error) {
        console.warn('Erro ao limpar sessão:', error);
    }
}

// =======================================================
// ⬇️ SEÇÃO DE DOWNLOADS - Integrado do VEO3 Downloader
// =======================================================

function initDownloadSection() {
    console.log('⬇️ Inicializando seção de downloads...');

    // Inicializar módulo de download de vídeos
    if (typeof window.initVideoDownloader === 'function') {
        window.initVideoDownloader();
        console.log('🎬 Módulo de download de vídeos inicializado');
    }

    // Inicializar módulo de download de imagens
    if (typeof window.initImageDownloader === 'function') {
        window.initImageDownloader();
        console.log('🖼️ Módulo de download de imagens inicializado');
    }

    // Configurar toggle da seção de downloads (expandir/recolher)
    setupDownloadSectionToggle();

    // Inicializar módulo de extensão de cena
    if (typeof window.initSceneExtender === 'function') {
        window.initSceneExtender();
        console.log('→ Módulo de extensão de cena inicializado');
    }

    // Inicializar módulo de Agente de Prompts (Variações)
    if (typeof window.initPromptAgenter === 'function') {
        window.initPromptAgenter();
        console.log('🤖 Módulo de Agente Prompt inicializado');
    }

    console.log('✅ Seção de downloads inicializada com sucesso!');
}

function setupDownloadSectionToggle() {
    const downloadSection = document.getElementById('downloadSection');
    const toggleBtn = document.getElementById('toggleDownloadSection');
    const header = document.querySelector('.download-section-header');

    if (!downloadSection || !toggleBtn) return;

    // Carregar estado salvo
    try {
        if (chrome.runtime && chrome.runtime.id) {
            chrome.storage.local.get(['downloadSectionCollapsed'], (result) => {
                if (result.downloadSectionCollapsed) {
                    downloadSection.classList.add('collapsed');
                    toggleBtn.textContent = '▶';
                }
            });
        }
    } catch (error) {
        console.warn('Erro ao carregar estado da seção de downloads:', error);
    }

    // Handler de clique no header
    const handleToggle = () => {
        downloadSection.classList.toggle('collapsed');
        const isCollapsed = downloadSection.classList.contains('collapsed');
        toggleBtn.textContent = isCollapsed ? '▶' : '▼';

        // Salvar estado
        try {
            if (chrome.runtime && chrome.runtime.id) {
                chrome.storage.local.set({ downloadSectionCollapsed: isCollapsed });
            }
        } catch (error) {
            console.warn('Erro ao salvar estado da seção de downloads:', error);
        }
    };

    if (header) {
        header.addEventListener('click', handleToggle);
    }
}