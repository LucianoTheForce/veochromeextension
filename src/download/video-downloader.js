// ====================================================
// VEO3 AUTOMATOR - VIDEO DOWNLOADER MODULE
// Integrado do VEO3 Downloader
// ====================================================

// Configurações de download de vídeos
const CONFIG_VIDEO_DL = {
    DELAY_BETWEEN_VIDEOS: 1000,
    MAX_RETRIES: 3,
    DEBUG: true,
    WAIT_TIMEOUT: 5000
};

// Sistema de log para download de vídeos
const logVideoDL = {
    info: (...args) => CONFIG_VIDEO_DL.DEBUG && console.log('[Video-DL]', ...args),
    success: (...args) => CONFIG_VIDEO_DL.DEBUG && console.log('[Video-DL]', ...args),
    error: (...args) => CONFIG_VIDEO_DL.DEBUG && console.error('[Video-DL]', ...args),
    warn: (...args) => CONFIG_VIDEO_DL.DEBUG && console.warn('[Video-DL]', ...args)
};

// Estado global para controlar o processo de download de vídeos
let isVideoDownloadProcessRunning = false;
let isVideoWatchModeActive = false;
let videoWatchModeObserver = null;
let processedVideoContainers = new Set();
let downloadedVideoCount = 0;
let isVideoPaused = false;

// Função auxiliar para esperar
function sleepVideoDL(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Função para esperar por um elemento ou condição
async function waitForVideoDL(predicate, timeout = CONFIG_VIDEO_DL.WAIT_TIMEOUT, interval = 100) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
        const result = predicate();
        if (result) return result;
        await sleepVideoDL(interval);
    }
    logVideoDL.warn(`A condição de espera não foi atendida após ${timeout}ms`);
    return null;
}

// --- Funções de busca de elementos ---

function findAllVideoContainersDL() {
    const containers = Array.from(document.querySelectorAll('[data-item-index]'));
    logVideoDL.info(`Seletor [data-item-index] encontrou ${containers.length} containers.`);
    return containers.filter(container => container.querySelector('video'));
}

function isVideoProcessingDL(container) {
    const progressElements = container.querySelectorAll('.sc-dd6abb21-0.jvYyvA, .sc-dd6abb21-1.iEQNVH');
    if (progressElements.length > 0) {
        for (const elem of progressElements) {
            if (elem.textContent && elem.textContent.match(/\d+%/)) {
                return true;
            }
        }
    }
    return false;
}

function findDownloadButtonDL(container) {
    if (isVideoProcessingDL(container)) {
        return null;
    }

    const buttons = Array.from(container.querySelectorAll('button'));
    return buttons.find(btn => {
        const icon = btn.querySelector('i.google-symbols');
        if (icon && icon.textContent.trim() === 'download') return true;

        const span = btn.querySelector('span');
        return span && span.textContent.toLowerCase().includes('baixar');
    });
}

function findResolutionOptionDL() {
    const keywords = ['tamanho original', 'resolução ampliada', '1080p', '720p'];
    const items = Array.from(document.querySelectorAll('[role="menuitem"], button'));
    return items.find(item => {
        const text = (item.textContent || '').toLowerCase().trim();
        return keywords.some(keyword => text.includes(keyword));
    });
}

// --- Lógica de Download ---

async function downloadSingleVideoDL(container, retryCount = 0) {
    if (!isVideoDownloadProcessRunning) return false;
    if (container.dataset.downloaded === 'true') {
        logVideoDL.info('Vídeo já foi baixado, pulando.');
        return true;
    }

    if (isVideoProcessingDL(container)) {
        logVideoDL.warn('Vídeo ainda está sendo processado (mostrando %), pulando por enquanto.');
        return false;
    }

    if (retryCount >= CONFIG_VIDEO_DL.MAX_RETRIES) {
        logVideoDL.error('Máximo de tentativas atingido para o vídeo. Pulando.');
        container.dataset.downloadStatus = 'failed';
        return false;
    }

    logVideoDL.info(`Iniciando download (tentativa ${retryCount + 1}/${CONFIG_VIDEO_DL.MAX_RETRIES})`);

    try {
        const downloadBtn = await waitForVideoDL(() => findDownloadButtonDL(container));
        if (!downloadBtn) throw new Error('Botão de download não encontrado.');
        logVideoDL.success('Botão de download encontrado.');

        container.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        await sleepVideoDL(200);

        downloadBtn.click();

        const resolutionOption = await waitForVideoDL(findResolutionOptionDL);
        if (!resolutionOption) throw new Error('Opção de resolução não encontrada no menu.');
        logVideoDL.success(`Opção de resolução encontrada: "${resolutionOption.textContent.trim()}"`);

        resolutionOption.click();
        container.dataset.downloaded = 'true';
        logVideoDL.success('Download iniciado com sucesso!');
        return true;

    } catch (err) {
        logVideoDL.error(`Falha na tentativa ${retryCount + 1}: ${err.message}`);
        await sleepVideoDL(1000);
        return downloadSingleVideoDL(container, retryCount + 1);
    }
}

