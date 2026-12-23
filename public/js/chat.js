import { api } from './api.js';

export class ChatManager {
  constructor() {
    this.currentDiscussion = null;
    this.messages = [];
    this.currentFilter = 'all';
    this.currentMode = 'jawab'; // 'tanya' or 'jawab'
    this.replyTarget = null; // { id, content } or null

    this.activeRefMsgId = null; // Stores message ID when adding reference
    this.ideFinalManager = null; // Set externally after construction

    // DOM Elements
    this.chatContainerEl = document.getElementById('chat-container');
    this.headerTitleEl = document.getElementById('discussion-header-title');

    // Filter radios
    this.filterAllEl = document.getElementById('filter-all');
    this.filterAnsweredEl = document.getElementById('filter-answered');
    this.filterUnansweredEl = document.getElementById('filter-unanswered');
    this.filterChipEl = document.getElementById('filter-chip');
    this.filterChipTextEl = document.getElementById('filter-chip-text');

    // Input & Mode
    this.radioTanyaEl = document.getElementById('mode-tanya');
    this.radioJawabEl = document.getElementById('mode-jawab');
    this.inputMessageEl = document.getElementById('input-message');
    this.sendBtnEl = document.getElementById('btn-send');
    this.replyTargetBarEl = document.getElementById('reply-target-bar');
    this.replyTargetTextEl = document.getElementById('reply-target-text');
    this.cancelReplyBtnEl = document.getElementById('btn-cancel-reply');

    // Action buttons
    this.exportBtnEl = document.getElementById('btn-export');
    this.ideFinalBtnEl = document.getElementById('btn-ide-final');

    // Modals
    this.modalRefEl = document.getElementById('modal-add-ref');
    this.inputRefUrlEl = document.getElementById('input-ref-url');
    this.inputRefTitleEl = document.getElementById('input-ref-title');
    this.btnConfirmRefEl = document.getElementById('modal-btn-confirm-ref');
    this.btnCancelRefEl = document.getElementById('modal-btn-cancel-ref');

    this.modalExportEl = document.getElementById('modal-export');
    this.btnConfirmExportEl = document.getElementById('modal-btn-confirm-export');
    this.btnCancelExportEl = document.getElementById('modal-btn-cancel-export');

    this.modalAlertEl = document.getElementById('modal-alert');
    this.modalAlertMsgEl = document.getElementById('modal-alert-msg');
    this.btnAlertOkEl = document.getElementById('modal-btn-alert-ok');

    this.initEvents();
  }

