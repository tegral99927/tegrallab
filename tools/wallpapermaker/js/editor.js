/**
 * Editor Interaction & Pointer Events Controller for Wallpaper Maker
 */

export class EditorController {
  constructor(engine, canvasElement) {
    this.engine = engine;
    this.canvas = canvasElement;

    // Pointer Drag State
    this.isDragging = false;
    this.dragAction = 'none'; // 'move', 'resize', 'rotate'
    this.activeHandle = null;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.initialLayerState = null;
    this.wasAlreadySelectedText = false;
    this.hasMovedDuringDrag = false;

    this.initEvents();
  }

  initEvents() {
    this.canvas.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.canvas.addEventListener('dblclick', (e) => this.onDoubleClick(e));
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));

    // Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      // Ignore if typing in text inputs
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          this.engine.redo();
        } else {
          this.engine.undo();
        }
        if (this.onStateChanged) this.onStateChanged();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.engine.redo();
        if (this.onStateChanged) this.onStateChanged();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        const sel = this.engine.getSelectedLayer();
        if (sel && !sel.locked) {
          this.engine.removeLayer(sel.id);
          if (this.onStateChanged) this.onStateChanged();
        }
      }
    });
  }

  // Convert client viewport coordinates to Canvas local coordinates
  getCanvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;

    const x = ((clientX - rect.left) / rect.width) * this.engine.width;
    const y = ((clientY - rect.top) / rect.height) * this.engine.height;
    return { x, y };
  }

  onDoubleClick(e) {
    if (this.engine.previewMode !== 'none') return;
    const coords = this.getCanvasCoords(e);
    for (let i = this.engine.layers.length - 1; i >= 0; i--) {
      const layer = this.engine.layers[i];
      if (!layer.visible || layer.locked) continue;
      if (this.hitTestLayer(coords.x, coords.y, layer)) {
        if (layer.type === 'text' && this.onTextEditRequest) {
          this.engine.selectedLayerId = layer.id;
          this.onTextEditRequest(layer);
        }
        break;
      }
    }
  }

  onPointerDown(e) {
    if (this.onBeforePointerDown) this.onBeforePointerDown();
    const coords = this.getCanvasCoords(e);
    const sel = this.engine.getSelectedLayer();
    this.wasAlreadySelectedText = false;
    this.hasMovedDuringDrag = false;

    // 1. Check if hit selection handles
    if (sel && !sel.locked && this.engine.previewMode === 'none') {
      const handleHit = this.hitTestHandles(coords.x, coords.y, sel);
      if (handleHit) {
        this.isDragging = true;
        this.dragAction = handleHit.action;
        this.activeHandle = handleHit.handle;
        this.dragStartX = coords.x;
        this.dragStartY = coords.y;
        this.initialLayerState = { ...sel };
        return;
      }
    }

    // 2. Check if hit any layer (from top to bottom)
    let hitLayer = null;
    for (let i = this.engine.layers.length - 1; i >= 0; i--) {
      const layer = this.engine.layers[i];
      if (!layer.visible || layer.locked) continue;
      if (this.hitTestLayer(coords.x, coords.y, layer)) {
        hitLayer = layer;
        break;
      }
    }

    if (hitLayer) {
      if (sel && sel.id === hitLayer.id && hitLayer.type === 'text' && this.engine.previewMode === 'none') {
        this.wasAlreadySelectedText = true;
      }
      this.engine.selectedLayerId = hitLayer.id;
      this.isDragging = true;
      this.dragAction = 'move';
      this.dragStartX = coords.x;
      this.dragStartY = coords.y;
      this.initialLayerState = { ...hitLayer };
    } else {
      // Clicked on blank background
      this.engine.selectedLayerId = null;
    }

    this.engine.requestRender();
    if (this.onStateChanged) this.onStateChanged();
  }

  onPointerMove(e) {
    if (!this.isDragging) return;

    const coords = this.getCanvasCoords(e);
    const sel = this.engine.getSelectedLayer();
    if (!sel || !this.initialLayerState) return;

    const dx = coords.x - this.dragStartX;
    const dy = coords.y - this.dragStartY;

    if (Math.hypot(dx, dy) > 4 / Math.max(0.1, this.engine.scale || 1)) {
      this.hasMovedDuringDrag = true;
    }

    if (this.dragAction === 'move') {
      let targetX = this.initialLayerState.x + dx;
      let targetY = this.initialLayerState.y + dy;

      // Snapping to Center Lines
      if (this.engine.snapEnabled) {
        const threshold = 16;
        if (Math.abs(targetX - this.engine.width / 2) < threshold) {
          targetX = this.engine.width / 2;
        }
        if (Math.abs(targetY - this.engine.height / 2) < threshold) {
          targetY = this.engine.height / 2;
        }
      }

      sel.x = Math.round(targetX);
      sel.y = Math.round(targetY);
    } else if (this.dragAction === 'resize') {
      // Simple uniform/box resize from center
      const currentDist = Math.hypot(coords.x - sel.x, coords.y - sel.y);
      const initDist = Math.hypot(this.dragStartX - sel.x, this.dragStartY - sel.y);
      const factor = currentDist / (initDist || 1);

      sel.width = Math.max(20, Math.round(this.initialLayerState.width * factor));
      sel.height = Math.max(20, Math.round(this.initialLayerState.height * factor));
    } else if (this.dragAction === 'rotate') {
      const angleRad = Math.atan2(coords.y - sel.y, coords.x - sel.x);
      let deg = Math.round((angleRad * 180) / Math.PI) + 90;
      if (e.shiftKey) {
        // Snap to 15 degrees increments
        deg = Math.round(deg / 15) * 15;
      }
      sel.rotation = (deg + 360) % 360;
    }

    this.engine.requestRender();
    if (this.onStateChanged) this.onStateChanged();
  }

  onPointerUp() {
    if (this.isDragging) {
      const shouldOpenInlineEdit =
        this.dragAction === 'move' &&
        this.wasAlreadySelectedText &&
        !this.hasMovedDuringDrag;
      const sel = this.engine.getSelectedLayer();

      this.isDragging = false;
      this.dragAction = 'none';
      this.activeHandle = null;
      this.wasAlreadySelectedText = false;
      this.hasMovedDuringDrag = false;

      if (shouldOpenInlineEdit && sel && sel.type === 'text' && !sel.locked && this.onTextEditRequest) {
        this.onTextEditRequest(sel);
        return;
      }

      if (this.hasMovedDuringDrag || this.initialLayerState) {
        this.engine.saveState();
      }
      if (this.onStateChanged) this.onStateChanged();
    }
  }

  hitTestLayer(x, y, layer) {
    // Un-rotate and translate point
    const dx = x - layer.x;
    const dy = y - layer.y;
    const rad = -((layer.rotation || 0) * Math.PI) / 180;
    const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);

    // Give a generous hit testing margin especially for thin text/lines
    const halfW = Math.max(30, (layer.width || 100) / 2 + 10);
    const halfH = Math.max(20, (layer.height || 100) / 2 + 10);

    return Math.abs(rx) <= halfW && Math.abs(ry) <= halfH;
  }

  hitTestHandles(x, y, layer) {
    const dx = x - layer.x;
    const dy = y - layer.y;
    const rad = -((layer.rotation || 0) * Math.PI) / 180;
    const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);

    const invScale = 1 / Math.max(0.1, this.engine.scale || 1);
    const halfW = (layer.width || 100) / 2;
    const halfH = (layer.height || 100) / 2;
    const tol = Math.max(16, 16 * invScale);
    const rotateOffset = Math.max(20, 24 * invScale);

    // Check Rotate Handle (top center)
    if (Math.hypot(rx, ry - (-halfH - rotateOffset)) < tol) {
      return { action: 'rotate', handle: 'top-rotate' };
    }

    // Check Corners
    const corners = [
      { x: -halfW, y: -halfH, handle: 'tl' },
      { x: halfW, y: -halfH, handle: 'tr' },
      { x: halfW, y: halfH, handle: 'br' },
      { x: -halfW, y: halfH, handle: 'bl' }
    ];

    for (const c of corners) {
      if (Math.hypot(rx - c.x, ry - c.y) < tol) {
        return { action: 'resize', handle: c.handle };
      }
    }

    return null;
  }
}