function stopVideoDownloadProcess() {
    isVideoDownloadProcessRunning = false;
    isVideoPaused = true;
    updateVideoDownloadButton('paused');
    logVideoDL.warn('O processo de download foi pausado pelo usuário.');
}

async function downloadAllVideosDL() {
    if (!isVideoPaused) {
        processedVideoContainers = new Set();
        downloadedVideoCount = 0;
    }

    isVideoDownloadProcessRunning = true;
    isVideoPaused = false;

    updateVideoDownloadButton('downloading');
    logVideoDL.info('Iniciando processo dinâmico de varredura e download...');

    let stableScrolls = 0;
    const STABILITY_THRESHOLD = 3;

    while (stableScrolls < STABILITY_THRESHOLD && isVideoDownloadProcessRunning) {
        const currentContainers = findAllVideoContainersDL();
        const newContainers = currentContainers.filter(c => !processedVideoContainers.has(c));

        if (newContainers.length > 0) {
            stableScrolls = 0;
            logVideoDL.success(`Encontrados ${newContainers.length} novos vídeos.`);

            for (const container of newContainers) {
                if (!isVideoDownloadProcessRunning) break;

                processedVideoContainers.add(container);
                const totalFound = processedVideoContainers.size;

                logVideoDL.info(`--- Processando vídeo ${totalFound} ---`);
                updateVideoDownloadProgress(downloadedVideoCount, totalFound, 'downloading');

                if (await downloadSingleVideoDL(container)) {
                    if (isVideoDownloadProcessRunning) downloadedVideoCount++;
                }
                updateVideoDownloadProgress(downloadedVideoCount, totalFound, 'downloading');

                await sleepVideoDL(CONFIG_VIDEO_DL.DELAY_BETWEEN_VIDEOS);
            }
        } else {
            stableScrolls++;
            logVideoDL.info(`Nenhum vídeo novo encontrado nesta rolagem. Contagem de estabilidade: ${stableScrolls}/${STABILITY_THRESHOLD}`);
        }

        window.scrollTo(0, document.body.scrollHeight);
        updateVideoDownloadProgress(downloadedVideoCount, processedVideoContainers.size, 'scanning');
        await sleepVideoDL(1500);
    }

    if (isVideoDownloadProcessRunning) {
        logVideoDL.success(`Processo concluído! ${downloadedVideoCount}/${processedVideoContainers.size} vídeos baixados.`);
        updateVideoDownloadButton('completed', downloadedVideoCount);
    }
}

// --- Lógica do Modo Vigilância ---

function stopVideoWatchMode() {
    if (videoWatchModeObserver) {
        videoWatchModeObserver.disconnect();
        videoWatchModeObserver = null;
        logVideoDL.info('Observador do Modo Automático parado.');
    }
    const toggle = document.getElementById('veo3-video-watch-mode-toggle');
    if (toggle) toggle.checked = false;
    isVideoWatchModeActive = false;
}

async function scrollToDiscoverAllVideosDL() {
    logVideoDL.info('Rolando a página para descobrir todos os vídeos...');

    let previousCount = 0;
    let stableScrolls = 0;
    const maxStableScrolls = 5;

    while (stableScrolls < maxStableScrolls) {
        window.scrollTo(0, document.body.scrollHeight);
        await sleepVideoDL(1500);

        const currentCount = findAllVideoContainersDL().length;

        if (currentCount > previousCount) {
            logVideoDL.info(`Descobertos ${currentCount} containers (${currentCount - previousCount} novos)`);
            previousCount = currentCount;
            stableScrolls = 0;
        } else {
            stableScrolls++;
            logVideoDL.info(`Varredura ${stableScrolls}/${maxStableScrolls} - ${currentCount} containers encontrados`);
        }
    }

    window.scrollTo(0, 0);
    await sleepVideoDL(500);

    logVideoDL.success(`Varredura completa! Total de ${previousCount} containers descobertos.`);
    return previousCount;
}

async function waitForVideosReadyDL(maxWaitTime = 300000) {
    const startTime = Date.now();
    const checkInterval = 5000;

    logVideoDL.info('Aguardando vídeos ficarem prontos para download...');

    await scrollToDiscoverAllVideosDL();

    while (Date.now() - startTime < maxWaitTime) {
        window.scrollTo(0, document.body.scrollHeight);
        await sleepVideoDL(1000);
        window.scrollTo(0, 0);
        await sleepVideoDL(500);

        const containers = findAllVideoContainersDL();
        let readyCount = 0;
        let processingCount = 0;

        for (const container of containers) {
            if (isVideoProcessingDL(container)) {
                processingCount++;
            } else if (findDownloadButtonDL(container)) {
                readyCount++;
            }
        }

        logVideoDL.info(`Status: ${readyCount} prontos | ${processingCount} processando | ${containers.length} total`);

        if (readyCount > 0 && containers.length > 0) {
            const percentReady = (readyCount / containers.length) * 100;
            if (percentReady >= 50 || readyCount >= 3) {
                logVideoDL.success(`${readyCount} vídeos prontos! Iniciando downloads...`);
                return true;
            }
        }

        await sleepVideoDL(checkInterval);
    }

    logVideoDL.warn('Tempo máximo de espera atingido. Iniciando mesmo assim...');
    return true;
}

