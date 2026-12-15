/**
 * APP.JS - Main Application Controller
 * Handles view switching, event delegation, and initialization
 */

class KollageeApp {
  constructor() {
    this.currentView = 'landing';
    this.collage = null;
    this.selectedImage = null;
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
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      this.setTheme(savedTheme);
    } else {
      // Detect system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.setTheme(prefersDark ? 'dark' : 'light');
    }
    this.updateThemeToggleUI();
  }

  /**
   * Set theme and save preference
   */
  setTheme(theme) {
    document.body.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    this.currentTheme = theme;
    
    // Dispatch custom event for other components
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
  }

  /**
   * Update theme toggle button UI to reflect current theme
   */
  updateThemeToggleUI() {
    const toggle = document.getElementById('theme-toggle');
    const icon = document.getElementById('theme-icon');
    const label = document.getElementById('theme-label');
    
    if (!toggle || !icon || !label) return;
    
    const isDark = this.currentTheme === 'dark' || 
                   (!this.currentTheme && window.matchMedia('(prefers-color-scheme: dark)').matches);
    
    if (isDark) {
      icon.textContent = '☀';
      label.textContent = 'Light';
    } else {
      icon.textContent = '☾';
      label.textContent = 'Dark';
    }
  }

  /**
   * Toggle between light and dark themes
   */
  toggleTheme() {
    const currentTheme = localStorage.getItem('theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    this.setTheme(newTheme);
    this.updateThemeToggleUI();
  }

  /**
   * Setup all event listeners
   */
  setupEventListeners() {
    // Theme toggle
    document.getElementById('theme-toggle')?.addEventListener('click', () => this.toggleTheme());
    
    // CTA button
    document.getElementById('cta-start')?.addEventListener('click', () => this.goToEditor('start-fresh'));
    
    // Landing page - Entry buttons
    document.querySelector('.entry-start-fresh')?.addEventListener('click', 
      () => this.goToEditor('start-fresh'));
    document.querySelector('.entry-browse')?.addEventListener('click', 
      () => this.goToEditor('browse-files'));
    document.querySelector('.entry-drag-drop')?.addEventListener('click', 
      () => this.goToEditor('drag-drop'));

    // Landing page - Layout selection
    document.querySelectorAll('.layout-item').forEach(card => {
      card.addEventListener('click', (e) => {
        const layout = e.currentTarget.getAttribute('data-layout');
        this.goToEditor('layout-selected', layout);
      });
    });

    // Landing page - Drag and drop
    const dragZone = document.getElementById('drag-drop-zone');
    if (dragZone) {
      dragZone.addEventListener('dragover', (e) => this.handleDragOver(e));
      dragZone.addEventListener('dragleave', (e) => this.handleDragLeave(e));
      dragZone.addEventListener('drop', (e) => this.handleDrop(e));
      dragZone.addEventListener('click', () => this.browseFiles());
    }

    // File input
    const fileInput = document.getElementById('file-input');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
    }

    // Editor - Back button
    document.getElementById('back-btn')?.addEventListener('click', () => this.goToLanding());

    // Editor - Settings button
    document.getElementById('settings-btn')?.addEventListener('click', () => this.toggleSettings());
    document.getElementById('settings-close')?.addEventListener('click', () => this.toggleSettings());

    // Editor - Export button
    document.getElementById('export-btn')?.addEventListener('click', () => this.showExportDialog());

    // Editor - Menu button
    document.getElementById('menu-btn')?.addEventListener('click', () => this.toggleMenu());

    // Settings - Sliders
    this.setupSettingsListeners();

    // Theme selector in settings
    document.getElementById('theme-selector')?.addEventListener('change', (e) => {
      this.setTheme(e.target.value);
    });

    // Close menus on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeAllMenus();
      }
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
        
        // TODO: Trigger canvas update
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
        // TODO: Trigger image adjustment preview
      });
    });
  }

  /**
   * Handle drag over event
   */
  handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('drag-drop-zone')?.classList.add('drag-active');
  }

  /**
   * Handle drag leave event
   */
  handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('drag-drop-zone')?.classList.remove('drag-active');
  }

  /**
   * Handle drop event
   */
  handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    document.getElementById('drag-drop-zone')?.classList.remove('drag-active');
    
    const files = e.dataTransfer.files;
    this.processFiles(files);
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
    const files = e.target.files;
    this.processFiles(files);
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

    console.log(`Processing ${imageFiles.length} images`);
    // TODO: Load images and recommend layout
    
    // For now, go to editor
    this.goToEditor('browse-files', imageFiles);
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
    
    console.log('→ Editor view', entryPoint, data);
  }

  /**
   * Navigate to landing view
   */
  goToLanding() {
    this.closeAllMenus();
    document.body.setAttribute('data-view', 'landing');
    document.getElementById('landing').setAttribute('aria-hidden', 'false');
    document.getElementById('editor').setAttribute('aria-hidden', 'true');
    this.currentView = 'landing';
    
    console.log('← Landing view');
  }

  /**
   * Toggle settings dropdown
   */
  toggleSettings() {
    const dropdown = document.getElementById('settings-dropdown');
    const btn = document.getElementById('settings-btn');
    const isHidden = dropdown.getAttribute('aria-hidden') === 'true';
    
    // Close other menus
    this.closeMenu('menu-drawer');
    
    if (isHidden) {
      dropdown.setAttribute('aria-hidden', 'false');
      btn.setAttribute('aria-expanded', 'true');
    } else {
      dropdown.setAttribute('aria-hidden', 'true');
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  /**
   * Toggle menu drawer
   */
  toggleMenu() {
    const drawer = document.getElementById('menu-drawer');
    const btn = document.getElementById('menu-btn');
    const isHidden = drawer.getAttribute('aria-hidden') === 'true';
    
    // Close other menus
    this.closeMenu('settings-dropdown');
    
    if (isHidden) {
      drawer.setAttribute('aria-hidden', 'false');
      btn.setAttribute('aria-expanded', 'true');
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
  closeAllMenus() {
    document.getElementById('settings-dropdown')?.setAttribute('aria-hidden', 'true');
    document.getElementById('menu-drawer')?.setAttribute('aria-hidden', 'true');
    document.getElementById('adjustment-panel')?.setAttribute('aria-hidden', 'true');
    document.getElementById('floating-menu')?.setAttribute('aria-hidden', 'true');
    document.getElementById('shortcuts-modal')?.setAttribute('aria-hidden', 'true');
    
    document.getElementById('settings-btn')?.setAttribute('aria-expanded', 'false');
    document.getElementById('menu-btn')?.setAttribute('aria-expanded', 'false');
  }

  /**
   * Show export dialog (placeholder)
   */
  showExportDialog() {
    this.showToast('Export feature coming soon!', 'info');
    console.log('Export dialog would open here');
  }

  /**
   * Handle keyboard shortcuts
   */
  handleKeyboardShortcuts(e) {
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    const modKey = isMac ? e.metaKey : e.ctrlKey;

    if (modKey) {
      switch (e.key.toLowerCase()) {
        case 'z':
          if (e.shiftKey) {
            console.log('Redo');
          } else {
            console.log('Undo');
          }
          e.preventDefault();
          break;
        case 'e':
          if (this.currentView === 'editor') {
            this.showExportDialog();
          }
          e.preventDefault();
          break;
        case '?':
          this.showShortcutsModal();
          e.preventDefault();
          break;
      }
    }

    if (e.key === 'Delete' && this.currentView === 'editor') {
      console.log('Delete selected image');
      e.preventDefault();
    }
  }

  /**
   * Show shortcuts modal
   */
  showShortcutsModal() {
    const modal = document.getElementById('shortcuts-modal');
    if (modal) {
      modal.setAttribute('aria-hidden', 'false');
      modal.querySelector('.btn-close')?.addEventListener('click', () => {
        modal.setAttribute('aria-hidden', 'true');
      });
    }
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

    // Set default layout
    const defaultLayout = getLayout('grid_2x2', canvasElement.width, canvasElement.height);
    this.collage.setLayout(defaultLayout);

    // Setup editor event listeners
    this.setupEditorListeners();

    console.log('Editor initialized');
  }

  /**
   * Setup editor-specific event listeners
   */
  setupEditorListeners() {
    // Settings sliders
    document.getElementById('border-width')?.addEventListener('input', (e) => {
      this.collage.updateSettings('borderWidth', parseInt(e.target.value));
      e.target.nextElementSibling.textContent = e.target.value + 'px';
    });

    document.getElementById('border-color')?.addEventListener('input', (e) => {
      this.collage.updateSettings('borderColor', e.target.value);
    });

    document.getElementById('image-gap')?.addEventListener('input', (e) => {
      this.collage.updateSettings('imageGap', parseInt(e.target.value));
      e.target.nextElementSibling.textContent = e.target.value + 'px';
    });

    document.getElementById('corner-radius')?.addEventListener('input', (e) => {
      this.collage.updateSettings('cornerRadius', parseInt(e.target.value));
      e.target.nextElementSibling.textContent = e.target.value + 'px';
    });

    document.getElementById('bg-color')?.addEventListener('input', (e) => {
      this.collage.updateSettings('backgroundColor', e.target.value);
    });

    document.getElementById('canvas-size')?.addEventListener('change', (e) => {
      this.collage.updateSettings('canvasSize', e.target.value);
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
            this.replaceImage(imageIndex);
            break;
          case 'rotate':
            this.collage.rotateImage(imageIndex, 90);
            break;
          case 'flip':
            this.collage.flipImage(imageIndex, 'x');
            break;
          case 'crop':
            this.showAdjustmentPanel(imageIndex);
            break;
          case 'adjust':
            this.showAdjustmentPanel(imageIndex);
            break;
          case 'remove':
            this.collage.removeImage(imageIndex);
            this.collage.hideFloatingMenu();
            break;
        }
      });
    });

    // Adjustment panel sliders
    document.getElementById('adj-zoom')?.addEventListener('input', (e) => {
      const imageIndex = this.collage.selectedImageIndex;
      if (imageIndex !== null) {
        this.collage.updateImage(imageIndex, 'zoom', parseInt(e.target.value));
        e.target.nextElementSibling.textContent = e.target.value + '%';
      }
    });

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

    document.getElementById('panel-close')?.addEventListener('click', () => {
      this.hideAdjustmentPanel();
    });
  }

  /**
   * Show adjustment panel for selected image
   */
  showAdjustmentPanel(imageIndex) {
    this.collage.selectImage(imageIndex);
    const panel = document.getElementById('adjustment-panel');
    if (panel) {
      panel.setAttribute('aria-hidden', 'false');
    }
  }

  /**
   * Hide adjustment panel
   */
  hideAdjustmentPanel() {
    const panel = document.getElementById('adjustment-panel');
    if (panel) {
      panel.setAttribute('aria-hidden', 'true');
    }
  }

  /**
   * Replace image in collage
   */
  replaceImage(imageIndex) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const imageUrl = event.target.result;
          this.collage.addImage(imageUrl);
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  }

  /**
   * Load saved application state from localStorage
   */
  loadState() {
    // TODO: Load collage from IndexedDB
    // TODO: Load settings preferences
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
