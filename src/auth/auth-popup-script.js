// auth-popup-script.js - Script do popup de login
console.log('🔐 Popup de login carregado');

const loginBtn = document.getElementById('loginBtn');
const errorMessage = document.getElementById('errorMessage');
const loadingMessage = document.getElementById('loadingMessage');

loginBtn.addEventListener('click', async () => {
  console.log('🔐 Botão de login clicado no popup');

  // Desabilitar botão
  loginBtn.disabled = true;
  errorMessage.classList.remove('show');
  loadingMessage.classList.add('show');

  try {
    // Usar a função de login que já existe
    if (!window.authVEO3 || !window.authVEO3.login) {
      throw new Error('Sistema de autenticação não carregou');
    }

    console.log('📱 Chamando window.authVEO3.login()...');
    const result = await window.authVEO3.login();

    if (result.success) {
      console.log('✅ Login bem-sucedido!');
      loadingMessage.textContent = '✅ Login realizado! Fechando...';

      // Aguardar um pouco para garantir que a sessão foi salva
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Fechar popup
      window.close();
    } else {
      throw new Error(result.message || 'Erro ao fazer login');
    }

  } catch (error) {
    console.error('❌ Erro no login:', error);

    // Formatar mensagem de erro (suportar quebras de linha)
    const errorMsg = error.message || 'Erro ao fazer login. Tente novamente.';
    errorMessage.innerHTML = errorMsg.replace(/\n/g, '<br>');
    errorMessage.classList.add('show');
    loadingMessage.classList.remove('show');
    loginBtn.disabled = false;
  }
});

// Log para debug
console.log('✅ Event listener configurado no botão de login');
