/**
 * Canvas Rendering Engine for Wallpaper Maker
 */

export class CanvasEngine {
  constructor(canvasElement) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d');
    
    // Virtual Dimensions (Output resolution)
    this.width = 1920;
    this.height = 1080;

    // Display scale & viewport
    this.scale = 1;
    this.panX = 0;
    this.panY = 0;

    // Background configuration
    this.background = {
      type: 'gradient', // 'solid', 'gradient', 'pattern'
      color: '#0f172a',
      subType: 'linear', // 'linear', 'radial', 'conic'
      angle: 135,
      stops: [
        { color: '#0f172a', pos: 0 },
        { color: '#1e293b', pos: 0.5 },
        { color: '#0284c7', pos: 1 }
      ],
      // Pattern
      patternType: 'grid', // 'dots', 'stripes', 'grid', 'checker', 'triangles', 'hex', 'waves', 'noise', 'stars'
      baseColor: '#0f172a',
      patternColor: 'rgba(56, 189, 248, 0.15)',
      density: 20,
      size: 40,
      opacity: 1
    };

    // Layer stack (Top to bottom or bottom to top: we render index 0 to N-1)
    this.layers = [];
    this.selectedLayerId = null;
    this.editingTextLayerId = null;

    // Overlays & Guides
    this.showGrid = false;
    this.showCenterLines = false;
    this.snapEnabled = true;
    this.previewMode = 'none'; // 'none', 'pc_desktop', 'sp_lock', 'sp_home'

    // History for Undo / Redo
    this.history = [];
    this.historyIndex = -1;
    this.maxHistory = 30;

    // Image Cache
    this.imageCache = new Map();

