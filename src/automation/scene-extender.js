// ====================================================
// VEO3 AUTOMATOR - SCENE EXTENDER MODULE v5
// Modo de Extensao de Cenas - SEMPRE clica em + e Estender
// ====================================================

// Configuracoes do Scene Extender
const CONFIG_SCENE_EXT = {
    DELAY_BETWEEN_ACTIONS: 1000,
    MAX_RETRIES: 3,
    DEBUG: true,
    CHECK_INTERVAL: 5000, // Verificar a cada 5 segundos
    MAX_WAIT_TIME: 600000 // 10 minutos max por video
};

// Sistema de log
const logSceneExt = {
    info: (...args) => CONFIG_SCENE_EXT.DEBUG && console.log('[Scene-Ext]', ...args),
    success: (...args) => CONFIG_SCENE_EXT.DEBUG && console.log('[Scene-Ext] OK:', ...args),
    error: (...args) => CONFIG_SCENE_EXT.DEBUG && console.error('[Scene-Ext] ERRO:', ...args),
    warn: (...args) => CONFIG_SCENE_EXT.DEBUG && console.warn('[Scene-Ext] AVISO:', ...args)
};

// Estado global
let isSceneExtensionModeActive = false;
let isSceneExtensionRunning = false;
let sceneExtensionPaused = false;
let currentScenePromptIndex = 0;
let totalScenePrompts = 0;

// LOCK para evitar multiplas execucoes
let sceneExtensionLock = false;

// Funcao auxiliar para esperar
function sleepSceneExt(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// === VERIFICAR SE MODO ESTA ATIVO ===

function isSceneExtensionEnabled() {
    return isSceneExtensionModeActive;
}

// === SELETORES CORRETOS (fornecidos pelo usuario) ===

// Botao "Criacao de cenas" - para entrar no modo correto
function findSceneCreationButton() {
    // Procura pelo botao com texto "Criação de cenas" ou "Scene creation"
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
        const text = (btn.textContent || '').trim();
        if (text.includes('Criação de cenas') || text.includes('Scene creation') || text.includes('cenas')) {
            logSceneExt.info('Botao "Criacao de cenas" encontrado');
            return btn;
        }
    }

    // Fallback: procura pela classe especifica
    const btnByClass = document.querySelector('button.sc-da5b7836-6');
    if (btnByClass) {
        logSceneExt.info('Botao "Criacao de cenas" encontrado (por classe)');
        return btnByClass;
    }

    logSceneExt.warn('Botao "Criacao de cenas" NAO encontrado');
    return null;
}

// Verifica se ja esta no modo de criacao de cenas (URL contem /scenes/)
function isInSceneCreationMode() {
    return window.location.href.includes('/scenes/');
}

// Clica no botao "Criacao de cenas" se nao estiver no modo
async function enterSceneCreationMode() {
    if (isInSceneCreationMode()) {
        logSceneExt.info('Ja esta no modo de criacao de cenas');
        return true;
    }

    const btn = findSceneCreationButton();
    if (btn) {
        logSceneExt.info('Clicando em "Criacao de cenas"...');
        btn.click();

        // Aguarda a navegacao
        await sleepSceneExt(2000);

        // Verifica se entrou no modo
        if (isInSceneCreationMode()) {
            logSceneExt.success('Entrou no modo de criacao de cenas!');
            return true;
        } else {
            logSceneExt.warn('Clicou mas nao entrou no modo de cenas');
            return false;
        }
    }

    logSceneExt.warn('Nao foi possivel entrar no modo de criacao de cenas');
    return false;
}

// Botao + para adicionar clip
function findAddClipButton() {
    // Seletor especifico fornecido pelo usuario
    const btn = document.getElementById('PINHOLE_ADD_CLIP_CARD_ID');
    if (btn) {
        logSceneExt.info('Botao + encontrado (PINHOLE_ADD_CLIP_CARD_ID)');
        return btn;
    }

    // Fallback: procura pelo icone add
    const buttons = document.querySelectorAll('button');
    for (const b of buttons) {
        const icon = b.querySelector('i.material-icons');
        if (icon && icon.textContent.trim() === 'add') {
            logSceneExt.info('Botao + encontrado via icone');
            return b;
        }
    }

    logSceneExt.warn('Botao + NAO encontrado');
    return null;
}

