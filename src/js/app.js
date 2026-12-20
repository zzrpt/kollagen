/**
 * APP.JS - Main Application Controller
 * Handles view switching, event delegation, and initialization
 */

class KollageeApp {
  constructor() {
    this.currentView = 'landing';
    this.collage = null;
    this.selectedImage = null;
    this.pendingRemovalIndex = null;
    this.historyUndo = [];
    this.historyRedo = [];
    this.historyBaseline = null;
    this.restoringHistory = false;
    this.historyVersion = 0;
    this.init();
  }

  init() {
    // Set initial theme based on system preference
    this.initTheme();
    
    // Setup event listeners
    this.setupEventListeners();
    
    // Load any saved state
    this.loadState();
    
    console.log('Kollageen initialized');
  }

  /**
   * Initialize theme based on system preference or saved setting
   */
  initTheme() {
    this.systemColorScheme = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemTheme = () => {
      if (this.themePreference === 'system') this.setTheme('system', false);
    };
    if (this.systemColorScheme.addEventListener) {
      this.systemColorScheme.addEventListener('change', updateSystemTheme);
    } else if (this.systemColorScheme.addListener) {
      this.systemColorScheme.addListener(updateSystemTheme);
    }

    let savedTheme = null;
    try {
      savedTheme = localStorage.getItem('theme');
    } catch (error) {
      this.reportStorageUnavailable(error);
    }
    this.setTheme(savedTheme || 'system');
  }

