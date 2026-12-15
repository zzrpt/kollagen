/**
 * CANVAS.JS - Collage Canvas Controller
 * Handles canvas rendering, image placement, and editing
 */

class CollageCanvas {
  constructor(canvasElement) {
    this.canvasElement = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    this.images = [];
    this.layout = null;
    this.settings = {
      borderWidth: 15,
      borderColor: '#ffffff',
      imageGap: 10,
      cornerRadius: 0,
      backgroundColor: '#000000',
      canvasSize: 'web-1920x1080',
    };
    this.selectedImageIndex = null;
    this.hoveredImageIndex = null;
    
    this.setupCanvasDimensions();
    this.setupEventListeners();
  }

  /**
   * Setup canvas dimensions based on preset
   */
  setupCanvasDimensions() {
    const presets = {
      'web-1920x1080': { width: 1920, height: 1080 },
      'web-1280x720': { width: 1280, height: 720 },
      'print-a4-300': { width: 2480, height: 3508 },
      'print-a3-300': { width: 3508, height: 4961 },
      'insta-square': { width: 1080, height: 1080 },
      'insta-story': { width: 1080, height: 1920 },
    };

    const size = presets[this.settings.canvasSize] || presets['web-1920x1080'];
    this.canvasElement.width = size.width;
    this.canvasElement.height = size.height;
  }

  /**
   * Setup canvas event listeners for interactivity
   */
  setupEventListeners() {
    this.canvasElement.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    this.canvasElement.addEventListener('mouseleave', (e) => this.handleMouseLeave(e));
    this.canvasElement.addEventListener('click', (e) => this.handleCanvasClick(e));
  }

  /**
   * Handle mouse move for image hover detection
   */
  handleMouseMove(e) {
    const rect = this.canvasElement.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const imageIndex = this.getImageAtPoint(x, y);
    
    if (imageIndex !== this.hoveredImageIndex) {
      this.hoveredImageIndex = imageIndex;
      this.updateFloatingMenu(imageIndex);
    }
  }

  /**
   * Handle mouse leave canvas
   */
  handleMouseLeave(e) {
    this.hoveredImageIndex = null;
    this.hideFloatingMenu();
  }

  /**
   * Handle canvas click for image selection
   */
  handleCanvasClick(e) {
    const rect = this.canvasElement.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const imageIndex = this.getImageAtPoint(x, y);
    if (imageIndex !== null) {
      this.selectImage(imageIndex);
    }
  }

  /**
   * Get image index at given canvas coordinates
   */
  getImageAtPoint(x, y) {
    if (!this.layout) return null;

    for (let i = 0; i < this.layout.cells.length; i++) {
      const cell = this.layout.cells[i];
      if (x >= cell.x && x <= cell.x + cell.width &&
          y >= cell.y && y <= cell.y + cell.height) {
        return i;
      }
    }
    return null;
  }

  /**
   * Update floating menu position and visibility
   */
  updateFloatingMenu(imageIndex) {
    const menu = document.getElementById('floating-menu');
    if (!menu) return;

    if (imageIndex !== null && imageIndex < this.images.length) {
      menu.setAttribute('aria-hidden', 'false');
      
      // Store current image index for menu actions
      menu.dataset.selectedImage = imageIndex;
    } else {
      menu.setAttribute('aria-hidden', 'true');
    }
  }

  /**
   * Hide floating menu
   */
  hideFloatingMenu() {
    const menu = document.getElementById('floating-menu');
    if (menu) {
      menu.setAttribute('aria-hidden', 'true');
    }
  }

  /**
   * Select an image
   */
  selectImage(imageIndex) {
    this.selectedImageIndex = imageIndex;
    this.render();
  }