// Menu "Estender..." dentro do dropdown do botao +
function findExtendMenuItem() {
    // Procura pelo menuitem que contem "Estender"
    const menuItems = document.querySelectorAll('[role="menuitem"]');
    for (const item of menuItems) {
        const text = item.textContent || '';
        if (text.includes('Estender') || text.includes('Extend')) {
            logSceneExt.info('Menu "Estender" encontrado');
            return item;
        }
    }

    logSceneExt.warn('Menu Estender NAO encontrado');
    return null;
}

// Campo de prompt - textarea principal
function findPromptFieldSceneExt() {
    // Primeiro tenta o textarea principal
    const textarea = document.getElementById('PINHOLE_TEXT_AREA_ELEMENT_ID');
    if (textarea) {
        logSceneExt.info('Campo de prompt encontrado (PINHOLE_TEXT_AREA_ELEMENT_ID)');
        return textarea;
    }

    // Fallback
    const selectors = [
        'textarea[placeholder*="vídeo"]',
        'textarea[placeholder*="video"]',
        'textarea[placeholder*="seguir"]',
        'textarea'
    ];

    for (const selector of selectors) {
        const field = document.querySelector(selector);
        if (field && field.offsetParent !== null) { // Verifica se esta visivel
            logSceneExt.info('Campo de prompt encontrado:', selector);
            return field;
        }
    }

    logSceneExt.warn('Campo de prompt NAO encontrado');
    return null;
}

// Botao de enviar (arrow_forward)
function findSendButtonSceneExt() {
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
        const icon = btn.querySelector('i.google-symbols, i.material-icons');
        if (icon) {
            const iconText = icon.textContent.trim();
            if (iconText === 'arrow_forward' || iconText === 'send') {
                // Verifica se o botao nao esta desabilitado
                if (!btn.disabled) {
                    logSceneExt.info('Botao de enviar encontrado');
                    return btn;
                }
            }
        }
    }

    logSceneExt.warn('Botao de enviar NAO encontrado ou desabilitado');
    return null;
}

// === DETECCAO DE PROGRESSO DO VIDEO ATUAL ===

// Conta quantos videos existem na timeline
function countVideosInTimeline() {
    const videoContainers = document.querySelectorAll('.sc-962285be-4');
    return videoContainers.length;
}

// Verifica o progresso da geracao - BUSCA ESPECIFICA por porcentagem
function getVideoProgressSceneExt() {
    // Procura especificamente por elementos que mostram porcentagem de geracao
    // Esses elementos geralmente aparecem em um container especifico durante a geracao

    // Seletores conhecidos para progresso
    const progressSelectors = [
        '.sc-b546f8b9-4', // Classe especifica de progresso
        '.sc-dd6abb21-0',
        '.sc-dd6abb21-1',
        '[class*="progress"]'
    ];

    for (const selector of progressSelectors) {
        const elements = document.querySelectorAll(selector);
        for (const el of elements) {
            const text = (el.textContent || '').trim();
            const match = text.match(/^(\d+)%$/);
            if (match) {
                const progress = parseInt(match[1]);
                return progress;
            }
        }
    }

    // Busca generica por texto de porcentagem (mais arriscado)
    const allSpans = document.querySelectorAll('span, div');
    for (const el of allSpans) {
        if (el.children.length === 0) {
            const text = (el.textContent || '').trim();
            if (/^\d+%$/.test(text)) {
                const progress = parseInt(text);
                // Ignora 100% pois pode ser de video anterior
                if (progress < 100 && progress > 0) {
                    return progress;
                }
            }
        }
    }

    return null;
}

// Verifica se ha video em geracao (mostrando porcentagem)
function isVideoGenerating() {
    const progress = getVideoProgressSceneExt();
    if (progress !== null && progress < 100) {
        return true;
    }

    // Verifica se ha algum indicador visual de geracao
    const generatingIndicators = document.querySelectorAll('.sc-dd6abb21-0, .sc-dd6abb21-1, [class*="generating"], [class*="loading"]');
    for (const indicator of generatingIndicators) {
        if (indicator.offsetParent !== null) { // Esta visivel
            const text = indicator.textContent || '';
            if (text.match(/\d+%/) || text.includes('Gerando') || text.includes('Generating')) {
                return true;
            }
        }
    }

    return false;
}