  /**
   * Set theme and save preference
   */
  setTheme(theme, persist = true) {
    if (!['light', 'dark', 'system'].includes(theme)) {
      console.warn('Invalid saved theme:', theme);
      theme = 'system';
    }
    this.themePreference = theme;
    const resolvedTheme = theme === 'system'
      ? (this.systemColorScheme.matches ? 'dark' : 'light')
      : theme;
    document.body.setAttribute('data-theme', resolvedTheme);
    this.currentTheme = resolvedTheme;
    this.updateThemeToggleUI();
    if (persist) {
      try {
        localStorage.setItem('theme', theme);
      } catch (error) {
        this.reportStorageUnavailable(error);
      }
    }
    
    // Dispatch custom event for other components
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: resolvedTheme } }));
  }

  reportStorageUnavailable(error) {
    if (this.storageWarningShown) return;
    this.storageWarningShown = true;
    console.warn('Local storage is unavailable:', error);
    this.showToast('Local storage is unavailable. Theme preferences cannot be saved between sessions.', 'warning', 6000);
  }

  /**
   * Update theme toggle button UI to reflect current theme
   */
  updateThemeToggleUI() {
    const isDark = this.currentTheme === 'dark';
    const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
    for (const buttonId of ['theme-toggle', 'editor-theme-toggle', 'menu-theme-toggle']) {
      const toggle = document.getElementById(buttonId);
      toggle?.setAttribute('aria-label', label);
      toggle?.setAttribute('title', label);
    }
    const icon = document.getElementById('toggle-icon');
    if (icon) icon.textContent = isDark ? '☀' : '☾';
    const menuLabel = document.getElementById('menu-theme-label');
    if (menuLabel) menuLabel.textContent = label;
  }

  /**
   * Toggle between light and dark themes
   */
  toggleTheme() {
    const newTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
    this.setTheme(newTheme);
  }

  /**
   * Setup all event listeners
   */
  setupEventListeners() {
    // Theme toggle
    document.getElementById('theme-toggle')?.addEventListener('click', () => this.toggleTheme());
    document.getElementById('editor-theme-toggle')?.addEventListener('click', () => this.toggleTheme());
    
    document.getElementById('landing-browse')?.addEventListener('click', () => this.browseFiles());
    document.getElementById('landing-open')?.addEventListener('click', () => {
      document.getElementById('project-file-input').click();
    });

    const gallery = document.getElementById('layouts-gallery');
    const jumpLinks = document.getElementById('layout-jump-links');
    if (gallery && jumpLinks) {
      jumpLinks.innerHTML = Array.from({ length: 8 }, (_, index) =>
        `<a href="#layouts-${index + 2}" aria-label="${index + 2} images">${String(index + 2).padStart(2, '0')}</a>`
      ).join('');
      gallery.innerHTML = Array.from({ length: 8 }, (_, index) => {
        const count = index + 2;
        const presets = Object.values(LAYOUTS).filter(layout => layout.count === count);
        const cards = presets.map(layout => this.layoutCardMarkup(layout)).join('');
        return `<section class="layout-group" id="layouts-${count}" aria-labelledby="layouts-heading-${count}">
          <div class="layout-group-heading">
            <span class="layout-group-number">${String(count).padStart(2, '0')}</span>
            <h3 id="layouts-heading-${count}">${count} image${count === 1 ? '' : 's'}</h3>
            <span class="layout-group-line"></span>
            <span class="layout-group-meta">${presets.length} ${presets.length === 1 ? 'LAYOUT' : 'LAYOUTS'}</span>
          </div>
          <div class="layouts-grid">${cards}</div>
        </section>`;
      }).join('');
      gallery.addEventListener('click', event => {
        const card = event.target.closest('.layout-item');
        if (card && gallery.contains(card)) this.goToEditor('layout-selected', card.dataset.layout);
      });
    }

    // Accept dropped files anywhere on the landing page
    const landing = document.getElementById('landing');
    landing?.addEventListener('dragover', (e) => {
      if (!this.isFileDrag(e)) return;
      e.preventDefault();
      if (this.projectDialogOpen) {
        e.dataTransfer.dropEffect = 'none';
        return;
      }
      e.dataTransfer.dropEffect = 'copy';
      landing.classList.add('drag-active');
    });
    landing?.addEventListener('dragleave', (e) => {
      if (!landing.contains(e.relatedTarget)) landing.classList.remove('drag-active');
    });
    landing?.addEventListener('drop', (e) => {
      if (!this.isFileDrag(e) && !e.dataTransfer?.files?.length) return;
      e.preventDefault();
      e.stopPropagation();
      landing.classList.remove('drag-active');
      if (this.projectDialogOpen) {
        this.showToast('Finish opening the collage before adding files.', 'warning');
        return;
      }
      this.processLandingDrop(e.dataTransfer.files);
    });

    // File input
    const fileInput = document.getElementById('file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
    }

    // Editor - Back button
    document.getElementById('back-btn')?.addEventListener('click', () => this.requestHome());
    document.getElementById('shortcuts-btn')?.addEventListener('click', () => this.showShortcutsModal());
    document.getElementById('shortcuts-close')?.addEventListener('click', () => this.closeShortcutsModal());
    document.getElementById('home-cancel')?.addEventListener('click', () => this.closeHomeConfirmation());
    document.getElementById('home-confirm')?.addEventListener('click', () => {
      this.closeHomeConfirmation(false);
      this.goToLanding();
    });

    // Editor - Settings button
    document.getElementById('settings-btn')?.addEventListener('click', () => this.toggleSettings());
    document.getElementById('settings-close')?.addEventListener('click', () => this.toggleSettings());
    document.getElementById('settings-dismiss')?.addEventListener('click', () => this.toggleSettings());

    window.addEventListener?.('dragover', (e) => this.handleEditorDragOver(e));
    window.addEventListener?.('dragleave', (e) => this.handleEditorDragLeave(e));
    window.addEventListener?.('drop', (e) => this.handleEditorDrop(e));
    document.getElementById('drop-cancel')?.addEventListener('click', () => this.closeDropConfirmation());
    document.getElementById('drop-confirm')?.addEventListener('click', () => this.confirmDroppedImages());
    document.getElementById('bulk-image-input')?.addEventListener('change', (event) => {
      const files = Array.from(event.target.files);
      event.target.value = '';
      if (files.length) this.queueEditorImages(files, false);
    });
    document.getElementById('project-file-input')?.addEventListener('change', (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (file) this.openProjectFile(file);
    });
    document.getElementById('project-cancel')?.addEventListener('click', () => this.closeProjectConfirmation());
    document.getElementById('project-confirm')?.addEventListener('click', () => this.confirmOpenProject());
    document.getElementById('remove-cancel')?.addEventListener('click', () => this.closeRemoveConfirmation());
    document.getElementById('remove-confirm')?.addEventListener('click', () => this.confirmRemoveImage());
    document.getElementById('reset-grid-cancel')?.addEventListener('click', () => this.closeResetGrid());
    document.getElementById('reset-grid-confirm')?.addEventListener('click', () => this.confirmResetGrid());
    document.getElementById('arrangement-close')?.addEventListener('click', () => this.closeArrangementPane());
    document.getElementById('arrangement-reset')?.addEventListener('click', () => this.requestResetGrid());
    document.getElementById('arrangement-grid')?.addEventListener('click', event => {
      const card = event.target.closest('.layout-item');
      if (card && event.currentTarget.contains(card)) this.applyArrangement(card.dataset.layout);
    });

    // Editor - Export button
    document.getElementById('export-btn')?.addEventListener('click', () => this.showExportDialog());
    document.getElementById('export-close')?.addEventListener('click', () => this.closeExportDialog());
    document.getElementById('export-cancel')?.addEventListener('click', () => this.closeExportDialog());
    document.getElementById('export-download')?.addEventListener('click', () => this.downloadExport());
    document.getElementById('export-format')?.addEventListener('change', (e) => {
      document.getElementById('export-quality-row').hidden = e.target.value !== 'jpeg';
    });
    document.getElementById('export-quality')?.addEventListener('input', (e) => {
      e.target.nextElementSibling.textContent = e.target.value + '%';
    });

    // Editor - Menu button
    document.getElementById('menu-btn')?.addEventListener('click', () => this.toggleMenu());
    document.addEventListener('pointerdown', event => {
      const drawer = document.getElementById('menu-drawer');
      const button = document.getElementById('menu-btn');
      if (drawer?.getAttribute('aria-hidden') === 'false' &&
          !drawer.contains(event.target) && !button.contains(event.target)) {
        this.closeMenu('menu-drawer');
      }
    });
    window.addEventListener?.('resize', () => {
      this.updateMobileDialogSemantics();
      if (window.innerWidth > 768 && document.getElementById('menu-drawer')?.getAttribute('aria-hidden') === 'false') {
        this.closeMenu('menu-drawer');
        this.collage?.canvasElement.focus();
      }
    });
    this.updateMobileDialogSemantics();

    // Settings - Sliders
    this.setupSettingsListeners();

    // Close menus on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (document.getElementById('shortcuts-modal')?.getAttribute('aria-hidden') === 'false') {
          this.closeShortcutsModal();
        } else if (this.homeConfirmationOpen) {
          this.closeHomeConfirmation();
        } else if (this.projectDialogOpen) {
          if (!this.isOpeningProject) this.closeProjectConfirmation();
        } else if (this.resetGridOpen) {
          this.closeResetGrid();
        } else if (this.pendingRemovalIndex !== null) {
          this.closeRemoveConfirmation();
        } else if (this.pendingDroppedFiles) {
          if (!this.isAddingDroppedFiles) this.closeDropConfirmation();
        } else {
          this.closeAllMenus();
        }
      } else if (e.key === 'Tab' && document.getElementById('shortcuts-modal')?.getAttribute('aria-hidden') === 'false') {
        this.trapDialogFocus(e, '#shortcuts-modal .modal-content');
      } else if (e.key === 'Tab' && this.homeConfirmationOpen) {
        this.trapDialogFocus(e, '#home-confirm-modal .modal-content');
      } else if (e.key === 'Tab' && this.projectDialogOpen) {
        this.trapDialogFocus(e, '#project-confirm-modal .modal-content');
      } else if (e.key === 'Tab' && this.resetGridOpen) {
        this.trapDialogFocus(e, '#reset-grid-modal .modal-content');
      } else if (e.key === 'Tab' && this.pendingRemovalIndex !== null) {
        this.trapDialogFocus(e, '#remove-confirm-modal .modal-content');
      } else if (e.key === 'Tab' && this.pendingDroppedFiles) {
        this.trapDialogFocus(e, '#drop-confirm-modal .modal-content');
      } else if (e.key === 'Tab' && window.innerWidth > 768 &&
                 document.getElementById('floating-menu')?.getAttribute('aria-hidden') === 'false') {
        this.trapDialogFocus(e, '#floating-menu .image-control-panel');
      } else if (e.key === 'Tab' && window.innerWidth <= 768) {
        const dialog = [
          ['resize-panel', '#resize-panel'],
          ['settings-dropdown', '#settings-dropdown .settings-panel'],
          ['adjustment-panel', '#adjustment-panel'],
          ['arrangement-panel', '#arrangement-panel'],
          ['export-modal', '#export-modal'],
        ].find(([id]) => document.getElementById(id)?.getAttribute('aria-hidden') === 'false');
        if (dialog) this.trapDialogFocus(e, dialog[1]);
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          this.homeConfirmationOpen || this.projectDialogOpen || this.resetGridOpen ||
          this.pendingRemovalIndex !== null || this.pendingDroppedFiles ||
          event.target.closest('button, select, textarea, a, [contenteditable="true"], input[type="checkbox"], input[type="radio"], input[type="range"], #custom-size-form')) return;
      if (this.hasActiveEdit()) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (this.commitActiveEdit()) this.collage?.canvasElement.focus();
      }
    }, true);

    document.addEventListener('click', event => {
      if (this.collage && event.target !== this.collage.canvasElement) this.collage.lastImageClick = null;
      if (this.currentView !== 'editor' || !this.collage ||
          event.target.closest('button, input, select, textarea, a, [role="dialog"], #collage-canvas, #resize-frame, #crop-frame, #crop-panel, #menu-drawer, .separator-controls') ||
          this.homeConfirmationOpen || this.projectDialogOpen || this.resetGridOpen ||
          this.pendingRemovalIndex !== null || this.pendingDroppedFiles) return;
      if (!this.commitActiveEdit()) return;
      this.collage.hideFloatingMenu();
      this.collage.separatorEditor?.hide();
      if (this.collage.selectedImageIndex !== null) this.collage.selectImage(null);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this.handleKeyboardShortcuts(e));
  }

  /**
   * Setup settings panel sliders
   */
  setupSettingsListeners() {
    const sliders = document.querySelectorAll('.settings-row .slider');
    sliders.forEach(slider => {
      slider.addEventListener('input', (e) => {
        const value = e.target.value;
        const unit = e.target.id.includes('color') ? '' : 
                     e.target.id.includes('corner') ? 'px' : 
                     e.target.id.includes('opacity') ? '%' : 'px';
        
        const display = e.target.parentElement.querySelector('.slider-value');
        if (display) {
          display.textContent = unit ? `${value}${unit}` : value;
        }
        
      });
    });

    // Adjustment panel sliders
    const adjSliders = document.querySelectorAll('.adjustment-panel .slider');
    adjSliders.forEach(slider => {
      slider.addEventListener('input', (e) => {
        const value = e.target.value;
        const display = e.target.parentElement.querySelector('.slider-value');
        if (display) {
          const unit = e.target.id.includes('zoom') ? '%' : 
                       e.target.id.includes('opacity') ? '%' : '';
          display.textContent = unit ? `${value}${unit}` : value;
        }
      });
    });
  }

  /**
   * Browse files trigger
   */
  browseFiles() {
    document.getElementById('file-input')?.click();
  }

  /**
   * Handle file input change
   */
  handleFileSelect(e) {
    const files = Array.from(e.target.files);
    e.target.value = '';
    if (files.length === 0) return;
    this.processFiles(files);
  }

  processLandingDrop(files) {
    const dropped = Array.from(files);
    const projects = dropped.filter(file => /\.kollageen$/i.test(file.name || ''));
    if (projects.length) {
      if (dropped.length !== 1) {
        this.showToast('Drop one collage file by itself, without other files.', 'warning', 6000);
        return;
      }
      return this.openProjectFile(projects[0]);
    }
    return this.processFiles(dropped);
  }

  /**
   * Process selected files
   */
  processFiles(files) {
    const imageFiles = Array.from(files).filter(file => 
      file.type.startsWith('image/')
    );

    if (imageFiles.length === 0) {
      this.showToast('No images selected', 'warning');
      return;
    }
    if (imageFiles.length > 20) {
      this.showToast('Please select no more than 20 images.', 'warning');
      return;
    }

    const layoutId = getLayoutIdForImageCount(imageFiles.length);
    this.goToEditor('browse-files', { files: imageFiles, layoutId });
  }

  /**
   * Navigate to editor view
   */
  goToEditor(entryPoint, data) {
    document.body.setAttribute('data-view', 'editor');
    document.getElementById('landing').setAttribute('aria-hidden', 'true');
    document.getElementById('editor').setAttribute('aria-hidden', 'false');
    this.currentView = 'editor';
    
    // Initialize editor if not already done
    if (!this.collage) {
      this.initializeEditor();
    }

    let layoutId = null;
    let files = null;

    if (entryPoint === 'layout-selected') {
      layoutId = String(data).replace('-', '_');
      if (layoutId === 'asymmetric') layoutId = 'asymmetric_1';
    } else if (entryPoint === 'browse-files' && data) {
      layoutId = data.layoutId;
      files = data.files;
    }

    if (layoutId) {
      const layout = getLayout(layoutId, this.collage.canvasElement.width, this.collage.canvasElement.height);
      if (entryPoint === 'layout-selected' && layout && this.collage.images.length > layout.cells.length) {
        this.showToast(`This layout fits ${layout.cells.length} images; your current layout was kept to show all ${this.collage.images.length}.`, 'warning', 6000);
      } else {
        this.setLayout(layoutId);
      }
    }

    if (files?.length) {
      this.loadFiles(files);
    }
    
    console.log('→ Editor view', entryPoint);
  }

  setLayout(layoutId) {
    if (!this.collage || !LAYOUTS[layoutId]) return;
    const layout = getLayout(layoutId, this.collage.canvasElement.width, this.collage.canvasElement.height);
    this.collage.setLayout(layout);
  }

  async loadFiles(files) {
    if (!this.collage) return;
    const projectVersion = this.collage.projectVersion;
    this.collage.clearImages();

    let loaded = 0;
    for (const file of files) {
      try {
        const imageUrl = await this.readFileAsDataUrl(file);
        if (this.collage.projectVersion !== projectVersion) return;
        await this.collage.addImage(imageUrl);
        loaded++;
      } catch (error) {
        if (this.collage.projectVersion !== projectVersion) return;
        console.error('Could not load image:', file.name, error);
      }
    }
    if (loaded !== files.length) {
      this.showToast(`Loaded ${loaded} of ${files.length} images. Some files could not be opened.`, 'warning');
    } else {
      this.showToast(`${loaded} image${loaded === 1 ? '' : 's'} loaded`, 'success');
    }
  }

  readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }

  isFileDrag(event) {
    return Array.from(event.dataTransfer?.types || []).includes('Files');
  }

  handleEditorDragOver(event) {
    if (this.projectDialogOpen && this.isFileDrag(event)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'none';
      return;
    }
    if (this.currentView !== 'editor' || !this.isFileDrag(event)) return;
    event.preventDefault();
    if (!this.pendingDroppedFiles && !this.hasOpenEditorModal()) {
      document.getElementById('editor-main').classList.add('drag-active');
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  handleEditorDragLeave(event) {
    if (!event.relatedTarget) document.getElementById('editor-main')?.classList.remove('drag-active');
  }

  hasOpenEditorModal() {
    return this.resize?.active || ['settings-dropdown', 'export-modal', 'shortcuts-modal', 'project-confirm-modal', 'remove-confirm-modal', 'reset-grid-modal', 'home-confirm-modal']
      .some(id => document.getElementById(id)?.getAttribute('aria-hidden') === 'false') ||
      (window.innerWidth <= 768 && document.getElementById('arrangement-panel')?.getAttribute('aria-hidden') === 'false');
  }

  handleEditorDrop(event) {
    if (this.projectDialogOpen && (this.isFileDrag(event) || event.dataTransfer?.files?.length)) {
      event.preventDefault();
      this.showToast('Finish opening the collage before adding files.', 'warning');
      return;
    }
    if (this.currentView !== 'editor' || (!this.isFileDrag(event) && !event.dataTransfer?.files?.length)) return;
    event.preventDefault();
    document.getElementById('editor-main').classList.remove('drag-active');
    if (this.pendingDroppedFiles || this.isAddingDroppedFiles || this.hasOpenEditorModal()) {
      this.showToast('Finish the open dialog before adding images.', 'warning');
      return;
    }

    this.queueEditorImages(Array.from(event.dataTransfer.files), true);
  }

  queueEditorImages(files, requireConfirmation) {
    if (this.pendingDroppedFiles || this.isAddingDroppedFiles || this.hasOpenEditorModal()) {
      this.showToast('Finish the open dialog before adding images.', 'warning');
      return;
    }
    const images = files.filter(file => file.type.startsWith('image/'));
    if (!images.length) {
      this.showToast('No images found in the selected files.', 'warning');
      return;
    }
    if (this.collage.images.length + images.length > 20) {
      this.showToast('You can import up to 20 images. Remove images or choose fewer files.', 'warning', 6000);
      return;
    }

    const count = images.length;
    const ignored = files.length - count;
    this.pendingDroppedFiles = images;
    this.dropPreviousFocus = document.activeElement;
    document.getElementById('drop-confirm-description').textContent =
      `Add ${count} image${count === 1 ? '' : 's'} to your current collage?`;
    document.getElementById('drop-confirm-note').textContent = [
      this.collage.layout?.id === 'mesh'
        ? 'Images fill empty sections first; the arrangement is preserved.'
        : 'The layout will adjust to fit all images without empty slots.',
      ignored ? `${ignored} non-image file${ignored === 1 ? '' : 's'} will be ignored.` : '',
    ].filter(Boolean).join(' ');
    document.getElementById('drop-confirm-modal').setAttribute('aria-hidden', 'false');
    document.getElementById('drop-cancel').focus();
    if (!requireConfirmation) {
      if (ignored) this.showToast(`${ignored} non-image file${ignored === 1 ? '' : 's'} ignored.`, 'warning');
      return this.confirmDroppedImages();
    }
  }

  closeDropConfirmation({ restoreFocus = true } = {}) {
    if (this.isAddingDroppedFiles) return;
    this.pendingDroppedFiles = null;
    document.getElementById('drop-confirm-modal').setAttribute('aria-hidden', 'true');
    if (restoreFocus) {
      if (this.dropPreviousFocus?.isConnected && this.dropPreviousFocus !== document.body &&
          this.dropPreviousFocus.getClientRects().length && !this.dropPreviousFocus.disabled) {
        this.dropPreviousFocus.focus();
      } else {
        this.collage?.canvasElement?.focus();
      }
    }
    this.dropPreviousFocus = null;
  }

  async confirmDroppedImages() {
    if (!this.pendingDroppedFiles || this.isAddingDroppedFiles) return;
    const files = this.pendingDroppedFiles;
    const projectVersion = this.collage.projectVersion;
    this.isAddingDroppedFiles = true;
    const modal = document.getElementById('drop-confirm-modal');
    const cancel = document.getElementById('drop-cancel');
    const confirm = document.getElementById('drop-confirm');
    modal.setAttribute('aria-busy', 'true');
    cancel.disabled = true;
    confirm.disabled = true;
    document.getElementById('drop-confirm-description').textContent = 'Adding images to your collage…';
    document.getElementById('drop-confirm-note').textContent = 'Please wait while the images are loaded.';

    let loaded = 0;
    try {
      this.transform?.finish(true, false);
      this.collage.hideFloatingMenu();
      for (const file of files) {
        try {
          const imageUrl = await this.readFileAsDataUrl(file);
          if (this.collage.projectVersion !== projectVersion) return;
          await this.collage.addImage(imageUrl);
        } catch (error) {
          if (this.collage.projectVersion !== projectVersion) return;
          console.error('Could not load added image:', file.name, error);
          continue;
        }
        loaded++;
      }
    } catch (error) {
      console.error('Could not update the collage after adding images:', error);
      this.showToast('Could not update the collage layout after adding images.', 'error', 6000);
      return;
    } finally {
      this.isAddingDroppedFiles = false;
      cancel.disabled = false;
      confirm.disabled = false;
      modal.removeAttribute('aria-busy');
      this.closeDropConfirmation();
    }
    if (loaded !== files.length) {
      this.showToast(`Added ${loaded} of ${files.length} images. Some files could not be opened.`, 'warning');
    } else {
      this.showToast(`Added ${loaded} image${loaded === 1 ? '' : 's'}`, 'success');
    }
  }

  updateCollageStatus() {
    if (!this.collage) return;
    const { width, height } = this.collage.canvasElement;
    const megapixels = width * height / 1000000;
    const count = this.collage.images.length;
    document.getElementById('status-dimensions').textContent = `${width} × ${height} px`;
    document.getElementById('status-resolution').textContent = megapixels < 0.01 ? '<0.01 MP' : `${megapixels.toFixed(2)} MP`;
    document.getElementById('status-images').textContent = `${count} image${count === 1 ? '' : 's'}`;
  }

  /**
   * Navigate to landing view
   */
  goToLanding() {
    if (!this.commitActiveEdit()) return;
    this.closeAllMenus({ focusCanvas: false });
    if (this.collage) {
      this.imageSwap?.cancelDrag();
      this.collage.separatorEditor?.hide();
      this.restoringHistory = true;
      try {
        this.collage.setCanvasSize(defaultCollageSettings());
      } catch (error) {
        console.error('Could not start a fresh collage:', error);
        this.showToast('Could not start a fresh collage. Your current collage is still open.', 'error', 6000);
        this.restoringHistory = false;
        return;
      }
      this.collage.projectVersion++;
      this.historyVersion++;
      this.collage.clearImages();
      this.collage.setLayout(getLayout('grid_2x2', this.collage.canvasElement.width, this.collage.canvasElement.height));
      this.collage.editableLayoutSource = null;
      this.collage.editableLayoutCache = null;
      this.collage.lastImageClick = null;
      if (this.transform) {
        this.transform.image = null;
        this.transform.original = null;
      }
      this.pendingEmptyCell = null;
      this.historyUndo = [];
      this.historyRedo = [];
      this.historyBaseline = this.getHistorySnapshot();
      this.restoringHistory = false;
      this.updateHistoryButtons();
      this.syncSettingsControls();
    }
    document.getElementById('editor-main')?.classList.remove('drag-active');
    document.body.setAttribute('data-view', 'landing');
    document.getElementById('landing').setAttribute('aria-hidden', 'false');
    document.getElementById('editor').setAttribute('aria-hidden', 'true');
    this.currentView = 'landing';
    
    console.log('← Landing view');
  }

  requestHome() {
    if (!this.collage?.images.length) {
      this.goToLanding();
      return;
    }
    this.homeFocus = document.activeElement?.closest('#menu-drawer')
      ? document.getElementById('menu-btn') : document.activeElement;
    this.homeConfirmationOpen = true;
    document.getElementById('home-confirm-modal').setAttribute('aria-hidden', 'false');
    document.getElementById('home-cancel').focus();
  }

  closeHomeConfirmation(restoreFocus = true) {
    this.homeConfirmationOpen = false;
    document.getElementById('home-confirm-modal').setAttribute('aria-hidden', 'true');
    if (restoreFocus) this.homeFocus?.focus();
    this.homeFocus = null;
  }

  hasActiveEdit() {
    return !!(this.resize?.active || this.transform?.active ||
      document.getElementById('adjustment-panel')?.getAttribute('aria-hidden') === 'false' ||
      document.getElementById('settings-dropdown')?.getAttribute('aria-hidden') === 'false');
  }

  commitActiveEdit() {
    if (this.resize?.finish(true, false) === false) return false;
    this.transform?.finish(true, false);
    this.closeSettingsPane();
    this.hideAdjustmentPanel();
    return true;
  }

  /**
   * Toggle settings pane
   */
  toggleSettings() {
    this.transform?.finish(true, false);
    if (this.resize?.finish(true, false) === false) return;
    const dropdown = document.getElementById('settings-dropdown');
    const isHidden = dropdown.getAttribute('aria-hidden') === 'true';

    this.closeMenu('menu-drawer');
    if (isHidden) {
      this.collage?.hideFloatingMenu();
      this.closeSidePanes();
      this.syncSettingsControls();
      if (this.collage?.settings) {
        this.settingsSnapshot = { settings: { ...this.collage.settings }, layout: this.collage.layout };
      }
      dropdown.setAttribute('aria-hidden', 'false');
      if (window.innerWidth <= 768) dropdown.querySelector('.settings-content').scrollTop = 0;
      document.getElementById('settings-btn').setAttribute('aria-expanded', 'true');
      this.syncSidePaneLayout();
      document.getElementById('settings-dismiss')?.focus();
    } else {
      this.closeSettingsPane();
      this.collage?.canvasElement.focus();
    }
  }

  syncSidePaneLayout() {
    const open = ['settings-dropdown', 'adjustment-panel', 'export-modal', 'arrangement-panel']
      .some(id => document.getElementById(id)?.getAttribute('aria-hidden') === 'false');
    const editor = document.getElementById('editor');
    if (open) editor.classList.add('editor-pane-active');
    else editor.classList.remove('editor-pane-active');
  }

  updateMobileDialogSemantics() {
    for (const selector of ['#settings-dropdown .settings-panel', '#resize-panel', '#adjustment-panel', '#arrangement-panel', '#export-modal']) {
      const dialog = document.querySelector(selector);
      if (window.innerWidth <= 768) dialog?.setAttribute('aria-modal', 'true');
      else dialog?.removeAttribute('aria-modal');
    }
    document.querySelector('#floating-menu .image-control-panel')
      ?.setAttribute('aria-modal', String(window.innerWidth > 768));
    this.syncAdjustmentPreview();
  }

  syncAdjustmentPreview() {
    const wrapper = this.collage?.canvasElement?.parentElement;
    const preview = document.getElementById('adjustment-preview');
    const panel = document.getElementById('adjustment-panel');
    if (!wrapper || !preview || !panel) return;
    const mobile = window.innerWidth <= 768 && panel.getAttribute('aria-hidden') === 'false';
    if (mobile && wrapper.parentElement !== preview) {
      this.adjustmentCanvasHome = wrapper.parentElement;
      this.adjustmentCanvasNextSibling = wrapper.nextSibling;
      preview.append(wrapper);
    } else if (!mobile && wrapper.parentElement === preview) {
      this.adjustmentCanvasHome.insertBefore(wrapper, this.adjustmentCanvasNextSibling);
      this.adjustmentCanvasHome = null;
      this.adjustmentCanvasNextSibling = null;
    }
  }

  closeSettingsPane(commit = true) {
    if (!commit && this.settingsSnapshot) {
      try {
        this.collage.setCanvasSize(this.settingsSnapshot.settings);
        this.collage.layout = this.settingsSnapshot.layout;
        this.collage.render();
        this.syncSettingsControls();
      } catch (error) {
        console.error('Could not restore canvas settings:', error);
        this.showToast('Could not restore the previous canvas settings.', 'error', 6000);
      }
    }
    this.settingsSnapshot = null;
    document.getElementById('settings-dropdown')?.setAttribute('aria-hidden', 'true');
    document.getElementById('settings-btn')?.setAttribute('aria-expanded', 'false');
    this.syncSidePaneLayout();
  }

  closeSidePanes() {
    this.closeSettingsPane();
    this.closeExportDialog(false);
    this.hideAdjustmentPanel();
    this.closeArrangementPane(false);
  }

  trapDialogFocus(event, selector) {
    const panel = document.querySelector(selector);
    const controls = [...panel.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled])')]
      .filter(control => control.getClientRects().length);
    if (!controls.length) {
      event.preventDefault();
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!panel.contains(document.activeElement)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /**
   * Toggle menu drawer
   */
  toggleMenu() {
    this.transform?.finish(true, false);
    if (this.resize?.finish(true, false) === false) return;
    const drawer = document.getElementById('menu-drawer');
    const btn = document.getElementById('menu-btn');
    const isHidden = drawer.getAttribute('aria-hidden') === 'true';
    
    this.closeSidePanes();
    this.collage?.hideFloatingMenu();
    
    if (isHidden) {
      document.getElementById('menu-restore-local').hidden = !this.pendingProject;
      drawer.setAttribute('aria-hidden', 'false');
      btn.setAttribute('aria-expanded', 'true');
      setTimeout(() => {
        if (drawer.getAttribute('aria-hidden') === 'false' && document.activeElement === btn) {
          drawer.querySelector('.btn-close')?.focus();
        }
      }, 250);
    } else {
      drawer.setAttribute('aria-hidden', 'true');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  /**
   * Close specific menu
   */
  closeMenu(menuId) {
    const menu = document.getElementById(menuId);
    if (menu) {
      menu.setAttribute('aria-hidden', 'true');
      
      const btn = document.querySelector(`[aria-controls="${menuId}"]`);
      if (btn) {
        btn.setAttribute('aria-expanded', 'false');
      }
    }
  }

  /**
   * Close all menus and panels
   */
  closeAllMenus({ focusCanvas = true } = {}) {
    const settingsOpen = document.getElementById('settings-dropdown')?.getAttribute('aria-hidden') === 'false';
    const menuOpen = document.getElementById('menu-drawer')?.getAttribute('aria-hidden') === 'false';
    const imageControlsOpen = document.getElementById('floating-menu')?.getAttribute('aria-hidden') === 'false';
    const adjustmentOpen = document.getElementById('adjustment-panel')?.getAttribute('aria-hidden') === 'false';
    const exportOpen = document.getElementById('export-modal')?.getAttribute('aria-hidden') === 'false';
    const arrangementOpen = document.getElementById('arrangement-panel')?.getAttribute('aria-hidden') === 'false';
    if (this.pendingDroppedFiles && !this.isAddingDroppedFiles) this.closeDropConfirmation({ restoreFocus: false });
    if (this.projectDialogOpen && !this.isOpeningProject) this.closeProjectConfirmation({ restoreFocus: false });
    if (this.resetGridOpen) this.closeResetGrid({ focusCanvas: false });
    this.transform?.finish(false, focusCanvas);
    this.resize?.finish(false, focusCanvas);
    this.closeSettingsPane(false);
    document.getElementById('menu-drawer')?.setAttribute('aria-hidden', 'true');
    this.hideAdjustmentPanel(false);
    this.collage?.hideFloatingMenu();
    document.getElementById('floating-menu')?.setAttribute('aria-hidden', 'true');
    document.getElementById('shortcuts-modal')?.setAttribute('aria-hidden', 'true');
    this.closeExportDialog(false);
    this.closeArrangementPane(false);
    
    document.getElementById('settings-btn')?.setAttribute('aria-expanded', 'false');
    document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'false');
    if (settingsOpen && focusCanvas) this.collage?.canvasElement.focus();
    else if (menuOpen && focusCanvas) document.getElementById('menu-btn')?.focus();
    else if ((imageControlsOpen || adjustmentOpen || exportOpen || arrangementOpen) && focusCanvas) this.collage?.canvasElement.focus();
  }

  closeExportDialog(focusCanvas = true) {
    document.getElementById('export-modal')?.setAttribute('aria-hidden', 'true');
    this.syncSidePaneLayout();
    if (focusCanvas) this.collage?.canvasElement.focus();
  }

  async downloadExport() {
    if (!this.collage) return;
    const format = document.getElementById('export-format')?.value || 'png';
    const quality = (parseInt(document.getElementById('export-quality')?.value || '92', 10)) / 100;
    const nameInput = document.getElementById('export-filename')?.value.trim();
    const baseName = nameInput || `kollageen-collage-${new Date().toISOString().replace(/[-:.]/g, '')}`;
    const isJpeg = format === 'jpeg';
    try {
      await this.collage.exportAsImage(
        `${baseName}.${isJpeg ? 'jpg' : 'png'}`,
        isJpeg ? 'image/jpeg' : 'image/png',
        quality,
      );
      this.closeExportDialog();
      this.showToast('Collage exported', 'success');
    } catch (error) {
      console.error('Could not export collage:', error);
      this.showToast('Could not export the collage.', 'error');
    }
  }

  /**
   * Show export dialog
   */
  showExportDialog() {
    this.transform?.finish(true, false);
    if (this.resize?.finish(true, false) === false) return;
    this.closeMenu('menu-drawer');
    this.closeSidePanes();
    this.collage?.hideFloatingMenu();
    const filename = document.getElementById('export-filename');
    const baseName = filename.value.trim().replace(/-\d{8}T\d{9}Z$/, '') || 'kollageen-collage';
    filename.value = `${baseName}-${new Date().toISOString().replace(/[-:.]/g, '')}`;
    document.getElementById('export-quality-row').hidden = document.getElementById('export-format').value !== 'jpeg';
    const modal = document.getElementById('export-modal');
    modal?.setAttribute('aria-hidden', 'false');
    if (window.innerWidth <= 768) modal.querySelector('.panel-content').scrollTop = 0;
    this.syncSidePaneLayout();
    document.getElementById('export-close')?.focus();
  }

  /**
   * Handle keyboard shortcuts
   */
  handleKeyboardShortcuts(e) {
    if (this.currentView !== 'editor' || !this.collage || e.defaultPrevented || e.isComposing || e.repeat || e.altKey ||
        this.pendingDroppedFiles || this.pendingRemovalIndex !== null || this.hasOpenEditorModal() ||
        this.transform?.active || this.imageSwap?.drag || this.collage.separatorEditor?.drag ||
        document.getElementById('adjustment-panel')?.getAttribute('aria-hidden') === 'false' ||
        document.getElementById('floating-menu')?.getAttribute('aria-hidden') === 'false' ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const modKey = isMac ? e.metaKey : e.ctrlKey;

    if (modKey) {
      const key = e.key.toLowerCase();
      if (key === 'z' && e.shiftKey) {
        this.redo();
        e.preventDefault();
        return;
      }
      if (key === 'z') {
        this.undo();
        e.preventDefault();
        return;
      }
      if (key === 'y') {
        this.redo();
        e.preventDefault();
        return;
      }
    }

    if (modKey && !e.shiftKey && !(isMac ? e.ctrlKey : e.metaKey)) {
      switch (e.key.toLowerCase()) {
        case 's':
          this.saveProject();
          e.preventDefault();
          break;
        case 'e':
          this.showExportDialog();
          e.preventDefault();
          break;
        case 'o':
          document.getElementById('project-file-input').click();
          e.preventDefault();
          break;
      }
      return;
    }

    if (!e.ctrlKey && !e.metaKey && e.key === '?') {
      this.showShortcutsModal();
      e.preventDefault();
    } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'g') {
      const showGrid = !this.collage.settings.showGrid;
      this.collage.updateSettings('showGrid', showGrid);
      document.getElementById('show-grid').checked = showGrid;
      e.preventDefault();
    } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'c' &&
        this.collage.selectedImageIndex !== null) {
      this.startCrop(this.collage.selectedImageIndex);
      e.preventDefault();
    }

    if (e.key === 'Delete' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      if (this.collage && this.collage.selectedImageIndex !== null) {
        this.requestRemoveImage(this.collage.selectedImageIndex);
      }
      e.preventDefault();
    }
  }

  requestRemoveImage(imageIndex) {
    if (!this.collage.canRemoveImage(imageIndex)) {
      this.pendingRemovalIndex = imageIndex;
      this.collage.hideFloatingMenu();
      document.getElementById('remove-confirm-modal').setAttribute('aria-hidden', 'false');
      document.getElementById('remove-cancel').focus();
      return;
    }
    this.hideAdjustmentPanel();
    this.collage.removeImage(imageIndex);
    this.showToast('Image removed', 'success');
  }

  closeRemoveConfirmation() {
    this.pendingRemovalIndex = null;
    document.getElementById('remove-confirm-modal').setAttribute('aria-hidden', 'true');
    this.collage?.canvasElement.focus();
  }

  confirmRemoveImage() {
    if (this.pendingRemovalIndex === null) return;
    this.hideAdjustmentPanel();
    this.collage.removeImage(this.pendingRemovalIndex, { resetLayout: true });
    this.closeRemoveConfirmation();
    this.showToast('Image removed and collage rearranged', 'success');
  }

  /**
   * Show shortcuts modal
   */
  showShortcutsModal() {
    const modal = document.getElementById('shortcuts-modal');
    if (!modal || modal.getAttribute('aria-hidden') === 'false') return;
    this.shortcutsFocus = document.activeElement?.closest('#menu-drawer')
      ? document.getElementById('menu-btn') : document.activeElement;
    modal.setAttribute('aria-hidden', 'false');
    document.getElementById('shortcuts-close')?.focus();
  }

  closeShortcutsModal() {
    document.getElementById('shortcuts-modal')?.setAttribute('aria-hidden', 'true');
    this.shortcutsFocus?.focus();
    this.shortcutsFocus = null;
  }

  /**
   * Show toast notification
   */
  showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', 'status');
    
    // Map type to emoji
    const icons = {
      success: '✓',
      warning: '⚠',
      error: '✕',
      info: 'ℹ'
    };

    toast.innerHTML = `
      <span>${icons[type] || '•'}</span>
      <span>${message}</span>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, duration);
  }

  getHistorySnapshot() {
    if (!this.collage) return null;
    return JSON.parse(JSON.stringify(this.collage.getCollageData()));
  }

  historyStatesEqual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  recordHistoryChange() {
    if (this.restoringHistory) return;
    const current = this.getHistorySnapshot();
    if (!current) return;
    if (!this.historyBaseline) {
      this.historyBaseline = current;
      this.updateHistoryButtons();
      return;
    }
    if (this.historyStatesEqual(this.historyBaseline, current)) return;
    this.historyUndo.push(this.historyBaseline);
    if (this.historyUndo.length > 50) this.historyUndo.shift();
    this.historyRedo = [];
    this.historyBaseline = current;
    this.updateHistoryButtons();
  }

  updateHistoryButtons() {
    for (const [action, available] of [
      ['undo', !this.restoringHistory && this.historyUndo.length > 0],
      ['redo', !this.restoringHistory && this.historyRedo.length > 0],
    ]) {
      const button = document.querySelector(`[data-action="${action}"]`);
      if (button) button.disabled = !available;
    }
  }

  async restoreHistorySnapshot(snapshot) {
    if (!snapshot) return;
    const historyVersion = this.historyVersion;
    this.restoringHistory = true;
    try {
      const prepared = await this.prepareProject(snapshot);
      if (historyVersion !== this.historyVersion) return;
      if (!prepared) throw new Error('Could not restore collage history.');
      this.applyPreparedProject(prepared);
      this.historyBaseline = this.getHistorySnapshot();
      this.updateCollageStatus();
      this.syncSettingsControls();
    } catch (error) {
      if (historyVersion !== this.historyVersion) return;
      console.error('Could not restore history:', error);
      this.showToast('Could not undo or redo this change.', 'error');
    } finally {
      this.restoringHistory = false;
      this.updateHistoryButtons();
    }
  }

  undo() {
    if (this.restoringHistory || !this.historyUndo.length) return;
    const snapshot = this.historyUndo.pop();
    const current = this.getHistorySnapshot();
    if (current) this.historyRedo.push(current);
    this.restoreHistorySnapshot(snapshot);
    this.updateHistoryButtons();
  }

  redo() {
    if (this.restoringHistory || !this.historyRedo.length) return;
    const snapshot = this.historyRedo.pop();
    const current = this.getHistorySnapshot();
    if (current) this.historyUndo.push(current);
    this.restoreHistorySnapshot(snapshot);
    this.updateHistoryButtons();
  }

  setupCanvasUndoGesture(canvas) {
    let tap = null;
    const canUndoGesture = () => this.currentView === 'editor' && !this.restoringHistory && !this.hasActiveEdit() &&
      !this.hasOpenEditorModal() && !this.pendingDroppedFiles && this.pendingRemovalIndex === null &&
      !this.imageSwap?.drag?.active && !this.collage.separatorEditor?.drag;
    const withinSlop = touch => {
      const start = tap.points.get(touch.identifier);
      return start && Math.hypot(touch.clientX - start.x, touch.clientY - start.y) <= 10;
    };

    window.addEventListener('touchstart', event => {
      if (!tap && event.touches.length <= 2 && event.target === canvas &&
          event.changedTouches.length === event.touches.length && canUndoGesture() &&
          Array.from(event.changedTouches).every(touch => touch.target === canvas)) {
        tap = {
          time: event.timeStamp,
          points: new Map(Array.from(event.changedTouches, touch =>
            [touch.identifier, { x: touch.clientX, y: touch.clientY }])),
        };
      } else if (tap && event.touches.length === 2 && tap.points.size === 1 &&
                 event.changedTouches.length === 1 && event.target === canvas && canUndoGesture()) {
        const touch = event.changedTouches[0];
        tap.points.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
      } else {
        tap = null;
      }
    }, { passive: true });
    window.addEventListener('touchmove', event => {
      if (tap && Array.from(event.changedTouches).some(touch => !withinSlop(touch))) tap = null;
    }, { passive: true });
    window.addEventListener('touchend', event => {
      if (!tap) return;
      if (tap.points.size !== 2 || event.timeStamp - tap.time > 350 || !canUndoGesture() ||
          Array.from(event.changedTouches).some(touch => !withinSlop(touch))) {
        tap = null;
        return;
      }
      event.preventDefault();
      if (event.touches.length === 0) {
        tap = null;
        this.undo();
      }
    }, { passive: false });
    window.addEventListener('touchcancel', () => { tap = null; });
  }

  /**
   * Initialize editor with canvas and event listeners
   */
  initializeEditor() {
    const canvasElement = document.getElementById('collage-canvas');
    if (!canvasElement) {
      console.error('Canvas element not found');
      return;
    }

    // Initialize canvas
    this.collage = new CollageCanvas(canvasElement);
    this.collage.onCropRequest = index => this.startCrop(index);
    this.collage.onChange = () => {
      this.updateCollageStatus();
      this.recordHistoryChange();
      if (document.getElementById('arrangement-panel')?.getAttribute('aria-hidden') === 'false') {
        this.updateArrangementPane();
      }
    };
    this.updateCollageStatus();
    this.imageSwap = new ImageSwapController(this.collage);
    this.transform = new ImageTransformEditor(this.collage);
    this.resize = new CanvasResizeEditor(this.collage, () => this.syncSettingsControls(), (error) => {
      console.error('Could not resize the canvas:', error);
      this.showToast('This canvas size is not supported by your browser. Try a smaller size.', 'error', 6000);
    });
    this.collage.separatorEditor = new SeparatorEditor(this.collage);
    this.setupCanvasUndoGesture(canvasElement);
    canvasElement.addEventListener('click', event => {
      if (!this.hasActiveEdit()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (this.transform.active && this.transform.canvasClickMoved) {
        this.transform.canvasClickMoved = false;
        return;
      }
      this.commitActiveEdit();
    }, true);
    canvasElement.addEventListener('click', () => this.closeSidePanes());
    canvasElement.addEventListener('keydown', event => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(event.key) && !this.transform.active) {
        this.closeSidePanes();
      }
    });
    document.getElementById('image-edit-trigger').addEventListener('click', () => this.closeSidePanes());
    const addImageInput = document.getElementById('add-image-input');
    canvasElement.addEventListener('emptycellclick', event => {
      this.pendingEmptyCell = event.detail.index;
      addImageInput.click();
    });
    addImageInput.addEventListener('change', async () => {
      const file = addImageInput.files[0];
      const targetIndex = this.pendingEmptyCell;
      const projectVersion = this.collage.projectVersion;
      this.pendingEmptyCell = null;
      addImageInput.value = '';
      if (!file) return;
      try {
        const imageUrl = await this.readFileAsDataUrl(file);
        if (this.collage.projectVersion !== projectVersion) return;
        await this.collage.addImage(imageUrl, targetIndex);
      } catch (error) {
        if (this.collage.projectVersion !== projectVersion) return;
        console.error('Could not load image:', file.name, error);
        this.showToast('Could not load the selected image.', 'error');
      }
    });

    // Set default layout
    const defaultLayout = getLayout('grid_2x2', canvasElement.width, canvasElement.height);
    this.collage.setLayout(defaultLayout);
    this.historyBaseline = this.getHistorySnapshot();
    this.historyUndo = [];
    this.historyRedo = [];
    this.updateHistoryButtons();

    // Setup editor event listeners
    this.setupEditorListeners();

    console.log('Editor initialized');
  }

  /**
   * Setup editor-specific event listeners
   */
  setupEditorListeners() {
    // Settings sliders
    for (const [id, key] of [['border-width', 'borderWidth'], ['image-gap', 'imageGap']]) {
      document.getElementById(id)?.addEventListener('input', (e) => {
        this.collage.updateSettings(key, parseInt(e.target.value, 10));
        this.syncSpacingControls();
      });
    }

    document.getElementById('link-spacing')?.addEventListener('change', (e) => {
      this.collage.updateSettings('linkSpacing', e.target.checked);
    });

    document.getElementById('border-color')?.addEventListener('input', (e) => {
      this.collage.updateSettings('borderColor', e.target.value);
    });

    document.getElementById('corner-radius')?.addEventListener('input', (e) => {
      this.collage.updateSettings('cornerRadius', parseInt(e.target.value));
      e.target.nextElementSibling.textContent = e.target.value + 'px';
    });

    document.querySelectorAll('input[name="canvas-preset"]').forEach(input => {
      input.addEventListener('change', () => {
        const settings = { canvasSize: input.value, canvasOrientation: null };
        if (input.value === 'custom') {
          settings.customWidth = this.collage.canvasElement.width;
          settings.customHeight = this.collage.canvasElement.height;
          if (!isValidCustomSize(settings.customWidth, settings.customHeight)) {
            this.syncSettingsControls();
            this.showToast('Custom sizes are limited to 16.7 megapixels. Choose a smaller preset first.', 'warning', 6000);
            return;
          }
        }
        this.applyCanvasSettings(settings);
      });
    });

    document.querySelectorAll('input[name="canvas-orientation"]').forEach(input => {
      input.addEventListener('change', () => {
        this.applyCanvasSettings({ canvasOrientation: input.value });
      });
    });

    document.getElementById('custom-size-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const width = Number(document.getElementById('custom-width').value);
      const height = Number(document.getElementById('custom-height').value);
      const error = document.getElementById('custom-size-error');
      if (!isValidCustomSize(width, height)) {
        error.textContent = 'Enter whole numbers from 1 to 8192, with no more than 16.7 megapixels total.';
        error.hidden = false;
        return;
      }
      this.applyCanvasSettings({
        canvasSize: 'custom',
        canvasOrientation: null,
        customWidth: width,
        customHeight: height,
      });
    });

    document.getElementById('show-grid')?.addEventListener('change', (e) => {
      this.collage.updateSettings('showGrid', e.target.checked);
    });

    // Floating menu actions
    document.querySelectorAll('.btn-action').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const action = btn.dataset.action;
        const menu = document.getElementById('floating-menu');
        const imageIndex = parseInt(menu.dataset.selectedImage);
        
        if (isNaN(imageIndex)) return;

        switch (action) {
          case 'replace':
            this.collage.hideFloatingMenu();
            this.replaceImage(imageIndex);
            break;
          case 'crop':
            this.startCrop(imageIndex);
            break;
          case 'adjust':
            this.showAdjustmentPanel(imageIndex);
            break;
          case 'merge': {
            this.hideAdjustmentPanel();
            const removed = this.collage.mergeImage(imageIndex, btn.dataset.mergeDirection);
            if (removed) {
              this.collage.updateFloatingMenu(this.collage.selectedImageIndex);
              this.showToast(`Merged section; ${removed} neighboring image${removed === 1 ? '' : 's'} removed.`, 'info', 5000);
            }
            break;
          }
          case 'split': {
            this.hideAdjustmentPanel();
            const sections = this.collage.splitImage(imageIndex);
            if (sections) {
              this.collage.updateFloatingMenu(this.collage.selectedImageIndex);
              this.showToast(`Broke apart into ${sections} sections.`, 'success');
            }
            break;
          }
          case 'remove':
            this.requestRemoveImage(imageIndex);
            break;
        }
      });
    });

    // Adjustment panel sliders
    document.getElementById('adj-brightness')?.addEventListener('input', (e) => {
      const imageIndex = this.collage.selectedImageIndex;
      if (imageIndex !== null) {
        this.collage.updateImage(imageIndex, 'brightness', parseInt(e.target.value));
        e.target.nextElementSibling.textContent = e.target.value;
      }
    });

    document.getElementById('adj-contrast')?.addEventListener('input', (e) => {
      const imageIndex = this.collage.selectedImageIndex;
      if (imageIndex !== null) {
        this.collage.updateImage(imageIndex, 'contrast', parseInt(e.target.value));
        e.target.nextElementSibling.textContent = e.target.value;
      }
    });

    document.getElementById('adj-saturation')?.addEventListener('input', (e) => {
      const imageIndex = this.collage.selectedImageIndex;
      if (imageIndex !== null) {
        this.collage.updateImage(imageIndex, 'saturation', parseInt(e.target.value));
        e.target.nextElementSibling.textContent = e.target.value;
      }
    });

    document.getElementById('adj-opacity')?.addEventListener('input', (e) => {
      const imageIndex = this.collage.selectedImageIndex;
      if (imageIndex !== null) {
        this.collage.updateImage(imageIndex, 'opacity', parseInt(e.target.value));
        e.target.nextElementSibling.textContent = e.target.value + '%';
      }
    });

    for (const id of ['panel-close', 'adjustment-done']) {
      document.getElementById(id)?.addEventListener('click', () => {
        this.hideAdjustmentPanel();
        this.collage.canvasElement.focus();
      });
    }

    document.getElementById('reset-adjustments')?.addEventListener('click', () => {
      const imageIndex = this.collage.selectedImageIndex;
      if (imageIndex === null) return;
      const defaults = {
        brightness: 0,
        contrast: 0,
        saturation: 0,
        opacity: 100,
      };
      Object.entries(defaults).forEach(([property, value]) => {
        this.collage.updateImage(imageIndex, property, value);
      });
      Object.entries({
        'adj-brightness': '0',
        'adj-contrast': '0',
        'adj-saturation': '0',
        'adj-opacity': '100%',
      }).forEach(([id, text]) => {
        const input = document.getElementById(id);
        if (input) input.value = id === 'adj-opacity' ? '100' : '0';
        if (input) input.nextElementSibling.textContent = text;
      });
    });

    document.querySelectorAll('.menu-item, .header-action').forEach((item) => {
      item.addEventListener('click', () => {
        if (item.dataset.action !== 'theme') this.closeMenu('menu-drawer');
        this.handleMenuAction(item.dataset.action);
      });
    });

    document.querySelectorAll('#menu-drawer .btn-close').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.closeMenu('menu-drawer');
        document.getElementById('menu-btn').focus();
      });
    });
  }

  applyCanvasSettings(settings) {
    try {
      this.collage.setCanvasSize(settings);
    } catch (error) {
      console.error('Could not resize the canvas:', error);
      this.showToast('This canvas size is not supported by your browser. Try a smaller size.', 'error', 6000);
    }
    this.syncSettingsControls();
  }

  syncSettingsControls() {
    if (!this.collage) return;
    const { settings, canvasElement } = this.collage;
    const { width, height } = canvasElement;
    document.querySelectorAll('input[name="canvas-preset"]').forEach(input => {
      input.checked = input.value === settings.canvasSize;
    });
    document.querySelectorAll('input[name="canvas-orientation"]').forEach(input => {
      input.disabled = width === height;
      input.checked = width !== height && input.value === (width > height ? 'landscape' : 'portrait');
    });
    document.getElementById('canvas-dimensions').textContent = `${width} × ${height} px`;
    document.getElementById('custom-size-form').hidden = settings.canvasSize !== 'custom';
    document.getElementById('custom-width').value = width;
    document.getElementById('custom-height').value = height;
    document.getElementById('custom-size-error').hidden = true;
    document.getElementById('show-grid').checked = Boolean(settings.showGrid);
    this.syncSpacingControls();
    const cornerRadius = document.getElementById('corner-radius');
    cornerRadius.value = settings.cornerRadius;
    cornerRadius.nextElementSibling.textContent = `${settings.cornerRadius}px`;
    document.getElementById('border-color').value = settings.borderColor;
  }

  syncSpacingControls() {
    for (const [id, key] of [['border-width', 'borderWidth'], ['image-gap', 'imageGap']]) {
      const input = document.getElementById(id);
      input.value = this.collage.settings[key];
      input.nextElementSibling.textContent = `${this.collage.settings[key]}px`;
    }
    document.getElementById('link-spacing').checked = this.collage.settings.linkSpacing;
  }

  /**
   * Show adjustment panel for selected image
   */
  showAdjustmentPanel(imageIndex) {
    this.collage.separatorEditor?.hide();
    this.transform.finish(true, false);
    this.closeMenu('menu-drawer');
    this.closeSidePanes();
    this.collage.selectImage(imageIndex);
    this.collage.hideFloatingMenu();
    const image = this.collage.images[imageIndex];
    this.adjustmentSnapshot = {
      image,
      values: {
        zoom: image.zoom, rotation: image.rotation, panX: image.panX, panY: image.panY,
        flip: { ...image.flip }, brightness: image.brightness, contrast: image.contrast,
        saturation: image.saturation, opacity: image.opacity,
      },
    };
    this.transform.syncControls(image);
    for (const property of ['brightness', 'contrast', 'saturation', 'opacity']) {
      const input = document.getElementById(`adj-${property}`);
      input.value = image[property];
      input.nextElementSibling.textContent = `${image[property]}${property === 'opacity' ? '%' : ''}`;
    }

    const panel = document.getElementById('adjustment-panel');
    if (panel) {
      panel.setAttribute('aria-hidden', 'false');
      this.syncAdjustmentPreview();
      if (window.innerWidth <= 768) panel.querySelector('.panel-content').scrollTop = 0;
      this.syncSidePaneLayout();
      document.getElementById('panel-close').focus();
    }
  }

  startCrop(imageIndex) {
    if (!this.collage?.images[imageIndex] || this.resize?.active || this.transform?.active) return;
    this.closeSidePanes();
    this.collage.lastImageClick = null;
    this.transform.start(imageIndex);
  }

  /**
   * Hide adjustment panel
   */
  hideAdjustmentPanel(commit = true) {
    if (!commit && this.adjustmentSnapshot) {
      Object.assign(this.adjustmentSnapshot.image, this.adjustmentSnapshot.values);
      this.collage.render();
    }
    this.adjustmentSnapshot = null;
    const panel = document.getElementById('adjustment-panel');
    if (panel) {
      panel.setAttribute('aria-hidden', 'true');
      this.syncAdjustmentPreview();
      this.syncSidePaneLayout();
    }
  }

  /**
   * Replace image in collage
   */
  replaceImage(imageIndex) {
    const projectVersion = this.collage.projectVersion;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = async (event) => {
          if (this.collage.projectVersion !== projectVersion) return;
          const imageUrl = event.target.result;
          const replaced = await this.collage.replaceImage(imageIndex, imageUrl);
          if (this.collage.projectVersion !== projectVersion) return;
          this.showToast(replaced ? 'Image replaced' : 'Could not replace image', replaced ? 'success' : 'error');
        };
        reader.onerror = () => {
          if (this.collage.projectVersion !== projectVersion) return;
          console.error('Could not read replacement image:', reader.error);
          this.showToast('Could not read the selected image.', 'error');
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  }

  handleMenuAction(action) {
    if ((action === 'undo' || action === 'redo') && this.hasActiveEdit() && !this.commitActiveEdit()) return;
    if (action !== 'home' && action !== 'resize-canvas' &&
        this.resize?.finish(true, false) === false) return;
    switch (action) {
      case 'undo':
        this.undo();
        break;
      case 'redo':
        this.redo();
        break;
      case 'add-images':
        this.closeSidePanes();
        document.getElementById('bulk-image-input').click();
        break;
      case 'resize-canvas':
        this.transform?.finish(true, false);
        this.closeSidePanes();
        this.resize.start();
        break;
      case 'apply-arrangement':
        this.showArrangementPane();
        break;
      case 'open-project':
        this.closeSidePanes();
        document.getElementById('project-file-input').click();
        break;
      case 'restore-browser':
        if (this.pendingProject) this.openProject(() => Promise.resolve(this.pendingProject));
        break;
      case 'save-project':
        this.saveProject();
        break;
      case 'settings':
        this.toggleSettings();
        break;
      case 'export':
        this.showExportDialog();
        break;
      case 'theme':
        this.toggleTheme();
        break;
      case 'shortcuts':
        this.showShortcutsModal();
        break;
      case 'home':
        this.requestHome();
        break;
    }
  }

  layoutCardMarkup(layout, pressed = null) {
    const polygons = layout.faces().map((face, index) =>
      `<polygon class="layout-art-color-${index % 4}" points="${face.points.map(point => `${point.x * 100},${point.y * 100}`).join(' ')}"></polygon>`
    ).join('');
    const pressedAttribute = pressed === null ? '' : ` aria-pressed="${pressed}"`;
    return `<button class="layout-item" type="button" data-layout="${layout.id}" title="${layout.description}"${pressedAttribute}>
      <svg class="layout-art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${polygons}</svg>
      <span class="layout-caption"><strong>${layout.name}</strong><small>${layout.count} images</small></span>
    </button>`;
  }

  showArrangementPane() {
    if (!this.collage || !this.commitActiveEdit()) return;
    this.closeMenu('menu-drawer');
    this.closeSidePanes();
    this.collage.separatorEditor?.hide();
    this.collage.hideFloatingMenu();
    this.arrangementCount = null;
    this.updateArrangementPane();
    document.getElementById('arrangement-panel').setAttribute('aria-hidden', 'false');
    if (window.innerWidth <= 768) document.querySelector('#arrangement-panel .panel-content').scrollTop = 0;
    this.syncSidePaneLayout();
    document.getElementById('arrangement-close').focus();
  }

  updateArrangementPane() {
    const count = this.collage.images.length;
    const presets = Object.values(LAYOUTS).filter(layout => layout.count === count);
    const currentFaces = this.collage.layout?.id === 'mesh' ? JSON.stringify(this.collage.layout.faces) : null;
    if (this.arrangementCount !== count) {
      document.getElementById('arrangement-count').textContent = count
        ? `${count} image${count === 1 ? '' : 's'}` : 'No images yet';
      document.getElementById('arrangement-grid').innerHTML = presets.length
        ? presets.map(layout => this.layoutCardMarkup(layout, JSON.stringify(layout.faces()) === currentFaces)).join('')
        : `<p class="arrangement-description">${count ? 'No alternative layouts for this image count.' : 'Add images to see matching layouts.'}</p>`;
      document.getElementById('arrangement-reset').disabled = count === 0;
      this.arrangementCount = count;
      return;
    }
    document.querySelectorAll('#arrangement-grid .layout-item').forEach(card => {
      card.setAttribute('aria-pressed', String(JSON.stringify(LAYOUTS[card.dataset.layout].faces()) === currentFaces));
    });
  }

  closeArrangementPane(focusCanvas = true) {
    document.getElementById('arrangement-panel')?.setAttribute('aria-hidden', 'true');
    this.syncSidePaneLayout();
    if (focusCanvas) this.collage?.canvasElement.focus();
  }

  applyArrangement(layoutId) {
    const preset = LAYOUTS[layoutId];
    if (!preset?.faces || preset.count !== this.collage?.images.length) return;
    const { width, height } = this.collage.canvasElement;
    this.collage.separatorEditor?.hide();
    this.collage.hideFloatingMenu();
    this.collage.setLayout(getLayout(layoutId, width, height));
    if (window.innerWidth <= 768) this.closeArrangementPane();
  }

  requestResetGrid() {
    if (!this.collage.images.length) {
      this.showToast('Add images before resetting the arrangement.', 'warning');
      return;
    }
    this.transform?.finish(true, false);
    if (this.resize?.finish(true, false) === false) return;
    this.closeSidePanes();
    this.collage.separatorEditor?.hide();
    this.collage.hideFloatingMenu();
    this.resetGridOpen = true;
    document.getElementById('reset-grid-modal').setAttribute('aria-hidden', 'false');
    document.getElementById('reset-grid-cancel').focus();
  }

  closeResetGrid({ focusCanvas = true } = {}) {
    this.resetGridOpen = false;
    document.getElementById('reset-grid-modal').setAttribute('aria-hidden', 'true');
    if (focusCanvas) this.collage?.canvasElement.focus();
  }

  confirmResetGrid() {
    if (!this.resetGridOpen) return;
    this.collage.resetArrangement();
    this.closeResetGrid();
    this.showToast('Arrangement reset to grid', 'success');
  }

  saveProject() {
    let url;
    try {
      const project = { format: 'kollageen-project', version: 1, collage: this.collage.getCollageData() };
      url = URL.createObjectURL(new Blob([JSON.stringify(project)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'kollageen-collage.kollageen';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.showToast('Editable collage download started', 'success');
    } catch (error) {
      if (url) URL.revokeObjectURL(url);
      console.error('Could not save the collage:', error);
      this.showToast('Could not create the editable collage file.', 'error');
    }
  }

  openProjectFile(file) {
    return this.openProject(async () => {
      const text = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
      });
      const data = JSON.parse(text);
      if (data?.format !== 'kollageen-project' || data.version !== 1) {
        throw new Error('Unsupported collage file format or version.');
      }
      return data.collage;
    });
  }

  async openProject(load) {
    if (this.projectDialogOpen) return;
    this.projectDialogOpen = true;
    this.isOpeningProject = true;
    this.projectPreviousFocus = document.activeElement;
    const modal = document.getElementById('project-confirm-modal');
    modal.setAttribute('aria-hidden', 'false');
    modal.setAttribute('aria-busy', 'true');
    document.getElementById('project-confirm-title').textContent = 'Opening collage…';
    document.getElementById('project-confirm-description').textContent = 'Checking the file and loading its images. Please wait.';
    document.getElementById('project-cancel').disabled = true;
    document.getElementById('project-confirm').disabled = true;
    try {
      this.preparedProject = await this.prepareProject(await load());
      this.isOpeningProject = false;
      modal.removeAttribute('aria-busy');
      document.getElementById('project-cancel').disabled = false;
      document.getElementById('project-confirm').disabled = false;
      if (this.collage?.images.length) {
        document.getElementById('project-confirm-title').textContent = 'Open another collage?';
        document.getElementById('project-confirm-description').textContent =
          'This replaces your current collage. Save it first if you want to keep it.';
        document.getElementById('project-cancel').focus();
      } else {
        this.confirmOpenProject();
      }
    } catch (error) {
      console.error('Could not open the collage:', error);
      this.isOpeningProject = false;
      modal.removeAttribute('aria-busy');
      document.getElementById('project-cancel').disabled = false;
      document.getElementById('project-confirm').disabled = false;
      this.closeProjectConfirmation();
      this.showToast('Could not open the collage file. It may be invalid or contain an unreadable image.', 'error', 6000);
    }
  }

  closeProjectConfirmation({ restoreFocus = true } = {}) {
    if (this.isOpeningProject) return;
    this.projectDialogOpen = false;
    this.preparedProject = null;
    document.getElementById('project-confirm-modal').setAttribute('aria-hidden', 'true');
    if (restoreFocus) {
      if (this.currentView === 'landing') {
        const previous = this.projectPreviousFocus;
        if (previous?.isConnected && previous !== document.body && previous.getClientRects().length && !previous.disabled) {
          previous.focus();
        } else {
          document.getElementById('landing-open')?.focus();
        }
      } else {
        this.collage?.canvasElement?.focus();
      }
    }
    this.projectPreviousFocus = null;
  }

  confirmOpenProject() {
    if (!this.preparedProject || this.isOpeningProject) return;
    try {
      if (!this.collage) this.initializeEditor();
      this.transform?.finish(true, false);
      this.hideAdjustmentPanel();
      this.collage.hideFloatingMenu();
      this.applyPreparedProject(this.preparedProject);
      if (this.currentView === 'landing') this.goToEditor('project-open');
      this.closeProjectConfirmation();
      this.showToast('Editable collage opened', 'success');
    } catch (error) {
      console.error('Could not restore the collage:', error);
      this.closeProjectConfirmation();
      this.showToast('Could not open the collage. Your existing work was kept where possible.', 'error', 6000);
    }
  }

  async prepareProject(project) {
    const isCustomLayout = ['custom', 'mesh'].includes(project?.layout?.id);
    if (!project || typeof project !== 'object' || !project.settings || !project.layout ||
        !Array.isArray(project.images) ||
        (!isCustomLayout && (project.images.length > 20 ||
          !Object.prototype.hasOwnProperty.call(LAYOUTS, project.layout.id)))) {
      throw new Error('Invalid collage structure.');
    }
    const source = project.settings;
    const settings = {
      borderWidth: source.borderWidth ?? 15, borderColor: source.borderColor ?? '#ffffff',
      imageGap: source.imageGap ?? 10, linkSpacing: source.linkSpacing ?? true,
      cornerRadius: source.cornerRadius ?? 0,
      backgroundColor: source.backgroundColor ?? '#000000', canvasSize: source.canvasSize,
      canvasOrientation: source.canvasOrientation ?? null, customWidth: source.customWidth ?? 1920,
      customHeight: source.customHeight ?? 1080, showGrid: source.showGrid ?? false,
    };
    const inRange = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
    if ((settings.canvasSize !== 'custom' && !Object.prototype.hasOwnProperty.call(CANVAS_SIZE_PRESETS, settings.canvasSize)) ||
        ![null, 'landscape', 'portrait'].includes(settings.canvasOrientation) ||
        !isValidCustomSize(settings.customWidth, settings.customHeight) ||
        !inRange(settings.borderWidth, 0, 1000) || !inRange(settings.imageGap, 0, 1000) ||
        !inRange(settings.cornerRadius, 0, 1000) ||
        !/^#[0-9a-f]{6}$/i.test(settings.borderColor) || !/^#[0-9a-f]{6}$/i.test(settings.backgroundColor) ||
        typeof settings.showGrid !== 'boolean' || typeof settings.linkSpacing !== 'boolean') {
      throw new Error('Invalid collage settings.');
    }
    const layout = getLayout(isCustomLayout ? project.layout : project.layout.id, 1, 1);
    if (!layout || (isCustomLayout
      ? (project.layout.id === 'custom' ? project.images.length !== layout.cells.length : project.images.length > layout.cells.length)
      : project.images.length > layout.cells.length)) {
      throw new Error('The layout cannot fit the saved images.');
    }
    const images = [];
    const decodedImages = new Map();
    for (const sourceImage of project.images) {
      if (!sourceImage || typeof sourceImage.src !== 'string' ||
          !/^data:image\/[a-z0-9.+-]+;base64,/i.test(sourceImage.src)) {
        throw new Error('Invalid image data.');
      }
      const properties = {
        rotation: sourceImage.rotation ?? 0, flip: sourceImage.flip ?? { x: 1, y: 1 },
        zoom: sourceImage.zoom ?? 100, panX: sourceImage.panX ?? 0, panY: sourceImage.panY ?? 0,
        brightness: sourceImage.brightness ?? 0, contrast: sourceImage.contrast ?? 0,
        saturation: sourceImage.saturation ?? 0, opacity: sourceImage.opacity ?? 100,
      };
      if (!inRange(properties.rotation, -360, 360) || !inRange(properties.zoom, 50, 400) ||
          !inRange(properties.panX, -1000, 1000) || !inRange(properties.panY, -1000, 1000) ||
          !inRange(properties.brightness, -100, 100) || !inRange(properties.contrast, -100, 100) ||
          !inRange(properties.saturation, -100, 100) || !inRange(properties.opacity, 0, 100) ||
          !properties.flip || ![-1, 1].includes(properties.flip.x) || ![-1, 1].includes(properties.flip.y)) {
        throw new Error('Invalid image adjustments.');
      }
      if (!decodedImages.has(sourceImage.src)) {
        decodedImages.set(sourceImage.src, await CollageCanvas.createImageData(sourceImage.src));
      }
      const image = {
        ...decodedImages.get(sourceImage.src), ...properties,
        flip: { x: properties.flip.x, y: properties.flip.y },
      };
      images.push(image);
    }
    return { settings, layoutId: project.layout.id, layout: isCustomLayout ? layout : null, images };
  }

  applyPreparedProject(project) {
    const previous = {
      settings: { ...this.collage.settings }, layout: this.collage.layout,
      images: this.collage.images, selectedImageIndex: this.collage.selectedImageIndex,
    };
    try {
      this.collage.setCanvasSize(project.settings);
      this.collage.images = project.images;
      this.collage.selectedImageIndex = null;
      this.collage.layout = getLayout(project.layout || project.layoutId, this.collage.canvasElement.width, this.collage.canvasElement.height);
      this.collage.render();
      this.collage.onChange?.();
    } catch (error) {
      this.collage.images = previous.images;
      this.collage.layout = previous.layout;
      this.collage.selectedImageIndex = previous.selectedImageIndex;
      try {
        this.collage.setCanvasSize(previous.settings);
      } catch (restoreError) {
        console.error('Could not restore the previous canvas:', restoreError);
      }
      throw error;
    }
    this.syncSettingsControls();
  }

  /**
   * Load saved application state from localStorage
   */
  loadState() {
    if (this.storageWarningShown) return;
    try {
      const saved = localStorage.getItem('kollageen-project');
      this.pendingProject = saved ? JSON.parse(saved) : null;
      document.getElementById('header-restore-local').hidden = !this.pendingProject;
    } catch (error) {
      console.warn('Could not read saved project', error);
      this.showToast('Could not read the saved project.', 'warning');
    }
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.app = new KollageeApp();
  });
} else {
  // DOM already loaded (might happen with defer)
  window.app = new KollageeApp();
}
