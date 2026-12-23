import { api } from './api.js';

export class SidebarManager {
  constructor(onSelectDiscussion) {
    this.projects = [];
    this.discussions = [];
    this.activeDiscussionId = null;
    this.searchQuery = '';
    this.onSelectDiscussion = onSelectDiscussion;
    this.expandedProjects = new Set(); // store project IDs that are expanded

    this.containerEl = document.getElementById('discussion-list');
    this.searchInputEl = document.getElementById('sidebar-search-input');
    this.searchRowEl = document.getElementById('sidebar-search');
    this.searchBtnEl = document.getElementById('btn-sidebar-search');
    
    // Discussion actions
    this.sidebarNewBtnEl = document.getElementById('btn-sidebar-new');
    
    // Project actions
    this.sidebarNewProjectBtnEl = document.getElementById('btn-sidebar-new-project');

    this.toggleBtnEl = document.getElementById('btn-toggle-sidebar');
    this.sidebarEl = document.querySelector('.sidebar');

    // Modal elements for New Discussion
    this.modalEl = document.getElementById('modal-new-discussion');
    this.inputTitleEl = document.getElementById('input-discussion-title');
    this.selectProjectEl = document.getElementById('select-discussion-project');
    this.modalConfirmBtnEl = document.getElementById('modal-btn-confirm-discussion');
    this.modalCancelBtnEl = document.getElementById('modal-btn-cancel-discussion');

    // Modal elements for New Project
    this.modalProjectEl = document.getElementById('modal-new-project');
    this.inputProjectNameEl = document.getElementById('input-project-name');
    this.modalConfirmProjectBtnEl = document.getElementById('modal-btn-confirm-project');
    this.modalCancelProjectBtnEl = document.getElementById('modal-btn-cancel-project');

    // Modal elements for Edit Discussion
    this.modalEditEl = document.getElementById('modal-edit-discussion');
    this.inputEditTitleEl = document.getElementById('input-edit-discussion-title');
    this.selectEditProjectEl = document.getElementById('select-edit-discussion-project');
    this.modalConfirmEditBtnEl = document.getElementById('modal-btn-confirm-edit-discussion');
    this.modalCancelEditBtnEl = document.getElementById('modal-btn-cancel-edit-discussion');
    this.editingDiscussionId = null;

    this.initEvents();
  }