// Aguarda o video ser gerado
// LOGICA: Se nao ha indicador de porcentagem = video terminou
async function waitForVideoGenerationSceneExt(initialVideoCount) {
    const startTime = Date.now();
    let lastProgress = -1;
    let hadProgressIndicator = false; // Indica se ja vimos algum indicador de progresso
    let noIndicatorCount = 0;
    const NO_INDICATOR_THRESHOLD = 2; // 2 verificacoes sem indicador APOS ter visto progresso = concluido

    logSceneExt.info('Aguardando geracao do video...');
    logSceneExt.info(`Videos na timeline antes: ${initialVideoCount}`);
    updateSceneExtStatus('Aguardando geracao...');

    // =====================================================
    // FASE 1: Aguarda 30 segundos iniciais (verificando a cada 5s)
    // O video demora um pouco para comecar a gerar
    // =====================================================
    logSceneExt.info('FASE 1: Aguardando 30 segundos iniciais...');
    updateSceneExtStatus('Aguardando geracao iniciar...');

    for (let i = 0; i < 6; i++) {
        await sleepSceneExt(5000); // 5 segundos x 6 = 30 segundos

        if (!isSceneExtensionRunning || sceneExtensionPaused) {
            return false;
        }

        const progress = getVideoProgressSceneExt();
        if (progress !== null && progress > 0) {
            hadProgressIndicator = true;
            lastProgress = progress;
            updateSceneExtStatus(`Gerando video... ${progress}%`);
            logSceneExt.info(`Progresso detectado: ${progress}%`);
        }

        // Se ja detectou um novo video na timeline, terminou!
        const currentCount = countVideosInTimeline();
        if (currentCount > initialVideoCount) {
            logSceneExt.success(`Novo video detectado! (${initialVideoCount} -> ${currentCount})`);
            updateSceneExtStatus('Video concluido!');
            return true;
        }
    }

    // =====================================================
    // FASE 2: Verificacao mais frequente (a cada 3 segundos)
    // Nessa fase o video deve estar perto de terminar
    // =====================================================
    logSceneExt.info('FASE 2: Verificacao frequente (a cada 3s)...');

    while (Date.now() - startTime < CONFIG_SCENE_EXT.MAX_WAIT_TIME) {
        if (!isSceneExtensionRunning || sceneExtensionPaused) {
            return false;
        }

        const progress = getVideoProgressSceneExt();
        const currentVideoCount = countVideosInTimeline();

        logSceneExt.info(`Status: progresso=${progress}%, videos=${currentVideoCount}, hadIndicator=${hadProgressIndicator}`);

        // METODO 1: Novo video apareceu na timeline
        if (currentVideoCount > initialVideoCount) {
            logSceneExt.success(`Novo video detectado! (${initialVideoCount} -> ${currentVideoCount})`);
            updateSceneExtStatus('Video concluido!');
            await sleepSceneExt(1000);
            return true;
        }

        // METODO 2: Se tiver progresso, atualiza e continua
        if (progress !== null && progress > 0) {
            hadProgressIndicator = true;
            noIndicatorCount = 0; // Reset

            if (progress !== lastProgress) {
                lastProgress = progress;
                updateSceneExtStatus(`Gerando video... ${progress}%`);
            }
        } else {
            // METODO 3: Sem indicador de progresso
            // Se JA VIMOS progresso antes e agora nao tem mais = VIDEO TERMINOU
            if (hadProgressIndicator) {
                noIndicatorCount++;
                logSceneExt.info(`Sem indicador apos ter progresso (${noIndicatorCount}/${NO_INDICATOR_THRESHOLD})`);

                if (noIndicatorCount >= NO_INDICATOR_THRESHOLD) {
                    logSceneExt.success('VIDEO CONCLUIDO! (indicador de progresso desapareceu)');
                    updateSceneExtStatus('Video concluido!');
                    await sleepSceneExt(1500);
                    return true;
                }
            } else {
                // Ainda nao vimos progresso - video pode estar na fila
                logSceneExt.info('Aguardando geracao iniciar...');
            }
        }

        await sleepSceneExt(3000); // Verifica a cada 3 segundos na fase 2
    }

    logSceneExt.warn('Tempo maximo de espera atingido');
    // Mesmo com timeout, considera que terminou para nao travar
    return true;
}