  initEvents() {
    // Mode switcher
    if (this.radioTanyaEl) {
      this.radioTanyaEl.addEventListener('change', () => {
        if (this.radioTanyaEl.checked) this.setMode('tanya');
      });
    }

    if (this.radioJawabEl) {
      this.radioJawabEl.addEventListener('change', () => {
        if (this.radioJawabEl.checked) this.setMode('jawab');
      });
    }

    // Cancel reply
    if (this.cancelReplyBtnEl) {
      this.cancelReplyBtnEl.addEventListener('click', () => this.clearReplyTarget());
    }

    // Filter radios
    [this.filterAllEl, this.filterAnsweredEl, this.filterUnansweredEl].forEach((radio) => {
      if (radio) {
        radio.addEventListener('change', () => {
          if (this.filterAllEl && this.filterAllEl.checked) this.currentFilter = 'all';
          if (this.filterAnsweredEl && this.filterAnsweredEl.checked) this.currentFilter = 'answered';
          if (this.filterUnansweredEl && this.filterUnansweredEl.checked) this.currentFilter = 'unanswered';
          // The filter sits in the menu, so say on the screen when messages are hidden
          this.filterChipEl.hidden = this.currentFilter === 'all';
          this.filterChipTextEl.textContent = this.currentFilter === 'answered' ? 'Terjawab' : 'Belum dijawab';
          this.loadMessages();
        });
      }
    });

    if (this.filterChipEl) {
      this.filterChipEl.addEventListener('click', () => {
        this.filterAllEl.checked = true;
        this.filterAllEl.dispatchEvent(new Event('change'));
      });
    }

    // Keyboard shortcuts: Alt+T for Mode Tanya, Alt+J for Mode Jawab
    window.addEventListener('keydown', (e) => {
      // Ignore shortcut when typing in input fields inside modals
      if (e.target && e.target.tagName === 'INPUT' && e.target.closest('.win98-modal-overlay')) {
        return;
      }
      if (e.altKey && (e.key === 't' || e.key === 'T')) {
        e.preventDefault();
        this.setMode('tanya');
        if (this.inputMessageEl) this.inputMessageEl.focus();
      } else if (e.altKey && (e.key === 'j' || e.key === 'J')) {
        e.preventDefault();
        this.setMode('jawab');
        if (this.inputMessageEl) this.inputMessageEl.focus();
      }
    });

    // Send message
    if (this.sendBtnEl) {
      this.sendBtnEl.addEventListener('click', () => this.handleSendMessage());
    }

    if (this.inputMessageEl) {
      const adjustHeight = () => {
        this.inputMessageEl.style.minHeight = '0px';
        this.inputMessageEl.style.height = '0px';
        const contentHeight = this.inputMessageEl.scrollHeight;
        const newHeight = Math.min(Math.max(contentHeight + 4, 48), 260);
        this.inputMessageEl.style.minHeight = '';
        this.inputMessageEl.style.height = `${newHeight}px`;
      };

      ['input', 'keydown', 'keyup', 'change', 'paste'].forEach((evt) => {
        this.inputMessageEl.addEventListener(evt, adjustHeight);
      });

      this.inputMessageEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          this.handleSendMessage();
        } else if (e.key === 'Escape') {
          this.clearReplyTarget();
        }
      });
    }


    // Export button
    if (this.exportBtnEl) {
      this.exportBtnEl.addEventListener('click', () => this.openExportModal());
    }

    if (this.btnCancelExportEl) {
      this.btnCancelExportEl.addEventListener('click', () => this.closeExportModal());
    }

    if (this.btnConfirmExportEl) {
      this.btnConfirmExportEl.addEventListener('click', () => this.submitExportModal());
    }

    // Ide Final button
    if (this.ideFinalBtnEl) {
      this.ideFinalBtnEl.addEventListener('click', () => {
        if (!this.currentDiscussion) {
          this.showAlert('Pilih diskusi terlebih dahulu.');
          return;
        }
        if (this.ideFinalManager) {
          this.ideFinalManager.open(this.currentDiscussion.id, this.currentDiscussion.title);
        }
      });
    }

    // Reference Modal events
    if (this.btnCancelRefEl) {
      this.btnCancelRefEl.addEventListener('click', () => this.closeRefModal());
    }

    if (this.btnConfirmRefEl) {
      this.btnConfirmRefEl.addEventListener('click', () => this.submitRefModal());
    }

    // Alert Modal events
    const closeAlert = () => this.closeAlert();
    if (this.btnAlertOkEl) this.btnAlertOkEl.addEventListener('click', closeAlert);

    // Event Delegation on chat container for performance
    if (this.chatContainerEl) {
      this.chatContainerEl.addEventListener('click', async (e) => {
        // Add reference
        const addRefBtn = e.target.closest('[data-action="add-ref"]');
        if (addRefBtn) {
          e.stopPropagation();
          const msgId = addRefBtn.getAttribute('data-msg-id');
          this.openRefModal(msgId);
          return;
        }

        // Delete reference
        const deleteRefSpan = e.target.closest('[data-action="delete-ref"]');
        if (deleteRefSpan) {
          e.stopPropagation();
          const refId = deleteRefSpan.getAttribute('data-ref-id');
          const confirmDelete = window.showConfirm
            ? await window.showConfirm('', 'Hapus referensi?', 'Hapus')
            : confirm('Hapus referensi ini?');
          if (!confirmDelete) return;

          try {
            await api.deleteReference(refId);
            await this.loadMessages();
          } catch (err) {
            this.showAlert('Gagal menghapus referensi: ' + err.message);
          }
          return;
        }

        // Question bubble click -> set reply target
        const questionEl = e.target.closest('.msg-question');
        if (questionEl) {
          const msgId = questionEl.getAttribute('data-msg-id');
          const questionMsg = this.messages.find((m) => m.id === msgId);
          if (questionMsg) {
            this.setReplyTarget(questionMsg);
          }
        }
        // Scroll to reply target
        const scrollToBtn = e.target.closest('[data-action="scroll-to"]');
        if (scrollToBtn) {
          e.stopPropagation();
          const targetId = scrollToBtn.getAttribute('data-target-id');
          if (targetId) {
            const targetEl = document.querySelector(`[data-msg-id="${targetId}"]`);
            if (targetEl) {
              targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
              
              // Add a quick highlight effect
              const originalBg = targetEl.style.backgroundColor;
              targetEl.style.transition = 'background-color 0.3s ease';
              targetEl.style.backgroundColor = '#F3E9CF';
              setTimeout(() => {
                targetEl.style.backgroundColor = originalBg || '';
                setTimeout(() => {
                  targetEl.style.transition = '';
                }, 300);
              }, 1000);
            }
          }
          return;
        }

        // Empty state button
        if (e.target.closest('[data-action="new-discussion"]')) {
          document.getElementById('btn-sidebar-new').click();
        }
      });
    }
  }

  toggleReferences(msgId) {
    const refListEl = document.getElementById(`ref-list-${msgId}`);
    if (refListEl) {
      refListEl.style.display = refListEl.style.display === 'none' ? 'block' : 'none';
    }
  }

  showAlert(msg) {
    if (this.modalAlertEl && this.modalAlertMsgEl) {
      this.modalAlertMsgEl.textContent = msg;
      this.modalAlertEl.style.display = 'flex';
    } else {
      alert(msg);
    }
  }

  closeAlert() {
    if (this.modalAlertEl) {
      this.modalAlertEl.style.display = 'none';
    }
  }

  setMode(mode) {
    this.currentMode = mode;
    if (mode === 'tanya') {
      this.inputMessageEl.placeholder = 'Tulis pertanyaan';
      this.clearReplyTarget();
      if (this.radioTanyaEl) this.radioTanyaEl.checked = true;
    } else {
      this.inputMessageEl.placeholder = this.replyTarget
        ? 'Tulis jawaban'
        : 'Tulis jawaban atau ide';
      if (this.radioJawabEl) this.radioJawabEl.checked = true;
    }
  }

  setReplyTarget(questionMsg) {
    this.replyTarget = {
      id: questionMsg.id,
      content: questionMsg.content,
    };
    this.setMode('jawab');

    if (this.replyTargetBarEl && this.replyTargetTextEl) {
      this.replyTargetTextEl.textContent = questionMsg.content;
      this.replyTargetBarEl.style.display = 'flex';
    }
    this.inputMessageEl.focus();
  }

  clearReplyTarget() {
    this.replyTarget = null;
    if (this.replyTargetBarEl) {
      this.replyTargetBarEl.style.display = 'none';
    }
    if (this.currentMode === 'jawab') {
      this.inputMessageEl.placeholder = 'Tulis jawaban atau ide';
    }
  }

  async setDiscussion(discussion) {
    this.currentDiscussion = discussion;
    this.clearReplyTarget();

    if (!discussion) {
      if (this.headerTitleEl) this.headerTitleEl.textContent = '';
      if (this.chatContainerEl) {
        this.chatContainerEl.innerHTML = `
          <div class="chat-empty">
            <p>Belum ada diskusi</p>
            <button type="button" class="win98-btn" data-action="new-discussion">Buat diskusi</button>
          </div>
        `;
      }
      return;
    }

    if (this.headerTitleEl) this.headerTitleEl.textContent = discussion.title;
    await this.loadMessages();
  }

  async loadMessages() {
    if (!this.currentDiscussion) return;

    try {
      this.messages = await api.getMessages(this.currentDiscussion.id, this.currentFilter);
      this.renderChat();
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }

  async handleSendMessage() {
    if (!this.currentDiscussion) {
      this.showAlert('Pilih diskusi terlebih dahulu.');
      return;
    }

    const content = this.inputMessageEl.value.trim();
    if (!content) return;

    const payload = {
      mode: this.currentMode,
      content,
      reply_to_id: this.replyTarget ? this.replyTarget.id : null,
    };

    try {
      this.sendBtnEl.disabled = true;
      await api.sendMessage(this.currentDiscussion.id, payload);
      this.inputMessageEl.value = '';
      this.inputMessageEl.style.height = '48px';
      this.clearReplyTarget();
      await this.loadMessages();
    } catch (err) {
      this.showAlert('Gagal mengirim pesan: ' + err.message);
    } finally {
      this.sendBtnEl.disabled = false;
    }
  }

  async editMessage(msgId, newContent) {
    if (!this.currentDiscussion || !msgId) return;
    try {
      await api.updateMessage(this.currentDiscussion.id, msgId, newContent);
      if (window.showToast) {
        window.showToast('Pesan disimpan');
      }
      await this.loadMessages();
    } catch (err) {
      this.showAlert('Gagal mengedit pesan: ' + err.message);
    }
  }

  async deleteMessage(msgId) {
    if (!this.currentDiscussion || !msgId) return;

    const msg = this.messages ? this.messages.find((m) => m.id === msgId) : null;
    const textSnippet = msg ? msg.content.substring(0, 80) : '';

    const confirmDel = window.showConfirm
      ? await window.showConfirm(escapeHtml(textSnippet), 'Hapus pesan?', 'Hapus')
      : confirm('Hapus pesan ini?');

    if (!confirmDel) return;

    try {
      await api.deleteMessage(this.currentDiscussion.id, msgId);
      if (window.showToast) {
        window.showToast('Pesan dihapus');
      }
      if (this.replyTarget && this.replyTarget.id === msgId) {
        this.clearReplyTarget();
      }
      await this.loadMessages();
    } catch (err) {
      this.showAlert('Gagal menghapus pesan: ' + err.message);
    }
  }

  // Export Modal Handlers
  openExportModal() {
    if (!this.currentDiscussion) {
      this.showAlert('Pilih diskusi terlebih dahulu.');
      return;
    }
    if (this.modalExportEl) this.modalExportEl.style.display = 'flex';
  }

  closeExportModal() {
    if (this.modalExportEl) this.modalExportEl.style.display = 'none';
  }

  async submitExportModal() {
    if (!this.currentDiscussion) return;

    const selectedRadio = document.querySelector('input[name="export-format"]:checked');
    const format = selectedRadio ? selectedRadio.value : 'md';

    this.closeExportModal();

    if (format === 'copy') {
      try {
        const textMd = await (await fetch(api.getExportUrl(this.currentDiscussion.id, 'md'))).text();
        await navigator.clipboard.writeText(textMd);
        if (window.showToast) {
          window.showToast('Disalin');
        } else {
          this.showAlert('Disalin');
        }
      } catch (err) {
        this.showAlert('Gagal copy: ' + err.message);
      }
    } else {
      window.open(api.getExportUrl(this.currentDiscussion.id, format), '_blank');
      if (window.showToast) {
        window.showToast(`Mengunduh .${format}`);
      }
    }
  }

  // Reference Modal Handlers
  openRefModal(msgId) {
    this.activeRefMsgId = msgId;
    if (this.inputRefUrlEl) this.inputRefUrlEl.value = '';
    if (this.inputRefTitleEl) this.inputRefTitleEl.value = '';
    if (this.modalRefEl) this.modalRefEl.style.display = 'flex';
  }

  closeRefModal() {
    this.activeRefMsgId = null;
    if (this.modalRefEl) this.modalRefEl.style.display = 'none';
  }

  async submitRefModal() {
    if (!this.activeRefMsgId) return;

    const url = this.inputRefUrlEl ? this.inputRefUrlEl.value.trim() : '';
    const title = this.inputRefTitleEl ? this.inputRefTitleEl.value.trim() : '';

    if (!url) {
      this.showAlert('URL referensi wajib diisi.');
      return;
    }

    try {
      await api.addReference(this.activeRefMsgId, url, title || undefined);
      this.closeRefModal();
      if (window.showToast) {
        window.showToast('Referensi ditambahkan');
      }
      await this.loadMessages();
    } catch (err) {
      this.showAlert('Gagal menambah referensi: ' + err.message);
    }
  }

  renderChat() {
    if (!this.chatContainerEl) return;

    if (this.messages.length === 0) {
      this.chatContainerEl.innerHTML = '<div class="chat-empty"><p>Belum ada pesan</p></div>';
      return;
    }

    // Question the previous message belongs to: an answer right below it needs no quote
    let threadId = null;

    this.chatContainerEl.innerHTML = this.messages
      .map((msg) => {
        const when = new Date(msg.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
        const isQuestion = msg.type === 'question';
        const isUnanswered = isQuestion && !msg.answers_count;

        const quoteHtml = msg.reply_to_content && msg.reply_to_id !== threadId
          ? `<button type="button" class="reply-quote-box" data-action="scroll-to" data-target-id="${msg.reply_to_id}" title="Lihat pertanyaan">${escapeHtml(msg.reply_to_content)}</button>`
          : '';
        threadId = isQuestion ? msg.id : msg.reply_to_id || null;

        const refs = msg.references || [];
        const refsHtml = refs.length > 0
          ? `
            <div class="ref-list" id="ref-list-${msg.id}" style="display: none;">
              ${refs
                .map(
                  (ref) => `
                <div class="ref-item">
                  <a href="${escapeHtml(ref.url)}" target="_blank" class="ref-link">${escapeHtml(ref.title || ref.url)}</a>
                  <button type="button" class="icon-btn" data-action="delete-ref" data-ref-id="${ref.id}" aria-label="Hapus referensi"><svg class="win98-icon" aria-hidden="true"><use href="#icon-close"/></svg></button>
                </div>
              `
                )
                .join('')}
              <button type="button" class="ref-add-btn" data-action="add-ref" data-msg-id="${msg.id}">Tambah</button>
            </div>
          `
          : '';

        const kindClass = isQuestion ? 'msg-question' : msg.type === 'answer' ? 'msg-answer' : 'msg-idea';

        return `
          <div class="msg-bubble ${kindClass}" data-msg-id="${msg.id}" title="${when}${msg.is_edited ? ', diedit' : ''}">
            <div class="msg-body">
              ${quoteHtml}
              ${kindClass === 'msg-idea' ? '<div class="msg-kind">Ide</div>' : ''}
              <div class="msg-content">${escapeHtml(msg.content)}</div>
              ${refsHtml}
            </div>
            ${isUnanswered ? '<button type="button" class="win98-btn">Jawab</button>' : ''}
            <button type="button" class="icon-btn" data-action="open-menu" aria-label="Menu pesan"><svg class="win98-icon" aria-hidden="true"><use href="#icon-dots"/></svg></button>
          </div>
        `;
      })
      .join('');

    // Auto-scroll to bottom of chat
    this.chatContainerEl.scrollTop = this.chatContainerEl.scrollHeight;
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
