import { api } from './api.js';
import { SidebarManager } from './sidebar.js';
import { ChatManager } from './chat.js';
import { ContextMenuManager } from './contextmenu.js';
import { IdeFinalManager } from './idefinal.js';

export function showConfirm(message, title, yesLabel = 'Ya') {
  return new Promise((resolve) => {
    const modal = document.getElementById('modal-confirm');
    const titleEl = document.getElementById('modal-confirm-title');
    const msgEl = document.getElementById('modal-confirm-msg');
    const btnYes = document.getElementById('modal-confirm-btn-yes');
    const btnNo = document.getElementById('modal-confirm-btn-no');

    if (!modal || !btnYes || !btnNo) {
      resolve(window.confirm(message));
      return;
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.innerHTML = message;
    btnYes.textContent = yesLabel;

    modal.style.display = 'flex';

    function cleanup(result) {
      modal.style.display = 'none';
      btnYes.removeEventListener('click', onYes);
      btnNo.removeEventListener('click', onNo);
      resolve(result);
    }

    function onYes() { cleanup(true); }
    function onNo() { cleanup(false); }

    btnYes.addEventListener('click', onYes);
    btnNo.addEventListener('click', onNo);
  });
}

let toastTimer = null;
export function showToast(message, durationMs = 2500) {
  const toastEl = document.getElementById('win98-toast');
  const msgEl = document.getElementById('toast-message');

  if (!toastEl || !msgEl) return;

  msgEl.textContent = message;

  toastEl.style.display = 'flex';

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.style.display = 'none';
  }, durationMs);
}

export function showPrompt(title, defaultValue = '') {
  return new Promise((resolve) => {
    const modal = document.getElementById('modal-prompt');
    const titleEl = document.getElementById('modal-prompt-title');
    const inputEl = document.getElementById('modal-prompt-input');
    const btnOk = document.getElementById('modal-prompt-btn-ok');
    const btnCancel = document.getElementById('modal-prompt-btn-cancel');

    if (!modal || !btnOk || !btnCancel || !inputEl) {
      resolve(window.prompt(title, defaultValue));
      return;
    }

    if (titleEl) titleEl.textContent = title;
    inputEl.value = defaultValue;

    modal.style.display = 'flex';
    inputEl.focus();

    function cleanup(result) {
      modal.style.display = 'none';
      btnOk.removeEventListener('click', onOk);
      btnCancel.removeEventListener('click', onCancel);
      resolve(result);
    }

    function onOk() { cleanup(inputEl.value); }
    function onCancel() { cleanup(null); }

    btnOk.addEventListener('click', onOk);
    btnCancel.addEventListener('click', onCancel);
  });
}

window.showConfirm = showConfirm;
window.showToast = showToast;
window.showPrompt = showPrompt;

document.addEventListener('DOMContentLoaded', async () => {
  // Menus: [data-menu] opens one. It closes on a choice or a click outside,
  // in the capture phase so it is gone before the chosen action runs
  document.querySelectorAll('[data-menu]').forEach((btn) => {
    const menu = document.getElementById(btn.getAttribute('data-menu'));
    btn.addEventListener('click', () => menu.showModal());
    menu.addEventListener('change', () => menu.close());
    menu.addEventListener('click', (e) => {
      const box = menu.getBoundingClientRect();
      const outside = e.target === menu
        && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
      if (outside || e.target.closest('button')) menu.close();
    }, true);
  });

  // Global modal close button handler
  document.querySelectorAll('.modal-close-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const modal = e.target.closest('.win98-modal-overlay');
      if (modal) modal.style.display = 'none';
    });
  });

  // Verify auth session
  try {
    const authData = await api.getMe();
    if (!authData || !authData.user) {
      window.location.href = '/login.html';
      return;
    }
  } catch (err) {
    window.location.href = '/login.html';
    return;
  }

  // Initialize Chat Manager
  const chatManager = new ChatManager();

  // Initialize Ide Final Manager
  const ideFinalManager = new IdeFinalManager(chatManager);
  chatManager.ideFinalManager = ideFinalManager;

  // Initialize Sidebar Manager
  const sidebarManager = new SidebarManager((selectedDiscussion) => {
    // Close Ide Final if open when switching discussions
    if (ideFinalManager.isOpen) {
      ideFinalManager.close();
    }
    chatManager.setDiscussion(selectedDiscussion);
  });

  // Context menu (right click, or the dots button)
  const contextMenuManager = new ContextMenuManager(sidebarManager, chatManager);

  // Load initial discussions
  await sidebarManager.loadDiscussions();

  // Menu / Toolbar Logout button & Alt+Q Shortcut
  const logoutBtnEl = document.getElementById('btn-logout');
  const triggerLogout = async () => {
    const confirmed = await showConfirm('', 'Logout?', 'Logout');
    if (confirmed) {
      try {
        await api.logout();
      } catch (err) {
        console.error('Logout error:', err);
      }
      window.location.href = '/login.html';
    }
  };

  if (logoutBtnEl) {
    logoutBtnEl.addEventListener('click', (e) => {
      e.preventDefault();
      triggerLogout();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.altKey && (e.key === 'q' || e.key === 'Q')) {
      e.preventDefault();
      triggerLogout();
    }
  });

  // Edit and delete the open discussion
  document.getElementById('btn-edit-discussion').addEventListener('click', () => {
    if (!sidebarManager.activeDiscussionId) {
      chatManager.showAlert('Pilih diskusi terlebih dahulu.');
      return;
    }
    sidebarManager.openEditDiscussionModal(sidebarManager.activeDiscussionId);
  });
  document.getElementById('btn-delete-discussion').addEventListener('click', () => sidebarManager.handleDeleteDiscussion());

  // Help / About menu
  const helpBtnEl = document.getElementById('btn-help');
  if (helpBtnEl) {
    helpBtnEl.addEventListener('click', () => {
      const alertModal = document.getElementById('modal-alert');
      const alertMsg = document.getElementById('modal-alert-msg');
      if (alertModal && alertMsg) {
        alertMsg.innerHTML = `
          <h2>Bantuan</h2>
          <ul>
            <li>Pilih pertanyaan untuk menjawabnya.</li>
            <li>Jawaban tanpa pertanyaan disimpan sebagai ide.</li>
            <li>Referensi ditambahkan lewat menu jawaban.</li>
            <li>Alt+T tanya, Alt+J jawab, Enter kirim, Shift+Enter baris baru.</li>
          </ul>
        `;
        alertModal.style.display = 'flex';
      }
    });
  }
});