// Seleciona o ultimo video na timeline
function selectLatestVideoInTimeline() {
    // ESTRATEGIA 1: Seletor da timeline de miniaturas (fornecido pelo usuario)
    const thumbnailContainers = document.querySelectorAll('.sc-624db470-0');
    if (thumbnailContainers.length > 0) {
        const lastThumbnail = thumbnailContainers[thumbnailContainers.length - 1];
        lastThumbnail.click();
        logSceneExt.success(`Ultimo video selecionado via .sc-624db470-0 (${thumbnailContainers.length} items)`);
        return true;
    }

    // ESTRATEGIA 2: Procura todos os containers de video na timeline
    const videoContainers = document.querySelectorAll('.sc-962285be-4');
    if (videoContainers.length > 0) {
        const lastVideo = videoContainers[videoContainers.length - 1];
        lastVideo.click();
        logSceneExt.success(`Ultimo video selecionado via .sc-962285be-4 (${videoContainers.length} videos)`);
        return true;
    }

    // ESTRATEGIA 3: Fallback - tenta selecionar por data-item-index
    const containers = document.querySelectorAll('[data-item-index]');
    let maxIndex = -1;
    let lastContainer = null;

    for (const container of containers) {
        const index = parseInt(container.getAttribute('data-item-index') || '-1');
        if (index > maxIndex && container.querySelector('video')) {
            maxIndex = index;
            lastContainer = container;
        }
    }

    if (lastContainer) {
        lastContainer.click();
        logSceneExt.success(`Video com index ${maxIndex} selecionado`);
        return true;
    }

    logSceneExt.warn('Nao foi possivel selecionar o ultimo video');
    return false;
}

// === FUNCAO PRINCIPAL DE EXTENSAO DE CENA ===

async function extendSceneWithPrompt(prompt, index, total) {
    logSceneExt.info(`========================================`);
    logSceneExt.info(`=== CENA ${index + 1}/${total} ===`);
    logSceneExt.info(`========================================`);
    updateSceneExtProgress(index + 1, total);

    // Conta videos antes de iniciar
    const videosAntes = countVideosInTimeline();
    logSceneExt.info(`Videos na timeline: ${videosAntes}`);

    try {
        // SEMPRE precisa clicar em + e Estender para TODOS os prompts
        // porque estamos ESTENDENDO um video existente

        // PASSO 1: Clicar no botao +
        logSceneExt.info('PASSO 1: Clicando no botao +');
        updateSceneExtStatus('Clicando no botao +...');

        const addBtn = findAddClipButton();
        if (!addBtn) {
            throw new Error('Botao + nao encontrado. Verifique se ha um video selecionado na timeline.');
        }

        addBtn.click();
        await sleepSceneExt(1500); // Aguarda menu abrir

        // PASSO 2: Selecionar "Estender..." no menu
        logSceneExt.info('PASSO 2: Selecionando "Estender..."');
        updateSceneExtStatus('Selecionando Estender...');

        // Aguarda o menu aparecer completamente
        await sleepSceneExt(800);

        const extendItem = findExtendMenuItem();
        if (!extendItem) {
            throw new Error('Menu Estender nao encontrado. O menu abriu?');
        }

        extendItem.click();
        await sleepSceneExt(1500); // Aguarda interface de extensao abrir

        // PASSO 3: Inserir o prompt
        logSceneExt.info('PASSO 3: Inserindo prompt');
        updateSceneExtStatus('Inserindo prompt...');

        // Aguarda o campo aparecer
        await sleepSceneExt(500);

        const promptField = findPromptFieldSceneExt();
        if (!promptField) {
            throw new Error('Campo de prompt nao encontrado');
        }

        // Limpa e insere o prompt
        promptField.value = '';
        promptField.value = prompt;
        promptField.dispatchEvent(new Event('input', { bubbles: true }));
        promptField.dispatchEvent(new Event('change', { bubbles: true }));

        logSceneExt.info(`Prompt inserido: "${prompt.substring(0, 50)}..."`);
        await sleepSceneExt(500);

        // PASSO 4: Enviar o prompt
        logSceneExt.info('PASSO 4: Enviando prompt');
        updateSceneExtStatus('Enviando...');

        const sendBtn = findSendButtonSceneExt();
        if (!sendBtn) {
            throw new Error('Botao de enviar nao encontrado');
        }

        sendBtn.click();
        logSceneExt.success('Prompt enviado!');
        await sleepSceneExt(2000);

        // PASSO 5: AGUARDAR a geracao do video (CRITICO!)
        logSceneExt.info('PASSO 5: AGUARDANDO geracao do video...');
        updateSceneExtStatus('Gerando video...');

        const gerado = await waitForVideoGenerationSceneExt(videosAntes);

        if (!gerado) {
            if (sceneExtensionPaused) {
                return 'paused';
            }
            logSceneExt.warn('Aviso: Video pode nao ter sido gerado completamente');
        }

        // PASSO 6: Selecionar o novo video
        logSceneExt.info('PASSO 6: Selecionando novo video');
        updateSceneExtStatus('Selecionando video...');

        await sleepSceneExt(2000);
        selectLatestVideoInTimeline();
        await sleepSceneExt(1000);

        logSceneExt.success(`CENA ${index + 1}/${total} CONCLUIDA!`);
        return 'success';

    } catch (err) {
        logSceneExt.error(`Erro na cena ${index + 1}: ${err.message}`);
        return 'error';
    }
}

