// text-file-importer.js - Importador de Arquivos de Texto para Prompts
// Permite importar arquivos .txt com prompts e processar automaticamente

console.log("📄 Text File Importer: Carregado!");

/**
 * Classe para gerenciar importação de arquivos de texto
 */
class TextFileImporter {
    constructor() {
        this.supportedFormats = ['.txt', '.md'];
        this.maxFileSize = 5 * 1024 * 1024; // 5MB
        this.init();
    }

    /**
     * Inicializa o importador
     */
    init() {
        console.log("📄 Inicializando Text File Importer...");
        this.injectImportButton();
        console.log("✅ Text File Importer: Pronto!");
    }

    /**
     * Injeta botão de importar na interface
     */
    injectImportButton() {
        // Aguarda interface estar pronta
        const checkInterval = setInterval(() => {
            const inputHeader = document.querySelector('.input-header .editor-controls');

            if (inputHeader) {
                clearInterval(checkInterval);

                // Verifica se já foi injetado
                if (document.getElementById('importFileBtn')) {
                    return;
                }

                // Cria botão de importar
                const importBtn = document.createElement('button');
                importBtn.id = 'importFileBtn';
                importBtn.className = 'import-btn-black';
                importBtn.innerHTML = '📁 Importar';
                importBtn.title = 'Importar prompts de arquivo .txt ou .md';

                // Adiciona antes do botão de limpar
                const clearBtn = document.getElementById('clearTextBtn');
                if (clearBtn) {
                    inputHeader.insertBefore(importBtn, clearBtn);
                } else {
                    inputHeader.appendChild(importBtn);
                }

                // Adiciona listener
                importBtn.addEventListener('click', () => this.openFileDialog());

                console.log("✅ Botão de importar adicionado à interface");
            }
        }, 500);

        // Timeout de segurança
        setTimeout(() => clearInterval(checkInterval), 10000);
    }