  initEvents() {
    // New Discussion
    const openModal = () => this.openNewDiscussionModal();
    if (this.sidebarNewBtnEl) this.sidebarNewBtnEl.addEventListener('click', openModal);

    // New Project
    const openProjectModal = () => this.openNewProjectModal();
    if (this.sidebarNewProjectBtnEl) this.sidebarNewProjectBtnEl.addEventListener('click', openProjectModal);

    if (this.toggleBtnEl && this.sidebarEl) {
      this.toggleBtnEl.addEventListener('click', () => {
        this.sidebarEl.classList.toggle('mobile-open');
      });

      // The drawer covers its own button on phones, so a tap outside closes it
      document.addEventListener('click', (e) => {
        // composedPath, because opening a folder re-renders the list and detaches the clicked button
        const inside = e.composedPath().some(
          (el) => el.matches && el.matches('.sidebar, #btn-toggle-sidebar, dialog, .win98-modal-overlay, .win98-context-menu')
        );
        if (!inside) {
          this.sidebarEl.classList.remove('mobile-open');
        }
      });
    }

    // Search field, opened from its button; closing it clears the search
    if (this.searchBtnEl && this.searchRowEl) {
      this.searchBtnEl.addEventListener('click', () => {
        const open = this.searchRowEl.hidden;
        this.searchRowEl.hidden = !open;
        this.searchBtnEl.setAttribute('aria-expanded', String(open));
        if (open) {
          this.searchInputEl.focus();
        } else {
          this.searchInputEl.value = '';
          this.searchQuery = '';
          this.render();
        }
      });
    }

    if (this.searchInputEl) {
      this.searchInputEl.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        this.render();
      });
    }

    // Discussion Modal
    if (this.modalCancelBtnEl) this.modalCancelBtnEl.addEventListener('click', () => this.closeNewDiscussionModal());
    if (this.modalConfirmBtnEl) this.modalConfirmBtnEl.addEventListener('click', () => this.submitNewDiscussionModal());
    if (this.inputTitleEl) {
      this.inputTitleEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitNewDiscussionModal();
        } else if (e.key === 'Escape') {
          this.closeNewDiscussionModal();
        }
      });
    }

    // Edit Discussion Modal
    if (this.modalCancelEditBtnEl) this.modalCancelEditBtnEl.addEventListener('click', () => this.closeEditDiscussionModal());
    if (this.modalConfirmEditBtnEl) this.modalConfirmEditBtnEl.addEventListener('click', () => this.submitEditDiscussionModal());
    if (this.inputEditTitleEl) {
      this.inputEditTitleEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitEditDiscussionModal();
        } else if (e.key === 'Escape') {
          this.closeEditDiscussionModal();
        }
      });
    }

    // Project Modal
    if (this.modalCancelProjectBtnEl) this.modalCancelProjectBtnEl.addEventListener('click', () => this.closeNewProjectModal());
    if (this.modalConfirmProjectBtnEl) this.modalConfirmProjectBtnEl.addEventListener('click', () => this.submitNewProjectModal());
    if (this.inputProjectNameEl) {
      this.inputProjectNameEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.submitNewProjectModal();
        } else if (e.key === 'Escape') {
          this.closeNewProjectModal();
        }
      });
    }

    if (this.containerEl) {
      this.containerEl.addEventListener('click', (e) => {
        const folderHeader = e.target.closest('.project-folder-header');
        if (folderHeader) {
          const projectId = folderHeader.getAttribute('data-project-id');
          if (projectId) {
            if (this.expandedProjects.has(projectId)) {
              this.expandedProjects.delete(projectId);
            } else {
              this.expandedProjects.add(projectId);
            }
            this.render();
          }
          return;
        }

        const item = e.target.closest('.discussion-item');
        if (item) {
          const id = item.getAttribute('data-id');
          if (id) {
            this.selectDiscussion(id);
            if (this.sidebarEl) this.sidebarEl.classList.remove('mobile-open');
          }
        }
      });
    }
  }

  // --- New Project Modal ---
  openNewProjectModal() {
    if (this.modalProjectEl && this.inputProjectNameEl) {
      this.inputProjectNameEl.value = '';
      this.modalProjectEl.style.display = 'flex';
      setTimeout(() => this.inputProjectNameEl.focus(), 50);
    }
  }

  closeNewProjectModal() {
    if (this.modalProjectEl) {
      this.modalProjectEl.style.display = 'none';
    }
  }

  async submitNewProjectModal() {
    const name = this.inputProjectNameEl ? this.inputProjectNameEl.value.trim() : '';
    if (!name) {
      alert('Nama project tidak boleh kosong');
      return;
    }

    try {
      const newProject = await api.createProject(name);
      this.closeNewProjectModal();
      if (window.showToast) {
        window.showToast('Project dibuat');
      }
      this.expandedProjects.add(newProject.id); // Auto expand new project
      await this.loadDiscussions();
    } catch (err) {
      alert('Gagal membuat project: ' + err.message);
    }
  }

  // --- Edit Discussion Modal ---
  openEditDiscussionModal(discussionId) {
    const discussion = this.discussions.find(d => d.id === discussionId);
    if (!discussion) return;
    
    this.editingDiscussionId = discussionId;

    if (this.modalEditEl && this.inputEditTitleEl && this.selectEditProjectEl) {
      this.inputEditTitleEl.value = discussion.title || '';
      
      // Populate project select options
      this.selectEditProjectEl.innerHTML = '<option value="">Uncategorized</option>';
      this.projects.forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        option.textContent = p.name;
        if (p.id === discussion.project_id) {
          option.selected = true;
        }
        this.selectEditProjectEl.appendChild(option);
      });

      this.modalEditEl.style.display = 'flex';
      setTimeout(() => this.inputEditTitleEl.focus(), 50);
    }
  }

  closeEditDiscussionModal() {
    this.editingDiscussionId = null;
    if (this.modalEditEl) {
      this.modalEditEl.style.display = 'none';
    }
  }

  async submitEditDiscussionModal() {
    if (!this.editingDiscussionId) return;
    
    const title = this.inputEditTitleEl ? this.inputEditTitleEl.value.trim() : '';
    const projectId = this.selectEditProjectEl && this.selectEditProjectEl.value !== '' ? this.selectEditProjectEl.value : null;

    if (!title) {
      alert('Judul diskusi tidak boleh kosong');
      return;
    }

    try {
      await api.updateDiscussion(this.editingDiscussionId, title, projectId);
      this.closeEditDiscussionModal();
      if (window.showToast) {
        window.showToast('Diskusi disimpan');
      }
      if (projectId) {
        this.expandedProjects.add(projectId);
      }
      
      // If we're updating the currently active discussion, we should probably update the header,
      // but since we call loadDiscussions, render() will be called. We might need to ensure the chat manager
      // updates its title if it is active. The chatManager gets the discussion object, so let's trigger selectDiscussion again if active.
      const wasActive = this.activeDiscussionId === this.editingDiscussionId;
      await this.loadDiscussions();
      if (wasActive) {
        this.selectDiscussion(this.activeDiscussionId);
      }
    } catch (err) {
      alert('Gagal update diskusi: ' + err.message);
    }
  }

  // --- New Discussion Modal ---
  openNewDiscussionModal() {
    if (this.modalEl && this.inputTitleEl && this.selectProjectEl) {
      this.inputTitleEl.value = '';
      
      // Populate project select options
      this.selectProjectEl.innerHTML = '<option value="">Uncategorized</option>';
      this.projects.forEach(p => {
        const option = document.createElement('option');
        option.value = p.id;
        option.textContent = p.name;
        this.selectProjectEl.appendChild(option);
      });

      this.modalEl.style.display = 'flex';
      setTimeout(() => this.inputTitleEl.focus(), 50);
    }
  }

  closeNewDiscussionModal() {
    if (this.modalEl) {
      this.modalEl.style.display = 'none';
    }
  }

  async submitNewDiscussionModal() {
    const title = this.inputTitleEl ? this.inputTitleEl.value.trim() : '';
    const projectId = this.selectProjectEl && this.selectProjectEl.value !== '' ? this.selectProjectEl.value : null;

    if (!title) {
      alert('Judul diskusi tidak boleh kosong');
      return;
    }

    try {
      const newDiscussion = await api.createDiscussion(title, projectId);
      this.closeNewDiscussionModal();
      if (window.showToast) {
        window.showToast('Diskusi dibuat');
      }
      if (projectId) {
        this.expandedProjects.add(projectId); // Auto expand project if discussion is added there
      }
      await this.loadDiscussions();
      this.selectDiscussion(newDiscussion.id);
    } catch (err) {
      alert('Gagal membuat diskusi: ' + err.message);
    }
  }

  async loadDiscussions() {
    try {
      const [projectsData, discussionsData] = await Promise.all([
        api.getProjects(),
        api.getDiscussions()
      ]);
      
      this.projects = projectsData;
      this.discussions = discussionsData;
      
      // Auto expand first project if there are no expanded projects set yet (or keep previous state)
      if (this.expandedProjects.size === 0 && this.projects.length > 0) {
        this.expandedProjects.add(this.projects[0].id);
      }

      // Also always auto-expand Uncategorized initially if not specified
      if (this.expandedProjects.size === 0) {
         this.expandedProjects.add('uncategorized');
      }

      this.render();

      if (this.discussions.length > 0 && !this.activeDiscussionId) {
        this.selectDiscussion(this.discussions[0].id);
      } else if (this.discussions.length === 0) {
        this.activeDiscussionId = null;
        if (this.onSelectDiscussion) {
          this.onSelectDiscussion(null);
        }
      }
    } catch (err) {
      console.error('Failed to load data:', err);
    }
  }

  selectDiscussion(id) {
    this.activeDiscussionId = id;
    this.render();

    const selected = this.discussions.find((d) => d.id === id);
    if (this.onSelectDiscussion) {
      this.onSelectDiscussion(selected);
    }
  }

  async handleDeleteDiscussion() {
    if (!this.activeDiscussionId) {
      const alertMsg = document.getElementById('modal-alert-msg');
      const alertModal = document.getElementById('modal-alert');
      if (alertModal && alertMsg) {
        alertMsg.textContent = 'Pilih diskusi yang ingin dihapus terlebih dahulu.';
        alertModal.style.display = 'flex';
      } else {
        alert('Pilih diskusi yang ingin dihapus terlebih dahulu.');
      }
      return;
    }

    const current = this.discussions.find((d) => d.id === this.activeDiscussionId);
    const titleText = current ? current.title : '';
    const confirmDelete = window.showConfirm
      ? await window.showConfirm(`<b>${titleText}</b> dan semua isinya akan dihapus.`, 'Hapus diskusi?', 'Hapus')
      : confirm(`Apakah Anda yakin ingin menghapus diskusi "${titleText}"?`);
    
    if (!confirmDelete) return;

    try {
      await api.deleteDiscussion(this.activeDiscussionId);
      this.activeDiscussionId = null;
      if (window.showToast) {
        window.showToast('Diskusi dihapus');
      }
      await this.loadDiscussions();
    } catch (err) {
      alert('Gagal menghapus diskusi: ' + err.message);
    }
  }
  
  async handleDeleteProject(projectId) {
    const project = this.projects.find(p => p.id === projectId);
    if (!project) return;
    
    const confirmDelete = window.showConfirm
      ? await window.showConfirm(`<b>${project.name}</b> dan semua diskusi di dalamnya akan dihapus.`, 'Hapus project?', 'Hapus')
      : confirm(`Apakah Anda yakin ingin menghapus Project "${project.name}" beserta isinya?`);
    
    if (!confirmDelete) return;

    try {
      await api.deleteProject(projectId);
      if (window.showToast) {
        window.showToast('Project dihapus');
      }
      // if active discussion was inside this project, clear it
      const activeDisc = this.discussions.find(d => d.id === this.activeDiscussionId);
      if (activeDisc && activeDisc.project_id === projectId) {
        this.activeDiscussionId = null;
        if (this.onSelectDiscussion) this.onSelectDiscussion(null);
      }
      
      await this.loadDiscussions();
    } catch (err) {
      alert('Gagal menghapus project: ' + err.message);
    }
  }

  renderDiscussionItem(d) {
    const isActive = d.id === this.activeDiscussionId;
    const totalQ = d.total_questions || 0;
    const unansQ = d.unanswered_questions || 0;
    const ansQ = totalQ - unansQ;

    // Only an unfinished discussion shows its progress
    const badgeHtml = unansQ > 0
      ? `<span class="discussion-progress" title="${ansQ} dari ${totalQ} terjawab">${ansQ}/${totalQ}</span>`
      : '';

    return `
      <button type="button" class="discussion-item ${isActive ? 'active' : ''}" data-id="${d.id}">
        <span class="discussion-title">${escapeHtml(d.title)}</span>
        ${badgeHtml}
      </button>
    `;
  }

  renderFolder(id, name, isExpanded, items) {
    const menuHtml = id === 'uncategorized'
      ? ''
      : `<button type="button" class="icon-btn folder-menu" data-action="open-menu" aria-label="Menu ${name}"><svg class="win98-icon" aria-hidden="true"><use href="#icon-dots"/></svg></button>`;

    return `
      <div class="project-folder" data-project-id="${id}">
        <div class="project-folder-header" data-project-id="${id}">
          <button type="button" class="folder-toggle" aria-expanded="${isExpanded ? 'true' : 'false'}">
            <svg class="win98-icon" aria-hidden="true"><use href="#${isExpanded ? 'icon-down' : 'icon-right'}"/></svg>
            <span>${name}</span>
          </button>
          ${menuHtml}
        </div>
        <div class="project-folder-content" style="display: ${isExpanded ? 'block' : 'none'};">
          ${items.length === 0 ? '<div class="list-note">Kosong</div>' : items.map(d => this.renderDiscussionItem(d)).join('')}
        </div>
      </div>
    `;
  }

  render() {
    if (!this.containerEl) return;

    const hasData = this.projects.length > 0 || this.discussions.length > 0;

    if (!hasData) {
      this.containerEl.innerHTML = `
        <div class="list-note">Belum ada diskusi</div>
      `;
      return;
    }

    const listToRender = this.searchQuery
      ? this.discussions.filter((d) => d.title.toLowerCase().includes(this.searchQuery))
      : this.discussions;

    if (this.searchQuery && listToRender.length === 0) {
      this.containerEl.innerHTML = `
        <div class="list-note">Tidak ada yang cocok</div>
      `;
      return;
    }

    // Grouping by project
    const grouped = {
      uncategorized: []
    };
    
    this.projects.forEach(p => {
      grouped[p.id] = [];
    });

    listToRender.forEach(d => {
      if (d.project_id && grouped[d.project_id]) {
        grouped[d.project_id].push(d);
      } else {
        grouped.uncategorized.push(d);
      }
    });

    let html = '';

    // If searching, we just show flat list or all matching inside folders. Let's show matching inside folders.
    
    // Render Projects
    this.projects.forEach(p => {
      const items = grouped[p.id];
      if (this.searchQuery && items.length === 0) return; // Hide empty folders during search

      const isExpanded = this.expandedProjects.has(p.id) || (this.searchQuery && items.length > 0);
      
      html += this.renderFolder(p.id, escapeHtml(p.name), isExpanded, items);
    });

    // Render Uncategorized
    const uncategorizedItems = grouped.uncategorized;
    if (uncategorizedItems.length > 0 || (!this.searchQuery && this.projects.length === 0)) {
       const isExpanded = this.expandedProjects.has('uncategorized') || this.searchQuery;
       html += this.renderFolder('uncategorized', 'Uncategorized', isExpanded, uncategorizedItems);
    }

    this.containerEl.innerHTML = html;
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