  /**
   * Add image to collage
   */
  addImage(imageUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.images.push({
          src: imageUrl,
          img: img,
          rotation: 0,
          flip: { x: 1, y: 1 },
          zoom: 100,
          brightness: 0,
          contrast: 0,
          saturation: 0,
          opacity: 100,
        });
        this.render();
        resolve();
      };
      img.onerror = () => {
        console.error('Failed to load image:', imageUrl);
        resolve();
      };
      img.src = imageUrl;
    });
  }

  /**
   * Remove image from collage
   */
  removeImage(imageIndex) {
    this.images.splice(imageIndex, 1);
    if (this.selectedImageIndex === imageIndex) {
      this.selectedImageIndex = null;
    }
    this.render();
  }

  /**
   * Set collage layout
   */
  setLayout(layout) {
    this.layout = layout;
    this.render();
  }

  /**
   * Update settings and re-render
   */
  updateSettings(key, value) {
    this.settings[key] = value;
    if (key === 'canvasSize') {
      this.setupCanvasDimensions();
    }
    this.render();
  }

  /**
   * Render collage to canvas
   */
  render() {
    if (!this.layout) return;

    const ctx = this.ctx;
    
    // Clear canvas with background color
    ctx.fillStyle = this.settings.backgroundColor;
    ctx.fillRect(0, 0, this.canvasElement.width, this.canvasElement.height);

    // Draw each cell
    this.layout.cells.forEach((cell, index) => {
      this.drawCell(cell, index);
    });
  }

  /**
   * Draw a single cell with image
   */
  drawCell(cell, index) {
    const ctx = this.ctx;
    
    // Draw border
    ctx.fillStyle = this.settings.borderColor;
    ctx.fillRect(cell.x, cell.y, cell.width, cell.height);

    // Draw image with gap
    const gap = this.settings.imageGap;
    const innerX = cell.x + this.settings.borderWidth + gap;
    const innerY = cell.y + this.settings.borderWidth + gap;
    const innerWidth = cell.width - (this.settings.borderWidth + gap) * 2;
    const innerHeight = cell.height - (this.settings.borderWidth + gap) * 2;

    if (index < this.images.length) {
      const imageData = this.images[index];
      this.drawImage(ctx, imageData, innerX, innerY, innerWidth, innerHeight);
    } else {
      // Draw placeholder
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(innerX, innerY, innerWidth, innerHeight);
      ctx.fillStyle = '#999999';
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Empty', innerX + innerWidth / 2, innerY + innerHeight / 2);
    }

    // Highlight selected image
    if (this.selectedImageIndex === index) {
      ctx.strokeStyle = '#4169ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(cell.x, cell.y, cell.width, cell.height);
    }
  }

  /**
   * Draw image with adjustments
   */
  drawImage(ctx, imageData, x, y, width, height) {
    ctx.save();

    // Apply opacity
    ctx.globalAlpha = imageData.opacity / 100;

    // Cover image to fit cell
    const imgAspect = imageData.img.width / imageData.img.height;
    const cellAspect = width / height;
    let drawWidth, drawHeight, drawX, drawY;

    if (imgAspect > cellAspect) {
      drawHeight = height;
      drawWidth = height * imgAspect;
      drawX = x - (drawWidth - width) / 2;
      drawY = y;
    } else {
      drawWidth = width;
      drawHeight = width / imgAspect;
      drawX = x;
      drawY = y - (drawHeight - height) / 2;
    }

    // Apply zoom
    const zoom = imageData.zoom / 100;
    drawWidth *= zoom;
    drawHeight *= zoom;
    drawX = x + (width - drawWidth) / 2;
    drawY = y + (height - drawHeight) / 2;

    // Apply rotation
    if (imageData.rotation !== 0) {
      ctx.translate(x + width / 2, y + height / 2);
      ctx.rotate((imageData.rotation * Math.PI) / 180);
      ctx.translate(-(x + width / 2), -(y + height / 2));
    }

    // Apply flip
    if (imageData.flip.x !== 1 || imageData.flip.y !== 1) {
      ctx.scale(imageData.flip.x, imageData.flip.y);
    }

    // Apply brightness and contrast
    if (imageData.brightness !== 0 || imageData.contrast !== 0) {
      ctx.filter = `brightness(${100 + imageData.brightness}%) contrast(${100 + imageData.contrast}%)`;
    }

    // Draw image
    ctx.drawImage(imageData.img, drawX, drawY, drawWidth, drawHeight);
    ctx.restore();
  }

  /**
   * Rotate selected image
   */
  rotateImage(imageIndex, degrees) {
    if (imageIndex < this.images.length) {
      this.images[imageIndex].rotation = (this.images[imageIndex].rotation + degrees) % 360;
      this.render();
    }
  }

  /**
   * Flip selected image
   */
  flipImage(imageIndex, axis = 'x') {
    if (imageIndex < this.images.length) {
      if (axis === 'x') {
        this.images[imageIndex].flip.x *= -1;
      } else {
        this.images[imageIndex].flip.y *= -1;
      }
      this.render();
    }
  }

  /**
   * Update image property
   */
  updateImage(imageIndex, property, value) {
    if (imageIndex < this.images.length) {
      this.images[imageIndex][property] = value;
      this.render();
    }
  }

  /**
   * Export collage as image
   */
  exportAsImage(filename = 'collage.png') {
    this.canvasElement.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  }

  /**
   * Get collage data for saving
   */
  getCollageData() {
    return {
      layout: this.layout,
      settings: this.settings,
      images: this.images.map((img) => ({
        src: img.src,
        rotation: img.rotation,
        flip: img.flip,
        zoom: img.zoom,
        brightness: img.brightness,
        contrast: img.contrast,
        saturation: img.saturation,
        opacity: img.opacity,
      })),
    };
  }
}