    this.saveState();
  }

  // --- History Management ---
  saveState() {
    // Truncate future states if we were in the middle
    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }

    const snapshot = JSON.stringify({
      width: this.width,
      height: this.height,
      background: this.background,
      layers: this.layers
    });

    // Don't save duplicate identical states
    if (this.history.length > 0 && this.history[this.historyIndex] === snapshot) {
      return;
    }

    this.history.push(snapshot);
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    } else {
      this.historyIndex++;
    }
  }

  undo() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.restoreState(this.history[this.historyIndex]);
      return true;
    }
    return false;
  }

  redo() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.restoreState(this.history[this.historyIndex]);
      return true;
    }
    return false;
  }

  restoreState(snapshotStr) {
    try {
      const state = JSON.parse(snapshotStr);
      this.width = state.width;
      this.height = state.height;
      this.background = state.background;
      this.layers = state.layers;
      this.requestRender();
    } catch (e) {
      console.error('Failed to restore history state', e);
    }
  }

  // --- Resolution & Sizing ---
  setResolution(width, height) {
    if (this.width === width && this.height === height) return;
    this.width = Math.max(100, Math.min(8192, parseInt(width, 10)));
    this.height = Math.max(100, Math.min(8192, parseInt(height, 10)));
    this.saveState();
    this.fitToScreen();
    this.requestRender();
  }

  fitToScreen() {
    const stage = document.getElementById('canvasContainer');
    let innerW = 0;
    let innerH = 0;

    if (stage) {
      const style = window.getComputedStyle(stage);
      const padX = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const padY = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      innerW = stage.clientWidth - padX;
      innerH = stage.clientHeight - padY;
    }

    if (innerW <= 60 || innerH <= 60) {
      const isMobile = window.innerWidth <= 768;
      innerW = isMobile ? window.innerWidth - 32 : Math.max(240, window.innerWidth - 660);
      innerH = isMobile ? Math.round(window.innerHeight * 0.5) - 32 : Math.max(200, window.innerHeight - 140);
    }

    // Leave a small safety margin so fit mode never triggers scrollbars or resize loops
    const availW = Math.max(120, innerW - 8);
    const availH = Math.max(120, innerH - 8);

    const scaleX = availW / this.width;
    const scaleY = availH / this.height;
    this.baseFitScale = Math.min(scaleX, scaleY);
    this.zoomMultiplier = 1;

    this.updateCanvasDisplaySize();

    if (stage) {
      stage.scrollLeft = 0;
      stage.scrollTop = 0;
    }
  }

  setZoomMultiplier(mult) {
    this.zoomMultiplier = mult;
    this.updateCanvasDisplaySize();
  }

  updateCanvasDisplaySize() {
    if (this.canvas.width !== this.width) {
      this.canvas.width = this.width;
    }
    if (this.canvas.height !== this.height) {
      this.canvas.height = this.height;
    }

    const base = this.baseFitScale || 0.25;
    const mult = this.zoomMultiplier || 1;
    this.scale = base * mult;

    const dispWidth = Math.max(40, Math.floor(this.width * this.scale));
    const dispHeight = Math.max(40, Math.floor(this.height * this.scale));

    this.canvas.style.width = `${dispWidth}px`;
    this.canvas.style.height = `${dispHeight}px`;

    const viewport = document.getElementById('canvasViewport');
    if (viewport) {
      viewport.style.width = `${dispWidth}px`;
      viewport.style.height = `${dispHeight}px`;
    }
  }

  // --- Layer Operations ---
  addLayer(layer) {
    layer.id = layer.id || 'layer_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    layer.opacity = layer.opacity !== undefined ? layer.opacity : 1;
    layer.rotation = layer.rotation || 0;
    layer.visible = layer.visible !== undefined ? layer.visible : true;
    layer.locked = layer.locked || false;

    this.layers.push(layer);
    this.selectedLayerId = layer.id;
    this.saveState();
    this.requestRender();
    return layer;
  }

  getSelectedLayer() {
    return this.layers.find(l => l.id === this.selectedLayerId) || null;
  }

  removeLayer(id) {
    if (!id && this.selectedLayerId) {
      id = this.selectedLayerId;
    }
    if (!id) return;
    if (this.editingTextLayerId === id) {
      this.editingTextLayerId = null;
    }
    this.layers = this.layers.filter(l => l.id !== id);
    if (this.selectedLayerId === id) {
      this.selectedLayerId = this.layers.length > 0 ? this.layers[this.layers.length - 1].id : null;
    }
    this.saveState();
    this.requestRender();
  }

  duplicateLayer(id) {
    const layer = this.layers.find(l => l.id === id);
    if (!layer) return;
    const copy = JSON.parse(JSON.stringify(layer));
    copy.id = 'layer_' + Date.now();
    copy.name = (copy.name || 'レイヤー') + ' (コピー)';
    copy.x += 20;
    copy.y += 20;
    this.layers.push(copy);
    this.selectedLayerId = copy.id;
    this.saveState();
    this.requestRender();
  }

  moveLayerOrder(id, direction) {
    const idx = this.layers.findIndex(l => l.id === id);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= this.layers.length) return;
    const temp = this.layers[idx];
    this.layers[idx] = this.layers[targetIdx];
    this.layers[targetIdx] = temp;
    this.saveState();
    this.requestRender();
  }

  bringToFront(id) {
    const idx = this.layers.findIndex(l => l.id === id);
    if (idx === -1 || idx === this.layers.length - 1) return;
    const item = this.layers.splice(idx, 1)[0];
    this.layers.push(item);
    this.saveState();
    this.requestRender();
  }

  sendToBack(id) {
    const idx = this.layers.findIndex(l => l.id === id);
    if (idx === -1 || idx === 0) return;
    const item = this.layers.splice(idx, 1)[0];
    this.layers.unshift(item);
    this.saveState();
    this.requestRender();
  }

  // --- Rendering Pipeline ---
  requestRender() {
    if (!this._renderPending) {
      this._renderPending = true;
      requestAnimationFrame(() => {
        this._renderPending = false;
        this.render();
      });
    }
  }

  render() {
    this.renderToContext(this.ctx, this.width, this.height, true);
  }

  /**
   * Core rendering method that can output to either the main UI canvas or an export canvas
   */
  renderToContext(ctx, width, height, isInteractive = false) {
    ctx.clearRect(0, 0, width, height);

    // 1. Render Background
    this.drawBackground(ctx, width, height);

    // 2. Render Layers
    for (const layer of this.layers) {
      if (!layer.visible) continue;
      if (isInteractive && layer.type === 'text' && layer.id === this.editingTextLayerId) {
        this.measureTextLayer(layer);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = (layer.opacity !== undefined ? layer.opacity : 1);
      
      this.drawLayer(ctx, layer);
      
      ctx.restore();
    }

    // 3. Render Interactive UI (Selection Box & Handles, Grids, Center Lines, Mockup Overlay)
    if (isInteractive) {
      if (this.showGrid) this.drawGridOverlay(ctx, width, height);
      if (this.showCenterLines) this.drawCenterLines(ctx, width, height);
      if (this.previewMode !== 'none') this.drawMockupOverlay(ctx, width, height);

      const selected = this.getSelectedLayer();
      if (selected && !selected.locked && this.previewMode === 'none' && selected.id !== this.editingTextLayerId) {
        this.drawSelectionHandle(ctx, selected);
      }
    }
  }

  // --- Background Drawing ---
  drawBackground(ctx, w, h) {
    const bg = this.background;
    if (bg.type === 'solid') {
      ctx.fillStyle = bg.color || '#0f172a';
      ctx.fillRect(0, 0, w, h);
    } else if (bg.type === 'gradient') {
      let grad;
      if (bg.subType === 'radial') {
        const cx = w / 2;
        const cy = h / 2;
        const r = Math.max(w, h) / 1.5;
        grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      } else if (bg.subType === 'conic' && ctx.createConicGradient) {
        grad = ctx.createConicGradient((bg.angle || 0) * Math.PI / 180, w / 2, h / 2);
      } else {
        // Linear
        const angleRad = ((bg.angle || 0) - 90) * Math.PI / 180;
        const len = Math.sqrt(w * w + h * h) / 2;
        const cx = w / 2;
        const cy = h / 2;
        const x0 = cx - Math.cos(angleRad) * len;
        const y0 = cy - Math.sin(angleRad) * len;
        const x1 = cx + Math.cos(angleRad) * len;
        const y1 = cy + Math.sin(angleRad) * len;
        grad = ctx.createLinearGradient(x0, y0, x1, y1);
      }

      const stops = bg.stops || [{ color: '#0f172a', pos: 0 }, { color: '#0284c7', pos: 1 }];
      stops.forEach(s => grad.addColorStop(Math.min(1, Math.max(0, s.pos)), s.color));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (bg.type === 'pattern') {
      this.drawPatternBackground(ctx, w, h, bg);
    }
  }

  drawPatternBackground(ctx, w, h, bg) {
    ctx.fillStyle = bg.baseColor || '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = bg.patternColor || 'rgba(56, 189, 248, 0.2)';
    ctx.strokeStyle = bg.patternColor || 'rgba(56, 189, 248, 0.2)';
    ctx.globalAlpha = bg.opacity !== undefined ? bg.opacity : 1;

    const size = Math.max(10, bg.size || 40);

    if (bg.patternType === 'dots') {
      const radius = size * 0.15;
      for (let x = size / 2; x < w; x += size) {
        for (let y = size / 2; y < h; y += size) {
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (bg.patternType === 'grid') {
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += size) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += size) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    } else if (bg.patternType === 'stripes') {
      ctx.lineWidth = size / 2;
      for (let x = -h; x < w + h; x += size * 1.5) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + h, h);
        ctx.stroke();
      }
    } else if (bg.patternType === 'checker') {
      for (let x = 0; x < w; x += size) {
        for (let y = 0; y < h; y += size) {
          if ((Math.floor(x / size) + Math.floor(y / size)) % 2 === 0) {
            ctx.fillRect(x, y, size, size);
          }
        }
      }
    } else if (bg.patternType === 'stars') {
      const seed = 12345;
      let s = seed;
      const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
      const count = Math.round((w * h) / (size * size * 2));
      for (let i = 0; i < count; i++) {
        const sx = rnd() * w;
        const sy = rnd() * h;
        const r = rnd() * 2 + 0.5;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // --- Layer Object Drawing ---
  drawLayer(ctx, layer) {
    ctx.save();
    // Translation and Rotation around object center
    ctx.translate(layer.x, layer.y);
    if (layer.rotation) {
      ctx.rotate((layer.rotation * Math.PI) / 180);
    }

    if (layer.shadowBlur) {
      ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = layer.shadowBlur;
      ctx.shadowOffsetX = layer.shadowOffsetX || 0;
      ctx.shadowOffsetY = layer.shadowOffsetY || 0;
    }

    if (layer.type === 'shape') {
      this.drawShape(ctx, layer);
    } else if (layer.type === 'text') {
      this.drawText(ctx, layer);
    } else if (layer.type === 'image') {
      this.drawImage(ctx, layer);
    }

    ctx.restore();
  }

  drawShape(ctx, layer) {
    const w = layer.width || 100;
    const h = layer.height || 100;
    const halfW = w / 2;
    const halfH = h / 2;

    ctx.fillStyle = layer.fill || 'transparent';
    ctx.strokeStyle = layer.stroke || 'transparent';
    ctx.lineWidth = layer.strokeWidth || 0;

    ctx.beginPath();
    if (layer.shapeType === 'rect') {
      ctx.rect(-halfW, -halfH, w, h);
    } else if (layer.shapeType === 'roundRect') {
      const radius = layer.radius || 16;
      ctx.roundRect(-halfW, -halfH, w, h, radius);
    } else if (layer.shapeType === 'circle' || layer.shapeType === 'ellipse') {
      ctx.ellipse(0, 0, halfW, halfH, 0, 0, Math.PI * 2);
    } else if (layer.shapeType === 'triangle') {
      ctx.moveTo(0, -halfH);
      ctx.lineTo(halfW, halfH);
      ctx.lineTo(-halfW, halfH);
      ctx.closePath();
    } else if (layer.shapeType === 'star') {
      const spikes = 5;
      const outerRadius = halfW;
      const innerRadius = halfW * 0.45;
      let rot = (Math.PI / 2) * 3;
      let x = 0;
      let y = 0;
      const step = Math.PI / spikes;

      ctx.moveTo(0, -outerRadius);
      for (let i = 0; i < spikes; i++) {
        x = Math.cos(rot) * outerRadius;
        y = Math.sin(rot) * outerRadius;
        ctx.lineTo(x, y);
        rot += step;

        x = Math.cos(rot) * innerRadius;
        y = Math.sin(rot) * innerRadius;
        ctx.lineTo(x, y);
        rot += step;
      }
      ctx.lineTo(0, -outerRadius);
      ctx.closePath();
    }

    if (layer.fill && layer.fill !== 'transparent') ctx.fill();
    if (layer.stroke && layer.stroke !== 'transparent' && layer.strokeWidth > 0) ctx.stroke();
  }

  measureTextLayer(layer) {
    if (!layer || layer.type !== 'text') return;
    const ctx = this.ctx;
    const fontSize = layer.fontSize || 48;
    const fontFamily = layer.fontFamily || 'sans-serif';
    const fontWeight = layer.fontWeight || 'normal';
    const fontStyle = layer.fontStyle || 'normal';

    ctx.save();
    ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
    if (layer.letterSpacing && ctx.letterSpacing !== undefined) {
      ctx.letterSpacing = `${layer.letterSpacing}px`;
    }
    const rawText = layer.text !== undefined ? String(layer.text) : '';
    const lines = (rawText.length > 0 ? rawText : ' ').split('\n');
    const lineHeight = fontSize * (layer.lineHeight || 1.3);
    const totalHeight = lines.length * lineHeight;

    let maxLineWidth = 0;
    lines.forEach(line => {
      const metrics = ctx.measureText(line || ' ');
      if (metrics.width > maxLineWidth) maxLineWidth = metrics.width;
    });
    ctx.restore();

    layer.width = Math.max(Math.round(fontSize * 1.5), Math.round(maxLineWidth + fontSize * 0.4));
    layer.height = Math.max(Math.round(fontSize * 1.2), Math.round(totalHeight + fontSize * 0.2));
  }

  drawText(ctx, layer) {
    const fontSize = layer.fontSize || 48;
    const fontFamily = layer.fontFamily || 'sans-serif';
    const fontWeight = layer.fontWeight || 'normal';
    const fontStyle = layer.fontStyle || 'normal';

    ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
    ctx.textAlign = layer.align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = layer.color || '#ffffff';

    if (layer.letterSpacing && ctx.letterSpacing !== undefined) {
      ctx.letterSpacing = `${layer.letterSpacing}px`;
    }

    const lines = (layer.text !== undefined ? String(layer.text) : 'テキスト').split('\n');
    const lineHeight = fontSize * (layer.lineHeight || 1.3);
    const totalHeight = lines.length * lineHeight;
    let startY = -(totalHeight / 2) + (lineHeight / 2);

    // Calculate actual bounds for text selection & hit testing
    let maxLineWidth = 0;
    lines.forEach(line => {
      const metrics = ctx.measureText(line);
      if (metrics.width > maxLineWidth) maxLineWidth = metrics.width;
    });
    layer.width = Math.max(20, Math.round(maxLineWidth + fontSize * 0.4));
    layer.height = Math.max(20, Math.round(totalHeight + fontSize * 0.2));

    lines.forEach((line, idx) => {
      const currY = startY + (idx * lineHeight);
      if (layer.stroke && layer.stroke !== 'transparent' && layer.strokeWidth > 0) {
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = layer.strokeWidth;
        ctx.strokeText(line, 0, currY);
      }
      ctx.fillText(line, 0, currY);
    });
  }

  drawImage(ctx, layer) {
    if (!layer.imageSrc) return;

    let img = this.imageCache.get(layer.imageSrc);
    if (!img) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = layer.imageSrc;
      img.onload = () => this.requestRender();
      this.imageCache.set(layer.imageSrc, img);
      return;
    }

    if (!img.complete || img.naturalWidth === 0) return;

    const w = layer.width || img.naturalWidth;
    const h = layer.height || img.naturalHeight;

    // Apply Filter if present
    const filters = [];
    if (layer.filterBrightness !== undefined && layer.filterBrightness !== 100) filters.push(`brightness(${layer.filterBrightness}%)`);
    if (layer.filterContrast !== undefined && layer.filterContrast !== 100) filters.push(`contrast(${layer.filterContrast}%)`);
    if (layer.filterSaturate !== undefined && layer.filterSaturate !== 100) filters.push(`saturate(${layer.filterSaturate}%)`);
    if (layer.filterHueRotate) filters.push(`hue-rotate(${layer.filterHueRotate}deg)`);
    if (layer.filterBlur) filters.push(`blur(${layer.filterBlur}px)`);
    if (layer.filterGrayscale) filters.push(`grayscale(${layer.filterGrayscale}%)`);
    if (layer.filterSepia) filters.push(`sepia(${layer.filterSepia}%)`);
    if (layer.filterInvert) filters.push(`invert(${layer.filterInvert}%)`);

    if (filters.length > 0) {
      ctx.filter = filters.join(' ');
    }

    ctx.save();
    if (layer.flipH || layer.flipV) {
      ctx.scale(layer.flipH ? -1 : 1, layer.flipV ? -1 : 1);
    }
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    ctx.filter = 'none';
  }

  // --- Interactive Overlays ---
  drawSelectionHandle(ctx, layer) {
    ctx.save();
    ctx.translate(layer.x, layer.y);
    if (layer.rotation) ctx.rotate((layer.rotation * Math.PI) / 180);

    const w = (layer.width || 100);
    const h = (layer.height || 100);
    const halfW = w / 2;
    const halfH = h / 2;

    const invScale = 1 / Math.max(0.1, this.scale || 1);
    const lineW = Math.max(1.5, 2 * invScale);
    const handleSize = Math.max(8, 10 * invScale);
    const rotateOffset = Math.max(20, 24 * invScale);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = lineW;
    ctx.setLineDash([6 * invScale, 4 * invScale]);
    ctx.strokeRect(-halfW, -halfH, w, h);

    // Handles
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = lineW;

    const corners = [
      { x: -halfW, y: -halfH },
      { x: halfW, y: -halfH },
      { x: halfW, y: halfH },
      { x: -halfW, y: halfH }
    ];

    corners.forEach(c => {
      ctx.fillRect(c.x - handleSize / 2, c.y - handleSize / 2, handleSize, handleSize);
      ctx.strokeRect(c.x - handleSize / 2, c.y - handleSize / 2, handleSize, handleSize);
    });

    // Top Rotate handle
    ctx.beginPath();
    ctx.moveTo(0, -halfH);
    ctx.lineTo(0, -halfH - rotateOffset);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -halfH - rotateOffset, Math.max(5, 6 * invScale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  drawGridOverlay(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    const step = 80;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCenterLines(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    // Horizontal center
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    // Vertical center
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.restore();
  }

  drawMockupOverlay(ctx, w, h) {
    ctx.save();
    if (this.previewMode === 'pc_desktop') {
      // Taskbar at bottom
      const tbHeight = Math.max(48, h * 0.045);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(0, h - tbHeight, w, tbHeight);

      // Start button & app icons
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(w / 2 - 60, h - tbHeight / 2, tbHeight * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.arc(w / 2, h - tbHeight / 2, tbHeight * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ec4899';
      ctx.beginPath();
      ctx.arc(w / 2 + 60, h - tbHeight / 2, tbHeight * 0.28, 0, Math.PI * 2);
      ctx.fill();

      // Desktop Icons on left
      for (let i = 0; i < 4; i++) {
        const iy = 60 + i * 100;
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.roundRect(40, iy, 56, 56, 8);
        ctx.fill();
      }
    } else if (this.previewMode === 'sp_lock') {
      // Mobile Lockscreen: Clock & Date
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = `300 ${Math.round(h * 0.08)}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('09:41', w / 2, h * 0.22);

      ctx.font = `400 ${Math.round(h * 0.02)}px -apple-system, sans-serif`;
      ctx.fillText('Monday, June 15', w / 2, h * 0.28);
    } else if (this.previewMode === 'sp_home') {
      // Mobile Homescreen: 4x6 grid of app icons & dock
      const cols = 4;
      const startX = w * 0.15;
      const gapX = (w * 0.7) / (cols - 1);
      const startY = h * 0.18;
      const gapY = h * 0.11;
      const iconSize = Math.min(w, h) * 0.11;

      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < cols; c++) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          const ix = startX + c * gapX - iconSize / 2;
          const iy = startY + r * gapY;
          ctx.beginPath();
          ctx.roundRect(ix, iy, iconSize, iconSize, iconSize * 0.25);
          ctx.fill();
        }
      }

      // Dock at bottom
      const dockH = h * 0.12;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.roundRect(w * 0.06, h - dockH - (h * 0.04), w * 0.88, dockH, 32);
      ctx.fill();
    }
    ctx.restore();
  }
}
