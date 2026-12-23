import { api } from './api.js';

document.addEventListener('DOMContentLoaded', () => {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const errorAlert = document.getElementById('auth-error');

  // Modal Alert Helper
  function showAlert(message) {
    return new Promise((resolve) => {
      const modal = document.getElementById('modal-alert');
      const msgEl = document.getElementById('modal-alert-msg');
      const btnOk = document.getElementById('modal-btn-alert-ok');

      if (!modal) {
        alert(message);
        resolve();
        return;
      }

      if (msgEl) msgEl.innerHTML = message;

      modal.style.display = 'flex';

      function closeAlert() {
        modal.style.display = 'none';
        btnOk.removeEventListener('click', closeAlert);
        resolve();
      }

      btnOk.addEventListener('click', closeAlert);
    });
  }

  function showError(msg) {
    if (errorAlert) {
      errorAlert.textContent = msg;
      errorAlert.style.display = 'block';
    } else {
      showAlert(msg);
    }
  }

  function hideError() {
    if (errorAlert) {
      errorAlert.style.display = 'none';
      errorAlert.textContent = '';
    }
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();

      const usernameInput = document.getElementById('username');
      const passwordInput = document.getElementById('password');

      const username = usernameInput ? usernameInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value.trim() : '';

      if (!username || !password) {
        showError('Username dan password wajib diisi');
        return;
      }

      try {
        await api.login(username, password);
        window.location.href = '/chat.html';
      } catch (err) {
        showError(err.message);
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError();

      const usernameInput = document.getElementById('username');
      const passwordInput = document.getElementById('password');
      const confirmInput = document.getElementById('confirm-password');

      const username = usernameInput ? usernameInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value.trim() : '';
      const confirmPassword = confirmInput ? confirmInput.value.trim() : '';

      if (!username || !password) {
        showError('Semua field wajib diisi');
        return;
      }

      if (password !== confirmPassword) {
        showError('Konfirmasi password tidak cocok');
        return;
      }

      try {
        await api.register(username, password);
        await showAlert('Akun dibuat.');
        window.location.href = '/chat.html';
      } catch (err) {
        showError(err.message);
      }
    });
  }
});