async function handleVideoAutomationComplete() {
    logVideoDL.success(`"Automação concluída!" detectado.`);

    updateVideoDownloadButton('waiting');

    logVideoDL.info('Aguardando 60 segundos para os vídeos começarem a processar...');
    let countdown = 60;
    const countdownInterval = setInterval(() => {
        countdown--;
        updateVideoDownloadProgress(0, 0, 'waiting', countdown);
    }, 1000);

    await sleepVideoDL(60000);
    clearInterval(countdownInterval);

    logVideoDL.success('60 segundos decorridos. Verificando vídeos prontos...');

    await waitForVideosReadyDL();

    logVideoDL.info('Iniciando downloads automaticamente...');
    downloadAllVideosDL();
}

function startVideoWatchMode() {
    if (videoWatchModeObserver) return;

    logVideoDL.info('Iniciando observador do Modo Automático...');
    videoWatchModeObserver = new MutationObserver(() => {
        const statusElement = Array.from(document.querySelectorAll('span, div')).find(
            el => el.textContent.includes('Automação concluída!')
        );

        if (statusElement && !isVideoDownloadProcessRunning) {
            stopVideoWatchMode();

            handleVideoAutomationComplete().catch(err => {
                logVideoDL.error(`Erro ao processar automação: ${err.message}`);
            });
        }
    });

    videoWatchModeObserver.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });
}

function handleVideoWatchModeChange(event) {
    isVideoWatchModeActive = event.target.checked;
    logVideoDL.info(`Modo Automático ${isVideoWatchModeActive ? 'ativado' : 'desativado'}.`);
    if (isVideoWatchModeActive) {
        startVideoWatchMode();
    } else {
        stopVideoWatchMode();
    }
}

// --- Interface do Usuário (Integrada na Sidebar) ---

function updateVideoDownloadButton(state, count = 0) {
    const btn = document.getElementById('download-all-videos-btn');
    const icon = btn?.querySelector('.dl-btn-icon');
    const text = btn?.querySelector('.dl-btn-text');

    if (!btn) return;

    switch(state) {
        case 'downloading':
            if (icon) icon.textContent = '■';
            if (text) text.textContent = 'Parar Download';
            btn.classList.add('downloading');
            btn.classList.remove('completed', 'paused');
            btn.onclick = stopVideoDownloadProcess;
            break;
        case 'paused':
            if (icon) icon.textContent = '▶';
            if (text) text.textContent = 'Continuar Download';
            btn.classList.add('paused');
            btn.classList.remove('downloading', 'completed');
            btn.onclick = downloadAllVideosDL;
            break;
        case 'completed':
            if (icon) icon.textContent = '✓';
            if (text) text.textContent = `Concluído (${count} vídeos)`;
            btn.classList.add('completed');
            btn.classList.remove('downloading', 'paused');
            btn.disabled = true;
            break;
        case 'waiting':
            if (icon) icon.textContent = '○';
            if (text) text.textContent = 'Aguardando...';
            btn.classList.remove('downloading', 'paused', 'completed');
            btn.disabled = true;
            break;
        default:
            if (icon) icon.textContent = '▶';
            if (text) text.textContent = 'Baixar Todos os Vídeos';
            btn.classList.remove('downloading', 'paused', 'completed');
            btn.disabled = false;
            btn.onclick = downloadAllVideosDL;
    }
}

function updateVideoDownloadProgress(current, total, state, countdown = 0) {
    const progressEl = document.getElementById('video-download-progress');
    if (!progressEl) return;

    if (state === 'waiting' && countdown > 0) {
        progressEl.textContent = `Aguardando ${countdown}s...`;
        progressEl.classList.remove('hidden');
    } else if (state === 'scanning') {
        progressEl.textContent = `Varrendo... (${total} encontrados)`;
        progressEl.classList.remove('hidden');
    } else if (state === 'downloading' && total > 0) {
        progressEl.textContent = `${current}/${total} baixados`;
        progressEl.classList.remove('hidden');
    } else {
        progressEl.classList.add('hidden');
    }
}

// Inicialização do módulo de download de vídeos
function initVideoDownloader() {
    logVideoDL.info('Módulo de download de vídeos inicializado.');

    // Setup do botão principal
    const downloadBtn = document.getElementById('download-all-videos-btn');
    if (downloadBtn) {
        downloadBtn.onclick = downloadAllVideosDL;
    }

    // Setup do toggle de modo automático
    const watchModeToggle = document.getElementById('veo3-video-watch-mode-toggle');
    if (watchModeToggle) {
        watchModeToggle.onchange = handleVideoWatchModeChange;
    }
}

// Exporta funções para uso global
window.initVideoDownloader = initVideoDownloader;
window.downloadAllVideosDL = downloadAllVideosDL;
window.stopVideoDownloadProcess = stopVideoDownloadProcess;
