// ====================================================
// VEO3 AUTOMATOR - IMAGE DOWNLOADER MODULE
// Integrado do VEO3 Downloader
// ====================================================

// Configurações de download de imagens
const CONFIG_IMG_DL = {
    DELAY_BETWEEN_DOWNLOADS: 300,
    MAX_RETRIES: 3,
    DEBUG: true,
    WAIT_TIMEOUT: 5000
};

// Sistema de log para download de imagens
const logImgDL = {
    info: (...args) => CONFIG_IMG_DL.DEBUG && console.log('[Image-DL]', ...args),
    success: (...args) => CONFIG_IMG_DL.DEBUG && console.log('[Image-DL]', ...args),
    error: (...args) => CONFIG_IMG_DL.DEBUG && console.error('[Image-DL]', ...args),
    warn: (...args) => CONFIG_IMG_DL.DEBUG && console.warn('[Image-DL]', ...args)
};

// Estado global
let isImageDownloadProcessRunning = false;
let processedImageContainersDL = new Set();
let downloadedImageCountDL = 0;
let isImagePausedDL = false;

// Função auxiliar para esperar
function sleepImgDL(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// === FUNÇÕES DE BUSCA ===

function findAllImageContainersDL() {
    const containers = Array.from(document.querySelectorAll('[data-item-index]'));
    logImgDL.info(`Encontrados ${containers.length} containers totais.`);
    return containers.filter(container => container.querySelector('img.sc-17997a0a-8'));
}

// === FUNÇÕES DE EXTRAÇÃO ===

function extractImageInfoDL(container) {
    try {
        const imageElement = container.querySelector('img.sc-17997a0a-8');
        const imageUrl = imageElement ? imageElement.src : null;

        let prompt = null;
        const promptButton = container.querySelector('button.sc-17997a0a-10');
        if (promptButton) {
            prompt = promptButton.textContent.trim();
        }

        const imageId = imageUrl ? imageUrl.match(/\/image\/([a-f0-9-]+)\?/)?.[1] : null;

        logImgDL.info(`Extraído - Prompt: ${prompt ? prompt.substring(0, 50) + '...' : 'não encontrado'}`);

        return { imageUrl, prompt, imageId };
    } catch (err) {
        logImgDL.error(`Erro ao extrair informações da imagem: ${err.message}`);
        return { imageUrl: null, prompt: null, imageId: null };
    }
}

function sanitizeImageFileNameDL(text) {
    if (!text) return 'image';

    let cleanText = text.replace(/^TAKE\s+(\d+)[:\s]*/i, 'TAKE $1 - ');
    cleanText = cleanText.replace(/[<>:"/\\|?*]/g, '-');
    cleanText = cleanText.replace(/\s+/g, ' ').replace(/-+/g, '-');
    cleanText = cleanText.trim();

    if (cleanText.length > 251) {
        cleanText = cleanText.substring(0, 251);
    }

    return cleanText || 'image';
}

// === FUNÇÕES DE DOWNLOAD ===

async function downloadImageDirectlyDL(imageUrl, fileName) {
    try {
        logImgDL.info(`Baixando: ${fileName}.jpg`);

        const response = await fetch(imageUrl);
        if (!response.ok) {
            throw new Error(`Erro HTTP: ${response.status}`);
        }

        const blob = await response.blob();
        logImgDL.success(`Blob criado: ${(blob.size / 1024 / 1024).toFixed(2)} MB`);

        const blobUrl = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `${fileName}.jpg`;
        a.style.display = 'none';

        document.body.appendChild(a);
        a.click();

        setTimeout(() => {
            document.body.removeChild(a);
            URL.revokeObjectURL(blobUrl);
            logImgDL.success('Download iniciado e recursos limpos.');
        }, 100);

        return true;
    } catch (err) {
        logImgDL.error(`Erro ao baixar imagem: ${err.message}`);
        return false;
    }
}

async function downloadSingleImageDL(container, retryCount = 0) {
    if (!isImageDownloadProcessRunning) return false;
    if (container.dataset.imageDownloaded === 'true') {
        logImgDL.info('Imagem já foi baixada, pulando.');
        return true;
    }

    if (retryCount >= CONFIG_IMG_DL.MAX_RETRIES) {
        logImgDL.error('Máximo de tentativas atingido para a imagem. Pulando.');
        return false;
    }

    logImgDL.info(`Iniciando download (tentativa ${retryCount + 1}/${CONFIG_IMG_DL.MAX_RETRIES})`);

    try {
        container.scrollIntoView({ behavior: 'instant', block: 'center' });
        await sleepImgDL(600);

        const { imageUrl, prompt, imageId } = extractImageInfoDL(container);

        if (!imageUrl) {
            throw new Error('URL da imagem não encontrada no container.');
        }

        logImgDL.info(`URL extraída: ${imageUrl.substring(0, 80)}...`);

        const fileName = sanitizeImageFileNameDL(prompt) || `image-${imageId || Date.now()}`;
        const success = await downloadImageDirectlyDL(imageUrl, fileName);

        if (success) {
            container.dataset.imageDownloaded = 'true';
            logImgDL.success('Download iniciado com sucesso!');
            return true;
        } else {
            throw new Error('Falha ao iniciar download.');
        }

    } catch (err) {
        logImgDL.error(`Falha na tentativa ${retryCount + 1}: ${err.message}`);
        await sleepImgDL(1000);
        return downloadSingleImageDL(container, retryCount + 1);
    }
}

// === DOWNLOAD EM MASSA ===

function stopImageDownloadProcess() {
    isImageDownloadProcessRunning = false;
    isImagePausedDL = true;
    updateImageDownloadButton('paused');
    logImgDL.warn('Processo de download pausado.');
}

async function downloadAllImagesDL() {
    if (!isImagePausedDL) {
        processedImageContainersDL = new Set();
        downloadedImageCountDL = 0;
    }

    isImageDownloadProcessRunning = true;
    isImagePausedDL = false;

    updateImageDownloadButton('downloading');
    logImgDL.info('Iniciando processo de download de imagens...');

    let stableScrolls = 0;
    const STABILITY_THRESHOLD = 15;
    let scrollStep = 800;

    while (stableScrolls < STABILITY_THRESHOLD && isImageDownloadProcessRunning) {
        const currentContainers = findAllImageContainersDL();
        const newContainers = currentContainers.filter(c => !processedImageContainersDL.has(c));

        if (newContainers.length > 0) {
            stableScrolls = 0;
            logImgDL.success(`Encontradas ${newContainers.length} novas imagens.`);

            for (const container of newContainers) {
                if (!isImageDownloadProcessRunning) break;

                processedImageContainersDL.add(container);
                const totalFound = processedImageContainersDL.size;

                logImgDL.info(`--- Processando imagem ${totalFound} ---`);
                updateImageDownloadProgress(downloadedImageCountDL, totalFound);

                if (await downloadSingleImageDL(container)) {
                    if (isImageDownloadProcessRunning) downloadedImageCountDL++;
                }

                await sleepImgDL(CONFIG_IMG_DL.DELAY_BETWEEN_DOWNLOADS);
            }
        } else {
            stableScrolls++;
            logImgDL.info(`Nenhuma imagem nova. Contagem: ${stableScrolls}/${STABILITY_THRESHOLD}`);
        }

        window.scrollBy(0, scrollStep);
        await sleepImgDL(800);
    }

    if (isImageDownloadProcessRunning) {
        logImgDL.success(`Processo concluído! ${downloadedImageCountDL}/${processedImageContainersDL.size} imagens baixadas.`);
        updateImageDownloadButton('completed', downloadedImageCountDL);
    }
}

// === BOTÕES INDIVIDUAIS ===

function createIndividualImageDownloadButtonDL(container) {
    if (container.querySelector('.veo3-quick-image-download-btn')) {
        return;
    }

    const toolbar = container.querySelector('.sc-2b6ef9e5-0.fyDfHs');
    if (!toolbar) return;

    const quickDownloadBtn = document.createElement('button');
    quickDownloadBtn.className = 'sc-e8425ea6-0 gLXNUV sc-2b6ef9e5-1 veo3-quick-image-download-btn';
    quickDownloadBtn.setAttribute('data-state', 'closed');
    quickDownloadBtn.style.cssText = `
        background: rgba(0, 0, 0, 0.6) !important;
        color: white !important;
        border-radius: 20px !important;
        padding: 6px 12px !important;
        font-weight: 500 !important;
        transition: all 0.2s ease !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 4px !important;
        font-size: 13px !important;
        white-space: nowrap !important;
    `;

    quickDownloadBtn.innerHTML = `
        <i class="sc-95c4f607-0 google-symbols sc-e8425ea6-1 kJJDGi" font-size="1.25rem" style="color: white !important;">download</i>
        <span style="color: white !important; font-weight: 500;">IMG</span>
        <span style="position: absolute; border: 0px; width: 1px; height: 1px; padding: 0px; margin: -1px; overflow: hidden; clip: rect(0px, 0px, 0px, 0px); white-space: nowrap; overflow-wrap: normal;">Baixar Imagem</span>
    `;

    quickDownloadBtn.onmouseover = () => {
        quickDownloadBtn.style.background = 'rgba(0, 0, 0, 0.8) !important';
        quickDownloadBtn.style.transform = 'scale(1.05)';
    };
    quickDownloadBtn.onmouseout = () => {
        quickDownloadBtn.style.background = 'rgba(0, 0, 0, 0.6) !important';
        quickDownloadBtn.style.transform = 'scale(1)';
    };

    quickDownloadBtn.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();

        const icon = quickDownloadBtn.querySelector('i');
        const textSpan = quickDownloadBtn.querySelector('span:not([style*="position: absolute"])');
        const originalIcon = icon.textContent;
        icon.textContent = 'hourglass_empty';
        textSpan.textContent = '...';
        quickDownloadBtn.style.background = 'rgba(234, 134, 0, 0.2) !important';
        quickDownloadBtn.disabled = true;

        try {
            container.scrollIntoView({ behavior: 'instant', block: 'center' });
            await sleepImgDL(600);

            const { imageUrl, prompt, imageId } = extractImageInfoDL(container);

            if (!imageUrl) {
                throw new Error('URL não encontrada');
            }

            const fileName = sanitizeImageFileNameDL(prompt) || `image-${imageId || Date.now()}`;
            await downloadImageDirectlyDL(imageUrl, fileName);

            icon.textContent = 'check_circle';
            textSpan.textContent = 'OK';
            quickDownloadBtn.style.background = 'rgba(52, 168, 83, 0.25) !important';
            container.dataset.imageDownloaded = 'true';

            setTimeout(() => {
                icon.textContent = originalIcon;
                textSpan.textContent = 'IMG';
                quickDownloadBtn.style.background = 'rgba(0, 0, 0, 0.6) !important';
                quickDownloadBtn.disabled = false;
            }, 2000);

        } catch (err) {
            logImgDL.error(`Erro no download individual: ${err.message}`);
            icon.textContent = 'error';
            textSpan.textContent = 'Erro';
            quickDownloadBtn.style.background = 'rgba(234, 67, 53, 0.2) !important';

            setTimeout(() => {
                icon.textContent = originalIcon;
                textSpan.textContent = 'IMG';
                quickDownloadBtn.style.background = 'rgba(0, 0, 0, 0.6) !important';
                quickDownloadBtn.disabled = false;
            }, 2000);
        }
    };

    const separator = document.createElement('div');
    separator.className = 'sc-2b6ef9e5-5 bHdox';

    toolbar.insertBefore(separator, toolbar.firstChild);
    toolbar.insertBefore(quickDownloadBtn, toolbar.firstChild);
}

function addIndividualImageButtonsDL() {
    const containers = document.querySelectorAll('[data-item-index]');
    containers.forEach(container => {
        if (container.querySelector('img.sc-17997a0a-8')) {
            createIndividualImageDownloadButtonDL(container);
        }
    });
}

// --- Interface do Usuário (Integrada na Sidebar) ---

function updateImageDownloadButton(state, count = 0) {
    const btn = document.getElementById('download-all-images-btn');
    const icon = btn?.querySelector('.dl-btn-icon');
    const text = btn?.querySelector('.dl-btn-text');

    if (!btn) return;

    switch(state) {
        case 'downloading':
            if (icon) icon.textContent = '■';
            if (text) text.textContent = 'Parar Download';
            btn.classList.add('downloading');
            btn.classList.remove('completed', 'paused');
            btn.onclick = stopImageDownloadProcess;
            break;
        case 'paused':
            if (icon) icon.textContent = '▶';
            if (text) text.textContent = 'Continuar Download';
            btn.classList.add('paused');
            btn.classList.remove('downloading', 'completed');
            btn.onclick = downloadAllImagesDL;
            break;
        case 'completed':
            if (icon) icon.textContent = '✓';
            if (text) text.textContent = `Concluído (${count} imagens)`;
            btn.classList.add('completed');
            btn.classList.remove('downloading', 'paused');
            btn.disabled = true;
            break;
        default:
            if (icon) icon.textContent = '◻';
            if (text) text.textContent = 'Baixar Todas as Imagens';
            btn.classList.remove('downloading', 'paused', 'completed');
            btn.disabled = false;
            btn.onclick = downloadAllImagesDL;
    }
}

function updateImageDownloadProgress(current, total) {
    const progressEl = document.getElementById('image-download-progress');
    if (!progressEl) return;

    if (total > 0) {
        progressEl.textContent = `${current}/${total} baixadas`;
        progressEl.classList.remove('hidden');
    } else {
        progressEl.classList.add('hidden');
    }
}

// Inicialização do módulo de download de imagens
function initImageDownloader() {
    logImgDL.info('Módulo de download de imagens inicializado.');

    // Setup do botão principal
    const downloadBtn = document.getElementById('download-all-images-btn');
    if (downloadBtn) {
        downloadBtn.onclick = downloadAllImagesDL;
    }

    // Adiciona botões individuais nas imagens
    const imageObserver = new MutationObserver(() => {
        addIndividualImageButtonsDL();
    });

    imageObserver.observe(document.body, {
        childList: true,
        subtree: true
    });

    setTimeout(() => {
        addIndividualImageButtonsDL();
        logImgDL.success('Botões individuais de imagem adicionados.');
    }, 2000);
}

// Exporta funções para uso global
window.initImageDownloader = initImageDownloader;
window.downloadAllImagesDL = downloadAllImagesDL;
window.stopImageDownloadProcess = stopImageDownloadProcess;