// === FUNCAO PRINCIPAL - CHAMADA PELO CONTENT.JS ===

async function runSceneExtensionAutomation(prompts) {
    // LOCK para evitar multiplas execucoes
    if (sceneExtensionLock) {
        logSceneExt.warn('Automacao ja esta em execucao! Ignorando chamada duplicada.');
        return false;
    }

    if (!isSceneExtensionModeActive) {
        logSceneExt.warn('Modo de extensao nao esta ativo');
        return false;
    }

    if (prompts.length === 0) {
        logSceneExt.error('Nenhum prompt para processar');
        return false;
    }

    // Verifica se esta no modo de criacao de cenas
    if (!isInSceneCreationMode()) {
        logSceneExt.info('Entrando no modo de criacao de cenas...');
        const entrou = await enterSceneCreationMode();
        if (!entrou) {
            logSceneExt.error('Nao foi possivel entrar no modo de criacao de cenas!');
            updateSceneExtStatus('Erro: Clique em "Criacao de cenas" primeiro');
            return false;
        }
        // Aguarda a interface carregar apos entrar no modo
        await sleepSceneExt(3000);
    }

    // Ativa o LOCK
    sceneExtensionLock = true;
    logSceneExt.info(`============================================`);
    logSceneExt.info(`INICIANDO EXTENSAO DE CENA - ${prompts.length} prompts`);
    logSceneExt.info(`============================================`);

    totalScenePrompts = prompts.length;
    currentScenePromptIndex = 0;
    isSceneExtensionRunning = true;
    sceneExtensionPaused = false;

    updateSceneExtButton('running');
    showSceneExtStatusArea();

    try {
        // Processa cada prompt SEQUENCIALMENTE
        for (let i = 0; i < prompts.length; i++) {
            if (!isSceneExtensionRunning) {
                logSceneExt.info('Automacao interrompida pelo usuario');
                break;
            }

            currentScenePromptIndex = i;
            const result = await extendSceneWithPrompt(prompts[i], i, prompts.length);

            if (result === 'paused') {
                logSceneExt.info('Processo pausado pelo usuario');
                sceneExtensionLock = false;
                return false;
            }

            if (result === 'error') {
                logSceneExt.warn(`Erro na cena ${i + 1}, tentando continuar...`);
                // Aguarda um pouco antes de tentar o proximo
                await sleepSceneExt(3000);
            }

            // Aguarda entre prompts (exceto no ultimo)
            if (i < prompts.length - 1 && isSceneExtensionRunning) {
                logSceneExt.info('Aguardando 3s antes do proximo prompt...');
                await sleepSceneExt(3000);
            }
        }

        if (isSceneExtensionRunning) {
            logSceneExt.success(`============================================`);
            logSceneExt.success(`EXTENSAO DE CENA CONCLUIDA! ${prompts.length} cenas`);
            logSceneExt.success(`============================================`);
            updateSceneExtButton('completed');
            updateSceneExtStatus(`Concluido! ${prompts.length} cenas`);
        }

    } finally {
        // Sempre libera o LOCK
        isSceneExtensionRunning = false;
        sceneExtensionLock = false;
    }

    return true;
}

