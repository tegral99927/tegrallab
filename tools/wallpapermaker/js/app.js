/**
 * Main Application Module for Wallpaper Maker
 */
import { CanvasEngine } from './canvas.js';
import { EditorController } from './editor.js';
import { RESOLUTION_PRESETS, TEMPLATES, RandomGenerator } from './presets.js';
import { ExportManager } from './export.js';
import { StorageManager } from './storage.js';

document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('mainCanvas');
  const engine = new CanvasEngine(canvas);
  const editor = new EditorController(engine, canvas);

  // --- UI References ---
  const zoomSelect = document.getElementById('zoomSelect');
  const presetSelect = document.getElementById('presetSelect');
  const customWidthInput = document.getElementById('customWidth');
  const customHeightInput = document.getElementById('customHeight');
  const applyCustomSizeBtn = document.getElementById('applyCustomSize');
  const switchOrientationBtn = document.getElementById('switchOrientation');
  const inlineTextToolbar = document.getElementById('inlineTextToolbar');
  const btnInlineEditText = document.getElementById('btnInlineEditText');
  const inlineTextEditor = document.getElementById('inlineTextEditor');

  // Initial setup with requestAnimationFrame and double check after DOM settles
  const initFit = () => {
    engine.fitToScreen();
    engine.requestRender();
  };
  requestAnimationFrame(initFit);
  setTimeout(initFit, 100);

  // ResizeObserver on stage to dynamically track true container dimensions (guarded against loops)
  const stageEl = document.getElementById('canvasContainer');
  let lastStageW = 0;
  let lastStageH = 0;
  if (window.ResizeObserver && stageEl) {
    const ro = new ResizeObserver(() => {
      const w = stageEl.clientWidth;
      const h = stageEl.clientHeight;
      if (w === lastStageW && h === lastStageH) return;
      lastStageW = w;
      lastStageH = h;
      if (zoomSelect && zoomSelect.value === 'fit') {
        engine.fitToScreen();
        engine.requestRender();
        updateInlineTextToolbar();
      }
    });
    ro.observe(stageEl);
  }

  window.addEventListener('resize', () => {
    if (zoomSelect && zoomSelect.value === 'fit') {
      engine.fitToScreen();
      engine.requestRender();
      updateInlineTextToolbar();
    }
  });

  // Background UI
  const bgTypeSelect = document.getElementById('bgTypeSelect');
  const bgSolidSection = document.getElementById('bgSolidSection');
  const bgGradientSection = document.getElementById('bgGradientSection');
  const bgPatternSection = document.getElementById('bgPatternSection');
  const solidColorInput = document.getElementById('solidColor');
  const solidColorText = document.getElementById('solidColorText');
  const gradSubType = document.getElementById('gradSubType');
  const gradAngle = document.getElementById('gradAngle');
  const gradAngleVal = document.getElementById('gradAngleVal');
  const gradColor1 = document.getElementById('gradColor1');
  const gradColor2 = document.getElementById('gradColor2');
  const patternType = document.getElementById('patternType');
  const patternBaseColor = document.getElementById('patternBaseColor');
  const patternColor = document.getElementById('patternColor');
  const patternSize = document.getElementById('patternSize');
  const patternSizeVal = document.getElementById('patternSizeVal');

  // Tool Tabs
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');

  // Add Layer Buttons
  const btnAddText = document.getElementById('btnAddText');
  const btnAddShape = document.getElementById('btnAddShape');
  const shapeTypeSelect = document.getElementById('shapeTypeSelect');
  const imageUploadInput = document.getElementById('imageUploadInput');

  // Properties UI
  const propLayerName = document.getElementById('propLayerName');
  const propOpacity = document.getElementById('propOpacity');
  const propOpacityVal = document.getElementById('propOpacityVal');
  const propRotation = document.getElementById('propRotation');
  const propRotationVal = document.getElementById('propRotationVal');
  const propWidth = document.getElementById('propWidth');
  const propHeight = document.getElementById('propHeight');
  const propPosX = document.getElementById('propPosX');
  const propPosY = document.getElementById('propPosY');

  // Text specific properties
  const propTextSection = document.getElementById('propTextSection');
  const propTextInput = document.getElementById('propTextInput');
  const propFontSize = document.getElementById('propFontSize');
  const propFontColor = document.getElementById('propFontColor');
  const propFontColorText = document.getElementById('propFontColorText');
  const currentColorIndicator = document.getElementById('currentColorIndicator');
  const propFontFamily = document.getElementById('propFontFamily');
  const propFontWeight = document.getElementById('propFontWeight');
  const propLetterSpacing = document.getElementById('propLetterSpacing');

  // Shape specific properties
  const propShapeSection = document.getElementById('propShapeSection');
  const propShapeFill = document.getElementById('propShapeFill');
  const propShapeStroke = document.getElementById('propShapeStroke');
  const propShapeStrokeWidth = document.getElementById('propShapeStrokeWidth');

  // Image specific properties
  const propImageSection = document.getElementById('propImageSection');
  const propBrightness = document.getElementById('propBrightness');
  const propContrast = document.getElementById('propContrast');
  const propSaturate = document.getElementById('propSaturate');
  const propBlur = document.getElementById('propBlur');
  const btnFlipH = document.getElementById('btnFlipH');
  const btnFlipV = document.getElementById('btnFlipV');
  const btnFitCover = document.getElementById('btnFitCover');
  const btnFitContain = document.getElementById('btnFitContain');

  // Layer List Container
  const layerListContainer = document.getElementById('layerList');

  // Navigation & Control Buttons
  const btnUndo = document.getElementById('btnUndo');
  const btnRedo = document.getElementById('btnRedo');
  const btnReset = document.getElementById('btnReset');
  const btnCenterH = document.getElementById('btnCenterH');
  const btnCenterV = document.getElementById('btnCenterV');
  const toggleGrid = document.getElementById('toggleGrid');
  const toggleCenterLines = document.getElementById('toggleCenterLines');
  const toggleSnap = document.getElementById('toggleSnap');
  const previewModeSelect = document.getElementById('previewModeSelect');
  const currentResDisplay = document.getElementById('currentResDisplay');

  // Export & Project Modals
  const btnOpenExport = document.getElementById('btnOpenExport');
  const modalExport = document.getElementById('modalExport');
  const btnExecuteExport = document.getElementById('btnExecuteExport');
  const exportFormat = document.getElementById('exportFormat');
  const exportQuality = document.getElementById('exportQuality');
  const exportQualityGroup = document.getElementById('exportQualityGroup');
  const exportQualityVal = document.getElementById('exportQualityVal');
  const exportFilename = document.getElementById('exportFilename');
  const exportSuccessBox = document.getElementById('exportSuccessBox');
  const exportSuccessMsg = document.getElementById('exportSuccessMsg');

  const btnOpenProjects = document.getElementById('btnOpenProjects');
  const modalProjects = document.getElementById('modalProjects');
  const btnSaveProject = document.getElementById('btnSaveProject');
  const btnExportJSON = document.getElementById('btnExportJSON');
  const btnImportJSON = document.getElementById('btnImportJSON');
  const inputImportJSON = document.getElementById('inputImportJSON');
  const projectList = document.getElementById('projectList');

  // Template & Random UI
  const templateListContainer = document.getElementById('templateList');
  const btnGenerateRandom = document.getElementById('btnGenerateRandom');
  const randomComplexity = document.getElementById('randomComplexity');
  const randomSeedInput = document.getElementById('randomSeed');

  // --- Populate Preset Select ---
  RESOLUTION_PRESETS.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.name} (${p.width}×${p.height})`;
    presetSelect.appendChild(opt);
  });
  presetSelect.value = 'pc_fhd';

  // --- Populate Template Cards ---
  TEMPLATES.forEach(t => {
    const card = document.createElement('div');
    card.className = 'template-card';
    card.innerHTML = `
      <div class="template-preview" style="background: #1e293b; display:flex; align-items:center; justify-content:center; color:#38bdf8; font-size:18px;">✨</div>
      <div class="template-name">${t.name}</div>
    `;
    card.addEventListener('click', () => {
      if (confirm(`テンプレート「${t.name}」を適用しますか？現在の編集内容は上書きされます。`)) {
        const res = t.setup(engine.width, engine.height);
        engine.background = res.background;
        engine.layers = res.layers;
        engine.selectedLayerId = null;
        engine.saveState();
        engine.requestRender();
        updateUI();
      }
    });
    templateListContainer.appendChild(card);
  });

  // --- Color Palette Helper ---
  function setupPalette(containerId, inputElement) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const colors = [
      '#ffffff', '#000000', '#0f172a', '#1e293b', '#38bdf8', '#0284c7',
      '#a855f7', '#ec4899', '#f43f5e', '#ef4444', '#f59e0b', '#10b981',
      '#06b6d4', '#6366f1', '#e2e8f0', '#64748b'
    ];
    colors.forEach(col => {
      const chip = document.createElement('div');
      chip.className = 'palette-chip';
      chip.style.backgroundColor = col;
      chip.addEventListener('click', () => {
        inputElement.value = col;
        inputElement.dispatchEvent(new Event('input'));
      });
      container.appendChild(chip);
    });
  }
  setupPalette('solidPalette', solidColorInput);
  setupPalette('fontColorPalette', propFontColor);

  // --- Tab Navigation ---
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById(btn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });

  // --- Synchronize UI with Engine State ---
  function updateUI() {
    currentResDisplay.textContent = `${engine.width} × ${engine.height}`;
    customWidthInput.value = engine.width;
    customHeightInput.value = engine.height;

    // Background Controls
    bgTypeSelect.value = engine.background.type;
    bgSolidSection.style.display = engine.background.type === 'solid' ? 'block' : 'none';
    bgGradientSection.style.display = engine.background.type === 'gradient' ? 'block' : 'none';
    bgPatternSection.style.display = engine.background.type === 'pattern' ? 'block' : 'none';

    if (engine.background.type === 'solid') {
      solidColorInput.value = engine.background.color || '#0f172a';
      solidColorText.value = engine.background.color || '#0f172a';
    } else if (engine.background.type === 'gradient') {
      gradSubType.value = engine.background.subType || 'linear';
      gradAngle.value = engine.background.angle || 135;
      gradAngleVal.textContent = (engine.background.angle || 135) + '°';
      if (engine.background.stops && engine.background.stops.length >= 2) {
        gradColor1.value = engine.background.stops[0].color;
        gradColor2.value = engine.background.stops[1].color;
      }
    } else if (engine.background.type === 'pattern') {
      patternType.value = engine.background.patternType || 'grid';
      patternBaseColor.value = engine.background.baseColor || '#0f172a';
      patternColor.value = engine.background.patternColor || '#38bdf8';
      patternSize.value = engine.background.size || 40;
      patternSizeVal.textContent = (engine.background.size || 40) + 'px';
    }

    // Selected Layer Properties
    const sel = engine.getSelectedLayer();
    const rightSidebar = document.querySelector('.right-sidebar');
    if (!sel) {
      document.getElementById('noSelectionNotice').style.display = 'block';
      document.getElementById('propertyControls').style.display = 'none';
    } else {
      document.getElementById('noSelectionNotice').style.display = 'none';
      document.getElementById('propertyControls').style.display = 'block';

      propLayerName.value = sel.name || 'レイヤー';
      propOpacity.value = Math.round((sel.opacity !== undefined ? sel.opacity : 1) * 100);
      propOpacityVal.textContent = propOpacity.value + '%';
      propRotation.value = sel.rotation || 0;
      propRotationVal.textContent = (sel.rotation || 0) + '°';
      propWidth.value = sel.width || 100;
      propHeight.value = sel.height || 100;
      propPosX.value = sel.x;
      propPosY.value = sel.y;

      propTextSection.style.display = sel.type === 'text' ? 'block' : 'none';
      propShapeSection.style.display = sel.type === 'shape' ? 'block' : 'none';
      propImageSection.style.display = sel.type === 'image' ? 'block' : 'none';

      if (sel.type === 'text') {
        propTextInput.value = sel.text || '';
        propFontSize.value = sel.fontSize || 48;
        propFontColor.value = sel.color || '#ffffff';
        if (propFontColorText) propFontColorText.value = sel.color || '#ffffff';
        if (currentColorIndicator) currentColorIndicator.style.backgroundColor = sel.color || '#ffffff';
        propFontFamily.value = sel.fontFamily || 'sans-serif';
        propFontWeight.value = sel.fontWeight || 'normal';
        propLetterSpacing.value = sel.letterSpacing || 0;
      } else if (sel.type === 'shape') {
        propShapeFill.value = sel.fill || '#38bdf8';
        propShapeStroke.value = sel.stroke || '#ffffff';
        propShapeStrokeWidth.value = sel.strokeWidth || 0;
      } else if (sel.type === 'image') {
        propBrightness.value = sel.filterBrightness !== undefined ? sel.filterBrightness : 100;
        propContrast.value = sel.filterContrast !== undefined ? sel.filterContrast : 100;
        propSaturate.value = sel.filterSaturate !== undefined ? sel.filterSaturate : 100;
        propBlur.value = sel.filterBlur !== undefined ? sel.filterBlur : 0;
      }
    }

    renderLayerList();
    updateInlineTextToolbar();
  }
  editor.onStateChanged = updateUI;

  // --- Inline Text Editing on Canvas ---
  function positionInlineTextEditor(layer) {
    if (!inlineTextEditor || !layer) return;
    const scale = engine.scale || 1;
    const fontSizePx = Math.max(12, Math.round((layer.fontSize || 48) * scale));
    const lineHeight = layer.lineHeight || 1.3;
    const letterSpacingPx = (layer.letterSpacing || 0) * scale;

    engine.measureTextLayer(layer);
    const boxW = Math.max(120, Math.round((layer.width || 160) * scale) + 24);
    const lines = String(inlineTextEditor.value || ' ').split('\n');
    const minH = Math.round(lines.length * fontSizePx * lineHeight + 16);
    const boxH = Math.max(minH, Math.round((layer.height || 60) * scale) + 12);

    inlineTextEditor.style.left = `${Math.round(layer.x * scale)}px`;
    inlineTextEditor.style.top = `${Math.round(layer.y * scale)}px`;
    inlineTextEditor.style.width = `${boxW}px`;
    inlineTextEditor.style.height = `${boxH}px`;
    inlineTextEditor.style.fontSize = `${fontSizePx}px`;
    inlineTextEditor.style.fontFamily = layer.fontFamily || 'sans-serif';
    inlineTextEditor.style.fontWeight = layer.fontWeight || 'normal';
    inlineTextEditor.style.fontStyle = layer.fontStyle || 'normal';
    inlineTextEditor.style.color = layer.color || '#ffffff';
    inlineTextEditor.style.textAlign = layer.align || 'center';
    inlineTextEditor.style.lineHeight = String(lineHeight);
    inlineTextEditor.style.letterSpacing = `${letterSpacingPx}px`;
    inlineTextEditor.style.transform = `translate(-50%, -50%) rotate(${layer.rotation || 0}deg)`;
  }

  function updateInlineTextToolbar() {
    if (!inlineTextToolbar) return;
    const sel = engine.getSelectedLayer();
    if (
      !sel ||
      sel.type !== 'text' ||
      sel.locked ||
      !sel.visible ||
      engine.previewMode !== 'none' ||
      engine.editingTextLayerId === sel.id
    ) {
      inlineTextToolbar.style.display = 'none';
      return;
    }

    const scale = engine.scale || 1;
    const dispW = Math.round(engine.width * scale);
    const dispH = Math.round(engine.height * scale);
    const halfH = ((sel.height || 60) * scale) / 2;
    let left = Math.round(sel.x * scale);
    let top = Math.round(sel.y * scale + halfH + 10);

    // Keep toolbar inside canvas viewport bounds
    left = Math.max(76, Math.min(Math.max(76, dispW - 76), left));
    if (top > dispH - 36) {
      top = Math.max(8, Math.round(sel.y * scale - halfH - 42));
    }

    inlineTextToolbar.style.left = `${left}px`;
    inlineTextToolbar.style.top = `${top}px`;
    inlineTextToolbar.style.display = 'flex';
  }

  function openInlineTextEditor(layer) {
    if (!inlineTextEditor || !layer || layer.type !== 'text' || layer.locked || engine.previewMode !== 'none') return;
    engine.selectedLayerId = layer.id;
    engine.editingTextLayerId = layer.id;
    if (inlineTextToolbar) inlineTextToolbar.style.display = 'none';

    const currentText = layer.text !== undefined ? String(layer.text) : '';
    inlineTextEditor.value = currentText;
    positionInlineTextEditor(layer);
    inlineTextEditor.style.display = 'block';
    engine.requestRender();

    requestAnimationFrame(() => {
      inlineTextEditor.focus();
      if (currentText === 'Sample Text') {
        inlineTextEditor.select();
      } else {
        inlineTextEditor.setSelectionRange(currentText.length, currentText.length);
      }
    });
  }

  function closeInlineTextEditor(commit = true) {
    if (!engine.editingTextLayerId) return;
    const layer = engine.layers.find(l => l.id === engine.editingTextLayerId);
    if (commit && layer && inlineTextEditor) {
      layer.text = inlineTextEditor.value;
      engine.measureTextLayer(layer);
    }
    engine.editingTextLayerId = null;
    if (inlineTextEditor) {
      inlineTextEditor.style.display = 'none';
    }
    if (commit) {
      engine.saveState();
    }
    engine.requestRender();
    updateUI();
  }

  editor.onTextEditRequest = (layer) => openInlineTextEditor(layer);
  editor.onBeforePointerDown = () => {
    if (engine.editingTextLayerId) {
      closeInlineTextEditor(true);
    }
  };

  if (btnInlineEditText) {
    btnInlineEditText.addEventListener('pointerdown', (e) => e.stopPropagation());
    btnInlineEditText.addEventListener('click', (e) => {
      e.stopPropagation();
      const sel = engine.getSelectedLayer();
      if (sel && sel.type === 'text') {
        openInlineTextEditor(sel);
      }
    });
  }

  if (inlineTextEditor) {
    inlineTextEditor.addEventListener('pointerdown', (e) => e.stopPropagation());
    inlineTextEditor.addEventListener('input', () => {
      const layer = engine.layers.find(l => l.id === engine.editingTextLayerId);
      if (layer && layer.type === 'text') {
        layer.text = inlineTextEditor.value;
        propTextInput.value = layer.text;
        positionInlineTextEditor(layer);
      }
    });
    inlineTextEditor.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
        e.preventDefault();
        closeInlineTextEditor(true);
      }
    });
    inlineTextEditor.addEventListener('blur', () => {
      closeInlineTextEditor(true);
    });
  }

  // --- Render Layer List in Sidebar ---
  function renderLayerList() {
    layerListContainer.innerHTML = '';
    // Render from top (last item) to bottom (first item)
    for (let i = engine.layers.length - 1; i >= 0; i--) {
      const layer = engine.layers[i];
      const item = document.createElement('div');
      item.className = 'layer-item' + (layer.id === engine.selectedLayerId ? ' active' : '');
      item.innerHTML = `
        <span style="display:flex;align-items:center;gap:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          <span>${layer.type === 'text' ? '🔤' : layer.type === 'shape' ? '🔷' : '🖼️'}</span>
          <span>${layer.name || 'レイヤー'}</span>
        </span>
        <div class="layer-controls">
          <button class="layer-ctrl-btn btn-vis" title="表示/非表示">${layer.visible ? '👁️' : '🚫'}</button>
          <button class="layer-ctrl-btn btn-lock" title="ロック/解除">${layer.locked ? '🔒' : '🔓'}</button>
          <button class="layer-ctrl-btn btn-up" title="上へ移動">▲</button>
          <button class="layer-ctrl-btn btn-down" title="下へ移動">▼</button>
          <button class="layer-ctrl-btn btn-dup" title="複製">📄</button>
          <button class="layer-ctrl-btn btn-del" title="削除">🗑️</button>
        </div>
      `;

      item.addEventListener('click', (e) => {
        if (!e.target.closest('.layer-ctrl-btn')) {
          engine.selectedLayerId = layer.id;
          engine.requestRender();
          updateUI();
        }
      });

      item.querySelector('.btn-vis').addEventListener('click', () => {
        layer.visible = !layer.visible;
        engine.saveState();
        engine.requestRender();
        updateUI();
      });

      item.querySelector('.btn-lock').addEventListener('click', () => {
        layer.locked = !layer.locked;
        engine.saveState();
        engine.requestRender();
        updateUI();
      });

      item.querySelector('.btn-up').addEventListener('click', () => engine.moveLayerOrder(layer.id, 1));
      item.querySelector('.btn-down').addEventListener('click', () => engine.moveLayerOrder(layer.id, -1));
      item.querySelector('.btn-dup').addEventListener('click', () => engine.duplicateLayer(layer.id));
      item.querySelector('.btn-del').addEventListener('click', () => engine.removeLayer(layer.id));

      layerListContainer.appendChild(item);
    }
  }

  // --- Resolution Changes ---
  presetSelect.addEventListener('change', () => {
    const preset = RESOLUTION_PRESETS.find(p => p.id === presetSelect.value);
    if (preset) {
      closeInlineTextEditor(true);
      if (zoomSelect) zoomSelect.value = 'fit';
      engine.setResolution(preset.width, preset.height);
      updateUI();
    }
  });

  applyCustomSizeBtn.addEventListener('click', () => {
    const w = parseInt(customWidthInput.value, 10);
    const h = parseInt(customHeightInput.value, 10);
    if (w && h) {
      closeInlineTextEditor(true);
      if (zoomSelect) zoomSelect.value = 'fit';
      engine.setResolution(w, h);
      updateUI();
    }
  });

  switchOrientationBtn.addEventListener('click', () => {
    closeInlineTextEditor(true);
    if (zoomSelect) zoomSelect.value = 'fit';
    engine.setResolution(engine.height, engine.width);
    updateUI();
  });

  // --- Background Inputs ---
  bgTypeSelect.addEventListener('change', () => {
    engine.background.type = bgTypeSelect.value;
    engine.saveState();
    engine.requestRender();
    updateUI();
  });

  solidColorInput.addEventListener('input', () => {
    engine.background.color = solidColorInput.value;
    solidColorText.value = solidColorInput.value;
    engine.requestRender();
  });
  solidColorInput.addEventListener('change', () => engine.saveState());

  solidColorText.addEventListener('change', () => {
    engine.background.color = solidColorText.value;
    solidColorInput.value = solidColorText.value;
    engine.saveState();
    engine.requestRender();
  });

  gradSubType.addEventListener('change', () => {
    engine.background.subType = gradSubType.value;
    engine.saveState();
    engine.requestRender();
  });

  gradAngle.addEventListener('input', () => {
    engine.background.angle = parseInt(gradAngle.value, 10);
    gradAngleVal.textContent = gradAngle.value + '°';
    engine.requestRender();
  });
  gradAngle.addEventListener('change', () => engine.saveState());

  gradColor1.addEventListener('input', () => {
    engine.background.stops[0].color = gradColor1.value;
    engine.requestRender();
  });
  gradColor1.addEventListener('change', () => engine.saveState());

  gradColor2.addEventListener('input', () => {
    engine.background.stops[1].color = gradColor2.value;
    engine.requestRender();
  });
  gradColor2.addEventListener('change', () => engine.saveState());

  patternType.addEventListener('change', () => {
    engine.background.patternType = patternType.value;
    engine.saveState();
    engine.requestRender();
  });

  patternBaseColor.addEventListener('input', () => {
    engine.background.baseColor = patternBaseColor.value;
    engine.requestRender();
  });
  patternBaseColor.addEventListener('change', () => engine.saveState());

  patternColor.addEventListener('input', () => {
    engine.background.patternColor = patternColor.value;
    engine.requestRender();
  });
  patternColor.addEventListener('change', () => engine.saveState());

  patternSize.addEventListener('input', () => {
    engine.background.size = parseInt(patternSize.value, 10);
    patternSizeVal.textContent = patternSize.value + 'px';
    engine.requestRender();
  });
  patternSize.addEventListener('change', () => engine.saveState());

  // --- Add Layers ---
  btnAddText.addEventListener('click', () => {
    closeInlineTextEditor(true);
    const fontSize = Math.round(Math.min(engine.width, engine.height) * 0.06);
    const textStr = 'Sample Text';
    const estWidth = Math.round(textStr.length * fontSize * 0.7);
    const estHeight = Math.round(fontSize * 1.4);

    const newLayer = engine.addLayer({
      name: '新規テキスト',
      type: 'text',
      text: textStr,
      x: Math.round(engine.width / 2),
      y: Math.round(engine.height / 2),
      fontSize: fontSize,
      color: '#ffffff',
      fontFamily: 'sans-serif',
      fontWeight: 'bold',
      align: 'center',
      width: Math.max(120, estWidth),
      height: Math.max(40, estHeight),
      opacity: 1,
      rotation: 0
    });
    engine.measureTextLayer(newLayer);
    updateUI();
  });

  btnAddShape.addEventListener('click', () => {
    const sType = shapeTypeSelect.value;
    const size = Math.round(Math.min(engine.width, engine.height) * 0.25);
    engine.addLayer({
      name: '新規図形',
      type: 'shape',
      shapeType: sType,
      x: engine.width / 2,
      y: engine.height / 2,
      width: size,
      height: size,
      fill: '#38bdf8',
      stroke: 'transparent',
      strokeWidth: 0
    });
    updateUI();
  });

  // --- Image Upload & Drag Drop ---
  function handleImageFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        const maxDim = Math.min(engine.width, engine.height) * 0.6;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        engine.addLayer({
          name: file.name.substring(0, 16),
          type: 'image',
          imageSrc: dataUrl,
          x: engine.width / 2,
          y: engine.height / 2,
          width: w,
          height: h
        });
        updateUI();
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  imageUploadInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      handleImageFile(e.target.files[0]);
    }
  });

  // Paste from clipboard
  window.addEventListener('paste', (e) => {
    const items = (e.clipboardData || e.originalEvent.clipboardData).items;
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        handleImageFile(item.getAsFile());
        break;
      }
    }
  });

  // Canvas Drag & Drop
  canvas.addEventListener('dragover', (e) => e.preventDefault());
  canvas.addEventListener('drop', (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  });

  // --- Property Modification Listeners ---
  propLayerName.addEventListener('change', () => {
    const sel = engine.getSelectedLayer();
    if (sel) { sel.name = propLayerName.value; renderLayerList(); engine.saveState(); }
  });

  propOpacity.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel) {
      sel.opacity = parseInt(propOpacity.value, 10) / 100;
      propOpacityVal.textContent = propOpacity.value + '%';
      engine.requestRender();
    }
  });
  propOpacity.addEventListener('change', () => engine.saveState());

  propRotation.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel) {
      sel.rotation = parseInt(propRotation.value, 10);
      propRotationVal.textContent = propRotation.value + '°';
      engine.requestRender();
    }
  });
  propRotation.addEventListener('change', () => engine.saveState());

  propWidth.addEventListener('change', () => {
    const sel = engine.getSelectedLayer();
    if (sel) { sel.width = Math.max(10, parseInt(propWidth.value, 10)); engine.saveState(); engine.requestRender(); }
  });

  propHeight.addEventListener('change', () => {
    const sel = engine.getSelectedLayer();
    if (sel) { sel.height = Math.max(10, parseInt(propHeight.value, 10)); engine.saveState(); engine.requestRender(); }
  });

  propPosX.addEventListener('change', () => {
    const sel = engine.getSelectedLayer();
    if (sel) { sel.x = parseInt(propPosX.value, 10); engine.saveState(); engine.requestRender(); }
  });

  propPosY.addEventListener('change', () => {
    const sel = engine.getSelectedLayer();
    if (sel) { sel.y = parseInt(propPosY.value, 10); engine.saveState(); engine.requestRender(); }
  });

  // Text Props
  propTextInput.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'text') { sel.text = propTextInput.value; engine.requestRender(); }
  });
  propTextInput.addEventListener('change', () => engine.saveState());

  propFontSize.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'text') { sel.fontSize = parseInt(propFontSize.value, 10); engine.requestRender(); }
  });
  propFontSize.addEventListener('change', () => engine.saveState());

  propFontColor.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'text') {
      sel.color = propFontColor.value;
      if (propFontColorText) propFontColorText.value = propFontColor.value;
      if (currentColorIndicator) currentColorIndicator.style.backgroundColor = propFontColor.value;
      engine.requestRender();
    }
  });
  propFontColor.addEventListener('change', () => engine.saveState());

  if (propFontColorText) {
    propFontColorText.addEventListener('input', () => {
      const val = propFontColorText.value;
      const sel = engine.getSelectedLayer();
      if (sel && sel.type === 'text') {
        sel.color = val;
        if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
          propFontColor.value = val;
          if (currentColorIndicator) currentColorIndicator.style.backgroundColor = val;
        }
        engine.requestRender();
      }
    });
    propFontColorText.addEventListener('change', () => engine.saveState());
  }

  propFontFamily.addEventListener('change', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'text') { sel.fontFamily = propFontFamily.value; engine.saveState(); engine.requestRender(); }
  });

  propFontWeight.addEventListener('change', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'text') { sel.fontWeight = propFontWeight.value; engine.saveState(); engine.requestRender(); }
  });

  propLetterSpacing.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'text') { sel.letterSpacing = parseInt(propLetterSpacing.value, 10); engine.requestRender(); }
  });
  propLetterSpacing.addEventListener('change', () => engine.saveState());

  // Shape Props
  propShapeFill.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'shape') { sel.fill = propShapeFill.value; engine.requestRender(); }
  });
  propShapeFill.addEventListener('change', () => engine.saveState());

  propShapeStroke.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'shape') { sel.stroke = propShapeStroke.value; engine.requestRender(); }
  });
  propShapeStroke.addEventListener('change', () => engine.saveState());

  propShapeStrokeWidth.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'shape') { sel.strokeWidth = parseInt(propShapeStrokeWidth.value, 10); engine.requestRender(); }
  });
  propShapeStrokeWidth.addEventListener('change', () => engine.saveState());

  // Image Props
  propBrightness.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'image') { sel.filterBrightness = parseInt(propBrightness.value, 10); engine.requestRender(); }
  });
  propBrightness.addEventListener('change', () => engine.saveState());

  propContrast.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'image') { sel.filterContrast = parseInt(propContrast.value, 10); engine.requestRender(); }
  });
  propContrast.addEventListener('change', () => engine.saveState());

  propSaturate.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'image') { sel.filterSaturate = parseInt(propSaturate.value, 10); engine.requestRender(); }
  });
  propSaturate.addEventListener('change', () => engine.saveState());

  propBlur.addEventListener('input', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'image') { sel.filterBlur = parseInt(propBlur.value, 10); engine.requestRender(); }
  });
  propBlur.addEventListener('change', () => engine.saveState());

  btnFlipH.addEventListener('click', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'image') { sel.flipH = !sel.flipH; engine.saveState(); engine.requestRender(); }
  });

  btnFlipV.addEventListener('click', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'image') { sel.flipV = !sel.flipV; engine.saveState(); engine.requestRender(); }
  });

  btnFitCover.addEventListener('click', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'image') {
      const scale = Math.max(engine.width / sel.width, engine.height / sel.height);
      sel.width = Math.round(sel.width * scale);
      sel.height = Math.round(sel.height * scale);
      sel.x = engine.width / 2;
      sel.y = engine.height / 2;
      engine.saveState();
      engine.requestRender();
      updateUI();
    }
  });

  btnFitContain.addEventListener('click', () => {
    const sel = engine.getSelectedLayer();
    if (sel && sel.type === 'image') {
      const scale = Math.min(engine.width / sel.width, engine.height / sel.height);
      sel.width = Math.round(sel.width * scale);
      sel.height = Math.round(sel.height * scale);
      sel.x = engine.width / 2;
      sel.y = engine.height / 2;
      engine.saveState();
      engine.requestRender();
      updateUI();
    }
  });

  // Alignment & Delete Buttons
  const btnDeleteSelectedLayer = document.getElementById('btnDeleteSelectedLayer');
  if (btnDeleteSelectedLayer) {
    btnDeleteSelectedLayer.addEventListener('click', () => {
      closeInlineTextEditor(false);
      const sel = engine.getSelectedLayer();
      if (sel) {
        engine.removeLayer(sel.id);
        updateUI();
      }
    });
  }

  btnCenterH.addEventListener('click', () => {
    const sel = engine.getSelectedLayer();
    if (sel) { sel.x = Math.round(engine.width / 2); engine.saveState(); engine.requestRender(); updateUI(); }
  });

  btnCenterV.addEventListener('click', () => {
    const sel = engine.getSelectedLayer();
    if (sel) { sel.y = Math.round(engine.height / 2); engine.saveState(); engine.requestRender(); updateUI(); }
  });

  // Undo / Redo / Reset
  btnUndo.addEventListener('click', () => { closeInlineTextEditor(false); engine.undo(); updateUI(); });
  btnRedo.addEventListener('click', () => { closeInlineTextEditor(false); engine.redo(); updateUI(); });
  btnReset.addEventListener('click', () => {
    if (confirm('壁紙の内容を初期リセットしますか？')) {
      closeInlineTextEditor(false);
      engine.layers = [];
      engine.selectedLayerId = null;
      engine.background = {
        type: 'gradient',
        color: '#0f172a',
        subType: 'linear',
        angle: 135,
        stops: [{ color: '#0f172a', pos: 0 }, { color: '#0284c7', pos: 1 }]
      };
      engine.saveState();
      engine.requestRender();
      updateUI();
    }
  });

  // Overlays & Guides
  toggleGrid.addEventListener('change', () => {
    engine.showGrid = toggleGrid.checked;
    engine.requestRender();
  });

  toggleCenterLines.addEventListener('change', () => {
    engine.showCenterLines = toggleCenterLines.checked;
    engine.requestRender();
  });

  toggleSnap.addEventListener('change', () => {
    engine.snapEnabled = toggleSnap.checked;
  });

  previewModeSelect.addEventListener('change', () => {
    closeInlineTextEditor(true);
    engine.previewMode = previewModeSelect.value;
    engine.requestRender();
    updateInlineTextToolbar();
  });

  const btnZoomIn = document.getElementById('btnZoomIn');
  const btnZoomOut = document.getElementById('btnZoomOut');

  const zoomLevels = [0.5, 0.75, 1, 1.25, 1.5, 2];

  if (btnZoomIn) {
    btnZoomIn.addEventListener('click', () => {
      closeInlineTextEditor(true);
      let current = engine.zoomMultiplier || 1;
      let next = zoomLevels.find(z => z > current + 0.05) || 2;
      engine.setZoomMultiplier(next);
      zoomSelect.value = String(next);
      engine.requestRender();
      updateInlineTextToolbar();
    });
  }

  if (btnZoomOut) {
    btnZoomOut.addEventListener('click', () => {
      closeInlineTextEditor(true);
      let current = engine.zoomMultiplier || 1;
      let prev = [...zoomLevels].reverse().find(z => z < current - 0.05) || 0.5;
      engine.setZoomMultiplier(prev);
      zoomSelect.value = String(prev);
      engine.requestRender();
      updateInlineTextToolbar();
    });
  }

  zoomSelect.addEventListener('change', () => {
    closeInlineTextEditor(true);
    const val = zoomSelect.value;
    if (val === 'fit') {
      engine.setZoomMultiplier(1);
      engine.fitToScreen();
    } else {
      engine.setZoomMultiplier(parseFloat(val));
    }
    engine.requestRender();
    updateInlineTextToolbar();
  });

  // Random Wallpaper Generator
  btnGenerateRandom.addEventListener('click', () => {
    const seed = randomSeedInput.value ? parseInt(randomSeedInput.value, 10) : Math.floor(Math.random() * 999999);
    randomSeedInput.value = seed;
    const res = RandomGenerator.generate(engine.width, engine.height, {
      seed,
      complexity: parseInt(randomComplexity.value, 10)
    });
    engine.background = res.background;
    engine.layers = res.layers;
    engine.selectedLayerId = null;
    engine.saveState();
    engine.requestRender();
    updateUI();
  });

  // --- Export Modal & Execution ---
  btnOpenExport.addEventListener('click', () => {
    closeInlineTextEditor(true);
    if (exportSuccessBox) exportSuccessBox.style.display = 'none';
    modalExport.classList.add('active');
  });

  exportFormat.addEventListener('change', () => {
    exportQualityGroup.style.display = exportFormat.value === 'image/png' ? 'none' : 'block';
  });

  exportQuality.addEventListener('input', () => {
    exportQualityVal.textContent = Math.round(exportQuality.value * 100) + '%';
  });

  btnExecuteExport.addEventListener('click', async () => {
    btnExecuteExport.textContent = '書き出し中...';
    btnExecuteExport.disabled = true;
    try {
      const res = await ExportManager.exportImage(engine, {
        format: exportFormat.value,
        quality: parseFloat(exportQuality.value),
        filename: exportFilename.value || 'wallpaper'
      });
      if (exportSuccessBox && exportSuccessMsg) {
        exportSuccessMsg.textContent = `✓ 壁紙を書き出しました（${res.width} × ${res.height} / ${ExportManager.formatFileSize(res.size)}）`;
        exportSuccessBox.style.display = 'block';
      } else {
        alert(`壁紙を書き出しました！\n解像度: ${res.width} × ${res.height}\nファイルサイズ: ${ExportManager.formatFileSize(res.size)}`);
        modalExport.classList.remove('active');
      }
    } catch (err) {
      alert(err.message || 'エクスポートに失敗しました。');
    } finally {
      btnExecuteExport.textContent = 'ダウンロード';
      btnExecuteExport.disabled = false;
    }
  });

  // --- Project Management Modal ---
  async function refreshProjects() {
    projectList.innerHTML = '<div style="color:var(--text-muted);font-size:12px;">読み込み中...</div>';
    const list = await StorageManager.listProjects();
    if (list.length === 0) {
      projectList.innerHTML = '<div style="color:var(--text-muted);font-size:12px;">保存されたプロジェクトはありません。</div>';
      return;
    }
    projectList.innerHTML = '';
    list.sort((a,b) => b.updatedAt - a.updatedAt).forEach(proj => {
      const row = document.createElement('div');
      row.className = 'layer-item';
      row.style.marginBottom = '6px';
      row.innerHTML = `
        <div>
          <div style="font-weight:700;color:var(--text-main);">${proj.name}</div>
          <div style="font-size:11px;color:var(--text-muted);">${proj.width}×${proj.height} | ${new Date(proj.updatedAt).toLocaleDateString()}</div>
        </div>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-secondary btn-load" style="padding:4px 8px;font-size:11px;">開く</button>
          <button class="btn btn-danger btn-del" style="padding:4px 8px;font-size:11px;">削除</button>
        </div>
      `;
      row.querySelector('.btn-load').addEventListener('click', () => {
        if (confirm(`「${proj.name}」を開きますか？未保存の編集内容は失われます。`)) {
          engine.width = proj.width;
          engine.height = proj.height;
          engine.background = proj.background;
          engine.layers = proj.layers;
          engine.selectedLayerId = null;
          engine.saveState();
          engine.fitToScreen();
          engine.requestRender();
          updateUI();
          modalProjects.classList.remove('active');
        }
      });
      row.querySelector('.btn-del').addEventListener('click', async () => {
        if (confirm(`「${proj.name}」を削除しますか？`)) {
          await StorageManager.deleteProject(proj.id);
          refreshProjects();
        }
      });
      projectList.appendChild(row);
    });
  }

  btnOpenProjects.addEventListener('click', () => {
    modalProjects.classList.add('active');
    refreshProjects();
  });

  btnSaveProject.addEventListener('click', async () => {
    const name = prompt('プロジェクト名を入力してください:', 'マイ壁紙_' + new Date().toLocaleDateString());
    if (!name) return;
    const proj = {
      id: 'proj_' + Date.now(),
      name,
      width: engine.width,
      height: engine.height,
      background: engine.background,
      layers: engine.layers
    };
    await StorageManager.saveProject(proj);
    alert('プロジェクトをブラウザに保存しました！');
    refreshProjects();
  });

  btnExportJSON.addEventListener('click', () => {
    StorageManager.exportJSON({
      name: 'wallpaper_backup',
      width: engine.width,
      height: engine.height,
      background: engine.background,
      layers: engine.layers
    });
  });

  btnImportJSON.addEventListener('click', () => inputImportJSON.click());
  inputImportJSON.addEventListener('change', async (e) => {
    if (e.target.files && e.target.files[0]) {
      try {
        const proj = await StorageManager.importJSON(e.target.files[0]);
        engine.width = proj.width;
        engine.height = proj.height;
        engine.background = proj.background;
        engine.layers = proj.layers;
        engine.selectedLayerId = null;
        engine.saveState();
        engine.fitToScreen();
        engine.requestRender();
        updateUI();
        modalProjects.classList.remove('active');
        alert('プロジェクトをインポートしました！');
      } catch (err) {
        alert('インポートに失敗しました: ' + err.message);
      }
    }
  });

  // Modal Closes
  document.querySelectorAll('.modal-close, .modal-overlay').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target === el) {
        document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
      }
    });
  });

  // First UI sync
  updateUI();
});
