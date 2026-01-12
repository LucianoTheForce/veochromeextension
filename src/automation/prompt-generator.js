// ====================================================
// VEO3 AUTOMATOR - PROMPT GENERATOR & AGENT
// ====================================================

const PROMPT_GEN_CONFIG = {
    DEBUG: true
};

const logPromptGen = {
    info: (...args) => PROMPT_GEN_CONFIG.DEBUG && console.log('[PromptAgent]', ...args),
    error: (...args) => PROMPT_GEN_CONFIG.DEBUG && console.error('[PromptAgent]', ...args),
};

// State
let isGeneratingVariations = false;
let generationStopRequested = false;

// --- Interface Functions ---

function openPromptAgentModal() {
    const modal = document.getElementById('promptAgentModal');
    if (modal) {
        modal.classList.remove('hidden');
        loadPromptAgentSettings();
    }
}

function closePromptAgentModal() {
    const modal = document.getElementById('promptAgentModal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

function loadPromptAgentSettings() {
    const apiKeyInput = document.getElementById('agentApiKey');
    if (apiKeyInput) {
        apiKeyInput.value = localStorage.getItem('veo3_agent_api_key') || '';
    }
}

function savePromptAgentSettings() {
    const apiKeyInput = document.getElementById('agentApiKey');
    if (apiKeyInput) {
        localStorage.setItem('veo3_agent_api_key', apiKeyInput.value.trim());
    }
}

// --- Generation Logic ---

async function startVariationGeneration() {
    const basePrompt = document.getElementById('agentBasePrompt').value.trim();
    const instruction = document.getElementById('agentInstruction').value.trim();
    const apiKey = document.getElementById('agentApiKey').value.trim();
    const countInput = document.getElementById('agentCount');
    const isInfinite = document.getElementById('agentInfinite').checked;

    if (!basePrompt) {
        alert('Por favor, insira um Prompt Base.');
        return;
    }

    if (!instruction) {
        alert('Por favor, insira uma Instrução para a variação.');
        return;
    }

    if (!apiKey) {
        alert('Por favor, configure sua API Key (OpenAI ou Gemini) nas configurações do gerador.');
        return;
    }

    savePromptAgentSettings();

    // UI Updates
    isGeneratingVariations = true;
    generationStopRequested = false;
    document.getElementById('btnStartAgent').classList.add('hidden');
    document.getElementById('btnStopAgent').classList.remove('hidden');
    const logArea = document.getElementById('agentLog');
    logArea.innerHTML = ''; // Clear log

    let count = isInfinite ? 999999 : (parseInt(countInput.value, 10) || 5);
    let generatedCount = 0;

    logLog(logArea, '🚀 Iniciando geração de variações...');

    for (let i = 0; i < count; i++) {
        if (generationStopRequested) {
            logLog(logArea, '🛑 Geração interrompida pelo usuário.');
            break;
        }

        logLog(logArea, `⚡ Gerando variação ${i + 1}...`);

        try {
            // Call AI Service
            const newPrompt = await callAIService(basePrompt, instruction, apiKey);

            if (newPrompt) {
                // Insert into Main Editor
                insertGeneratedPrompt(newPrompt);
                logLog(logArea, `✅ Variação ${i + 1} gerada e inserida!`);
                generatedCount++;
            } else {
                logLog(logArea, `❌ Falha ao gerar variação ${i + 1}.`);
            }

        } catch (error) {
            logLog(logArea, `❌ Erro: ${error.message}`);
            // Pause on error to avoid spamming API
            await new Promise(r => setTimeout(r, 2000));
        }

        // Small delay between generations
        await new Promise(r => setTimeout(r, 1000));
    }

    stopVariationGeneration();
}

function stopVariationGeneration() {
    isGeneratingVariations = false;
    generationStopRequested = true;
    document.getElementById('btnStartAgent').classList.remove('hidden');
    document.getElementById('btnStopAgent').classList.add('hidden');
}

function insertGeneratedPrompt(promptText) {
    const inputText = document.getElementById('inputText');
    if (inputText) {
        // Append with double newline
        const currentContent = inputText.value;
        const separator = currentContent ? '\n\n' : '';
        inputText.value = currentContent + separator + promptText;

        // Trigger input event to update counters if needed
        inputText.dispatchEvent(new Event('input', { bubbles: true }));

        // Auto scroll to bottom
        inputText.scrollTop = inputText.scrollHeight;
    }
}

function logLog(container, message) {
    if (!container) return;
    const div = document.createElement('div');
    div.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    div.style.marginBottom = '4px';
    div.style.fontSize = '12px';
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

// --- AI Service Integration (Mockup/Simple for now, can be expanded) ---

async function callAIService(base, instruction, apiKey) {
    // TODO: Implement actual API call to OpenAI/Gemini
    // For now, we simulate a variation to prove the UI flows

    // Check if key starts with 'sk-' (OpenAI) or 'AIza' (Google) to route correctly ideally
    // But strictly implementing the request:

    try {
        const isOpenAI = apiKey.startsWith('sk-');

        if (isOpenAI) {
            return await callOpenAI(base, instruction, apiKey);
        } else {
            // Assume Gemini/Google
            return await callGemini(base, instruction, apiKey);
        }
    } catch (e) {
        console.error("AI Call Failed", e);
        throw e;
    }
}

async function callOpenAI(base, instruction, apiKey) {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: "gpt-4o-mini", // Cost effective
            messages: [
                {
                    role: "system",
                    content: "You are a creative video prompt generator. Output ONLY the new prompt text, nothing else."
                },
                {
                    role: "user",
                    content: `Base Prompt: "${base}"\nInstruction: "${instruction}"\n\nGenerate a unique variation based strictly on the instruction.`
                }
            ],
            temperature: 0.9
        })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    return data.choices[0].message.content.trim();
}

async function callGemini(base, instruction, apiKey) {
    // Google Gemini API endpoint
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            contents: [{
                parts: [{
                    text: `Base Prompt: "${base}"\nInstruction: "${instruction}"\n\nGenerate a unique variation based strictly on the instruction. Output ONLY the prompt.`
                }]
            }]
        })
    });

    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    return data.candidates[0].content.parts[0].text.trim();
}

// --- Initialization ---

function initPromptAgenter() {
    logPromptGen.info('Inicializando Agente de Prompts...');

    // Locate the "Main" toolbar to inject the button
    // We'll assume there is a .video-input-section .input-header or similar
    // Or we will just instruct the user to add the HTML in sidebar.html

    // Setup event listeners for the modal
    const closeBtn = document.getElementById('btnCloseAgent');
    if (closeBtn) closeBtn.onclick = closePromptAgentModal;

    const startBtn = document.getElementById('btnStartAgent');
    if (startBtn) startBtn.onclick = startVariationGeneration;

    const stopBtn = document.getElementById('btnStopAgent');
    if (stopBtn) stopBtn.onclick = stopVariationGeneration;

    // Toggle Infinity
    const infCheckbox = document.getElementById('agentInfinite');
    const countInput = document.getElementById('agentCount');
    if (infCheckbox && countInput) {
        infCheckbox.onchange = () => {
            countInput.disabled = infCheckbox.checked;
        };
    }
}

// Export
window.initPromptAgenter = initPromptAgenter;
window.openPromptAgentModal = openPromptAgentModal;