// === CONTROLE DO PROCESSO ===

function stopSceneExtension() {
    isSceneExtensionRunning = false;
    sceneExtensionPaused = true;
    sceneExtensionLock = false;
    updateSceneExtButton('paused');
    updateSceneExtStatus('Pausado');
    logSceneExt.warn('Extensao de cena PAUSADA');
}

// === INTERFACE - Toggle do modo ===

async function toggleSceneExtensionMode(enabled, skipSaveAndNavigation = false) {
    isSceneExtensionModeActive = enabled;

    // Atualiza o texto do botao principal
    const mainBtn = document.getElementById('autoInsertBtn');
    if (mainBtn) {
        if (enabled) {
            mainBtn.textContent = 'Iniciar Extensao de Cena';
            mainBtn.classList.add('scene-ext-mode');
        } else {
            mainBtn.textContent = 'Gerar Todos';
            mainBtn.classList.remove('scene-ext-mode');
        }
    }

    // Mostra/esconde area de status
    const statusArea = document.getElementById('sceneExtStatusArea');
    if (statusArea) {
        statusArea.style.display = enabled ? 'block' : 'none';
    }

    logSceneExt.info(`Modo de extensao ${enabled ? 'ATIVADO' : 'DESATIVADO'}`);

    // Se skipSaveAndNavigation = true, nao salva nem navega (usado na restauracao)
    if (skipSaveAndNavigation) {
        return;
    }

    // IMPORTANTE: Salvar estado ANTES de qualquer navegacao
    await saveSceneExtToggleState(enabled);

    // Se ativou o modo, entra automaticamente no modo de criacao de cenas
    if (enabled) {
        logSceneExt.info('Verificando se precisa entrar no modo de criacao de cenas...');
        const entrou = await enterSceneCreationMode();
        if (!entrou && !isInSceneCreationMode()) {
            logSceneExt.warn('Atencao: Nao esta no modo de criacao de cenas. Clique manualmente em "Criacao de cenas".');
            updateSceneExtStatus('Clique em "Criacao de cenas" primeiro');
        }
    }
}

// === UI HELPERS ===

function updateSceneExtButton(state) {
    const mainBtn = document.getElementById('autoInsertBtn');
    if (!mainBtn) return;

    switch(state) {
        case 'running':
            mainBtn.textContent = 'Parar Extensao';
            mainBtn.classList.add('stop');
            mainBtn.classList.remove('scene-ext-mode');
            break;
        case 'paused':
            mainBtn.textContent = 'Continuar Extensao';
            mainBtn.classList.remove('stop');
            mainBtn.classList.add('scene-ext-mode');
            break;
        case 'completed':
            mainBtn.textContent = 'Extensao Concluida!';
            mainBtn.classList.remove('stop');
            mainBtn.classList.add('completed');
            setTimeout(() => {
                if (isSceneExtensionModeActive) {
                    mainBtn.textContent = 'Iniciar Extensao de Cena';
                    mainBtn.classList.remove('completed');
                    mainBtn.classList.add('scene-ext-mode');
                }
            }, 5000);
            break;
        default:
            if (isSceneExtensionModeActive) {
                mainBtn.textContent = 'Iniciar Extensao de Cena';
                mainBtn.classList.add('scene-ext-mode');
            }
            mainBtn.classList.remove('stop', 'completed');
    }
}

function updateSceneExtProgress(current, total) {
    const progressEl = document.getElementById('scene-extension-progress');
    if (progressEl) {
        progressEl.textContent = `Cena ${current}/${total}`;
        progressEl.classList.remove('hidden');
    }
}

function updateSceneExtStatus(status) {
    const statusEl = document.getElementById('scene-extension-status');
    if (statusEl) {
        statusEl.textContent = status;
        statusEl.classList.remove('hidden');
    }
    logSceneExt.info(`Status: ${status}`);
}

function showSceneExtStatusArea() {
    const area = document.getElementById('sceneExtStatusArea');
    if (area) {
        area.style.display = 'block';
    }
}

