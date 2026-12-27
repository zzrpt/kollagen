/**
 * APP.JS - Main Application Controller
 * Handles view switching, event delegation, and initialization
 */

const IMAGE_FILE_TYPES = Object.freeze({
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  gif: 'image/gif', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml',
  ico: 'image/x-icon', heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff',
});
const SAVE_EXTENSIONS = Object.freeze({ project: 'kollageen', png: 'png', jpeg: 'jpg' });
const SAVE_RESOLUTIONS = Object.freeze({ screen: 1920, large: 3840, print: 4960 });

function saveImageDimensions(width, height, resolution) {
  const longest = SAVE_RESOLUTIONS[resolution];
  if (!longest) return { width, height };
  const scale = longest / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function orientedCanvasPreset(id, width, height) {
  const opposite = CANVAS_SIZE_PRESETS[id]?.opposite;
  const preset = CANVAS_SIZE_PRESETS[opposite];
  return preset?.width === width && preset.height === height ? opposite : id;
}

function modeSwitchGrid(count, width, height) {
  const rows = Math.floor(Math.sqrt(count));
  const baseColumns = Math.floor(count / rows);
  const extraRows = count % rows;
  const columns = baseColumns + (extraRows ? 1 : 0);
  let owner = 0;
  const faces = Array.from({ length: rows }, (_, row) => {
    const rowColumns = baseColumns + (row >= rows - extraRows ? 1 : 0);
    const top = row / rows, bottom = (row + 1) / rows;
    return Array.from({ length: rowColumns }, (_, column) => {
      const left = column / rowColumns, right = (column + 1) / rowColumns;
      return { owner: owner++, points: [
        { x: left, y: top }, { x: right, y: top },
        { x: right, y: bottom }, { x: left, y: bottom },
      ] };
    });
  }).flat();
  return { columns, rows, layout: separatorMeshLayout(faces, width, height) };
}

class KollageeApp {
  constructor() {
    this.currentView = 'landing';
    this.collage = null;
    this.selectedImage = null;
    this.pendingRemovalIndex = null;
    this.historyUndo = [];
    this.historyRedo = [];
    this.historyBaseline = null;
    this.historyTransaction = null;
    this.restoringHistory = false;
    this.historyVersion = 0;
    this.decodedImageCache = new Map();
    this.recoveryEpoch = 0;
    this.recoveryDocumentActive = false;
    this.creationMode = 'collage';
    this.saveFormat = 'jpeg';
    this.saveResolution = 'screen';
    this.toasts = [];
    this.liveCamera = new LiveCamera(this);
    this.init();
  }

  init() {
    // Set initial theme based on system preference
    this.initTheme();
    this.initGridPreference();
    this.initSnapPreference();
    
    // Setup event listeners
    this.setupEventListeners();
    
    // Load any saved state
    this.recoveryReady = this.loadState();
    
    console.log('Kollageen initialized');
  }

  /**
   * Restore the saved appearance, resolving legacy System preferences once.
   */
  initTheme() {
    let savedTheme = null;
    try {
      savedTheme = localStorage.getItem('theme');
    } catch (error) {
      this.reportStorageUnavailable(error);
    }
    if (savedTheme === 'system') {
      savedTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    this.setTheme(savedTheme || 'light');
  }

  /**
   * Set theme and save preference
   */
  setTheme(theme, persist = true) {
    if (!['light', 'dark'].includes(theme)) {
      console.warn('Invalid saved theme:', theme);
      theme = 'light';
    }
    this.themePreference = theme;
    document.body.setAttribute('data-theme', theme);
    this.currentTheme = theme;
    this.updateAppearanceControls();
    if (persist) {
      try {
        localStorage.setItem('theme', theme);
      } catch (error) {
        this.reportStorageUnavailable(error);
      }
    }
    
    // Dispatch custom event for other components
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  }

  reportStorageUnavailable(error) {
    if (this.storageWarningShown) return;
    this.storageWarningShown = true;
    console.warn('Local storage is unavailable:', error);
    this.showToast('Local storage is unavailable. Workspace preferences cannot be saved between sessions.', 'warning', 6000);
  }

  /**
   * Synchronize the shared View appearance switch.
   */
  updateAppearanceControls() {
    document.getElementById('view-appearance').checked = this.currentTheme === 'dark';
  }

  initGridPreference() {
    let saved = null;
    try {
      saved = localStorage.getItem('show-grid');
    } catch (error) {
      this.reportStorageUnavailable(error);
    }
    if (saved !== null && saved !== 'true' && saved !== 'false') {
      console.warn('Invalid saved grid preference:', saved);
    }
    this.setShowGrid(saved === 'true', false);
  }

  setShowGrid(visible, persist = true) {
    this.showGrid = visible;
    document.getElementById('show-grid').checked = visible;
    if (this.collage) {
      this.collage.showGrid = visible;
      this.collage.render();
    }
    if (persist) {
      try {
        localStorage.setItem('show-grid', String(visible));
      } catch (error) {
        this.reportStorageUnavailable(error);
      }
    }
  }

  initSnapPreference() {
    let saved = null;
    try {
      saved = localStorage.getItem('snap-to-grid');
    } catch (error) {
      this.reportStorageUnavailable(error);
    }
    if (saved !== null && saved !== 'true' && saved !== 'false') {
      console.warn('Invalid saved snapping preference:', saved);
    }
    this.setSnapToGrid(saved !== 'false', false);
  }

  setSnapToGrid(enabled, persist = true) {
    this.snapToGrid = enabled;
    document.getElementById('snap-to-grid').checked = enabled;
    if (this.collage) this.collage.snapToGrid = enabled;
    if (persist) {
      try {
        localStorage.setItem('snap-to-grid', String(enabled));
      } catch (error) {
        this.reportStorageUnavailable(error);
      }
    }
  }

  isCompactViewport() {
    return window.innerWidth <= 768 || window.innerHeight <= 500 ||
      (window.matchMedia('(pointer: coarse)').matches && window.innerHeight <= 600);
  }

  toggleView(trigger = document.getElementById('view-btn')) {
    if (!document.getElementById('view-panel').hidden) {
      this.closeView();
      return;
    }
    this.closeAddMenu(false);
    this.viewTrigger = trigger;
    document.getElementById('view-panel').hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    document.getElementById('view-close').focus();
  }

  closeView(restoreFocus = true) {
    const panel = document.getElementById('view-panel');
    if (panel.hidden) return;
    panel.hidden = true;
    const trigger = this.viewTrigger || document.getElementById('view-btn');
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus();
    this.viewTrigger = null;
  }

  /**
   * Setup all event listeners
   */
  setupEventListeners() {
    window.addEventListener('keydown', event => {
      this.liveCameraEscapeEvent = null;
      if (event.key === 'Escape' && this.liveCamera.active) {
        this.liveCameraEscapeEvent = event;
        this.liveCamera.stop();
      }
    }, true);
    window.addEventListener('pointerdown', event => {
      this.liveCameraOutsideTap = null;
      if (!this.liveCamera.active || this.currentView !== 'editor' ||
          this.collage?.mode !== 'kaleidoscope' || event.isPrimary === false ||
          (event.pointerType === 'mouse' && event.button !== 0)) return;
      const canvas = this.collage.canvasElement;
      if (![canvas, canvas.parentElement, document.getElementById('editor-main')].includes(event.target) ||
          this.collage.containsCanvasPoint(event)) return;
      this.liveCameraOutsideTap = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }, true);
    window.addEventListener('pointermove', event => {
      const tap = this.liveCameraOutsideTap;
      if (tap?.id === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 10) {
        this.liveCameraOutsideTap = null;
      }
    }, true);
    window.addEventListener('pointerup', event => {
      const tap = this.liveCameraOutsideTap;
      if (tap?.id !== event.pointerId) return;
      this.liveCameraOutsideTap = null;
      if (this.liveCamera.active && this.currentView === 'editor' &&
          this.collage?.mode === 'kaleidoscope' &&
          Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 10 &&
          !this.collage.containsCanvasPoint(event)) this.liveCamera.stop();
    }, true);
    window.addEventListener('pointercancel', () => { this.liveCameraOutsideTap = null; }, true);
    document.getElementById('import-progress-cancel').addEventListener('click', () => this.cancelRecoveryRestore());
    for (const type of ['keydown', 'paste', 'dragover', 'drop', 'pointerdown', 'click']) {
      document.addEventListener(type, event => {
        if (!this.activeImportProgress) return;
        const cancel = document.getElementById('import-progress-cancel');
        if (['pointerdown', 'click'].includes(type) && event.target === cancel) return;
        if (type !== 'keydown' || ['Escape', 'Tab'].includes(event.key)) event.preventDefault();
        event.stopImmediatePropagation();
        if (type === 'keydown' && event.key === 'Escape') this.cancelRecoveryRestore();
        if (type === 'keydown' && event.key === 'Tab') {
          (cancel.hidden ? document.getElementById('import-progress-dialog') : cancel).focus();
        }
        if (type === 'dragover' && event.dataTransfer) event.dataTransfer.dropEffect = 'none';
      }, true);
    }
    document.getElementById('source-framing-hint-dismiss')?.addEventListener('click', () => this.dismissSourceFramingHint());
    document.getElementById('view-appearance')?.addEventListener('change', event => this.setTheme(event.target.checked ? 'dark' : 'light'));
    for (const id of ['landing-view-btn', 'view-btn']) {
      const trigger = document.getElementById(id);
      trigger?.addEventListener('click', () => this.toggleView(trigger));
    }
    document.getElementById('show-grid')?.addEventListener('change', event => this.setShowGrid(event.target.checked));
    document.getElementById('snap-to-grid')?.addEventListener('change', event => this.setSnapToGrid(event.target.checked));
    document.getElementById('view-close')?.addEventListener('click', () => this.closeView());
    document.getElementById('recovery-open')?.addEventListener('click', () => this.openFiles());
    document.getElementById('recovery-retry')?.addEventListener('click', () => this.retryRecovery());
    document.getElementById('recovery-takeover')?.addEventListener('click', () => this.requestRecoveryAction('takeover'));
    document.getElementById('recovery-new')?.addEventListener('click', () => {
      this.recoveryBlocked = false;
      this.goToEditor('layout-selected', 'grid_2x2');
    });
    for (const id of ['recovery-forget', 'view-recovery-forget']) {
      document.getElementById(id)?.addEventListener('click', () => this.requestRecoveryAction('forget'));
    }
    document.getElementById('view-recovery-retry')?.addEventListener('click', () => this.retryRecovery());
    document.getElementById('view-recovery-takeover')?.addEventListener('click', () => this.requestRecoveryAction('takeover'));
    document.getElementById('recovery-confirm')?.addEventListener('click', () => this.confirmRecoveryAction());
    document.getElementById('recovery-cancel')?.addEventListener('click', () => this.closeRecoveryConfirmation());
    document.getElementById('recovery-dismiss')?.addEventListener('click', () => {
      document.getElementById('recovery-notice').hidden = true;
    });
    window.addEventListener('beforeunload', event => {
      if (!this.recoveryPending && !this.recoveryRun) return;
      event.preventDefault();
      event.returnValue = '';
    });
    window.addEventListener('pagehide', () => {
      this.liveCamera.stop();
      this.recoveryRelease = this.recovery?.release().catch(error => {
        console.warn('Could not release local recovery ownership:', error);
      });
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) this.resumeRecoveryWriter();
    });
    const dismissViewOutside = event => {
      const panel = document.getElementById('view-panel');
      if (!panel.hidden && !panel.contains(event.target) &&
          !['landing-view-btn', 'view-btn'].some(id => document.getElementById(id).contains(event.target))) {
        this.closeView();
        event.preventDefault();
        event.stopImmediatePropagation();
        return true;
      }
      return false;
    };
    document.addEventListener('pointerdown', event => {
      if (event.isPrimary !== false) {
        this.sliderPointerStart = event.target.matches?.('input[type="range"]')
          ? { target: event.target, id: event.pointerId } : null;
      }
      this.viewDismissPending = dismissViewOutside(event);
    }, true);
    document.addEventListener('pointercancel', event => {
      if (this.sliderPointerStart?.id === event.pointerId) this.sliderPointerStart = null;
    }, true);
    document.addEventListener('click', event => {
      const sliderStart = this.sliderPointerStart;
      this.sliderPointerStart = null;
      if (sliderStart && event.detail !== 0 && event.target !== sliderStart.target) {
        this.viewDismissPending = false;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (!this.viewDismissPending) {
        dismissViewOutside(event);
        return;
      }
      // Dismissal must not also crop, select or activate an underlying control.
      this.viewDismissPending = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);

    document.getElementById('landing-open')?.addEventListener('click', () => this.openFiles());
    document.addEventListener('paste', event => this.handlePaste(event));

    this.landing = new LandingShowcase({ onLayout: id => this.goToEditor('layout-selected', id) });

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
      this.importFiles(e.dataTransfer.files);
    });

    document.getElementById('home-logo')?.addEventListener('click', event => {
      event.preventDefault();
      this.requestHome();
    });
    document.getElementById('view-shortcuts')?.addEventListener('click', () => this.showShortcutsModal());
    document.getElementById('shortcuts-close')?.addEventListener('click', () => this.closeShortcutsModal());
    document.getElementById('shortcuts-modal')?.addEventListener('click', event => {
      if (event.target.id === 'shortcuts-modal') this.closeShortcutsModal();
      const tab = event.target.closest('[data-help-tab]');
      if (tab) this.selectHelpTab(tab.dataset.helpTab);
      const action = event.target.closest('[data-help-action]');
      if (action) this.navigateHelp(action.dataset.helpAction);
    });
    document.getElementById('shortcuts-modal')?.addEventListener('keydown', event => {
      const tab = event.target.closest('[data-help-tab]');
      if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const name = event.key === 'Home' ? 'guide' : event.key === 'End' ? 'reference'
        : tab.dataset.helpTab === 'guide' ? 'reference' : 'guide';
      this.selectHelpTab(name);
      document.getElementById(`help-tab-${name}`).focus();
    });
    if (navigator.platform.toUpperCase().includes('MAC')) {
      document.querySelectorAll('[data-mod-key]').forEach(key => { key.textContent = '⌘'; });
    }
    document.getElementById('home-cancel')?.addEventListener('click', () => this.closeHomeConfirmation());
    document.getElementById('home-confirm')?.addEventListener('click', () => {
      this.closeHomeConfirmation(false);
      this.goToLanding();
    });

    // Editor - Settings button
    document.getElementById('settings-dismiss')?.addEventListener('click', () => this.toggleSettings());

    window.addEventListener?.('dragover', (e) => this.handleEditorDragOver(e));
    window.addEventListener?.('dragleave', (e) => this.handleEditorDragLeave(e));
    window.addEventListener?.('drop', (e) => this.handleEditorDrop(e));
    document.getElementById('drop-cancel')?.addEventListener('click', () => this.closeDropConfirmation());
    document.getElementById('drop-confirm')?.addEventListener('click', () => this.confirmDroppedImages());
    document.getElementById('drop-new')?.addEventListener('click', () => this.confirmDroppedImages('collage'));
    document.getElementById('drop-kaleidoscope')?.addEventListener('click', () =>
      this.confirmDroppedImages(this.collage?.mode === 'kaleidoscope' ? 'replace-source' : 'kaleidoscope'));
    document.getElementById('open-file-input')?.addEventListener('change', (event) => {
      const files = Array.from(event.target.files);
      event.target.value = '';
      this.importFiles(files);
    });
    document.getElementById('project-cancel')?.addEventListener('click', () => this.closeProjectConfirmation());
    document.getElementById('project-confirm')?.addEventListener('click', () => this.confirmOpenProject());
    document.getElementById('remove-cancel')?.addEventListener('click', () => this.closeRemoveConfirmation());
    document.getElementById('remove-confirm')?.addEventListener('click', () => this.confirmRemoveImage());
    document.getElementById('reset-grid-cancel')?.addEventListener('click', () => this.closeResetGrid());
    document.getElementById('reset-grid-confirm')?.addEventListener('click', () => this.confirmResetGrid());
    document.getElementById('arrangement-close')?.addEventListener('click', () => this.closeArrangementPane());
    document.getElementById('arrangement-reset')?.addEventListener('click', () => this.requestResetGrid());
    document.getElementById('arrangement-random')?.addEventListener('click', () => this.applyRandomArrangement());
    document.getElementById('compose-close')?.addEventListener('click', () => this.closeComposePane());
    document.getElementById('header-add-open')?.addEventListener('click', () => {
      this.closeAddMenu(true);
      this.openFiles();
    });
    document.getElementById('header-add-switch')?.addEventListener('click', () => {
      this.closeAddMenu(true);
      this.requestModeSwitch();
    });
    document.getElementById('header-add-live')?.addEventListener('click', () => {
      this.closeAddMenu(true);
      if (this.liveCamera.active) this.liveCamera.stop();
      else if (this.commitActiveEdit()) this.liveCamera.start();
    });
    document.addEventListener('pointerdown', event => {
      if (!document.getElementById('header-add-menu').hidden &&
          !document.getElementById('header-add-wrap').contains(event.target)) this.closeAddMenu(false);
    }, true);
    document.addEventListener('focusin', event => {
      if (!document.getElementById('header-add-menu').hidden &&
          !document.getElementById('header-add-wrap').contains(event.target)) this.closeAddMenu(false);
    });
    document.getElementById('mode-switch-cancel')?.addEventListener('click', () => this.closeModeSwitch());
    document.getElementById('mode-switch-confirm')?.addEventListener('click', () => this.confirmModeSwitch());
    document.getElementById('shuffle-reset')?.addEventListener('click', () => this.resetShuffle());
    document.querySelectorAll('[data-spacing-tab]').forEach((tab, index, tabs) => {
      tab.addEventListener('click', () => this.selectSpacingTab(tab.dataset.spacingTab));
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        this.selectSpacingTab(tabs[next].dataset.spacingTab, true);
      });
    });
    document.querySelectorAll('[data-compose-tab]').forEach((tab, index, tabs) => {
      tab.addEventListener('click', () => this.selectComposeTab(tab.dataset.composeTab));
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        this.selectComposeTab(tabs[next].dataset.composeTab, true);
      });
    });
    for (const id of ['shuffle-layout', 'shuffle-styling']) {
      document.getElementById(id)?.addEventListener('change', () => this.updateArrangementPane());
    }
    document.getElementById('arrangement-grid')?.addEventListener('click', event => {
      const card = event.target.closest('.layout-item');
      if (card && event.currentTarget.contains(card)) this.applyArrangement(card.dataset.layout);
    });

    document.getElementById('export-close')?.addEventListener('click', () => this.closeSavePane());
    document.getElementById('export-download')?.addEventListener('click', () => this.downloadSave());
    document.getElementById('export-copy')?.addEventListener('click', () => this.copySave());
    document.querySelectorAll('[data-save-format]').forEach(button => {
      button.addEventListener('click', () => {
        this.saveFormat = button.dataset.saveFormat;
        this.updateSaveFilename(this.saveFormat);
        this.updateSavePreview();
      });
    });
    document.getElementById('export-filename')?.addEventListener('change', () => this.updateSaveFilename(this.saveFormat));
    document.getElementById('save-resolution')?.addEventListener('change', event => {
      this.saveResolution = event.target.value;
      this.updateSavePreview();
    });
    document.getElementById('immersive-toggle')?.addEventListener('click', () => this.toggleImmersive());
    document.getElementById('canvas-mode-toggle')?.addEventListener('click', () => {
      const viewport = this.collage?.viewport;
      if (!viewport) return;
      if (viewport.geometryBusy()) {
        this.showToast('Finish the current drag before switching modes.', 'info');
        return;
      }
      if (!viewport.panMode) {
        this.imageSwap?.cancelDrag();
        this.collage.hideFloatingMenu();
        this.collage.separatorEditor?.hide();
        this.collage.lastImageClick = null;
        this.dismissSourceFramingHint();
      }
      viewport.setPanMode(!viewport.panMode);
      this.syncCanvasViewMode();
      if (!viewport.panMode) this.showSourceFramingHint();
      this.showToast(viewport.panMode
        ? 'View mode · Drag to pan; pinch or scroll to zoom.'
        : 'Edit mode · Image editing restored.', 'info', 3000);
    });
    document.getElementById('canvas-mode-toggle')?.addEventListener('keydown', event => {
      const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const direction = directions[event.key];
      if (!direction || !this.collage?.viewport?.panMode) return;
      const step = event.shiftKey ? 80 : 20;
      this.collage.viewport.panBy(direction[0] * step, direction[1] * step);
      event.preventDefault();
      event.stopPropagation();
    });
    document.addEventListener('fullscreenchange', () => {
      if (this.immersiveFullscreenRequested && document.fullscreenElement === document.documentElement) {
        this.immersiveFullscreen = true;
      } else if (this.immersiveFullscreen && document.fullscreenElement !== document.documentElement) {
        this.immersiveFullscreen = false;
        if (this.immersive) this.exitImmersive();
      }
    });
    const updateViewport = () => {
      if (window.visualViewport) {
        document.documentElement.style.setProperty('--workspace-height', `${window.visualViewport.height}px`);
      }
      this.updateMobileDialogSemantics();
    };
    window.addEventListener?.('resize', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    updateViewport();

    // Settings - Sliders
    this.setupSettingsListeners();

    // Close menus on Escape
    document.addEventListener('keydown', (e) => {
      this.viewDismissPending = false;
      const stoppedLiveCamera = this.liveCameraEscapeEvent === e;
      this.liveCameraEscapeEvent = null;
      if (e.key === 'Escape') {
        if (this.recoveryAction) {
          e.preventDefault();
          this.closeRecoveryConfirmation();
        } else if (!document.getElementById('view-panel').hidden) {
          e.preventDefault();
          this.closeView();
        } else if (document.getElementById('shortcuts-modal')?.getAttribute('aria-hidden') === 'false') {
          this.closeShortcutsModal();
        } else if (this.homeConfirmationOpen) {
          this.closeHomeConfirmation();
        } else if (this.projectDialogOpen) {
          if (!this.isOpeningProject) this.closeProjectConfirmation();
        } else if (this.resetGridOpen) {
          this.closeResetGrid();
        } else if (this.modeSwitchOpen) {
          this.closeModeSwitch();
        } else if (this.pendingRemovalIndex !== null) {
          this.closeRemoveConfirmation();
        } else if (this.pendingDroppedFiles) {
          if (!this.isAddingDroppedFiles) this.closeDropConfirmation();
        } else if (!document.getElementById('header-add-menu').hidden) {
          e.preventDefault();
          this.closeAddMenu(true);
        } else if (stoppedLiveCamera) {
          e.preventDefault();
        } else if (this.immersive && !this.hasActiveEdit() &&
                   document.getElementById('floating-menu')?.getAttribute('aria-hidden') !== 'false') {
          e.preventDefault();
          this.exitImmersive();
        } else {
          this.closeAllMenus();
        }
      } else if (e.key === 'Tab' && this.recoveryAction) {
        this.trapDialogFocus(e, '#recovery-confirm-modal .modal-content');
      } else if (e.key === 'Tab' && document.getElementById('shortcuts-modal')?.getAttribute('aria-hidden') === 'false') {
        this.trapDialogFocus(e, '#shortcuts-modal .modal-content');
      } else if (e.key === 'Tab' && this.homeConfirmationOpen) {
        this.trapDialogFocus(e, '#home-confirm-modal .modal-content');
      } else if (e.key === 'Tab' && this.projectDialogOpen && !this.isOpeningProject) {
        this.trapDialogFocus(e, '#project-confirm-modal .modal-content');
      } else if (e.key === 'Tab' && this.resetGridOpen) {
        this.trapDialogFocus(e, '#reset-grid-modal .modal-content');
      } else if (e.key === 'Tab' && this.modeSwitchOpen) {
        this.trapDialogFocus(e, '#mode-switch-modal .modal-content');
      } else if (e.key === 'Tab' && this.pendingRemovalIndex !== null) {
        this.trapDialogFocus(e, '#remove-confirm-modal .modal-content');
      } else if (e.key === 'Tab' && this.pendingDroppedFiles) {
        this.trapDialogFocus(e, '#drop-confirm-modal .modal-content');
      }
    });

    document.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          this.recoveryAction || this.homeConfirmationOpen || this.projectDialogOpen || this.resetGridOpen || this.modeSwitchOpen ||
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
          event.target.closest('button, input, select, textarea, a, [role="dialog"], #collage-canvas, #resize-frame, #crop-frame, #crop-panel, .separator-controls') ||
          this.homeConfirmationOpen || this.projectDialogOpen || this.resetGridOpen || this.modeSwitchOpen ||
          this.pendingRemovalIndex !== null || this.pendingDroppedFiles) return;
      if (!this.commitActiveEdit()) return;
      this.closeArrangementPane(false);
      this.closeComposePane(false);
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
    document.getElementById('compose-color').appendChild(document.getElementById('adjustment-color'));
    document.getElementById('compose-filter').appendChild(document.getElementById('adjustment-filter'));
    for (const id of ['reset-adjustments', 'reset-filter']) {
      document.getElementById('compose-reset-actions').appendChild(document.getElementById(id));
    }
    this.sliders = new SliderControls(document, {
      begin: id => this.beginHistoryTransaction(id),
      commit: id => this.commitHistoryTransaction(id),
      cancel: id => this.cancelHistoryTransaction(id),
      invalid: (label, min, max) => this.showToast(`${label} must be a whole number from ${min} to ${max} degrees.`, 'warning', 5000),
    });
    this.patternControls = new KaleidoscopeControls(this);
    this.filterControls = new FilterControls(this);
  }

  importBlocked() {
    return this.recoveryAction || this.projectDialogOpen || this.modeSwitchOpen || this.pendingDroppedFiles || this.isProcessingImages ||
      this.isReadingClipboard || this.homeConfirmationOpen || this.resetGridOpen ||
      this.pendingRemovalIndex !== null;
  }

  openFiles() {
    if (this.importBlocked()) {
      this.showToast('Finish the current import or confirmation before opening files.', 'warning');
      return;
    }
    this.transform?.finish(true, false);
    this.closeSidePanes();
    const input = document.getElementById('open-file-input');
    input.multiple = this.currentView === 'editor' || this.creationMode !== 'kaleidoscope';
    input.click();
  }

  imageFileType(file) {
    if (/^image\//i.test(file.type || '')) return file.type;
    const extension = /\.([^.]+)$/.exec(file.name || '')?.[1].toLowerCase() || '';
    return Object.prototype.hasOwnProperty.call(IMAGE_FILE_TYPES, extension) ? IMAGE_FILE_TYPES[extension] : null;
  }

  classifyImport(files, mode = 'collage', allowModeSwitch = false) {
    const projects = files.filter(file => this.isProjectFile(file));
    if (projects.length) {
      if (files.length !== 1) throw new Error('Open one collage file by itself, without other files.');
      return { project: projects[0] };
    }
    if (files.some(file => !this.imageFileType(file))) {
      throw new Error('Unsupported files. Choose images or one .kollageen project; no files were imported.');
    }
    if (mode === 'kaleidoscope' && !allowModeSwitch && files.length !== 1) {
      throw new Error('Kaleidoscope needs exactly one source image.');
    }
    if (files.length > 20) {
      throw new Error('You can import up to 20 images at a time. Choose fewer files.');
    }
    return { images: files };
  }

  isProjectFile(file) {
    return /\.(?:kollageen|kollagen)(?:\.json)?$/i.test(file.name || '') ||
      /\.json$/i.test(file.name || '') || /^application\/json(?:;|$)/i.test(file.type || '');
  }

  importFiles(input) {
    const files = Array.from(input);
    if (!files.length) return;
    if (this.importBlocked() || this.hasOpenEditorModal()) {
      this.showToast('Finish the open dialog or import before opening files.', 'warning');
      return;
    }
    let batch;
    try {
      batch = this.classifyImport(files, this.currentView === 'editor' ? this.collage?.mode : this.creationMode,
        this.currentView === 'editor');
    } catch (error) {
      this.showToast(error.message, 'warning', 6000);
      return;
    }
    this.recoveryEpoch++;
    if (batch.project) return this.openProjectFile(batch.project);
    if (this.currentView === 'editor') return this.queueEditorImages(batch.images);
    return this.importImages(batch.images);
  }

  handlePaste(event) {
    if (event.defaultPrevented || event.target?.isContentEditable ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return;
    let files = Array.from(event.clipboardData?.files || []);
    if (!files.length) {
      files = Array.from(event.clipboardData?.items || [])
        .filter(item => item.kind === 'file').map(item => item.getAsFile()).filter(Boolean);
    }
    if (!files.length) return;
    event.preventDefault();
    return this.importFiles(files);
  }

  async pasteFiles() {
    if (this.importBlocked()) {
      this.showToast('Finish the current import or confirmation before pasting.', 'warning');
      return;
    }
    if (typeof navigator.clipboard?.read !== 'function') {
      this.showToast('Clipboard access is unavailable here. Use native Paste, Add, or drop files.', 'warning', 6000);
      return;
    }
    this.closeSidePanes();
    const documentAtStart = this.collage;
    const version = documentAtStart?.projectVersion;
    const view = this.currentView;
    this.isReadingClipboard = true;
    let files;
    try {
      const items = await navigator.clipboard.read();
      files = [];
      for (const item of items) {
        const type = item.types.find(value => value.startsWith('image/'));
        if (type) files.push(await item.getType(type));
        else {
          for (const candidate of item.types.filter(value => !value.startsWith('text/'))) {
            const file = await item.getType(candidate);
            if (this.isProjectFile(file)) {
              files.push(file);
              break;
            }
          }
        }
      }
    } catch (error) {
      console.warn('Clipboard read failed:', error);
      this.showToast('Could not read clipboard files. Use native Paste, Add, or drop files.', 'warning', 6000);
      return;
    } finally {
      this.isReadingClipboard = false;
    }
    if (this.collage !== documentAtStart || this.collage?.projectVersion !== version || this.currentView !== view) {
      this.showToast('The document changed while reading the clipboard. Paste again.', 'warning');
      return;
    }
    if (!files.length) {
      this.showToast('No clipboard image files were exposed. For .kollageen files, use native Paste, Add, or drop.', 'warning', 6000);
      return;
    }
    return this.importFiles(files);
  }

  /**
   * Navigate to editor view
   */
  goToEditor(entryPoint, data) {
    if (this.liveCamera.fromLanding && !this.liveCamera.initializingDocument) this.liveCamera.stop();
    if (entryPoint !== 'recovery') this.recoveryEpoch++;
    document.body.setAttribute('data-view', 'editor');
    document.getElementById('landing').setAttribute('aria-hidden', 'true');
    document.getElementById('editor').setAttribute('aria-hidden', 'false');
    this.currentView = 'editor';
    
    // Initialize editor if not already done
    if (!this.collage) {
      this.initializeEditor();
    }

    let layoutId = null;

    if (entryPoint === 'layout-selected') {
      layoutId = String(data).replace('-', '_');
      if (layoutId === 'asymmetric') layoutId = 'asymmetric_1';
    }

    if (layoutId) {
      const layout = getLayout(layoutId, this.collage.canvasElement.width, this.collage.canvasElement.height);
      if (entryPoint === 'layout-selected' && layout && this.collage.images.length > layout.cells.length) {
        this.showToast(`This layout fits ${layout.cells.length} images; your current layout was kept to show all ${this.collage.images.length}.`, 'warning', 6000);
      } else {
        this.setLayout(layoutId);
      }

    }
    if (entryPoint !== 'recovery') this.startRecoveryDocument();
    this.showSourceFramingHint();

    console.log('→ Editor view', entryPoint);
  }

  setLayout(layoutId) {
    if (!this.collage || !LAYOUTS[layoutId]) return;
    const layout = getLayout(layoutId, this.collage.canvasElement.width, this.collage.canvasElement.height);
    this.collage.setLayout(layout);
  }

  async importImages(files, { createNew = false, mode: requestedMode = null, replaceSource = false, targetIndex = null,
    liveStart = false, preserveCaptureSettings = false, shouldContinue = null } = {}) {
    const original = this.collage;
    const version = original?.projectVersion;
    const view = this.currentView;
    const currentMode = view === 'editor' ? original?.mode || 'collage' : this.creationMode;
    const mode = requestedMode || currentMode;
    const kaleidoscope = mode === 'kaleidoscope';
    const replacingSource = replaceSource && view === 'editor' && original?.mode === 'kaleidoscope';
    const filesToLoad = kaleidoscope ? files.slice(0, 1) : files;
    this.isProcessingImages = true;
    const progress = this.beginImportProgress(`Opening ${filesToLoad.length} image${filesToLoad.length === 1 ? '' : 's'}`);
    try {
      await this.yieldImport();
      const images = await this.prepareImportImages(filesToLoad, async file =>
        CollageCanvas.createImageData(await this.readFileAsDataUrl(file)));
      this.updateImportProgress('Rendering your artwork');
      await this.yieldImport();
      if (shouldContinue && !shouldContinue()) return;
      if (this.collage !== original || this.collage?.projectVersion !== version || this.currentView !== view) {
        this.showToast('The document changed while loading images. Open them again.', 'warning');
        return;
      }
      if (!this.collage) this.initializeEditor();
      this.sliders?.finish();
      this.transform?.finish(true, false);
      this.collage.hideFloatingMenu();
      if (createNew || kaleidoscope) {
        const source = replacingSource ? {
          ...images[0], ...Object.fromEntries([...IMAGE_COLOR_PROPERTIES, 'filter', 'filterAmount'].map(key => [key, this.collage.images[0][key]])),
        } : images[0];
        const project = {
          mode,
          ...(kaleidoscope ? { kaleidoscope: replacingSource ? {
            ...this.collage.kaleidoscope, ...(preserveCaptureSettings ? {} : defaultKaleidoscopeStart()),
          } : defaultKaleidoscope() } : {}),
          settings: replacingSource ? { ...this.collage.settings }
            : { ...defaultCollageSettings(), ...(kaleidoscope ? {
              borderWidth: 0, imageGap: 0, linkSpacing: true,
            } : {}) },
          layoutId: kaleidoscope ? 'grid_1x1' : getLayoutIdForImageCount(images.length),
          images: kaleidoscope ? [source] : images,
        };
        if (replacingSource) {
          this.withHistoryTransaction('source-replacement', () => this.applyPreparedProject(project));
        } else this.applyPreparedProject(project);
        if (!replacingSource) this.recoveryPlaceholderSource = liveStart ? images[0].src : null;
        this.collage.projectVersion++;
        this.historyVersion++;
        if (!replacingSource) {
          if (kaleidoscope) this.patternControls.view = 'symmetry';
          this.historyUndo = [];
          this.historyRedo = [];
          this.historyBaseline = this.getHistorySnapshot();
          this.updateHistoryButtons();
          if (this.currentView !== 'landing') this.startRecoveryDocument();
        }
        if (!(replacingSource && preserveCaptureSettings)) this.collage.viewport?.fit();
      } else {
        this.collage.addPreparedImages(images, targetIndex);
      }
      if (this.currentView === 'landing') this.goToEditor('images-open');
      if (!liveStart) {
        if (kaleidoscope) this.showToast(replacingSource ? 'Source replaced' : 'Kaleidoscope created', 'success');
        else this.showToast(`${createNew ? 'Created a new collage with' : 'Added'} ${images.length} image${images.length === 1 ? '' : 's'}`, 'success');
      }
      if (!liveStart && view === 'landing' && (kaleidoscope || images.length > 1)) this.showArrangementPane();
      return true;
    } catch (error) {
      console.error('Could not import images:', error);
      this.showToast('Could not open all selected images. No images were added; your current collage was kept.', 'error', 6000);
    } finally {
      this.isProcessingImages = false;
      this.endImportProgress(progress);
    }
  }

  beginImportProgress(label) {
    const focus = this.activeImportProgress?.focus || document.activeElement;
    const views = ['landing', 'editor'].map(id => document.getElementById(id)).filter(Boolean);
    const state = this.activeImportProgress?.state || views.map(view => ({ view, inert: !!view.inert }));
    state.forEach(({ view }) => { view.inert = true; });
    document.getElementById('import-progress').hidden = false;
    this.updateImportProgress(label);
    const progress = { state, focus };
    this.activeImportProgress = progress;
    document.getElementById('import-progress-cancel').hidden = true;
    document.getElementById('import-progress-dialog').focus();
    return progress;
  }

  cancelRecoveryRestore() {
    const progress = this.activeImportProgress;
    if (!progress?.cancel) return;
    progress.cancelled = true;
    this.recoveryEpoch++;
    progress.cancel();
    this.endImportProgress(progress);
    this.setRecoveryStatus('cancelled');
    this.showToast('Restoration cancelled. Any saved recovery copy was kept.', 'info');
  }

  updateImportProgress(label, completed = null, total = null) {
    document.getElementById('import-progress-label').textContent = label;
    const meter = document.getElementById('import-progress-meter');
    const determinate = completed !== null && total > 0;
    meter.classList.toggle('is-determinate', determinate);
    if (determinate) {
      meter.setAttribute('aria-valuenow', String(completed));
      meter.setAttribute('aria-valuemax', String(total));
      meter.style.setProperty('--import-progress', `${completed / total * 100}%`);
    } else {
      meter.removeAttribute('aria-valuenow');
      meter.removeAttribute('aria-valuemax');
    }
    meter.setAttribute('aria-valuetext', label);
  }

  endImportProgress(progress, restoreFocus = true) {
    if (this.activeImportProgress !== progress) return;
    const { state, focus } = progress;
    this.activeImportProgress = null;
    document.getElementById('import-progress').hidden = true;
    state.forEach(({ view, inert }) => { view.inert = inert; });
    if (restoreFocus && focus?.isConnected && !focus.disabled && focus.getClientRects().length &&
        !focus.closest('[inert], [aria-hidden="true"]')) {
      focus.focus();
    }
  }

  yieldImport() {
    return new Promise(resolve => {
      const fallback = setTimeout(resolve, 100);
      if (document.visibilityState !== 'hidden' && typeof window.requestAnimationFrame === 'function') {
        window.requestAnimationFrame(() => {
          clearTimeout(fallback);
          setTimeout(resolve, 0);
        });
      } else {
        clearTimeout(fallback);
        setTimeout(resolve, 0);
      }
    });
  }

  async withImportTimeout(operation, message) {
    let timer;
    try {
      return await Promise.race([
        operation,
        new Promise((resolve, reject) => {
          timer = setTimeout(() => reject(new Error(message)), 30000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  async prepareImportImages(items, load) {
    const progress = this.activeImportProgress;
    const images = new Array(items.length);
    let next = 0;
    let completed = 0;
    let failure;
    const worker = async () => {
      while (!failure && !progress?.cancelled && next < items.length) {
        const index = next++;
        try {
          images[index] = await this.withImportTimeout(load(items[index]), 'Timed out loading an image. Try opening it again.');
          completed++;
          if (this.activeImportProgress === progress) {
            this.updateImportProgress(`Loading images · ${completed} of ${items.length}`, completed, items.length);
          }
          await this.yieldImport();
        } catch (error) {
          failure = error;
        }
      }
    };
    // Limit concurrent full-resolution decodes without serializing the whole batch.
    await Promise.all(Array.from({ length: Math.min(3, items.length) }, worker));
    if (failure) throw failure;
    if (progress?.cancelled) throw new Error('Restoration was cancelled.');
    return images;
  }

  readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const type = this.imageFileType(file);
      if (!type) {
        reject(new Error('Unsupported image file.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file.type === type ? file : new Blob([file], { type }));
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
    return this.resize?.active || ['settings-dropdown', 'export-modal', 'shortcuts-modal', 'project-confirm-modal', 'remove-confirm-modal', 'reset-grid-modal', 'mode-switch-modal', 'home-confirm-modal', 'recovery-confirm-modal']
      .some(id => document.getElementById(id)?.getAttribute('aria-hidden') === 'false') ||
      (this.isCompactViewport() && document.getElementById('arrangement-panel')?.getAttribute('aria-hidden') === 'false');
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

    this.importFiles(event.dataTransfer.files);
  }

  queueEditorImages(images) {
    if (this.pendingDroppedFiles || this.isAddingDroppedFiles || this.hasOpenEditorModal()) {
      this.showToast('Finish the open dialog before adding images.', 'warning');
      return;
    }
    const count = images.length;
    const canAdd = this.collage.images.length + count <= 20;
    this.closeView();
    this.pendingDroppedFiles = images;
    this.dropPreviousFocus = document.activeElement;
    document.getElementById('drop-confirm-title').textContent = `Open ${count} image${count === 1 ? '' : 's'}`;
    document.getElementById('drop-add-detail').textContent = !canAdd
      ? `Would exceed the 20-image limit (${this.collage.images.length} current + ${count} selected). Create a new collage instead.`
      : ['custom', 'mesh'].includes(this.collage.layout?.id)
        ? 'Keep your images and edits. Empty sections are filled first.'
        : 'Keep your images and edits. The layout adjusts to fit without empty slots.';
    document.getElementById('drop-confirm').disabled = !canAdd;
    const kaleidoscope = this.collage.mode === 'kaleidoscope';
    document.getElementById('drop-confirm').hidden = kaleidoscope;
    document.getElementById('drop-new').querySelector('strong').textContent = 'Create new Collage';
    document.getElementById('drop-new').querySelector('small').textContent =
      `Start fresh with ${count} selected image${count === 1 ? '' : 's'} and default canvas settings.`;
    document.getElementById('drop-kaleidoscope-impact').textContent = kaleidoscope ? 'Keeps pattern' : 'Replaces current';
    document.getElementById('drop-kaleidoscope').querySelector('strong').textContent =
      kaleidoscope ? 'Replace current Kaleidoscope source' : 'Create new Kaleidoscope';
    document.getElementById('drop-kaleidoscope').title = kaleidoscope
      ? 'Replace the Kaleidoscope source with the first selected image'
      : 'Create a single-image Kaleidoscope from the first selected image';
    document.getElementById('drop-kaleidoscope-detail').textContent = kaleidoscope
      ? `${count > 1 ? 'Use only the first selected image; ignore the rest. ' : ''}Keeps the current pattern and settings. Undo restores the previous source.`
      : `${count > 1 ? 'Use only the first selected image; ignore the rest.' : 'Use this image as the source.'}`;
    document.getElementById('drop-confirm-description').textContent = 'Choose how to use your selection.';
    document.getElementById('drop-confirm-note').textContent = kaleidoscope
      ? 'Creating a new collage replaces this Kaleidoscope. Replacing its source keeps the pattern and can be undone.'
      : 'Creating a new collage or Kaleidoscope replaces your current work and local recovery copy. Download a project first if you want to keep it.';
    document.getElementById('drop-confirm-modal').setAttribute('aria-hidden', 'false');
    document.getElementById('drop-confirm-title').focus();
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

  async confirmDroppedImages(action = 'add') {
    if (!this.pendingDroppedFiles || this.isAddingDroppedFiles) return;
    const files = this.pendingDroppedFiles;
    if (action === true) action = this.collage.mode === 'kaleidoscope' ? 'replace-source' : 'collage';
    const kaleidoscope = action === 'kaleidoscope' || action === 'replace-source';
    const createNew = action === 'collage' || action === 'kaleidoscope';
    if (action === 'add' && this.collage.mode === 'kaleidoscope') return;
    if (action === 'add' && this.collage.images.length + files.length > 20) {
      this.showToast('Adding these images would exceed 20. Create a new collage or select fewer images.', 'warning');
      return;
    }
    this.isAddingDroppedFiles = true;
    const modal = document.getElementById('drop-confirm-modal');
    const cancel = document.getElementById('drop-cancel');
    const confirm = document.getElementById('drop-confirm');
    const create = document.getElementById('drop-new');
    modal.setAttribute('aria-busy', 'true');
    cancel.disabled = true;
    confirm.disabled = true;
    create.disabled = true;
    document.getElementById('drop-kaleidoscope').disabled = true;
    document.getElementById('drop-confirm-description').textContent = action === 'replace-source'
      ? 'Replacing the source image…' : kaleidoscope ? 'Creating your Kaleidoscope…'
        : createNew ? 'Creating your new collage…' : 'Adding images to your collage…';
    document.getElementById('drop-confirm-note').textContent = 'Please wait while the images are loaded.';

    try {
      await this.importImages(files, {
        createNew, mode: createNew ? (kaleidoscope ? 'kaleidoscope' : 'collage') : undefined,
        replaceSource: action === 'replace-source',
      });
    } finally {
      this.isAddingDroppedFiles = false;
      cancel.disabled = false;
      confirm.disabled = false;
      create.disabled = false;
      document.getElementById('drop-kaleidoscope').disabled = false;
      modal.removeAttribute('aria-busy');
      this.closeDropConfirmation();
    }
  }

  updateCollageStatus() {
    if (!this.collage) return;
    const { width, height } = this.collage.canvasElement;
    const megapixels = width * height / 1000000;
    const count = this.collage.images.length;
    document.getElementById('status-dimensions').textContent = `${width} × ${height} px`;
    document.getElementById('status-resolution').textContent = megapixels < 0.01 ? '<0.01 MP' : `${megapixels.toFixed(2)} MP`;
    document.getElementById('status-images').textContent = this.collage.mode === 'kaleidoscope'
      ? '1 source' : `${count} image${count === 1 ? '' : 's'}`;
  }

  /**
   * Navigate to landing view
   */
  goToLanding() {
    if (!this.commitActiveEdit()) return;
    this.liveCamera.stop({ returnToLanding: false });
    if (this.immersive) this.exitImmersive();
    this.closeAllMenus({ focusCanvas: false });
    this.recoveryEpoch++;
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
      this.collage.mode = 'collage';
      this.collage.kaleidoscope = null;
      this.collage.projectVersion++;
      this.historyVersion++;
      this.collage.colorScope = { ...defaultColorScope(), allImages: true };
      this.collage.filterAll = true;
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
      this.syncModeControls();
    }
    this.recoveryDocumentActive = false;
    this.dismissSourceFramingHint();
    document.getElementById('editor-main')?.classList.remove('drag-active');
    document.body.setAttribute('data-view', 'landing');
    document.getElementById('landing').setAttribute('aria-hidden', 'false');
    document.getElementById('editor').setAttribute('aria-hidden', 'true');
    this.currentView = 'landing';
    
    console.log('← Landing view');
  }

  requestHome() {
    this.closeView();
    if (!this.collage?.images.length) {
      this.goToLanding();
      return;
    }
    this.homeFocus = document.activeElement;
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
    this.sliders?.finish();
    if (this.resize?.finish(true, false) === false) return false;
    this.transform?.finish(true, false);
    this.closeSettingsPane();
    this.hideAdjustmentPanel();
    return true;
  }

  toggleImmersive() {
    if (this.immersive) {
      this.exitImmersive();
      return;
    }
    if (this.currentView !== 'editor' || !this.collage?.viewport ||
        this.projectDialogOpen || this.homeConfirmationOpen || this.recoveryAction ||
        this.resetGridOpen || this.modeSwitchOpen || this.pendingRemovalIndex !== null || this.pendingDroppedFiles ||
        document.getElementById('shortcuts-modal')?.getAttribute('aria-hidden') === 'false' ||
        this.isProcessingImages || this.isOpeningProject || this.isAddingDroppedFiles) return;
    if (!this.commitActiveEdit()) return;
    this.closeSidePanes();
    this.dismissSourceFramingHint();
    this.collage.hideFloatingMenu();
    this.collage.separatorEditor?.hide();
    this.imageSwap?.cancelDrag();
    this.immersive = true;
    document.getElementById('editor').classList.add('immersive');
    this.syncImmersiveControl();
    this.collage.viewport.setImmersive(true);
    if (!this.immersiveTipShown) {
      this.immersiveTipShown = true;
      this.showToast('Switch to view mode to pan and zoom. Use the fullscreen control to exit.', 'info', 6000);
    }

    const root = document.documentElement;
    if (document.fullscreenElement || !root.requestFullscreen) return;
    this.immersiveFullscreenRequested = true;
    try {
      Promise.resolve(root.requestFullscreen()).then(() => {
        if (!this.immersive && document.fullscreenElement === root) {
          this.immersiveFullscreenRequested = false;
          this.immersiveFullscreen = false;
          this.exitOwnedFullscreen();
          return;
        }
        if (this.immersive && document.fullscreenElement === root) this.immersiveFullscreen = true;
      }).catch(error => {
        this.immersiveFullscreenRequested = false;
        this.immersiveFullscreen = false;
        console.warn('Browser fullscreen is unavailable:', error);
        if (this.immersive) this.showToast('Immersive view is on, but browser fullscreen is unavailable.', 'info');
      });
    } catch (error) {
      this.immersiveFullscreenRequested = false;
      console.warn('Browser fullscreen is unavailable:', error);
      this.showToast('Immersive view is on, but browser fullscreen is unavailable.', 'info');
    }
  }

  exitImmersive() {
    if (!this.immersive) return;
    const exitFullscreen = this.immersiveFullscreen && document.fullscreenElement === document.documentElement;
    this.immersive = false;
    this.immersiveFullscreen = false;
    this.immersiveFullscreenRequested = false;
    document.getElementById('editor').classList.remove('immersive');
    this.syncImmersiveControl();
    this.collage?.viewport?.setImmersive(false);
    if (exitFullscreen) this.exitOwnedFullscreen();
  }

  exitOwnedFullscreen() {
    document.exitFullscreen().catch(error => {
      console.warn('Could not exit browser fullscreen:', error);
      this.showToast('Immersive view closed, but browser fullscreen is still on.', 'warning');
    });
  }

  syncImmersiveControl() {
    const button = document.getElementById('immersive-toggle');
    const label = this.immersive ? 'Exit immersive mode' : 'Enter immersive mode';
    button.setAttribute('aria-pressed', String(!!this.immersive));
    button.setAttribute('aria-label', label);
    button.title = `${label} (I)`;
  }

  syncCanvasViewMode() {
    const panning = !!this.collage?.viewport?.panMode;
    const button = document.getElementById('canvas-mode-toggle');
    button.setAttribute('aria-checked', String(panning));
    button.title = panning ? 'View mode · Switch to edit mode (V)' : 'Edit mode · Switch to view mode (V)';
    const editor = document.getElementById('editor');
    if (panning) editor.classList.add('canvas-view-mode');
    else editor.classList.remove('canvas-view-mode');
  }

  /**
   * Toggle settings pane
   */
  /** Open a canvas tool from the dock, switch to it, or close it when it is already open. */
  toggleSettings(name = this.canvasTab || 'size') {
    this.transform?.finish(true, false);
    const tray = document.getElementById('settings-dropdown');
    const open = tray.getAttribute('aria-hidden') === 'false';
    if (open && name === (this.canvasTab || 'size')) {
      this.closeSettingsPane();
      this.collage?.canvasElement.focus();
      return;
    }
    if (!open) {
      this.collage?.hideFloatingMenu();
      this.closeSidePanes();
      this.syncSettingsControls();
      tray.setAttribute('aria-hidden', 'false');
      this.resize?.start();
    }
    this.selectCanvasTab(name);
    if (!open && this.isCompactViewport()) document.getElementById('settings-dismiss').focus({ preventScroll: true });
  }

  selectCanvasTab(name) {
    this.sliders?.finish();
    this.resize?.onEditFinish?.();
    this.canvasTab = name;
    if (name === 'spacing') this.updateColorSwatches();
    this.syncCanvasPresentation();
    this.syncSidePaneLayout();
  }

  selectSpacingTab(name, focus = false) {
    this.sliders?.finish();
    this.spacingTab = name;
    document.querySelectorAll('[data-spacing-tab]').forEach(tab => {
      const selected = tab.dataset.spacingTab === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(`spacing-${tab.dataset.spacingTab}`).hidden = !selected;
      if (focus && selected) tab.focus();
    });
    this.syncSidePaneLayout();
  }

  syncCanvasPresentation() {
    const name = this.canvasTab || 'size';
    document.querySelectorAll('[data-canvas-pane]').forEach(pane => {
      pane.hidden = pane.dataset.canvasPane !== name;
    });
    if (this.resize?.active) this.resize.frame.setAttribute('aria-hidden', String(name !== 'size'));
  }

  syncSidePaneLayout() {
    const editor = document.getElementById('editor');
    const tray = ['settings-dropdown', 'adjustment-panel', 'arrangement-panel', 'compose-panel']
      .map(id => document.getElementById(id)).find(element => element?.getAttribute('aria-hidden') === 'false');
    if (tray) {
      editor.style.setProperty('--tray-height', `${tray.getBoundingClientRect().height}px`);
      editor.classList.add('editor-pane-active');
    } else {
      editor.style.removeProperty('--tray-height');
      editor.classList.remove('editor-pane-active');
    }
    // On phones the dock collapses into the open tool's icon, which leads back to the full dock.
    const tool = tray?.id === 'compose-panel' ? '#dock-compose'
      : tray?.id === 'arrangement-panel' ? '#dock-layout'
      : tray?.id === 'settings-dropdown' ? `[data-canvas-tab="${this.canvasTab || 'size'}"]` : null;
    const icon = tool && document.querySelector(`${tool} svg`);
    const trayIcon = tool && document.querySelector(`#${tray.id} .tray-tool-icon`);
    if (icon && trayIcon) trayIcon.innerHTML = icon.innerHTML;
    document.querySelectorAll('[data-canvas-tab]').forEach(button => button.setAttribute('aria-expanded',
      String(tray?.id === 'settings-dropdown' && button.dataset.canvasTab === (this.canvasTab || 'size'))));
    document.getElementById('dock-layout')?.setAttribute('aria-expanded', String(tray?.id === 'arrangement-panel'));
    document.getElementById('dock-compose')?.setAttribute('aria-expanded', String(tray?.id === 'compose-panel'));
    this.collage?.viewport?.refresh();
    this.resize?.active && this.resize.positionFrame();
    this.transform?.active && this.transform.positionFrame();
  }

  updateMobileDialogSemantics() {
    for (const selector of ['#settings-dropdown .settings-panel', '#adjustment-panel', '#arrangement-panel', '#export-modal']) {
      const dialog = document.querySelector(selector);
      dialog?.removeAttribute('aria-modal');
    }
    this.syncCanvasPresentation();
    this.syncSidePaneLayout();
  }

  closeSettingsPane({ syncLayout = true } = {}) {
    this.resize?.finish(true, false);
    document.getElementById('settings-dropdown')?.setAttribute('aria-hidden', 'true');
    if (syncLayout) this.syncSidePaneLayout();
  }

  closeSidePanes() {
    this.closeAddMenu(false);
    this.closeView(false);
    this.closeSettingsPane({ syncLayout: false });
    this.closeSavePane(false, { syncLayout: false });
    this.hideAdjustmentPanel({ syncLayout: false });
    this.closeArrangementPane(false, { syncLayout: false });
    this.closeComposePane(false, { syncLayout: false });
    this.syncSidePaneLayout();
  }

  trapDialogFocus(event, selector) {
    const panel = document.querySelector(selector);
    const controls = [...panel.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), summary')]
      .filter(control => control.getClientRects().length);
    if (!controls.length) {
      event.preventDefault();
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (!controls.includes(document.activeElement)) {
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
   * Close all menus and panels
   */
  closeAllMenus({ focusCanvas = true } = {}) {
    this.closeAddMenu(false);
    this.sliders?.finish();
    this.closeView(false);
    const settingsOpen = document.getElementById('settings-dropdown')?.getAttribute('aria-hidden') === 'false';
    const imageControlsOpen = document.getElementById('floating-menu')?.getAttribute('aria-hidden') === 'false';
    const adjustmentOpen = document.getElementById('adjustment-panel')?.getAttribute('aria-hidden') === 'false';
    const exportOpen = document.getElementById('export-modal')?.getAttribute('aria-hidden') === 'false';
    const arrangementOpen = document.getElementById('arrangement-panel')?.getAttribute('aria-hidden') === 'false';
    const composeOpen = document.getElementById('compose-panel')?.getAttribute('aria-hidden') === 'false';
    if (this.pendingDroppedFiles && !this.isAddingDroppedFiles) this.closeDropConfirmation({ restoreFocus: false });
    if (this.projectDialogOpen && !this.isOpeningProject) this.closeProjectConfirmation({ restoreFocus: false });
    if (this.resetGridOpen) this.closeResetGrid({ focusCanvas: false });
    if (this.modeSwitchOpen) this.closeModeSwitch(false);
    this.transform?.finish(false, focusCanvas);
    this.resize?.finish(false, focusCanvas);
    this.closeSettingsPane();
    this.hideAdjustmentPanel();
    this.collage?.hideFloatingMenu();
    document.getElementById('floating-menu')?.setAttribute('aria-hidden', 'true');
    document.getElementById('shortcuts-modal')?.setAttribute('aria-hidden', 'true');
    this.closeSavePane(false);
    this.closeArrangementPane(false);
    this.closeComposePane(false);
    if (settingsOpen && focusCanvas) this.collage?.canvasElement.focus();
    else if ((imageControlsOpen || adjustmentOpen || exportOpen || arrangementOpen || composeOpen) && focusCanvas) this.collage?.canvasElement.focus();
  }

  closeSavePane(focusCanvas = true, { syncLayout = true } = {}) {
    document.getElementById('export-modal')?.setAttribute('aria-hidden', 'true');
    if (syncLayout) this.syncSidePaneLayout();
    if (focusCanvas) this.collage?.canvasElement.focus();
  }

  updateSaveFilename(format, refreshDefault = false) {
    const input = document.getElementById('export-filename');
    const automatic = !input.value || input.value === this.suggestedSaveFilename;
    let base = input.value.replace(/\.(kollageen|png|jpe?g)$/i, '');
    if (!input.value || (automatic && refreshDefault)) {
      const now = new Date();
      const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(value => String(value).padStart(2, '0')).join('-');
      const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(value => String(value).padStart(2, '0')).join('-');
      base = `kollageen-collage_${date}_${time}-${String(now.getMilliseconds()).padStart(3, '0')}`;
    }
    input.value = `${base}.${SAVE_EXTENSIONS[format]}`;
    if (automatic) this.suggestedSaveFilename = input.value;
  }

  getDownloadFilename(format) {
    const input = document.getElementById('export-filename');
    const filename = input.value;
    if (!filename.trim() || filename !== filename.trim() ||
        /[\\/:*?"<>|\u0000-\u001f]/.test(filename) ||
        !filename.toLowerCase().endsWith(`.${SAVE_EXTENSIONS[format]}`)) {
      this.showToast(`Enter a filename ending in .${SAVE_EXTENSIONS[format]} without leading/trailing spaces or any of these characters: \\ / : * ? " < > |`, 'error', 6000);
      input.focus();
      return null;
    }
    return filename;
  }

  async downloadSave() {
    if (!this.collage || this.isDownloading) return;
    const format = this.saveFormat;
    const filename = this.getDownloadFilename(format);
    if (!filename) return;
    if (format === 'project') {
      if (this.saveProject(filename)) this.closeSavePane();
      return;
    }
    const isJpeg = format === 'jpeg';
    const button = document.getElementById('export-download');
    const copyButton = document.getElementById('export-copy');
    this.isDownloading = button.disabled = copyButton.disabled = true;
    try {
      await this.collage.exportAsImage(
        filename,
        isJpeg ? 'image/jpeg' : 'image/png',
        1,
        this.collage.settings.borderColor,
        saveImageDimensions(this.collage.canvasElement.width, this.collage.canvasElement.height, this.saveResolution),
      );
      this.closeSavePane();
      this.showToast('Image download started', 'success');
    } catch (error) {
      console.error('Could not export collage:', error);
      this.showToast('Could not export the collage.', 'error');
    } finally {
      this.isDownloading = button.disabled = copyButton.disabled = false;
    }
  }

  async copySave() {
    if (!this.collage || this.isDownloading || this.saveFormat === 'project') return;
    if (typeof navigator.clipboard?.write !== 'function' || typeof ClipboardItem === 'undefined') {
      this.showToast('Image clipboard access is unavailable here. Use Download instead.', 'warning', 6000);
      return;
    }
    const isJpeg = this.saveFormat === 'jpeg';
    const copyButton = document.getElementById('export-copy');
    const downloadButton = document.getElementById('export-download');
    this.isDownloading = copyButton.disabled = downloadButton.disabled = true;
    try {
      const dimensions = saveImageDimensions(
        this.collage.canvasElement.width,
        this.collage.canvasElement.height,
        this.saveResolution,
      );
      const blob = this.collage.createExportBlob(
        'image/png',
        1,
        isJpeg ? this.collage.settings.borderColor : null,
        dimensions,
      );
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      this.closeSavePane();
      this.showToast('Image copied to clipboard', 'success');
    } catch (error) {
      console.error('Could not copy collage:', error);
      this.showToast('Could not copy the image. Check clipboard permission or use Download instead.', 'error', 6000);
    } finally {
      this.isDownloading = copyButton.disabled = downloadButton.disabled = false;
    }
  }

  /**
   * Show export dialog
   */
  showSavePane(format = 'jpeg') {
    this.transform?.finish(true, false);
    if (this.resize?.finish(true, false) === false) return;
    this.closeSidePanes();
    this.collage?.hideFloatingMenu();
    this.saveFormat = format;
    this.updateSaveFilename(format, true);
    const modal = document.getElementById('export-modal');
    modal?.setAttribute('aria-hidden', 'false');
    this.syncSidePaneLayout();
    this.updateSavePreview();
    document.getElementById('export-close')?.focus();
  }

  updateSavePreview() {
    const format = this.saveFormat;
    const image = format !== 'project';
    const jpeg = format === 'jpeg';
    document.querySelectorAll('[data-save-format]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.saveFormat === format));
    });
    document.getElementById('save-format-hint').textContent = !image
      ? 'Keep your images, layout and edits to reopen later.'
      : jpeg ? 'Flattened image using your border and gap color (white when transparent); edits cannot be restored.'
        : 'Flattened image with transparency; edits cannot be restored.';
    const button = document.getElementById('export-download');
    button.textContent = image ? `Download ${jpeg ? 'JPG' : 'PNG'}` : 'Download project';
    button.disabled = !!this.isDownloading;
    const copyButton = document.getElementById('export-copy');
    copyButton.hidden = !image;
    copyButton.disabled = !!this.isDownloading;
    const { width, height } = this.collage.canvasElement;
    const dimensions = saveImageDimensions(width, height, this.saveResolution);
    document.getElementById('save-resolution-row').hidden = !image;
    document.getElementById('save-dimensions').textContent = `${dimensions.width} × ${dimensions.height} px`;
    const preview = document.getElementById('save-preview');
    const scale = Math.min(1, 1200 / width, 1200 / height);
    preview.width = Math.max(1, Math.round(width * scale));
    preview.height = Math.max(1, Math.round(height * scale));
    try {
      this.collage.renderExportPreview(preview, jpeg ? this.collage.settings.borderColor : null);
    } catch (error) {
      console.error('Could not prepare image preview:', error);
      button.disabled = true;
      copyButton.disabled = true;
      this.showToast('Could not prepare the image preview. Try another format or a smaller canvas.', 'error', 6000);
    }
  }

  /**
   * Handle keyboard shortcuts
   */
  handleKeyboardShortcuts(e) {
    if (this.transform?.direct && (e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
      this.transform.finishDirect(true);
    }
    if (this.currentView !== 'editor' || !this.collage || e.defaultPrevented || e.isComposing || e.repeat || e.altKey ||
        this.pendingDroppedFiles || this.pendingRemovalIndex !== null || this.hasOpenEditorModal() ||
        /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey && ['i', 'v'].includes(e.key.toLowerCase())) {
      if (e.key.toLowerCase() === 'i') this.toggleImmersive();
      else document.getElementById('canvas-mode-toggle')?.click();
      e.preventDefault();
      return;
    }
    if (this.transform?.active || this.imageSwap?.drag || this.collage.separatorEditor?.drag ||
        document.getElementById('adjustment-panel')?.getAttribute('aria-hidden') === 'false') return;
    if (this.collage.viewport?.panMode && !e.ctrlKey && !e.metaKey && ['c', 'delete'].includes(e.key.toLowerCase())) return;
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
          this.showSavePane('jpeg');
          e.preventDefault();
          break;
        case 'o':
          this.openFiles();
          e.preventDefault();
          break;
      }
      return;
    }

    if (!e.ctrlKey && !e.metaKey && e.key === '?') {
      this.showShortcutsModal();
      e.preventDefault();
    } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'g') {
      this.setShowGrid(!this.showGrid);
      e.preventDefault();
    } else if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'c' &&
        this.collage.selectedImageIndex !== null) {
      this.startCrop(this.collage.selectedImageIndex);
      e.preventDefault();
    }

    if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.key.toLowerCase() === 'r' && this.collage.mode === 'kaleidoscope') {
      this.applyRandomArrangement();
      e.preventDefault();
    }

    if (e.key === 'Delete' && !e.ctrlKey && !e.metaKey && !e.shiftKey && this.collage.mode !== 'kaleidoscope') {
      if (this.collage && this.collage.selectedImageIndex !== null) {
        this.requestRemoveImage(this.collage.selectedImageIndex);
      }
      e.preventDefault();
    }
  }

  requestRemoveImage(imageIndex) {
    if (!this.collage.canRemoveImage(imageIndex)) {
      this.closeView();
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
   * Show the quick guide and shortcut reference without interrupting active edits.
   */
  showShortcutsModal() {
    const modal = document.getElementById('shortcuts-modal');
    if (!modal || modal.getAttribute('aria-hidden') === 'false') return;
    this.closeView();
    this.shortcutsFocus = document.activeElement;
    const pattern = this.collage?.mode === 'kaleidoscope';
    document.getElementById('help-mode').textContent = pattern ? 'Kaleidoscope' : 'Collage';
    document.getElementById('help-collage-guide').hidden = pattern;
    document.getElementById('help-pattern-guide').hidden = !pattern;
    const selected = this.collage?.images[this.collage.selectedImageIndex];
    for (const id of ['help-crop', 'help-adjust']) document.getElementById(id).disabled = !selected;
    for (const id of ['help-source', 'help-color']) document.getElementById(id).disabled = !this.collage?.images.length;
    this.selectHelpTab('guide');
    modal.setAttribute('aria-hidden', 'false');
    document.getElementById('shortcuts-close')?.focus();
  }

  closeShortcutsModal(restoreFocus = true) {
    document.getElementById('shortcuts-modal')?.setAttribute('aria-hidden', 'true');
    if (restoreFocus) this.shortcutsFocus?.focus();
    this.shortcutsFocus = null;
  }

  selectHelpTab(name) {
    for (const tab of ['guide', 'reference']) {
      const selected = tab === name;
      const button = document.getElementById(`help-tab-${tab}`);
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      document.getElementById(`help-${tab}`).hidden = !selected;
    }
    document.querySelector('#shortcuts-modal .help-body').scrollTop = 0;
  }

  navigateHelp(action) {
    const actions = ['add', 'layout', 'size', 'spacing', 'shape', 'crop', 'adjust', 'source', 'color', 'save-image', 'save-project', 'view'];
    if (!actions.includes(action)) {
      console.warn('Unknown help destination:', action);
      this.showToast('That help destination is unavailable.', 'warning');
      return;
    }
    const selected = this.collage?.selectedImageIndex;
    if (['crop', 'adjust'].includes(action) && !this.collage?.images[selected]) {
      this.showToast('Select a photo to open its editing tools.', 'info');
      return;
    }
    if (['source', 'color'].includes(action) && !this.collage?.images.length) {
      this.showToast('Open a source photo first.', 'info');
      return;
    }
    if (action !== 'view' && !this.commitActiveEdit()) return;
    this.closeShortcutsModal(false);
    if (this.currentView !== 'editor' && !['view', 'add'].includes(action)) this.goToEditor('help');
    let target;
    if (action === 'view') {
      this.toggleView(document.getElementById(this.currentView === 'landing' ? 'landing-view-btn' : 'view-btn'));
      target = document.getElementById('view-panel');
    } else if (action === 'add') {
      this.openFiles();
      target = document.getElementById('dock-compose');
    } else if (['size', 'spacing', 'shape'].includes(action)) {
      this.toggleSettings(action);
      if (action === 'spacing') this.selectSpacingTab('measures');
      target = document.getElementById({ size: 'canvas-preset', spacing: 'border-width', shape: 'outer-roundness' }[action]);
      target.focus({ preventScroll: true });
    } else if (action === 'color') {
      this.showComposePane('color');
      target = document.getElementById('compose-panel');
    } else if (['layout', 'source'].includes(action)) {
      this.showArrangementPane();
      if (this.collage.mode === 'kaleidoscope') {
        this.patternControls.selectTab(action === 'layout' ? 'symmetry' : action, true);
      }
      target = document.getElementById('arrangement-panel');
    } else if (action === 'crop') {
      this.startCrop(selected);
      target = document.getElementById('crop-panel');
      document.getElementById('crop-done').focus({ preventScroll: true });
    } else if (action === 'adjust') {
      this.showAdjustmentPanel(selected);
      target = document.getElementById('adjustment-panel');
    } else {
      this.showSavePane(action === 'save-project' ? 'project' : 'jpeg');
      target = document.getElementById('export-modal');
    }
    this.highlightHelpTarget(target);
  }

  highlightHelpTarget(target) {
    clearTimeout(this.helpHighlightTimer);
    this.helpHighlightTarget?.classList.remove('help-target');
    this.helpHighlightTarget = target;
    if (!target) return;
    target.classList.add('help-target');
    this.helpHighlightTimer = setTimeout(() => {
      target.classList.remove('help-target');
      if (this.helpHighlightTarget === target) this.helpHighlightTarget = null;
    }, 1400);
  }

  /**
   * Show toast notification
   */
  showToast(message, type = 'info', duration = type === 'warning' || type === 'error' ? 6000 : 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = {
      success: '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16 9"/>',
      warning: '<path d="M10.3 4.7 2.9 17.5A1.7 1.7 0 0 0 4.4 20h15.2a1.7 1.7 0 0 0 1.5-2.5L13.7 4.7a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 3h.01"/>',
      error: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>'
    };

    toast.innerHTML = `
      <span class="toast-icon" aria-hidden="true"><svg viewBox="0 0 24 24">${icons[type] || icons.info}</svg></span>
      <span>${message}</span>
    `;
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'toast-close';
    close.setAttribute('aria-label', 'Dismiss notification');
    close.title = 'Dismiss notification';
    close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
    toast.appendChild(close);

    const entry = { toast, remaining: duration, timer: null, hovered: false, focused: false, visible: false };
    const pause = () => {
      if (entry.timer === null) return;
      clearTimeout(entry.timer);
      entry.timer = null;
      entry.remaining = Math.max(0, entry.remaining - (Date.now() - entry.started));
    };
    const resume = () => {
      if (!entry.visible || entry.timer !== null || entry.hovered || entry.focused) return;
      entry.started = Date.now();
      entry.timer = setTimeout(() => this.dismissToast(toast), entry.remaining);
    };
    entry.resume = resume;
    entry.pause = pause;
    close.addEventListener('click', () => this.dismissToast(toast));
    toast.addEventListener('mouseenter', () => { entry.hovered = true; pause(); });
    toast.addEventListener('mouseleave', () => { entry.hovered = false; resume(); });
    toast.addEventListener('focusin', () => { entry.focused = true; pause(); });
    toast.addEventListener('focusout', event => {
      if (toast.contains(event.relatedTarget)) return;
      entry.focused = false;
      resume();
    });
    this.toasts.push(entry);
    this.showQueuedToasts(container);
    return toast;
  }

  showQueuedToasts(container) {
    if (!container) return;
    if (this.toasts.some(entry => entry.visible)) return;
    const entry = this.toasts[0];
    if (!entry) return;
    entry.visible = true;
    container.appendChild(entry.toast);
    entry.resume();
  }

  dismissToast(toast) {
    const index = this.toasts.findIndex(entry => entry.toast === toast);
    if (index < 0) return;
    const [entry] = this.toasts.splice(index, 1);
    entry.pause();
    entry.toast.remove();
    this.showQueuedToasts(document.getElementById('toast-container'));
  }

  showSourceFramingHint() {
    if (this.currentView !== 'editor' || this.collage?.mode !== 'kaleidoscope' || this.collage.viewport?.panMode ||
        !this.collage.images.length || this.sourceFramingHintShown) return;
    try {
      if (localStorage.getItem('kaleidoscope-framing-hint') === 'seen') return;
      localStorage.setItem('kaleidoscope-framing-hint', 'seen');
    } catch (error) {
      this.reportStorageUnavailable(error);
    }
    this.sourceFramingHintShown = true;
    const hint = document.getElementById('source-framing-hint');
    hint.hidden = false;
    clearTimeout(this.sourceFramingHintTimer);
    this.sourceFramingHintTimer = setTimeout(() => this.dismissSourceFramingHint(), 10000);
  }

  dismissSourceFramingHint() {
    clearTimeout(this.sourceFramingHintTimer);
    const hint = document.getElementById('source-framing-hint');
    if (hint) hint.hidden = true;
  }

  getHistorySnapshot() {
    if (!this.collage) return null;
    return this.cloneDocumentSnapshot(this.collage.getCollageData());
  }

  cloneDocumentSnapshot(snapshot) {
    const sources = snapshot.images.map(image => image.src);
    const copy = JSON.parse(JSON.stringify({
      ...snapshot, images: snapshot.images.map(({ src, ...image }) => image),
    }));
    copy.images.forEach((image, index) => { image.src = sources[index]; });
    return copy;
  }

  getCommittedDocumentSnapshot() {
    const preview = this.transform?.active || this.resize?.drag ||
      this.collage?.separatorEditor?.drag || this.imageSwap?.drag?.active;
    const committed = preview ? this.historyBaseline : this.historyTransaction?.before;
    return committed
      ? this.cloneDocumentSnapshot(committed)
      : this.getHistorySnapshot();
  }

  beginHistoryTransaction(owner) {
    if (!this.collage || this.restoringHistory || this.historyTransaction?.owner === owner) return;
    if (this.historyTransaction) this.commitHistoryTransaction(this.historyTransaction.owner);
    this.historyTransaction = { owner, before: this.getHistorySnapshot() };
  }

  commitHistoryTransaction(owner) {
    if (this.historyTransaction?.owner !== owner) return;
    const { before } = this.historyTransaction;
    this.historyTransaction = null;
    this.recordHistoryChange(before);
  }

  cancelHistoryTransaction(owner) {
    if (this.historyTransaction?.owner !== owner) return;
    const { before } = this.historyTransaction;
    this.historyTransaction = null;
    this.restoringHistory = true;
    try {
      Object.assign(this.collage.settings, before.settings);
      this.collage.kaleidoscope = before.kaleidoscope ? { ...before.kaleidoscope } : null;
      this.collage.colorScope = before.colorScope
        ? { allImages: before.colorScope.allImages, values: { ...before.colorScope.values } }
        : defaultColorScope();
      before.images.forEach((image, index) => {
        Object.assign(this.collage.images[index], image, { flip: { ...image.flip } });
      });
      this.collage.render();
      this.syncSettingsControls();
      const selected = this.collage.images[this.collage.selectedImageIndex];
      if (selected) {
        this.transform.syncControls(selected);
        for (const property of IMAGE_COLOR_PROPERTIES) {
          SliderControls.setValue(`adj-${property}`, selected[property]);
        }
      }
      this.syncColorScopeControls();
      this.patternControls?.sync();
    } catch (error) {
      console.error('Could not cancel the slider edit:', error);
      this.showToast('Could not restore the previous slider values.', 'error');
    } finally {
      this.restoringHistory = false;
      this.updateHistoryButtons();
    }
  }

  withHistoryTransaction(owner, edit) {
    this.sliders?.finish();
    this.beginHistoryTransaction(owner);
    try {
      edit();
    } catch (error) {
      this.cancelHistoryTransaction(owner);
      throw error;
    }
    this.commitHistoryTransaction(owner);
  }

  historyStatesEqual(a, b) {
    if (a.images.length !== b.images.length ||
        a.images.some((image, index) => image.src !== b.images[index].src)) return false;
    const metadata = snapshot => ({
      ...snapshot, images: snapshot.images.map(({ src, ...image }) => image),
    });
    return JSON.stringify(metadata(a)) === JSON.stringify(metadata(b));
  }

  recordHistoryChange(previous = this.historyBaseline) {
    if (this.initializingEditor || this.applyingProject || this.restoringHistory ||
        this.historyTransaction || this.transform?.active || this.resize?.drag ||
        this.collage?.separatorEditor?.drag || this.imageSwap?.drag?.active) return;
    const current = this.getHistorySnapshot();
    if (!current) return;
    if (!previous) {
      this.historyBaseline = current;
      this.updateHistoryButtons();
      this.queueRecovery(current);
      return;
    }
    if (this.historyStatesEqual(previous, current)) {
      this.historyBaseline = current;
      return;
    }
    this.historyUndo.push(previous);
    if (this.historyUndo.length > 50) this.historyUndo.shift();
    this.historyRedo = [];
    this.historyBaseline = current;
    this.updateHistoryButtons();
    this.queueRecovery(current);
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
      this.animateCollage(() => this.applyPreparedProject(prepared));
      this.historyBaseline = this.getHistorySnapshot();
      this.updateCollageStatus();
      this.syncSettingsControls();
      this.syncColorScopeControls();
      this.queueRecovery(this.historyBaseline);
      return true;
    } catch (error) {
      if (historyVersion !== this.historyVersion) return;
      console.error('Could not restore history:', error);
      this.showToast('Could not undo or redo this change.', 'error');
      return false;
    } finally {
      this.restoringHistory = false;
      this.updateHistoryButtons();
    }
  }

  undo() {
    this.transform?.finishDirect?.(true);
    this.sliders?.finish();
    if (this.restoringHistory || !this.historyUndo.length) return;
    const snapshot = this.historyUndo.pop();
    const current = this.getHistorySnapshot();
    if (current) this.historyRedo.push(current);
    const version = this.historyVersion;
    const restored = this.restoreHistorySnapshot(snapshot).then(success => {
      if (success === false && version === this.historyVersion) {
        this.historyUndo.push(snapshot);
        if (current) this.historyRedo.pop();
        this.updateHistoryButtons();
      }
    });
    this.updateHistoryButtons();
    return restored;
  }

  redo() {
    this.transform?.finishDirect?.(true);
    this.sliders?.finish();
    if (this.restoringHistory || !this.historyRedo.length) return;
    const snapshot = this.historyRedo.pop();
    const current = this.getHistorySnapshot();
    if (current) this.historyUndo.push(current);
    const version = this.historyVersion;
    const restored = this.restoreHistorySnapshot(snapshot).then(success => {
      if (success === false && version === this.historyVersion) {
        this.historyRedo.push(snapshot);
        if (current) this.historyUndo.pop();
        this.updateHistoryButtons();
      }
    });
    this.updateHistoryButtons();
    return restored;
  }

  setupCanvasUndoGesture(canvas) {
    let tap = null;
    const canUndoGesture = () => this.currentView === 'editor' && !this.restoringHistory && !this.hasActiveEdit() &&
      !this.hasOpenEditorModal() && !this.pendingDroppedFiles && this.pendingRemovalIndex === null &&
      !this.imageSwap?.drag?.active && !this.collage.separatorEditor?.drag &&
      !this.collage.viewport?.panMode && !this.collage.viewGestureMoved;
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

  beginCanvasAdjustment() {
    if (this.currentView !== 'editor' || this.restoringHistory || this.hasOpenEditorModal() ||
        this.pendingDroppedFiles || this.pendingRemovalIndex !== null || this.isProcessingImages ||
        this.isOpeningProject || this.isAddingDroppedFiles || (this.transform?.active && !this.transform.direct) ||
        (this.collage.mode === 'kaleidoscope' && !this.collage.images.length)) return false;
    this.transform?.finishDirect(false);
    this.sliders?.finish();
    this.patternControls?.finish();
    this.beginHistoryTransaction('canvas-adjustment');
    this.canvasAdjustment = {
      mode: this.collage.mode,
      segments: this.collage.kaleidoscope?.segments,
      border: this.collage.settings.borderWidth,
      gap: this.collage.settings.imageGap,
    };
    this.collage.hideFloatingMenu();
    this.collage.separatorEditor?.hide();
    return true;
  }

  updateCanvasAdjustment(distance) {
    const start = this.canvasAdjustment;
    if (!start) return false;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    try {
      if (start.mode === 'kaleidoscope') {
        const { min, max } = SLIDER_DEFINITIONS['pattern-segments'];
        const segments = clamp(start.segments + Math.trunc(-distance / 24), min, max);
        if (segments !== this.collage.kaleidoscope.segments) this.patternControls.edit({ segments });
      } else {
        const delta = Math.trunc(-distance / 4);
        const borderRange = SLIDER_DEFINITIONS['border-width'];
        const gapRange = SLIDER_DEFINITIONS['image-gap'];
        const border = clamp(start.border + delta, borderRange.min, Math.max(start.border, borderRange.max));
        const gap = this.collage.settings.linkSpacing ? border
          : clamp(start.gap + delta, gapRange.min, Math.max(start.gap, gapRange.max));
        if (border !== this.collage.settings.borderWidth) this.collage.updateSettings('borderWidth', border);
        if (gap !== this.collage.settings.imageGap) this.collage.updateSettings('imageGap', gap);
        this.syncSpacingControls();
      }
      const feedback = document.getElementById('canvas-adjustment-feedback');
      feedback.textContent = start.mode === 'kaleidoscope'
        ? `Segments ${this.collage.kaleidoscope.segments}`
        : `Border ${this.collage.settings.borderWidth}px · Gap ${this.collage.settings.imageGap}px`;
      feedback.hidden = false;
    } catch (error) {
      console.error('Could not adjust the canvas:', error);
      this.cancelHistoryTransaction('canvas-adjustment');
      this.canvasAdjustment = null;
      document.getElementById('canvas-adjustment-feedback').hidden = true;
      this.showToast('Could not adjust the canvas. The previous values were restored.', 'error', 6000);
      return false;
    }
    return true;
  }

  finishCanvasAdjustment(commit) {
    const start = this.canvasAdjustment;
    if (!start) return;
    this.canvasAdjustment = null;
    document.getElementById('canvas-adjustment-feedback').hidden = true;
    if (!commit) {
      this.cancelHistoryTransaction('canvas-adjustment');
      return;
    }
    this.commitHistoryTransaction('canvas-adjustment');
    if (start.mode === 'kaleidoscope') {
      if (this.collage.kaleidoscope.segments !== start.segments) {
        this.showToast(`Segments: ${this.collage.kaleidoscope.segments}`, 'info', 2000);
      }
    } else if (this.collage.settings.borderWidth !== start.border || this.collage.settings.imageGap !== start.gap) {
      this.showToast(`Border: ${this.collage.settings.borderWidth}px · Gap: ${this.collage.settings.imageGap}px`, 'info', 2000);
    }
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
    this.initializingEditor = true;
    this.collage = new CollageCanvas(canvasElement);
    this.collage.showGrid = this.showGrid;
    this.collage.snapToGrid = this.snapToGrid;
    this.glide = new LayoutGlide(this.collage);
    this.collage.animate = change => this.glide.run(change);
    this.collage.onCropRequest = index => this.startCrop(index);
    this.collage.onChange = () => {
      this.updateCollageStatus();
      this.recordHistoryChange();
      this.syncColorScopeControls();
      this.syncModeSwitchControl();
      if (document.getElementById('compose-panel')?.getAttribute('aria-hidden') === 'false') {
        this.syncComposeColors();
        if (this.composeTab === 'layout') this.updateArrangementPane();
      }
      if (document.getElementById('arrangement-panel')?.getAttribute('aria-hidden') === 'false') {
        this.updateArrangementPane();
      }
    };
    this.updateCollageStatus();
    this.imageSwap = new ImageSwapController(this.collage);
    this.transform = new ImageTransformEditor(this.collage, error => {
      console.error('Could not update the crop:', error);
      this.showToast('Could not update the crop. Your previous framing was kept.', 'error', 6000);
    });
    this.transform.prepareSource = () => {
      if (this.currentView !== 'editor' || this.resize?.active || this.restoringHistory ||
          this.recoveryAction || this.homeConfirmationOpen || this.projectDialogOpen || this.resetGridOpen ||
          this.pendingRemovalIndex !== null || this.pendingDroppedFiles || this.isProcessingImages ||
          this.isOpeningProject || this.isAddingDroppedFiles) return false;
      this.sliders?.finish();
      this.patternControls?.finish();
      return true;
    };
    this.transform.onSourcePreview = () => {
      if (document.getElementById('arrangement-panel')?.getAttribute('aria-hidden') === 'false') {
        this.patternControls?.sync();
      }
    };
    this.resize = new CanvasResizeEditor(this.collage, () => {
      this.syncSettingsControls();
      this.syncSidePaneLayout();
      this.recordHistoryChange();
    }, (error) => {
      console.error('Could not resize the canvas:', error);
      this.showToast('This canvas size is not supported by your browser. Try a smaller size.', 'error', 6000);
    });
    this.resize.onStart = () => this.syncSidePaneLayout();
    this.resize.onEditStart = () => this.beginHistoryTransaction('canvas-size');
    this.resize.onEditFinish = () => this.commitHistoryTransaction('canvas-size');
    this.resize.onSizeChange = () => this.syncSettingsControls();
    this.collage.separatorEditor = new SeparatorEditor(this.collage);
    this.collage.viewport = new CanvasViewport(this.collage, {
      crop: () => this.transform,
      resize: () => this.resize,
      swap: () => this.imageSwap,
      adjustment: {
        start: () => this.beginCanvasAdjustment(),
        update: distance => this.updateCanvasAdjustment(distance),
        finish: commit => this.finishCanvasAdjustment(commit),
      },
      change: () => {
        this.collage.updateControlsPosition();
        if (this.transform.active && !this.transform.direct) this.transform.positionFrame();
        if (this.resize.active && !this.resize.drag) this.resize.positionFrame();
        if (this.collage.separatorEditor.selected) this.collage.separatorEditor.position();
      },
    });
    this.setupCanvasUndoGesture(canvasElement);
    canvasElement.addEventListener('click', event => {
      if (!this.hasActiveEdit()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (this.transform.active && this.transform.canvasClickMoved) {
        this.transform.canvasClickMoved = false;
        return;
      }
      if (this.transform.active && this.transform.kaleidoscope) return;
      this.commitActiveEdit();
    }, true);
    canvasElement.addEventListener('click', () => this.closeSidePanes());
    canvasElement.addEventListener('keydown', event => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', ' '].includes(event.key) && !this.transform.active) {
        this.closeSidePanes();
      }
    });
    const addImageInput = document.getElementById('add-image-input');
    canvasElement.addEventListener('emptycellclick', event => {
      this.pendingEmptyCell = event.detail.index;
      this.pendingSplitLayout = null;
      addImageInput.click();
    });
    addImageInput.addEventListener('change', async () => {
      const file = addImageInput.files[0];
      const targetIndex = this.pendingEmptyCell;
      const splitLayout = this.pendingSplitLayout;
      this.pendingEmptyCell = null;
      this.pendingSplitLayout = null;
      addImageInput.value = '';
      if (!file) return;
      if (splitLayout && this.collage.layout !== splitLayout) {
        this.showToast('The arrangement changed. Select the empty section to add your image.', 'warning');
        return;
      }
      if (this.importBlocked()) {
        this.showToast('Finish the current import or confirmation before opening files.', 'warning');
        return;
      }
      await this.importImages([file], { targetIndex });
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
    this.initializingEditor = false;

    console.log('Editor initialized');
  }

  /**
   * Setup editor-specific event listeners
   */
  setupEditorListeners() {
    if (typeof ResizeObserver !== 'undefined') {
      this.canvasPaneObserver = new ResizeObserver(() => this.syncSidePaneLayout());
      this.canvasPaneObserver.observe(document.getElementById('settings-dropdown'));
      this.canvasPaneObserver.observe(document.getElementById('adjustment-panel'));
      this.canvasPaneObserver.observe(document.getElementById('arrangement-panel'));
      this.canvasPaneObserver.observe(document.getElementById('compose-panel'));
    }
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
      this.syncCanvasColor();
    });
    document.getElementById('border-transparent')?.addEventListener('click', () => {
      const color = this.collage.settings.borderColor === 'transparent'
        ? document.getElementById('border-color').value : 'transparent';
      this.collage.updateSettings('borderColor', color);
      this.syncCanvasColor();
    });

    document.getElementById('corner-radius')?.addEventListener('input', (e) => {
      this.collage.updateSettings('cornerRadius', parseInt(e.target.value));
    });

    document.getElementById('outer-roundness')?.addEventListener('input', event => {
      this.collage.updateSettings('outerRoundness', Number(event.target.value));
      this.syncSpacingControls();
    });

    document.getElementById('canvas-preset').addEventListener('change', event => {
      const settings = { canvasSize: event.target.value, canvasOrientation: null };
      if (settings.canvasSize === 'custom') {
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

    document.querySelectorAll('[data-canvas-preset]').forEach(button => button.addEventListener('click', () => {
      const select = document.getElementById('canvas-preset');
      select.value = button.dataset.canvasPreset;
      select.dispatchEvent(new Event('change'));
    }));
    document.querySelectorAll('[data-canvas-tab]').forEach(button =>
      button.addEventListener('click', () => this.toggleSettings(button.dataset.canvasTab)));
    document.getElementById('color-swatches').addEventListener('click', event => {
      const button = event.target.closest('[data-swatch]');
      if (!button) return;
      const input = document.getElementById('border-color');
      input.value = button.dataset.swatch;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    document.getElementById('export-modal').addEventListener('click', event => {
      if (event.target.id === 'export-modal') this.closeSavePane();
    });
    const more = document.getElementById('image-more-btn');
    more.addEventListener('click', () => this.collage.toggleImageMore(more.getAttribute('aria-expanded') !== 'true'));

    document.getElementById('canvas-swap').addEventListener('click', () => {
      const { width, height } = this.collage.canvasElement;
      if (width === height) return;
      const current = this.collage.settings.canvasSize;
      const opposite = orientedCanvasPreset(current, height, width);
      this.applyCanvasSettings(current === 'custom'
        ? { customWidth: height, customHeight: width, canvasOrientation: null }
        : opposite !== current
          ? { canvasSize: opposite, canvasOrientation: null }
          : { canvasOrientation: width > height ? 'portrait' : 'landscape' });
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
          case 'add-section':
            this.addImageSection(imageIndex, btn.dataset.addDirection);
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
    for (const property of IMAGE_COLOR_PROPERTIES) {
      document.getElementById(`adj-${property}`)?.addEventListener('input', event => {
        if (this.collage.images.length) this.collage.updateImage(0, property, Number(event.target.value));
      });
    }
    document.getElementById('color-all-images')?.addEventListener('change', event => {
      this.withHistoryTransaction('color-scope', () => {
        this.collage.setColorScope(event.target.checked, this.collage.selectedImageIndex);
      });
      this.syncColorScopeControls();
    });

    document.getElementById('panel-close')?.addEventListener('click', () => {
      this.hideAdjustmentPanel();
      this.collage.canvasElement.focus();
      // On phones this button steps back to the tools of the same photo.
      if (this.isCompactViewport() && this.collage.selectedImageIndex !== null) {
        this.collage.updateFloatingMenu(this.collage.selectedImageIndex);
      }
    });

    document.getElementById('reset-adjustments')?.addEventListener('click', () => {
      const imageIndex = 0;
      if (!this.collage.images.length) return;
      this.withHistoryTransaction('color-reset', () => {
        const values = {};
        for (const property of IMAGE_COLOR_PROPERTIES) {
          const id = `adj-${property}`;
          const value = SLIDER_DEFINITIONS[id].defaultValue;
          values[property] = value;
          SliderControls.setValue(id, value);
        }
        this.collage.updateImageColors(imageIndex, values);
      });
    });

    document.querySelectorAll('.header-action[data-action]').forEach((item) => {
      item.addEventListener('click', () => {
        this.handleMenuAction(item.dataset.action);
      });
    });

  }

  applyCanvasSettings(settings) {
    this.resize?.onEditFinish?.();
    if (this.resize) this.resize.pendingDimension = null;
    try {
      this.collage.setCanvasSize(settings);
    } catch (error) {
      console.error('Could not resize the canvas:', error);
      this.showToast('This canvas size is not supported by your browser. Try a smaller size.', 'error', 6000);
    }
    this.syncSettingsControls();
    this.resize?.updateRatio();
  }

  syncSettingsControls() {
    if (!this.collage) return;
    const { settings, canvasElement } = this.collage;
    const { width, height } = canvasElement;
    const legacy = document.getElementById('canvas-legacy-preset');
    const preset = orientedCanvasPreset(settings.canvasSize, width, height);
    legacy.hidden = !CANVAS_SIZE_PRESETS[settings.canvasSize]?.legacy;
    legacy.value = legacy.hidden ? '' : preset;
    legacy.textContent = `Current size (${width} × ${height})`;
    document.getElementById('canvas-preset').value = preset;
    document.querySelectorAll('[data-canvas-preset]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.canvasPreset === preset)));
    document.getElementById('canvas-swap').disabled = width === height;
    document.getElementById('resize-width').value = width;
    document.getElementById('resize-height').value = height;
    document.getElementById('resize-error').hidden = true;
    this.syncSpacingControls();
    SliderControls.setValue('corner-radius', settings.cornerRadius);
    SliderControls.setValue('outer-roundness', settings.outerRoundness ?? 0);
    this.syncCanvasColor();
  }

  syncCanvasColor() {
    const color = this.collage.settings.borderColor;
    const transparent = color === 'transparent';
    if (!transparent) document.getElementById('border-color').value = color;
    document.getElementById('border-transparent').setAttribute('aria-pressed', String(transparent));
    document.querySelectorAll('[data-swatch]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.swatch === color.toLowerCase())));
    document.getElementById('canvas-color-value').textContent = transparent ? 'Transparent' : color.toUpperCase();
    document.getElementById('canvas-color-field').style.setProperty('--canvas-color', color);
  }

  /** Offer neutral colors plus colors found in the current photos. */
  updateColorSwatches() {
    const colors = [...new Set(['#ffffff', '#f1ece2', '#17181b', ...collagePalette(this.collage.images)])];
    document.getElementById('color-swatches').innerHTML = colors.map(color =>
      `<button type="button" data-swatch="${color}" style="--swatch:${color}" title="Use ${color}" aria-label="Use color ${color}"></button>`).join('');
    this.syncCanvasColor();
  }

  syncSpacingControls() {
    for (const [id, key] of [['border-width', 'borderWidth'], ['image-gap', 'imageGap']]) {
      SliderControls.setValue(id, this.collage.settings[key]);
    }
    document.getElementById('link-spacing').checked = this.collage.settings.linkSpacing;
    const note = document.getElementById('canvas-border-limit');
    const limited = this.collage.settings.outerRoundness > 0 &&
      this.collage.getOuterBorderWidth() < this.collage.settings.borderWidth;
    note.hidden = !limited;
    if (limited) note.textContent = `Effective border: ${this.collage.getOuterBorderWidth()}px at this size. The requested width is kept for larger sizes.`;
  }

  /**
   * Show adjustment panel for selected image
   */
  showAdjustmentPanel(imageIndex) {
    this.collage.separatorEditor?.hide();
    this.transform.finish(true, false);
    this.closeSidePanes();
    this.collage.selectImage(imageIndex);
    this.collage.hideFloatingMenu();
    const image = this.collage.images[imageIndex];
    this.transform.syncControls(image);
    const panel = document.getElementById('adjustment-panel');
    if (panel) {
      panel.setAttribute('aria-hidden', 'false');
      this.syncAdjustmentReset();
      this.syncSidePaneLayout();
      document.getElementById('crop-zoom').focus({ preventScroll: true });
    }
  }

  syncAdjustmentReset() {
    document.getElementById('crop-reset').hidden = false;
    document.getElementById('reset-adjustments').hidden = this.composeTab !== 'color';
    document.getElementById('reset-filter').hidden = this.composeTab !== 'filter';
    document.getElementById('shuffle-reset').hidden = this.composeTab !== 'layout';
  }

  startCrop(imageIndex) {
    if (this.collage?.mode === 'kaleidoscope' || !this.collage?.images[imageIndex] || this.resize?.active || this.transform?.active) return;
    this.closeSidePanes();
    this.collage.lastImageClick = null;
    this.transform.start(imageIndex);
  }

  syncColorScopeControls() {
    const enabled = this.collage?.colorScope?.allImages ?? false;
    const empty = !this.collage?.images.length;
    const checkbox = document.getElementById('color-all-images');
    checkbox.checked = enabled;
    checkbox.disabled = empty;
    document.getElementById('color-scope-hint').textContent = empty
      ? 'Add an image to change color scope.'
      : enabled ? 'Color edits and resets affect every image, including images you add.'
        : "Replaces differing colors with this image's values. Undo restores them.";
    const reset = document.getElementById('reset-adjustments');
    reset.title = enabled
      ? 'Reset color adjustments for all images' : 'Reset color adjustments for this image';
    reset.setAttribute('aria-label', reset.title);
    this.filterControls?.sync();
  }

  /**
   * Hide adjustment panel
   */
  hideAdjustmentPanel({ syncLayout = true } = {}) {
    this.sliders?.finish();
    const panel = document.getElementById('adjustment-panel');
    if (panel) {
      panel.setAttribute('aria-hidden', 'true');
      if (syncLayout) this.syncSidePaneLayout();
    }
  }

  addImageSection(imageIndex, direction) {
    if (this.importBlocked()) {
      this.showToast('Finish the current import or confirmation before opening files.', 'warning');
      return;
    }
    try {
      const targetIndex = this.collage.addEmptySection(imageIndex, direction);
      this.hideAdjustmentPanel();
      this.collage.hideFloatingMenu();
      this.pendingEmptyCell = targetIndex;
      this.pendingSplitLayout = this.collage.layout;
      document.getElementById('add-image-input').click();
    } catch (error) {
      console.error('Could not split the section:', error);
      this.showToast(error.message === 'You can import at most 20 images.'
        ? error.message : 'Could not split this section. Try another section or arrangement.', 'error', 6000);
    }
  }

  /**
   * Replace image in collage
   */
  replaceImage(imageIndex) {
    const collage = this.collage;
    const projectVersion = collage.projectVersion;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      let replacementActive = true;
      try {
        const imageUrl = await this.withImportTimeout(
          this.readFileAsDataUrl(file), 'Timed out reading the image. Try choosing it again.');
        if (this.collage !== collage || collage.projectVersion !== projectVersion) return;
        const replaced = await this.withImportTimeout(
          collage.replaceImage(imageIndex, imageUrl, () =>
            replacementActive && this.collage === collage && collage.projectVersion === projectVersion),
          'Timed out loading the image. Try choosing it again.');
        if (this.collage !== collage || collage.projectVersion !== projectVersion) return;
        this.showToast(replaced ? 'Image replaced' : 'Could not replace image', replaced ? 'success' : 'error');
      } catch (error) {
        if (this.collage !== collage || collage.projectVersion !== projectVersion) return;
        console.error('Could not replace image:', error);
        this.showToast('Could not read or load the selected image.', 'error');
      } finally {
        replacementActive = false;
      }
    };
    input.click();
  }

  handleMenuAction(action) {
    if (action === 'view') {
      this.toggleView();
      return;
    }
    if ((action === 'undo' || action === 'redo') && this.hasActiveEdit() && !this.commitActiveEdit()) return;
    if (action !== 'home' &&
        this.resize?.finish(true, false) === false) return;
    switch (action) {
      case 'undo':
        this.undo();
        break;
      case 'redo':
        this.redo();
        break;
      case 'apply-arrangement':
        if (document.getElementById('arrangement-panel').getAttribute('aria-hidden') === 'false') this.closeArrangementPane();
        else this.showArrangementPane();
        break;
      case 'shuffle':
        this.applyRandomArrangement();
        break;
      case 'open':
        this.openFiles();
        break;
      case 'add-menu':
        this.toggleAddMenu();
        break;
      case 'compose':
        if (document.getElementById('compose-panel').getAttribute('aria-hidden') === 'false') this.closeComposePane();
        else this.showComposePane();
        break;
      case 'save':
        this.showSavePane();
        break;
      case 'shortcuts':
        this.showShortcutsModal();
        break;
      case 'home':
        this.requestHome();
        break;
    }
  }

  layoutCardMarkup(layout, pressed) {
    const tiles = landingTiles(layout.id, 0.05).map((tile, index) => {
      const image = this.collage.images[index];
      return `<span class="photo-tile${image ? '' : ' is-empty'}" style="left:${tile.left};top:${tile.top};width:${tile.width};height:${tile.height};clip-path:${tile.clipPath}">${image ? `<img src="${photoThumbnail(image)}" alt="" loading="lazy" decoding="async">` : ''}</span>`;
    }).join('');
    return `<button class="layout-item" type="button" data-layout="${layout.id}" title="${layout.name}" aria-label="${layout.name} layout" aria-pressed="${pressed}">
      <span class="layout-print" aria-hidden="true">${tiles}</span>
    </button>`;
  }

  showArrangementPane() {
    if (!this.collage || !this.commitActiveEdit()) return;
    this.closeSidePanes();
    this.collage.separatorEditor?.hide();
    this.collage.hideFloatingMenu();
    this.arrangementContents = null;
    if (this.collage.mode === 'kaleidoscope') this.patternControls?.selectTab(this.patternControls.view || 'symmetry');
    this.updateArrangementPane();
    document.getElementById('arrangement-panel').setAttribute('aria-hidden', 'false');
    if (this.isCompactViewport()) {
      document.querySelector('#arrangement-panel .panel-content').scrollTop = 0;
      if (this.collage.mode !== 'kaleidoscope') {
        document.querySelector('#arrangement-grid .layout-item[aria-pressed="true"]')
          ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    this.syncSidePaneLayout();
    // The framing preview can only be measured once its tray is visible.
    if (this.collage.mode === 'kaleidoscope') this.patternControls?.sync();
    document.getElementById('arrangement-close').focus({ preventScroll: true });
  }

  showComposePane(tab = this.composeTab || 'layout') {
    if (!this.collage || !this.commitActiveEdit()) return;
    this.closeSidePanes();
    this.collage.separatorEditor?.hide();
    this.collage.hideFloatingMenu();
    document.getElementById('compose-panel').setAttribute('aria-hidden', 'false');
    this.selectComposeTab(tab);
    document.getElementById('compose-close').focus({ preventScroll: true });
  }

  toggleAddMenu() {
    const menu = document.getElementById('header-add-menu');
    if (!menu.hidden) {
      this.closeAddMenu(true);
      return;
    }
    if (this.importBlocked() || this.restoringHistory) {
      this.showToast('Finish the current operation before opening this menu.', 'warning');
      return;
    }
    this.closeView(false);
    this.syncModeSwitchControl();
    menu.hidden = false;
    document.getElementById('header-add').setAttribute('aria-expanded', 'true');
    document.getElementById('header-add-open').focus({ preventScroll: true });
  }

  closeAddMenu(restoreFocus = false) {
    const menu = document.getElementById('header-add-menu');
    if (menu.hidden) return;
    menu.hidden = true;
    const trigger = document.getElementById('header-add');
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  syncModeSwitchControl() {
    const kaleidoscope = this.collage?.mode === 'kaleidoscope';
    const target = kaleidoscope ? 'Collage' : 'Kaleidoscope';
    const headerButton = document.getElementById('header-add-switch');
    document.getElementById('header-add-switch-label').textContent = `Switch to ${target}`;
    headerButton.disabled = !this.collage?.images.length;
    headerButton.title = headerButton.disabled ? 'Add an image before switching modes' : `Switch to ${target}`;
    this.liveCamera.sync();
  }

  requestModeSwitch() {
    if (this.importBlocked() || this.restoringHistory) {
      this.showToast('Finish the current operation before switching modes.', 'warning');
      return;
    }
    if (!this.collage?.images.length || !this.commitActiveEdit()) return;
    const kaleidoscope = this.collage.mode === 'kaleidoscope';
    const target = kaleidoscope ? 'Collage' : 'Kaleidoscope';
    const title = document.getElementById('mode-switch-title');
    const description = document.getElementById('mode-switch-description');
    title.textContent = `Switch to ${target}?`;
    if (kaleidoscope) {
      const count = this.collage.kaleidoscope.segments;
      description.textContent = `The source photo will be repeated ${count} times in a full grid, with each segment's rotation and mirroring. ` +
        'Each cell is filled without permanently cropping the photo. Twirl, shift, shrink, rings and source wrapping will reset; zoom and pan may be limited by collage framing. Color, Filter and canvas settings stay editable. Undo restores the Kaleidoscope.' +
        (count >= 20 ? ' Adding more images is unavailable at the current image limit.' : '');
    } else {
      const remaining = this.collage.images.length - 1;
      description.textContent = `The first image will become the Kaleidoscope source${remaining ? `; ${remaining} other image${remaining === 1 ? '' : 's'} and the collage arrangement will be removed` : ', and the collage arrangement will be replaced'}. ` +
        'The source framing resets; canvas settings, Color and Filter stay. Undo restores the collage.';
    }
    const confirm = document.getElementById('mode-switch-confirm');
    confirm.textContent = `Switch to ${target}`;
    confirm.title = `Switch to ${target}`;
    this.modeSwitchFocus = document.activeElement;
    this.modeSwitchOpen = true;
    document.getElementById('mode-switch-modal').setAttribute('aria-hidden', 'false');
    document.getElementById('mode-switch-cancel').focus();
  }

  closeModeSwitch(restoreFocus = true) {
    this.modeSwitchOpen = false;
    document.getElementById('mode-switch-modal').setAttribute('aria-hidden', 'true');
    if (restoreFocus && this.modeSwitchFocus?.isConnected) this.modeSwitchFocus.focus();
    this.modeSwitchFocus = null;
  }

  preparePatternCollage(collage) {
    const { width, height } = collage.canvasElement;
    const pattern = collage.kaleidoscope;
    const { layout } = modeSwitchGrid(pattern.segments, width, height);
    const source = collage.images[0];
    const images = Array.from({ length: pattern.segments }, (_, index) => {
      const reflected = pattern.mirror && index % 2 === 1;
      const rotation = this.transform.normalizeAngle(pattern.rotation - 90 +
        (index + (reflected ? 1 : 0)) * 360 / pattern.segments +
        (reflected ? -pattern.sourceRotation : pattern.sourceRotation));
      const image = {
        ...source, rotation,
        flip: { x: pattern.flipX ? -1 : 1, y: (reflected ? -1 : 1) * (pattern.flipY ? -1 : 1) },
        zoom: Math.max(100, Math.min(SLIDER_DEFINITIONS['crop-zoom'].max, pattern.sourceZoom)),
        panX: 0, panY: 0,
      };
      const cell = layout.cells[index];
      const geometry = collage.getImageGeometry(image, cell);
      const x = pattern.panX * geometry.width * image.flip.x;
      const y = pattern.panY * geometry.height * image.flip.y;
      const angle = rotation * Math.PI / 180;
      image.panX = Math.max(-1000, Math.min(1000, (x * Math.cos(angle) - y * Math.sin(angle)) / cell.width));
      image.panY = Math.max(-1000, Math.min(1000, (x * Math.sin(angle) + y * Math.cos(angle)) / cell.height));
      const bounded = collage.getImageGeometry(image, cell);
      image.panX = bounded.panX;
      image.panY = bounded.panY;
      return image;
    });
    const colors = Object.fromEntries(IMAGE_COLOR_PROPERTIES.map(property => [property, source[property]]));
    return {
      mode: 'collage', settings: { ...collage.settings }, layout, images,
      colorScope: { allImages: true, values: colors }, filterAll: true,
    };
  }

  async confirmModeSwitch() {
    if (!this.modeSwitchOpen || this.isProcessingImages || this.restoringHistory) return;
    const collage = this.collage;
    const version = collage.projectVersion;
    const historyVersion = this.historyVersion;
    const kaleidoscope = collage.mode === 'kaleidoscope';
    this.closeModeSwitch(false);
    this.isProcessingImages = true;
    const progress = this.beginImportProgress(`Switching to ${kaleidoscope ? 'Collage' : 'Kaleidoscope'}`);
    try {
      await this.yieldImport();
      const project = kaleidoscope ? await this.preparePatternCollage(collage) : {
        mode: 'kaleidoscope', kaleidoscope: defaultKaleidoscope(),
        settings: { ...collage.settings }, layoutId: 'grid_1x1',
        images: [{ ...collage.images[0], rotation: 0, flip: { x: 1, y: 1 }, zoom: 100, panX: 0, panY: 0 }],
      };
      if (this.collage !== collage || collage.projectVersion !== version || this.historyVersion !== historyVersion) {
        throw new Error('The document changed while switching modes.');
      }
      this.updateImportProgress('Rendering your artwork');
      await this.yieldImport();
      if (this.collage !== collage || collage.projectVersion !== version || this.historyVersion !== historyVersion) {
        throw new Error('The document changed while switching modes.');
      }
      this.withHistoryTransaction('switch-mode', () => this.applyPreparedProject(project));
      collage.projectVersion++;
      this.closeSidePanes();
      this.showToast(`Switched to ${kaleidoscope ? 'Collage' : 'Kaleidoscope'}. Undo restores the previous artwork.`, 'success');
    } catch (error) {
      console.error('Could not switch modes:', error);
      this.showToast('Could not switch modes. Your previous artwork was kept.', 'error', 6000);
    } finally {
      this.isProcessingImages = false;
      this.endImportProgress(progress, false);
      this.collage?.canvasElement?.focus({ preventScroll: true });
    }
  }

  closeComposePane(focusCanvas = true, { syncLayout = true } = {}) {
    this.sliders?.finish();
    document.getElementById('compose-panel')?.setAttribute('aria-hidden', 'true');
    if (syncLayout) this.syncSidePaneLayout();
    if (focusCanvas) this.collage?.canvasElement.focus();
  }

  selectComposeTab(name, focus = false) {
    this.sliders?.finish();
    this.composeTab = name;
    document.querySelectorAll('[data-compose-tab]').forEach(tab => {
      const selected = tab.dataset.composeTab === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(`compose-${tab.dataset.composeTab}`).hidden = !selected;
      if (focus && selected) tab.focus();
    });
    this.syncComposeColors();
    this.syncAdjustmentReset();
    this.updateArrangementPane();
    if (name === 'filter') this.filterControls.open();
    this.syncSidePaneLayout();
  }

  syncComposeColors() {
    const image = this.collage?.images[0];
    for (const property of IMAGE_COLOR_PROPERTIES) {
      SliderControls.setValue(`adj-${property}`, image?.[property] ?? defaultColorScope().values[property]);
      document.getElementById(`adj-${property}`).disabled = !image;
    }
  }

  syncModeControls() {
    const kaleidoscope = this.collage?.mode === 'kaleidoscope';
    document.body.setAttribute('data-mode', kaleidoscope ? 'kaleidoscope' : 'collage');
    this.syncModeSwitchControl();
    document.querySelectorAll('.compose-scope').forEach(label => {
      label.textContent = kaleidoscope ? 'Source image' : 'All images';
    });
    document.getElementById('pattern-controls').hidden = !kaleidoscope;
    document.getElementById('collage-arrangements').hidden = kaleidoscope;
    this.syncAdjustmentReset();
    document.getElementById('arrangement-title').textContent = kaleidoscope ? 'Pattern' : 'Layout';
    document.getElementById('arrangement-close').setAttribute('aria-label', kaleidoscope ? 'Close pattern' : 'Close arrangements');
    document.getElementById('adjustment-title').textContent = kaleidoscope ? 'Source color' : 'Adjust & transform';
    const arrangementPanel = document.getElementById('arrangement-panel');
    if (kaleidoscope) arrangementPanel.removeAttribute('aria-describedby');
    else arrangementPanel.setAttribute('aria-describedby', 'arrangement-description');
    document.getElementById('shortcuts-arrows').textContent = kaleidoscope
      ? 'Move the source'
      : 'Select or nudge';
    document.getElementById('panel-close').setAttribute('aria-label', kaleidoscope ? 'Close source color' : 'Close adjust and transform');
    document.querySelectorAll('[data-action="apply-arrangement"]').forEach(button => {
      button.setAttribute('aria-label', kaleidoscope ? 'Pattern' : 'Layout');
      button.setAttribute('title', kaleidoscope ? 'Symmetry, twirl and source framing' : 'Choose an image arrangement');
      const label = button.querySelector('.header-action-label') || button.querySelector('strong');
      if (label) label.textContent = kaleidoscope ? 'Pattern' : 'Layout';
      const svg = button.querySelector('svg');
      if (svg) svg.innerHTML = kaleidoscope
        ? '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M5.6 18.4 18.4 5.6"/>'
        : '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M11 3.5v17M11 12h9.5"/>';
    });
    const canvas = this.collage?.canvasElement;
    if (canvas?.setAttribute) {
      this.collageCanvasLabel ||= canvas.getAttribute('aria-label');
      canvas.setAttribute('aria-label', kaleidoscope
        ? 'Kaleidoscope artwork. Drag or use arrow keys to move the source; pinch or scroll to zoom it, and twist to rotate. Use the canvas zoom controls to change the view.'
        : this.collageCanvasLabel);
      canvas.title = kaleidoscope ? 'Drag to move the source; scroll or pinch to zoom, and twist to rotate.' : 'Double-click an image to crop; drag it onto another to swap.';
      this.collage.viewport?.syncViewModeCanvasDescription();
    }
    if (kaleidoscope) this.showSourceFramingHint();
    else this.dismissSourceFramingHint();
    if (!kaleidoscope && this.collage) {
      this.collage.patternTexture = null;
      this.collage.patternBuffer = null;
    }
    this.patternControls?.sync();
  }

  /** Number of sections to offer layouts for, including those of a start layout still waiting for photos. */
  arrangementSectionCount() {
    const { images, layout } = this.collage;
    return Math.max(images.length, layout?.id === 'mesh' ? layout.cells.length : 0);
  }

  updateArrangementPane() {
    const count = this.collage.images.length;
    const kaleidoscope = this.collage.mode === 'kaleidoscope';
    const random = document.getElementById('arrangement-random');
    const layout = document.getElementById('shuffle-layout').checked;
    const style = document.getElementById('shuffle-styling').checked;
    random.disabled = !count || (!layout && !style) || (layout && !kaleidoscope && (count < 2 || count > SEPARATOR_MAX_FACES));
    const headerShuffle = document.querySelector('[data-action="shuffle"]');
    if (headerShuffle) {
      headerShuffle.disabled = random.disabled;
      headerShuffle.setAttribute('aria-label', kaleidoscope ? 'Shuffle pattern and style' : 'Shuffle layout and style');
      headerShuffle.title = random.disabled ? random.title : kaleidoscope
        ? 'Shuffle the pattern and selected style'
        : 'Shuffle the layout and selected style';
    }
    document.getElementById('shuffle-reset').disabled = !count;
    const generated = this.lastRandomArrangement &&
      this.lastRandomArrangement === JSON.stringify(this.collage.layout?.faces || this.collage.layout?.regions);
    document.getElementById('arrangement-random-label').textContent = generated ? 'Shuffle again' : 'Shuffle';
    random.setAttribute('aria-label', kaleidoscope ? 'Shuffle pattern and style'
      : generated ? 'Generate another random arrangement' : 'Random arrangement');
    const hint = document.getElementById('arrangement-random-hint');
    hint.hidden = !random.disabled;
    hint.textContent = !layout && !style ? 'Choose Layout or Style to shuffle.'
      : count < (kaleidoscope || !layout ? 1 : 2) ? 'Add images to shuffle.'
      : `Random arrangement supports up to ${SEPARATOR_MAX_FACES} editable sections.`;
    random.title = random.disabled ? hint.textContent
      : 'Shuffle the selected layout and style categories.';
    if (kaleidoscope) {
      this.patternControls?.sync();
      return;
    }
    const sections = this.arrangementSectionCount();
    const presets = Object.values(LAYOUTS).filter(layout => layout.count === sections);
    const geometryKey = faces => JSON.stringify(faces.map(({ owner, points }) =>
      [owner, points.map(({ x, y }) => [x, y])]));
    const currentFaces = this.collage.layout?.id === 'mesh' ? geometryKey(this.collage.layout.faces) : null;
    const matchesCurrent = layout => geometryKey(layout.faces()) === currentFaces;
    const contents = `${sections}/${count}`;
    if (this.arrangementContents !== contents) {
      const grid = document.getElementById('arrangement-grid');
      grid.dataset.empty = String(!presets.length);
      grid.innerHTML = presets.length
        ? presets.map(layout => this.layoutCardMarkup(layout, matchesCurrent(layout))).join('')
        : `<p class="arrangement-description">${sections ? 'No presets for this image count.' : 'Add images to see matching layouts.'}</p>`;
      document.getElementById('arrangement-reset').disabled = count === 0;
      this.arrangementContents = contents;
      return;
    }
    document.querySelectorAll('#arrangement-grid .layout-item').forEach(card => {
      card.setAttribute('aria-pressed', String(matchesCurrent(LAYOUTS[card.dataset.layout])));
    });
  }

  closeArrangementPane(focusCanvas = true, { syncLayout = true } = {}) {
    this.patternControls?.finish();
    document.getElementById('arrangement-panel')?.setAttribute('aria-hidden', 'true');
    if (syncLayout) this.syncSidePaneLayout();
    if (focusCanvas) this.collage?.canvasElement.focus();
  }

  /** Play a layout change as movement when the collage supports it. */
  animateCollage(change) {
    return this.collage.animate ? this.collage.animate(change) : change();
  }

  applyArrangement(layoutId) {
    const preset = LAYOUTS[layoutId];
    if (!preset?.faces || !this.collage || preset.count !== this.arrangementSectionCount()) return;
    const { width, height } = this.collage.canvasElement;
    this.collage.separatorEditor?.hide();
    this.collage.hideFloatingMenu();
    this.animateCollage(() => this.collage.setLayout(getLayout(layoutId, width, height)));
  }

  applyRandomArrangement() {
    try {
      if (!this.commitActiveEdit()) return;
      this.collage.separatorEditor?.hide();
      this.collage.hideFloatingMenu();
      const randomizeStyling = document.getElementById('shuffle-styling').checked;
      const randomizeLayout = document.getElementById('shuffle-layout').checked;
      if (!randomizeLayout && !randomizeStyling) return;
      const kaleidoscope = this.collage.mode === 'kaleidoscope';
      if (kaleidoscope) {
        this.patternControls?.finish();
        this.dismissSourceFramingHint();
      }
      const change = () => this.withHistoryTransaction('random-arrangement', () =>
        {
          const previous = this.collage.kaleidoscope;
          try {
            if (kaleidoscope && randomizeLayout) {
              const live = !!this.collage.liveCameraSource;
              const img = this.collage.liveCameraSource || this.collage.images[0].img;
              this.collage.kaleidoscope = randomKaleidoscope(
                previous, img, kaleidoscopeSampler(img, live), Math.random, { live });
            }
            this.collage.randomizeArrangement(Math.random, randomizeStyling, randomizeLayout && !kaleidoscope);
          } catch (error) {
            this.collage.kaleidoscope = previous;
            if (kaleidoscope) this.collage.render();
            throw error;
          }
        });
      if (kaleidoscope && this.glide) this.glide.dissolve(change);
      else this.animateCollage(change);
      if (randomizeStyling) {
        this.syncSpacingControls();
        SliderControls.setValue('outer-roundness', this.collage.settings.outerRoundness);
        SliderControls.setValue('corner-radius', this.collage.settings.cornerRadius);
      }
      this.lastRandomArrangement = JSON.stringify(this.collage.layout.faces);
      this.patternControls?.sync();
      this.updateArrangementPane();
    } catch (error) {
      console.warn('Could not generate an arrangement:', error);
      this.showToast(error.message, 'warning', 6000);
    }
  }

  resetShuffle() {
    if (!this.collage?.images.length || !this.commitActiveEdit()) return;
    const previousLayout = this.collage.layout;
    try {
      this.withHistoryTransaction('shuffle-reset', () => {
        const defaults = defaultCollageSettings();
        const kaleidoscope = this.collage.mode === 'kaleidoscope';
        for (const key of ['borderWidth', 'imageGap', 'linkSpacing', 'outerRoundness', 'cornerRadius']) {
          this.collage.settings[key] = defaults[key];
        }
        try {
          if (kaleidoscope) {
            this.collage.settings.imageGap = 0;
            this.collage.settings.linkSpacing = true;
            this.collage.kaleidoscope = defaultKaleidoscope();
            this.collage.render();
            this.collage.onChange?.();
          } else {
            this.collage.resetArrangement();
          }
        } catch (error) {
          this.collage.layout = previousLayout;
          throw error;
        }
      });
    } catch (error) {
      console.error('Could not reset shuffle parameters:', error);
      this.showToast('Could not reset the layout and style. Your previous settings were kept.', 'error', 6000);
      return;
    }
    this.syncSettingsControls();
    this.patternControls?.sync();
    this.updateArrangementPane();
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
    this.animateCollage(() => this.collage.resetArrangement());
    this.closeResetGrid();
    this.showToast('Arrangement reset to grid', 'success');
  }

  saveProject(filename = null) {
    let url;
    try {
      if (filename === null) {
        this.updateSaveFilename('project', true);
        filename = this.getDownloadFilename('project');
        if (!filename) return false;
      }
      this.transform?.finishDirect?.(true);
      this.sliders?.finish();
      const collage = this.getCommittedDocumentSnapshot();
      if (!collage) throw new Error('No collage is open.');
      const project = this.projectEnvelope(collage);
      // A generic binary MIME type avoids Safari appending its JSON extension.
      url = URL.createObjectURL(new Blob([JSON.stringify(project)], { type: 'application/octet-stream' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      this.showToast('Editable collage download started', 'success');
      return true;
    } catch (error) {
      if (url) URL.revokeObjectURL(url);
      console.error('Could not save the collage:', error);
      this.showToast('Could not create the editable collage file.', 'error');
      return false;
    }
  }

  openProjectFile(file) {
    return this.openProject(async () => {
      await this.yieldImport();
      const text = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
      });
      this.updateImportProgress('Reading project data');
      await this.yieldImport();
      return this.projectDocument(JSON.parse(text));
    });
  }

  async openProject(load) {
    if (this.projectDialogOpen) return;
    this.recoveryEpoch++;
    this.closeView();
    this.projectDialogOpen = true;
    this.isOpeningProject = true;
    this.projectPreviousFocus = document.activeElement;
    const view = document.getElementById(this.currentView === 'landing' ? 'landing' : 'editor');
    const wasInert = !!view.inert;
    const progress = this.beginImportProgress('Opening project');
    const modal = document.getElementById('project-confirm-modal');
    modal.setAttribute('aria-hidden', 'true');
    document.getElementById('project-cancel').disabled = true;
    document.getElementById('project-confirm').disabled = true;
    try {
      const project = await this.withImportTimeout(load(), 'Timed out reading the project. Try opening it again.');
      await this.yieldImport();
      this.preparedProject = await this.prepareProject(project);
      this.updateImportProgress('Preparing your artwork');
      await this.yieldImport();
      view.inert = wasInert;
      this.isOpeningProject = false;
      document.getElementById('project-cancel').disabled = false;
      document.getElementById('project-confirm').disabled = false;
      if (this.collage?.images.length) {
        document.getElementById('project-confirm-title').textContent = 'Open another collage?';
        document.getElementById('project-confirm-description').textContent =
          'This replaces your current collage. Save it first if you want to keep it.';
        modal.setAttribute('aria-hidden', 'false');
        document.getElementById('project-cancel').focus();
      } else {
        this.confirmOpenProject();
      }
    } catch (error) {
      view.inert = wasInert;
      console.error('Could not open the collage:', error);
      this.isOpeningProject = false;
      document.getElementById('project-cancel').disabled = false;
      document.getElementById('project-confirm').disabled = false;
      this.closeProjectConfirmation();
      this.showToast('Could not open the collage file. It may be invalid or contain an unreadable image.', 'error', 6000);
    } finally {
      this.endImportProgress(progress, false);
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
      this.recoveryPlaceholderSource = null;
      if (this.currentView === 'landing') this.goToEditor('project-open');
      else this.startRecoveryDocument();
      this.closeProjectConfirmation();
      this.showToast('Editable collage opened', 'success');
    } catch (error) {
      console.error('Could not restore the collage:', error);
      this.closeProjectConfirmation();
      this.showToast('Could not open the collage. Your existing work was kept where possible.', 'error', 6000);
    }
  }

  async prepareProject(project) {
    const mode = project?.mode === undefined ? 'collage' : project.mode;
    if (!['collage', 'kaleidoscope'].includes(mode) ||
        (mode === 'collage' && project?.kaleidoscope !== undefined)) {
      throw new Error('Unsupported collage mode or document features.');
    }
    const sourceZoom = project?.kaleidoscope?.sourceZoom;
    const sourceZoomClamped = mode === 'kaleidoscope' && Number.isFinite(sourceZoom) &&
      sourceZoom >= 5 && sourceZoom < SLIDER_DEFINITIONS['source-zoom'].min;
    const kaleidoscope = mode === 'kaleidoscope' ? validateKaleidoscope(sourceZoomClamped
      ? { ...project.kaleidoscope, sourceZoom: SLIDER_DEFINITIONS['source-zoom'].min }
      : project.kaleidoscope) : null;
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
      outerRoundness: source.outerRoundness === undefined ? 0 : source.outerRoundness,
      backgroundColor: source.backgroundColor ?? '#000000', canvasSize: source.canvasSize,
      canvasOrientation: source.canvasOrientation ?? null, customWidth: source.customWidth ?? 1920,
      customHeight: source.customHeight ?? 1080,
    };
    const inRange = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
    let colorScope = project.colorScope === undefined ? defaultColorScope() : project.colorScope;
    if (!colorScope || typeof colorScope.allImages !== 'boolean' || !colorScope.values ||
        Object.keys(colorScope.values).some(property => !IMAGE_COLOR_PROPERTIES.includes(property))) {
      throw new Error('Invalid global color settings.');
    }
    colorScope = { ...colorScope, values: {
      hue: 0, sharpness: 0, ...colorScope.values,
    } };
    if (IMAGE_COLOR_PROPERTIES.some(property => {
      const { min, max } = SLIDER_DEFINITIONS[`adj-${property}`];
      return !inRange(colorScope.values[property], min, max);
    })) {
      throw new Error('Invalid global color settings.');
    }
    if (mode === 'kaleidoscope' && (project.images.length !== 1 || project.layout.id !== 'grid_1x1' || colorScope.allImages)) {
      throw new Error('Kaleidoscope projects need exactly one source image and independent source colors.');
    }
    if ((settings.canvasSize !== 'custom' && !Object.prototype.hasOwnProperty.call(CANVAS_SIZE_PRESETS, settings.canvasSize)) ||
        ![null, 'landscape', 'portrait'].includes(settings.canvasOrientation) ||
        !isValidCustomSize(settings.customWidth, settings.customHeight) ||
        !inRange(settings.borderWidth, 0, 1000) || !inRange(settings.imageGap, 0, 1000) ||
        !inRange(settings.cornerRadius, 0, 1000) ||
        !inRange(settings.outerRoundness, 0, 100) ||
        (settings.borderColor !== 'transparent' && !/^#[0-9a-f]{6}$/i.test(settings.borderColor)) ||
        !/^#[0-9a-f]{6}$/i.test(settings.backgroundColor) ||
        typeof settings.linkSpacing !== 'boolean') {
      throw new Error('Invalid collage settings.');
    }
    const layout = getLayout(isCustomLayout ? project.layout : project.layout.id, 1, 1);
    if (!layout || (isCustomLayout
      ? (project.layout.id === 'custom' ? project.images.length !== layout.cells.length : project.images.length > layout.cells.length)
      : project.images.length > layout.cells.length)) {
      throw new Error('The layout cannot fit the saved images.');
    }
    const stagedImages = project.images.map(sourceImage => {
      if (!sourceImage || typeof sourceImage.src !== 'string' ||
          !/^data:image\/[a-z0-9.+-]+;base64,/i.test(sourceImage.src)) {
        throw new Error('Invalid image data.');
      }
      const properties = {
        rotation: sourceImage.rotation ?? 0, flip: sourceImage.flip ?? { x: 1, y: 1 },
        zoom: sourceImage.zoom ?? 100, panX: sourceImage.panX ?? 0, panY: sourceImage.panY ?? 0,
        brightness: sourceImage.brightness ?? 0, contrast: sourceImage.contrast ?? 0,
        saturation: sourceImage.saturation ?? 0, hue: sourceImage.hue ?? 0,
        sharpness: sourceImage.sharpness ?? 0, opacity: sourceImage.opacity ?? 100,
      };
      if (!inRange(properties.rotation, -360, 360) || !inRange(properties.zoom, 50, 400) ||
          !inRange(properties.panX, -1000, 1000) || !inRange(properties.panY, -1000, 1000) ||
          !inRange(properties.brightness, -100, 100) || !inRange(properties.contrast, -100, 100) ||
          !inRange(properties.saturation, -100, 100) || !inRange(properties.hue, -180, 180) ||
          !inRange(properties.sharpness, 0, 100) || !inRange(properties.opacity, 0, 100) ||
          !properties.flip || ![-1, 1].includes(properties.flip.x) || ![-1, 1].includes(properties.flip.y)) {
        throw new Error('Invalid image adjustments.');
      }
      if (colorScope.allImages && IMAGE_COLOR_PROPERTIES.some(property => properties[property] !== colorScope.values[property])) {
        throw new Error('Global color values do not match the saved images.');
      }
      if (mode === 'kaleidoscope' && (properties.rotation !== 0 || properties.zoom !== 100 ||
          properties.panX !== 0 || properties.panY !== 0 || properties.flip.x !== 1 || properties.flip.y !== 1)) {
        throw new Error('Kaleidoscope source framing must be stored in its pattern settings.');
      }
      return {
        src: sourceImage.src, ...properties,
        ...(sourceImage.filter === undefined ? {} : validateImageFilter(sourceImage)),
        flip: { x: properties.flip.x, y: properties.flip.y },
      };
    });
    const sources = [...new Set(stagedImages.map(image => image.src))];
    const currentSources = new Map((this.collage?.images || [])
      .filter(image => image?.src && image?.img)
      .map(({ src, img }) => [src, { src, img }]));
    const uncachedSources = sources.filter(src =>
      !this.decodedImageCache.has(src) && !currentSources.has(src));
    const decoded = uncachedSources.length
      ? await this.prepareImportImages(uncachedSources, src => CollageCanvas.createImageData(src))
      : [];
    uncachedSources.forEach((src, index) => this.decodedImageCache.set(src, decoded[index]));
    const decodedImages = new Map(sources.map(src =>
      [src, this.decodedImageCache.get(src) || currentSources.get(src)]));
    const images = stagedImages.map(image => ({ ...decodedImages.get(image.src), ...image }));
    if (mode === 'collage' && images.length) {
      const first = images[0];
      if (images.some(image => IMAGE_COLOR_PROPERTIES.some(property => image[property] !== first[property]))) {
        images.forEach(image => Object.assign(image, defaultColorScope().values));
      }
      if (images.some(image => (image.filter || null) !== (first.filter || null) ||
          (image.filter && image.filterAmount !== first.filterAmount))) {
        images.forEach(image => { delete image.filter; delete image.filterAmount; });
      }
    }
    const globalColors = images.length
      ? Object.fromEntries(IMAGE_COLOR_PROPERTIES.map(property => [property, images[0][property]]))
      : { ...colorScope.values };
    return {
      mode, ...(kaleidoscope ? { kaleidoscope } : {}), ...(mode === 'collage' ? { filterAll: true } : {}),
      ...(sourceZoomClamped ? { sourceZoomClamped: true } : {}),
      settings, layoutId: project.layout.id, layout: isCustomLayout ? layout : null, images,
      colorScope: { allImages: mode === 'collage', values: globalColors },
    };
  }

  applyPreparedProject(project) {
    const previous = {
      settings: { ...this.collage.settings }, layout: this.collage.layout,
      images: this.collage.images, selectedImageIndex: this.collage.selectedImageIndex,
      colorScope: this.collage.colorScope, filterAll: this.collage.filterAll,
      mode: this.collage.mode, kaleidoscope: this.collage.kaleidoscope,
    };
    this.applyingProject = true;
    try {
      this.collage.mode = project.mode || 'collage';
      this.collage.kaleidoscope = project.kaleidoscope ? { ...project.kaleidoscope } : null;
      this.collage.setCanvasSize(project.settings);
      this.collage.images = project.images;
      project.images.forEach(image => {
        if (image?.src && image?.img) this.decodedImageCache.set(image.src, {
          src: image.src,
          img: image.img,
        });
      });
      this.collage.colorScope = project.colorScope || {
        allImages: this.collage.mode === 'collage',
        values: this.collage.images.length
          ? Object.fromEntries(IMAGE_COLOR_PROPERTIES.map(property => [property, this.collage.images[0][property]]))
          : defaultColorScope().values,
      };
      this.collage.filterAll = this.collage.mode === 'collage';
      this.collage.selectedImageIndex = null;
      this.collage.layout = getLayout(project.layout || project.layoutId, this.collage.canvasElement.width, this.collage.canvasElement.height);
      this.collage.render();
    } catch (error) {
      this.collage.images = previous.images;
      this.collage.colorScope = previous.colorScope;
      this.collage.filterAll = previous.filterAll;
      this.collage.mode = previous.mode;
      this.collage.kaleidoscope = previous.kaleidoscope;
      this.collage.layout = previous.layout;
      this.collage.selectedImageIndex = previous.selectedImageIndex;
      try {
        this.collage.setCanvasSize(previous.settings);
      } catch (restoreError) {
        console.error('Could not restore the previous canvas:', restoreError);
      }
      throw error;
    } finally {
      this.applyingProject = false;
    }
    if (this.liveCamera.active && !this.liveCamera.initializingDocument && (this.collage.mode !== 'kaleidoscope' ||
        previous.images[0]?.src !== this.collage.images[0]?.src)) this.liveCamera.stop();
    this.collage.onChange?.();
    this.syncSettingsControls();
    this.syncColorScopeControls();
    this.syncModeControls();
    if (project.sourceZoomClamped) {
      this.showToast('Source zoom was adjusted to the new 25% minimum.', 'info', 6000);
    }
  }

  projectEnvelope(collage) {
    return {
      format: 'kollageen-project', version: 2,
      collage: { ...collage, mode: collage.mode === undefined ? 'collage' : collage.mode, settings: {
        ...collage.settings, outerRoundness: collage.settings.outerRoundness ?? 0,
      } },
    };
  }

  projectDocument(data) {
    if (data?.format !== 'kollageen-project' || ![1, 2].includes(data.version)) {
      throw new Error('Unsupported collage file format or version.');
    }
    if (data.version === 1 && data.collage?.settings) {
      return {
        ...data.collage, mode: 'collage', colorScope: defaultColorScope(),
        settings: { ...data.collage.settings, outerRoundness: 0 },
      };
    }
    if (!['collage', 'kaleidoscope'].includes(data.collage?.mode) || typeof data.collage?.settings?.outerRoundness !== 'number') {
      throw new Error('Unsupported collage mode or missing outer shape.');
    }
    return data.collage;
  }

  startRecoveryDocument() {
    this.recoveryDocumentId = crypto.randomUUID();
    this.recoveryDocumentActive = true;
    if (this.recoveryReadFailed && !this.recoveryConflict) this.recoveryBlocked = false;
    this.queueRecovery();
  }

  queueRecovery(snapshot = this.getCommittedDocumentSnapshot()) {
    if (!this.recoveryDocumentActive || !snapshot ||
        (this.recoveryPlaceholderSource && snapshot.images.some(image => image.src === this.recoveryPlaceholderSource))) return;
    this.recoveryPending = {
      project: this.projectEnvelope(snapshot),
      documentId: this.recoveryDocumentId,
    };
    if (!this.recoveryBlocked) this.setRecoveryStatus('saving');
    clearTimeout(this.recoveryTimer);
    this.recoveryTimer = setTimeout(() => this.flushRecovery(), 200);
  }

  async flushRecovery() {
    if (this.recoveryRun) return this.recoveryRun;
    this.recoveryRun = this.writeRecovery();
    try {
      await this.recoveryRun;
    } finally {
      this.recoveryRun = null;
      if (this.recoveryPending && !this.recoveryBlocked && !this.recoveryPaused) {
        this.recoveryTimer = setTimeout(() => this.flushRecovery(), 200);
      }
    }
  }

  async writeRecovery() {
    await this.recoveryReady;
    if (!this.recoveryPending || this.recoveryBlocked || this.recoveryPaused) return;
    const pending = this.recoveryPending;
    this.recoveryPending = null;
    try {
      if (!this.recovery.owned) await this.recovery.claim();
      this.recoverySavedAt = await this.recovery.write(pending.project, pending.documentId);
      this.retireLegacyRecovery();
      this.setRecoveryStatus(this.recoveryPending ? 'saving' : 'preserved');
    } catch (error) {
      if (!this.recoveryPending) this.recoveryPending = pending;
      this.reportRecoveryFailure(error);
    }
  }

  retireLegacyRecovery(strict = false) {
    if (!strict && (this.legacyRetired || this.legacyCleanupWarning)) return;
    try {
      localStorage.removeItem('kollageen-project');
      this.legacyRetired = true;
    } catch (error) {
      if (strict) throw error;
      console.warn('Could not remove the legacy recovery copy:', error);
      if (!this.legacyCleanupWarning) {
        this.legacyCleanupWarning = true;
        this.showToast('Local recovery is preserved, but the older browser copy could not be removed.', 'warning', 6000);
      }
    }
  }

  setRecoveryStatus(state) {
    this.recoveryState = state;
    const labels = {
      saving: 'Updating recovery copy…', preserved: 'Latest edits saved for recovery in this browser',
      error: 'Latest edits could not be saved for recovery', forgotten: 'Recovery copy removed', empty: 'No recovery copy yet',
      cancelled: 'Restoration cancelled',
    };
    document.getElementById('view-recovery-status').textContent = labels[state];
    const previous = this.recoverySavedAt
      ? ` Last complete copy: ${new Date(this.recoverySavedAt).toLocaleString()}.` : '';
    document.getElementById('view-recovery-detail').textContent = state === 'error'
      ? `${this.recoveryConflict ? 'Another tab owns or changed the local copy. Take over to replace it.' : 'Local storage could not preserve this work. Retry or download a project.'}${previous}`
      : state === 'forgotten' ? 'Current work is unchanged. Automatic recovery resumes after your next completed edit.'
        : state === 'cancelled' ? 'Any saved recovery copy was kept. Retry to restore it, or open or create new work.'
        : state === 'saving' ? `Latest changes are not ready for recovery yet.${previous}`
          : `${previous.trim()} Only available in this browser profile and app location. Clearing browser data can remove it. Use Save to download an editable backup.`.trim();
    for (const id of ['view-recovery-retry', 'recovery-retry']) {
      document.getElementById(id).hidden = !['error', 'cancelled'].includes(state) || !!this.recoveryConflict;
    }
    for (const id of ['view-recovery-takeover', 'recovery-takeover']) {
      document.getElementById(id).hidden = state !== 'error' || !this.recoveryConflict || !this.recoveryDocumentActive;
    }
    document.getElementById('view-recovery-forget').disabled = state === 'forgotten' || state === 'empty';
    if (state !== 'error') document.getElementById('recovery-notice').hidden = true;
  }

  reportRecoveryFailure(error) {
    console.warn('Local recovery failed:', error);
    this.recoveryBlocked = true;
    this.recoveryConflict = error.name === 'RecoveryConflictError';
    this.setRecoveryStatus('error');
    document.getElementById('recovery-message').textContent = this.recoveryConflict
      ? this.recoveryDocumentActive
        ? 'Another tab controls the local copy. Your current work stays open; take over only if you want to replace that copy.'
        : 'Another tab controls the local copy. Open or create a collage, then take over if you want to replace that copy.'
      : 'The local copy could not be read or updated. Existing stored data was kept. Retry, open a file, or deliberately start new.';
    document.getElementById('recovery-new').hidden = !!this.recoveryConflict || this.recoveryDocumentActive;
    document.getElementById('recovery-notice').hidden = false;
  }

  async loadState() {
    const epoch = this.recoveryEpoch;
    const progress = this.beginImportProgress('Checking for a preserved collage');
    const cancelled = new Promise(resolve => { progress.cancel = resolve; });
    const cancelButton = document.getElementById('import-progress-cancel');
    cancelButton.hidden = false;
    cancelButton.focus();
    let timer;
    try {
      await Promise.race([
        this.restoreState(epoch, progress),
        cancelled,
        new Promise((resolve, reject) => {
          timer = setTimeout(() => {
            progress.cancelled = true;
            progress.timedOut = true;
            this.recoveryEpoch++;
            reject(new Error('Restoration timed out. The local copy was kept; retry or open a downloaded project.'));
          }, 60000);
        }),
      ]);
    } catch (error) {
      if (epoch !== this.recoveryEpoch && !progress.timedOut) return;
      this.recoveryReadFailed = true;
      this.reportRecoveryFailure(error);
    } finally {
      clearTimeout(timer);
      this.endImportProgress(progress, false);
    }
  }

  async restoreState(epoch, progress) {
    const cancelButton = document.getElementById('import-progress-cancel');
    this.recovery = new RecoveryStore({
      onLost: error => this.reportRecoveryFailure(error),
    });
    const checkpoint = await this.recovery.read();
    if (epoch !== this.recoveryEpoch) return;
    let project = checkpoint ? this.projectDocument(checkpoint.project) : null;
    if (!checkpoint && !this.recovery.hasHistory) {
      let legacy;
      try {
        legacy = localStorage.getItem('kollageen-project');
      } catch (error) {
        this.reportStorageUnavailable(error);
      }
      if (legacy) {
        const parsed = JSON.parse(legacy);
        project = parsed.format === 'kollageen-project' ? this.projectDocument(parsed) : parsed;
      }
    }
    this.recoverySavedAt = checkpoint?.savedAt;
    if (!project) {
      this.setRecoveryStatus(this.recoveryPending ? 'saving' : 'empty');
      return;
    }
    this.updateImportProgress('Restoring preserved collage');
    await this.yieldImport();
    if (epoch !== this.recoveryEpoch) return;
    const prepared = await this.prepareProject(project);
    if (epoch !== this.recoveryEpoch) return;
    this.recoveryReadFailed = false;
    this.updateImportProgress('Rendering preserved collage');
    await this.yieldImport();
    if (epoch !== this.recoveryEpoch) return;
    progress.cancel = null;
    cancelButton.hidden = true;
    document.getElementById('import-progress-dialog').focus();
    this.restoringHistory = true;
    try {
      if (!this.collage) this.initializeEditor();
      this.applyPreparedProject(prepared);
      this.goToEditor('recovery');
      this.historyBaseline = this.getHistorySnapshot();
      this.historyUndo = [];
      this.historyRedo = [];
      this.recoveryDocumentId = checkpoint?.documentId || crypto.randomUUID();
      this.recoveryDocumentActive = true;
      this.collage.viewport?.fit();
    } finally {
      this.restoringHistory = false;
      this.updateHistoryButtons();
    }
    await this.recovery.claim();
    if (epoch !== this.recoveryEpoch) return;
    if (!checkpoint) this.queueRecovery();
    else this.setRecoveryStatus('preserved');
    this.showToast('Restored on this device', 'info');
  }

  async retryRecovery(takeover = false) {
    if (this.recoveryBusy) return;
    this.recoveryBusy = true;
    try {
      await this.recoveryReady;
      if (this.recoveryRun) await this.recoveryRun;
      if (!this.recoveryPending && !this.recoveryDocumentActive) {
        await this.recovery.release();
        this.recoveryBlocked = false;
        this.recoveryReady = this.loadState();
        await this.recoveryReady;
        return;
      }
      await this.recovery.claim(takeover);
      this.recoveryBlocked = false;
      this.recoveryConflict = false;
      if (!this.recoveryPending && this.recoveryDocumentActive) this.queueRecovery();
      this.setRecoveryStatus('saving');
      await this.flushRecovery();
    } catch (error) {
      this.reportRecoveryFailure(error);
    } finally {
      this.recoveryBusy = false;
    }
  }

  async resumeRecoveryWriter() {
    try {
      await this.recoveryReady;
      await this.recoveryRelease;
      if (!this.recoveryDocumentActive || this.recoveryBlocked || this.recoveryState === 'forgotten') return;
      await this.recovery.claim();
    } catch (error) {
      this.reportRecoveryFailure(error);
    }
  }

  requestRecoveryAction(action) {
    if (this.recoveryBusy || this.recoveryAction || this.importBlocked()) return;
    this.sliders?.finish();
    this.recoveryAction = action;
    this.recoveryFocus = document.activeElement;
    if (!document.getElementById('view-panel').hidden) {
      this.recoveryFocus = this.viewTrigger || document.getElementById('view-btn');
      this.closeView(false);
    }
    const forget = action === 'forget';
    document.getElementById('recovery-confirm-title').textContent = forget ? 'Forget local copy?' : 'Take over local recovery?';
    document.getElementById('recovery-confirm-description').textContent = forget
      ? 'Remove the local recovery copy shared by tabs at this app location. Current work, downloads and preferences stay. Preservation resumes after your next completed edit.'
      : 'Your current completed work will replace the shared local copy. The other tab stays open, but must take over before it can preserve further edits.';
    document.getElementById('recovery-confirm').textContent = forget ? 'Forget local copy' : 'Take over';
    document.getElementById('recovery-confirm-modal').setAttribute('aria-hidden', 'false');
    document.getElementById('recovery-cancel').focus();
  }

  closeRecoveryConfirmation() {
    if (this.recoveryConfirming) return;
    this.recoveryAction = null;
    document.getElementById('recovery-confirm-modal').setAttribute('aria-hidden', 'true');
    this.recoveryFocus?.focus();
  }

  async confirmRecoveryAction() {
    if (!this.recoveryAction || this.recoveryConfirming) return;
    const action = this.recoveryAction;
    this.recoveryConfirming = true;
    document.getElementById('recovery-confirm').disabled = true;
    document.getElementById('recovery-cancel').disabled = true;
    try {
      if (action === 'takeover') await this.retryRecovery(true);
      else {
        this.recoveryPaused = true;
        clearTimeout(this.recoveryTimer);
        await this.recoveryReady;
        if (this.recoveryRun) await this.recoveryRun;
        if (!this.recovery.owned) await this.recovery.claim();
        this.retireLegacyRecovery(true);
        await this.recovery.forget();
        this.recoveryPending = null;
        this.recoverySavedAt = null;
        this.recoveryBlocked = false;
        this.recoveryConflict = false;
        this.setRecoveryStatus('forgotten');
      }
    } catch (error) {
      this.reportRecoveryFailure(error);
    } finally {
      this.recoveryPaused = false;
      this.recoveryConfirming = false;
      document.getElementById('recovery-confirm').disabled = false;
      document.getElementById('recovery-cancel').disabled = false;
      this.closeRecoveryConfirmation();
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