    /**
     * Abre diálogo para selecionar arquivo
     */
    openFileDialog() {
        // Cria input file temporário
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.accept = this.supportedFormats.join(',');
        fileInput.style.display = 'none';

        // Listener para quando arquivo for selecionado
        fileInput.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (file) {
                await this.processFile(file);
            }
            // Remove input temporário
            fileInput.remove();
        });

        // Adiciona ao DOM e clica
        document.body.appendChild(fileInput);
        fileInput.click();
    }

    /**
     * Processa arquivo selecionado
     */
    async processFile(file) {
        console.log(`📄 Processando arquivo: ${file.name}`);

        try {
            // Valida formato
            if (!this.isValidFormat(file.name)) {
                this.showNotification(
                    `❌ Formato não suportado. Use ${this.supportedFormats.join(' ou ')}`,
                    'error'
                );
                return;
            }

            // Valida tamanho
            if (file.size > this.maxFileSize) {
                this.showNotification(
                    `❌ Arquivo muito grande. Máximo: ${this.maxFileSize / 1024 / 1024}MB`,
                    'error'
                );
                return;
            }

            // Mostra loading
            this.showNotification('📖 Lendo arquivo...', 'info');

            // Lê arquivo
            const content = await this.readFile(file);

            if (!content || content.trim() === '') {
                this.showNotification('❌ Arquivo vazio', 'error');
                return;
            }

            // Processa conteúdo
            const processedContent = this.processContent(content);

            // Detecta número de prompts
            const promptCount = this.countPrompts(processedContent);

            // Popula textarea
            this.populateTextarea(processedContent);

            // Notifica sucesso
            this.showNotification(
                `✅ ${promptCount} prompts importados de ${file.name}`,
                'success'
            );

            // Auto-processa após 1 segundo
            setTimeout(() => {
                this.autoProcess();
            }, 1000);

        } catch (error) {
            console.error('❌ Erro ao processar arquivo:', error);
            this.showNotification('❌ Erro ao ler arquivo', 'error');
        }
    }

    /**
     * Valida se formato é suportado
     */
    isValidFormat(filename) {
        const extension = '.' + filename.split('.').pop().toLowerCase();
        return this.supportedFormats.includes(extension);
    }

    /**
     * Lê conteúdo do arquivo
     */
    readFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = (e) => {
                resolve(e.target.result);
            };

            reader.onerror = (e) => {
                reject(e);
            };

            reader.readAsText(file, 'UTF-8');
        });
    }

    /**
     * Processa conteúdo do arquivo
     */
    processContent(content) {
        // Remove BOM se existir
        content = content.replace(/^\uFEFF/, '');

        // Normaliza quebras de linha
        content = content.replace(/\r\n/g, '\n');
        content = content.replace(/\r/g, '\n');

        // Remove linhas vazias múltiplas (mais de 2 seguidas)
        content = content.replace(/\n{3,}/g, '\n\n');

        // Remove espaços extras no início e fim
        content = content.trim();

        return content;
    }

    /**
     * Conta número de prompts (por quebras duplas de linha)
     */
    countPrompts(content) {
        const prompts = content.split(/\n\s*\n/).filter(block => block.trim() !== '');
        return prompts.length;
    }

    /**
     * Popula textarea com conteúdo
     */
    populateTextarea(content) {
        const textarea = document.getElementById('inputText');

        if (!textarea) {
            console.error('❌ Textarea não encontrado');
            return;
        }

        // Confirma se deve substituir conteúdo existente
        if (textarea.value.trim() !== '') {
            const confirmReplace = confirm(
                '⚠️ Já existe conteúdo no campo de texto.\n\n' +
                'Deseja substituir pelo conteúdo do arquivo?\n\n' +
                '• OK = Substituir\n' +
                '• Cancelar = Adicionar ao final'
            );

            if (confirmReplace) {
                textarea.value = content;
            } else {
                // Adiciona ao final
                textarea.value = textarea.value + '\n\n' + content;
            }
        } else {
            textarea.value = content;
        }

        // Dispara evento de input para atualizar interface
        textarea.dispatchEvent(new Event('input', { bubbles: true }));

        // Scroll para o topo
        textarea.scrollTop = 0;

        // Foca no textarea
        textarea.focus();
    }

    /**
     * Processa automaticamente os prompts
     */
    autoProcess() {
        const processBtn = document.getElementById('processBtn');

        if (processBtn) {
            console.log('🔄 Processando prompts automaticamente...');
            processBtn.click();
        }
    }

    /**
     * Mostra notificação
     */
    showNotification(message, type = 'info') {
        console.log(`📢 ${message}`);

        // Tenta usar o sistema de status existente
        const statusContainer = document.getElementById('statusContainer');
        const statusText = document.getElementById('statusText');

        if (statusContainer && statusText) {
            statusText.textContent = message;
            statusContainer.classList.remove('hidden');

            // Auto-hide após 5 segundos para mensagens de sucesso
            if (type === 'success') {
                setTimeout(() => {
                    statusContainer.classList.add('hidden');
                }, 5000);
            }
        } else {
            // Fallback: usa alert
            if (type === 'error') {
                alert(message);
            }
        }
    }

    /**
     * Exporta prompts atuais para arquivo
     */
    exportToFile() {
        const textarea = document.getElementById('inputText');

        if (!textarea || !textarea.value.trim()) {
            this.showNotification('❌ Nenhum conteúdo para exportar', 'error');
            return;
        }

        const content = textarea.value;
        const promptCount = this.countPrompts(content);
        const filename = `prompts_veo3_${new Date().toISOString().split('T')[0]}.txt`;

        // Cria blob
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });

        // Cria link de download
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;

        // Trigger download
        document.body.appendChild(link);
        link.click();

        // Cleanup
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        this.showNotification(
            `✅ ${promptCount} prompts exportados para ${filename}`,
            'success'
        );
    }

    /**
     * Adiciona botão de exportar
     */
    addExportButton() {
        const inputHeader = document.querySelector('.input-header .editor-controls');

        if (!inputHeader || document.getElementById('exportFileBtn')) {
            return;
        }

        const exportBtn = document.createElement('button');
        exportBtn.id = 'exportFileBtn';
        exportBtn.className = 'editor-btn';
        exportBtn.innerHTML = '💾 Exportar';
        exportBtn.title = 'Exportar prompts para arquivo .txt';

        inputHeader.appendChild(exportBtn);

        exportBtn.addEventListener('click', () => this.exportToFile());

        console.log("✅ Botão de exportar adicionado");
    }
}

/**
 * Função auxiliar para detectar e sugerir estrutura de arquivo
 */
function analyzeFileStructure(content) {
    const lines = content.split('\n');

    const analysis = {
        totalLines: lines.length,
        emptyLines: 0,
        promptBlocks: 0,
        avgBlockLength: 0,
        suggestedFormat: 'simple'
    };

    // Conta linhas vazias
    analysis.emptyLines = lines.filter(line => line.trim() === '').length;

    // Detecta blocos (prompts)
    const blocks = content.split(/\n\s*\n/).filter(block => block.trim() !== '');
    analysis.promptBlocks = blocks.length;

    // Calcula tamanho médio
    if (blocks.length > 0) {
        const totalLength = blocks.reduce((sum, block) => sum + block.length, 0);
        analysis.avgBlockLength = Math.round(totalLength / blocks.length);
    }

    // Sugere formato
    if (content.includes('Character anchor:') || content.includes('TAKE ')) {
        analysis.suggestedFormat = 'veo3_advanced';
    } else if (content.includes('Song Title:') || content.includes('LYRICS:')) {
        analysis.suggestedFormat = 'suno';
    } else if (blocks.length > 1) {
        analysis.suggestedFormat = 'multi_prompt';
    }

    return analysis;
}

// Inicializa quando o DOM estiver pronto
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.textFileImporter = new TextFileImporter();
    });
} else {
    window.textFileImporter = new TextFileImporter();
}

// Exporta classe
window.TextFileImporter = TextFileImporter;
window.analyzeFileStructure = analyzeFileStructure;

console.log("✅ Text File Importer: Módulo carregado!");