// Salva estado do toggle no storage (retorna Promise)
async function saveSceneExtToggleState(enabled) {
    try {
        if (chrome && chrome.storage && chrome.storage.local && chrome.runtime && chrome.runtime.id) {
            return new Promise((resolve) => {
                try {
                    chrome.storage.local.set({ 'sceneExtensionModeEnabled': enabled }, () => {
                        if (chrome.runtime.lastError) {
                            logSceneExt.warn('Erro ao salvar estado:', chrome.runtime.lastError.message);
                            resolve(false);
                        } else {
                            logSceneExt.info(`Estado do toggle salvo: ${enabled}`);
                            resolve(true);
                        }
                    });
                } catch (e) {
                    logSceneExt.warn('Erro ao acessar storage:', e.message);
                    resolve(false);
                }
            });
        }
    } catch (e) {
        logSceneExt.warn('Nao foi possivel salvar estado do toggle:', e.message);
    }
    return false;
}

// Carrega estado do toggle do storage
async function loadSceneExtToggleState() {
    try {
        if (chrome && chrome.storage && chrome.storage.local && chrome.runtime && chrome.runtime.id) {
            return new Promise((resolve) => {
                try {
                    chrome.storage.local.get(['sceneExtensionModeEnabled'], (result) => {
                        if (chrome.runtime.lastError) {
                            logSceneExt.warn('Erro ao carregar estado:', chrome.runtime.lastError.message);
                            resolve(false);
                        } else {
                            const enabled = result.sceneExtensionModeEnabled === true;
                            logSceneExt.info(`Estado do toggle carregado: ${enabled}`);
                            resolve(enabled);
                        }
                    });
                } catch (e) {
                    logSceneExt.warn('Erro ao acessar storage:', e.message);
                    resolve(false);
                }
            });
        }
    } catch (e) {
        logSceneExt.warn('Nao foi possivel carregar estado do toggle:', e.message);
    }
    return false;
}

// Inicializacao
async function initSceneExtender() {
    logSceneExt.success('Modulo Scene Extender v5 inicializado');

    // Reset do lock na inicializacao
    sceneExtensionLock = false;
    isSceneExtensionRunning = false;
    sceneExtensionPaused = false;

    // Setup do toggle - SEMPRE configurar, independente de erros
    const modeToggle = document.getElementById('scene-extension-mode-toggle');
    if (modeToggle) {
        // PRIMEIRO: Configura o listener do toggle (ANTES de qualquer await)
        modeToggle.onchange = async (e) => {
            // toggleSceneExtensionMode agora cuida de salvar o estado
            await toggleSceneExtensionMode(e.target.checked);
        };
        logSceneExt.info('Listener do toggle configurado');

        // DEPOIS: Tenta carregar estado salvo
        try {
            const savedState = await loadSceneExtToggleState();

            // Restaura estado salvo
            if (savedState) {
                modeToggle.checked = true;
                // Usa skipSaveAndNavigation=true para nao navegar novamente
                await toggleSceneExtensionMode(true, true);
                logSceneExt.info('Toggle restaurado como ATIVO (ja esta no modo de cenas)');
            } else {
                // Verifica se o toggle UI esta marcado (fallback)
                if (modeToggle.checked) {
                    await toggleSceneExtensionMode(true, true);
                    logSceneExt.info('Toggle detectado como ATIVO via UI');
                }
            }
        } catch (e) {
            logSceneExt.warn('Erro ao restaurar estado do toggle:', e.message);
            // Fallback: verifica estado atual do toggle na UI
            if (modeToggle.checked) {
                await toggleSceneExtensionMode(true, true);
                logSceneExt.info('Toggle detectado como ATIVO via UI (fallback)');
            }
        }
    }

    logSceneExt.info(`Estado final: isSceneExtensionModeActive = ${isSceneExtensionModeActive}`);
}

// Exporta funcoes para uso global
window.initSceneExtender = initSceneExtender;
window.isSceneExtensionEnabled = isSceneExtensionEnabled;
window.runSceneExtensionAutomation = runSceneExtensionAutomation;
window.stopSceneExtension = stopSceneExtension;
window.toggleSceneExtensionMode = toggleSceneExtensionMode;
window.isSceneExtensionRunning = () => isSceneExtensionRunning;
