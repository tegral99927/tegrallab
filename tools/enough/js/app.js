(function () {
  'use strict';

  const I18n = window.EnoughI18n;
  const Storage = window.EnoughStorage;

  const VIEWS = ['home', 'have', 'desires', 'enough', 'joys', 'notes', 'settings'];
  const ENOUGH_KEYS = ['q1', 'q2', 'q3', 'q4', 'q5'];

  let state = null;
  let currentView = 'home';
  let haveFilter = 'all';
  let desireFilter = 'all';
  let noteTagFilter = 'all';
  let noteSearchQuery = '';
  let noteDateFilter = '';
  let currentPromptIndex = -1;
  let lastJoySuggestedId = null;
  let enoughSaveTimer = null;
  let rawCorruptBackup = null;
  let modalState = {
    onConfirm: null,
    previousFocus: null
  };

  /* ========================================================================
     Safe DOM Helpers (never inject user input as HTML)
     ======================================================================== */

  function byId(id) {
    return document.getElementById(id);
  }

  function clearEl(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        const val = attrs[k];
        if (val === undefined || val === null) return;
        if (k === 'className') {
          node.className = val;
        } else if (k === 'text') {
          node.textContent = val;
        } else if (k === 'onClick') {
          node.addEventListener('click', val);
        } else if (k.startsWith('data-') || k.startsWith('aria-') || k === 'type' || k === 'role' || k === 'value' || k === 'title') {
          node.setAttribute(k, String(val));
        } else {
          node[k] = val;
        }
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (child) {
        if (child === null || child === undefined) return;
        if (typeof child === 'string') {
          node.appendChild(document.createTextNode(child));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  function formatDateTime(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return '';
    const locale = I18n.getLang() === 'en' ? 'en-US' : 'ja-JP';
    try {
      return d.toLocaleString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (_e) {
      return d.toISOString().slice(0, 16).replace('T', ' ');
    }
  }

  function formatTimeOnly(isoStr) {
    const d = isoStr ? new Date(isoStr) : new Date();
    const locale = I18n.getLang() === 'en' ? 'en-US' : 'ja-JP';
    try {
      return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    } catch (_e) {
      return d.toTimeString().slice(0, 5);
    }
  }

  /* ========================================================================
     Feedback: Toast, Status Pill, Storage Alert, Confirmation Modal
     ======================================================================== */

  function showToast(message, isError) {
    const region = byId('toast-region');
    if (!region) return;
    const toast = el('div', {
      className: 'toast-item' + (isError ? ' is-error' : ''),
      text: message
    });
    region.appendChild(toast);
    window.setTimeout(function () {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 3200);
  }

  function setSaveStatus(mode, timeIso) {
    const pill = byId('save-status-pill');
    const textEl = byId('save-status-text');
    if (!pill || !textEl) return;

    pill.classList.remove('is-saved', 'is-dirty', 'is-error');
    if (mode === 'saved') {
      pill.classList.add('is-saved');
      textEl.textContent = timeIso
        ? I18n.t('status.savedAt', { time: formatTimeOnly(timeIso) })
        : I18n.t('status.saved');
    } else if (mode === 'dirty') {
      pill.classList.add('is-dirty');
      textEl.textContent = I18n.t('status.dirty');
    } else if (mode === 'error') {
      pill.classList.add('is-error');
      textEl.textContent = I18n.t('status.error');
    } else {
      textEl.textContent = I18n.t('status.ready');
    }
  }

  function showStorageAlert(message, actions) {
    const banner = byId('storage-alert');
    const msgEl = byId('storage-alert-message');
    const actEl = byId('storage-alert-actions');
    if (!banner || !msgEl || !actEl) return;

    msgEl.textContent = message;
    clearEl(actEl);
    (actions || []).forEach(function (act) {
      const btn = el('button', {
        type: 'button',
        className: 'btn btn-sm ' + (act.className || 'btn-secondary'),
        text: act.label,
        onClick: act.onClick
      });
      actEl.appendChild(btn);
    });
    banner.hidden = false;
  }

  function hideStorageAlert() {
    const banner = byId('storage-alert');
    if (banner) banner.hidden = true;
  }

  function persistState() {
    const res = Storage.save(state);
    if (res.ok) {
      state.updatedAt = res.updatedAt;
      setSaveStatus('saved', res.updatedAt);
      if (!rawCorruptBackup) {
        hideStorageAlert();
      }
      updateSettingsMeta();
      return true;
    }

    // Never show saved when persistence fails
    setSaveStatus('error');
    const msg = res.reason === 'quota' ? I18n.t('errors.quotaExceeded') : I18n.t('errors.saveFailed');
    showStorageAlert(msg, [
      {
        label: I18n.t('settings.exportJsonBtn'),
        className: 'btn-secondary',
        onClick: handleExportJson
      }
    ]);
    showToast(msg, true);
    return false;
  }

  function openConfirmModal(options) {
    const backdrop = byId('confirm-modal');
    const titleEl = byId('modal-title');
    const msgEl = byId('modal-message');
    const detailEl = byId('modal-detail');
    const confirmBtn = byId('btn-modal-confirm');
    const cancelBtn = byId('btn-modal-cancel');

    modalState.previousFocus = document.activeElement;
    modalState.onConfirm = options.onConfirm || null;

    titleEl.textContent = options.title || '';
    msgEl.textContent = options.message || '';
    if (options.detail) {
      detailEl.textContent = options.detail;
      detailEl.hidden = false;
    } else {
      detailEl.textContent = '';
      detailEl.hidden = true;
    }

    confirmBtn.textContent = options.confirmLabel || I18n.t('common.confirmDeleteBtn');
    confirmBtn.className = 'btn ' + (options.danger ? 'btn-danger' : 'btn-primary');
    cancelBtn.textContent = I18n.t('common.cancel');

    backdrop.hidden = false;
    cancelBtn.focus();
  }

  function closeConfirmModal() {
    const backdrop = byId('confirm-modal');
    backdrop.hidden = true;
    modalState.onConfirm = null;
    if (modalState.previousFocus && typeof modalState.previousFocus.focus === 'function') {
      modalState.previousFocus.focus();
    }
    modalState.previousFocus = null;
  }

  function handleModalKeydown(e) {
    const backdrop = byId('confirm-modal');
    if (backdrop.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeConfirmModal();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = backdrop.querySelectorAll('button:not([disabled])');
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  /* ========================================================================
     Theme & Language
     ======================================================================== */

  function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalized);
    const themeBtn = byId('btn-theme-toggle');
    const themeIcon = byId('theme-icon');
    if (themeBtn && themeIcon) {
      themeBtn.setAttribute('aria-pressed', normalized === 'dark' ? 'true' : 'false');
      themeBtn.setAttribute(
        'aria-label',
        normalized === 'dark' ? I18n.t('a11y.toggleThemeLight') : I18n.t('a11y.toggleThemeDark')
      );
      themeIcon.textContent = normalized === 'dark' ? '☀' : '☾';
    }
    const lightBtn = byId('btn-set-theme-light');
    const darkBtn = byId('btn-set-theme-dark');
    if (lightBtn) lightBtn.classList.toggle('is-active', normalized === 'light');
    if (darkBtn) darkBtn.classList.toggle('is-active', normalized === 'dark');
  }

  function syncDefaultJoyTitlesForLang() {
    const localizedDefaults = I18n.getList('defaultJoys');
    state.joys.forEach(function (joy) {
      if (joy.isDefaultSample && Number.isInteger(joy.sampleIndex) && localizedDefaults[joy.sampleIndex]) {
        joy.title = localizedDefaults[joy.sampleIndex];
      }
    });
  }

  function applyLanguage(lang, shouldPersist) {
    const normalized = I18n.setLang(lang);
    state.preferences.language = normalized;

    const langToggle = byId('btn-lang-toggle');
    const langLabel = byId('lang-label');
    if (langToggle && langLabel) {
      langLabel.textContent = normalized === 'ja' ? 'EN' : 'JA';
      langToggle.setAttribute('aria-label', I18n.t('a11y.toggleLang'));
    }

    const jaBtn = byId('btn-set-lang-ja');
    const enBtn = byId('btn-set-lang-en');
    if (jaBtn) jaBtn.classList.toggle('is-active', normalized === 'ja');
    if (enBtn) enBtn.classList.toggle('is-active', normalized === 'en');

    syncDefaultJoyTitlesForLang();
    applyTheme(state.preferences.theme);
    populateSelectOptions();
    if (byId('have-edit-id').value) byId('btn-have-submit').textContent = I18n.t('common.saveEdit');
    if (byId('desire-edit-id').value) byId('btn-desire-submit').textContent = I18n.t('common.saveEdit');
    if (byId('joy-edit-id').value) byId('btn-joy-submit').textContent = I18n.t('common.saveEdit');
    if (byId('note-edit-id').value) byId('btn-note-submit').textContent = I18n.t('common.saveEdit');
    renderAll();

    if (shouldPersist) {
      persistState();
    }
  }

  /* ========================================================================
     Navigation
     ======================================================================== */

  function navigateTo(viewName) {
    if (VIEWS.indexOf(viewName) === -1) return;
    currentView = viewName;

    VIEWS.forEach(function (v) {
      const section = byId('view-' + v);
      if (section) {
        const active = v === viewName;
        section.hidden = !active;
        section.classList.toggle('is-active', active);
      }
    });

    document.querySelectorAll('.nav-btn[data-nav]').forEach(function (btn) {
      const active = btn.getAttribute('data-nav') === viewName;
      btn.classList.toggle('is-active', active);
      if (active) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    if (viewName === 'home') {
      renderHomeOverview();
    } else if (viewName === 'settings') {
      updateSettingsMeta();
    }

    const mainEl = byId('main-content');
    if (mainEl) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  /* ========================================================================
     Home & Quiet Prompts (5-6)
     ======================================================================== */

  function pickNextPromptIndex() {
    const prompts = I18n.getList('prompts');
    if (!prompts.length) return 0;
    if (prompts.length === 1) return 0;
    let next;
    do {
      next = Math.floor(Math.random() * prompts.length);
    } while (next === currentPromptIndex);
    return next;
  }

  function renderQuietPrompt() {
    const prompts = I18n.getList('prompts');
    if (currentPromptIndex < 0 || currentPromptIndex >= prompts.length) {
      currentPromptIndex = pickNextPromptIndex();
    }
    const quoteEl = byId('quiet-prompt-text');
    if (quoteEl) {
      quoteEl.textContent = prompts[currentPromptIndex] || '';
    }

    const panel = byId('prompt-panel');
    const toggleBtn = byId('btn-toggle-prompt');
    if (panel && toggleBtn) {
      const isOpen = !panel.hidden;
      toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      toggleBtn.textContent = isOpen ? I18n.t('prompt.close') : I18n.t('prompt.open');
    }
  }

  function renderHomeOverview() {
    byId('home-count-have').textContent = I18n.t('common.countItems', { n: state.have.length });
    byId('home-count-desires').textContent = I18n.t('common.countItems', { n: state.desires.length });
    byId('home-count-enough').textContent = I18n.t('common.countHistory', { n: state.enough.history.length });
    byId('home-count-joys').textContent = I18n.t('common.countItems', { n: state.joys.length });
    byId('home-count-notes').textContent = I18n.t('common.countItems', { n: state.notes.length });

    byId('home-preview-have').textContent = state.have.length
      ? state.have[0].text
      : I18n.t('home.noEntriesYet');

    byId('home-preview-desires').textContent = state.desires.length
      ? (state.desires[0].title || state.desires[0].memo || I18n.t('common.untitled'))
      : I18n.t('home.noEntriesYet');

    const curEnoughText = ENOUGH_KEYS
      .map(function (k) { return state.enough.current[k]; })
      .find(function (v) { return v && v.trim(); });
    byId('home-preview-enough').textContent = curEnoughText
      ? curEnoughText.trim()
      : I18n.t('home.noEntriesYet');

    byId('home-preview-joys').textContent = state.joys.length
      ? state.joys.slice(0, 3).map(function (j) { return j.title; }).join(' / ')
      : I18n.t('home.noEntriesYet');

    byId('home-preview-notes').textContent = state.notes.length
      ? (state.notes[0].title || state.notes[0].body.slice(0, 80))
      : I18n.t('home.noEntriesYet');
  }

  /* ========================================================================
     5-1. What I Have
     ======================================================================== */

  function populateSelectOptions() {
    // Have category select
    const haveSelect = byId('have-category');
    const prevHaveVal = haveSelect.value;
    clearEl(haveSelect);
    const haveCats = I18n.getMap('have.categories');
    Storage.VALID_HAVE_CATEGORIES.forEach(function (key) {
      const opt = el('option', { value: key, text: haveCats[key] || key });
      haveSelect.appendChild(opt);
    });
    if (Storage.VALID_HAVE_CATEGORIES.indexOf(prevHaveVal) !== -1) {
      haveSelect.value = prevHaveVal;
    }

    // Desire kind select
    const desireSelect = byId('desire-kind');
    const prevDesireVal = desireSelect.value;
    clearEl(desireSelect);
    const desireKinds = I18n.getMap('desires.kinds');
    Storage.VALID_DESIRE_KINDS.forEach(function (key) {
      const opt = el('option', { value: key, text: desireKinds[key] || key });
      desireSelect.appendChild(opt);
    });
    if (Storage.VALID_DESIRE_KINDS.indexOf(prevDesireVal) !== -1) {
      desireSelect.value = prevDesireVal;
    }
  }

  function resetHaveForm() {
    byId('have-edit-id').value = '';
    byId('have-text').value = '';
    byId('have-category').value = '';
    byId('have-memo').value = '';
    byId('btn-have-submit').textContent = I18n.t('common.add');
    byId('btn-have-cancel').hidden = true;
  }

  function renderHave() {
    // Filter chips
    const chipsContainer = byId('have-filter-chips');
    clearEl(chipsContainer);
    const cats = I18n.getMap('have.categories');

    const allChip = el('button', {
      type: 'button',
      className: 'chip-btn' + (haveFilter === 'all' ? ' is-active' : ''),
      'aria-pressed': haveFilter === 'all' ? 'true' : 'false',
      text: I18n.t('common.all'),
      onClick: function () {
        haveFilter = 'all';
        renderHave();
      }
    });
    chipsContainer.appendChild(allChip);

    Storage.VALID_HAVE_CATEGORIES.filter(Boolean).forEach(function (catKey) {
      const chip = el('button', {
        type: 'button',
        className: 'chip-btn' + (haveFilter === catKey ? ' is-active' : ''),
        'aria-pressed': haveFilter === catKey ? 'true' : 'false',
        text: cats[catKey] || catKey,
        onClick: function () {
          haveFilter = catKey;
          renderHave();
        }
      });
      chipsContainer.appendChild(chip);
    });

    // Entry list
    const listEl = byId('have-list');
    clearEl(listEl);

    const filtered = haveFilter === 'all'
      ? state.have
      : state.have.filter(function (item) { return item.category === haveFilter; });

    if (!filtered.length) {
      listEl.appendChild(el('div', {
        className: 'empty-state',
        text: state.have.length ? I18n.t('have.emptyFilter') : I18n.t('have.empty')
      }));
      return;
    }

    filtered.forEach(function (item) {
      const badges = [];
      if (item.category && cats[item.category]) {
        badges.push(el('span', { className: 'badge', text: cats[item.category] }));
      }

      const card = el('article', { className: 'entry-card' }, [
        badges.length ? el('div', { className: 'entry-badges' }, badges) : null,
        el('p', { className: 'entry-card-title', text: item.text }),
        item.memo && item.memo.trim() ? el('p', { className: 'entry-card-sub', text: item.memo }) : null,
        el('div', { className: 'entry-footer' }, [
          el('span', { className: 'entry-timestamps', text: formatDateTime(item.updatedAt || item.createdAt) }),
          el('div', { className: 'entry-actions' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-ghost',
              text: I18n.t('common.edit'),
              onClick: function () {
                byId('have-edit-id').value = item.id;
                byId('have-text').value = item.text;
                byId('have-category').value = item.category || '';
                byId('have-memo').value = item.memo || '';
                byId('btn-have-submit').textContent = I18n.t('common.saveEdit');
                byId('btn-have-cancel').hidden = false;
                byId('have-text').focus();
              }
            }),
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-ghost',
              text: I18n.t('common.delete'),
              onClick: function () {
                openConfirmModal({
                  title: I18n.t('common.confirmDeleteTitle'),
                  message: I18n.t('common.confirmDeleteMsg'),
                  detail: item.text,
                  confirmLabel: I18n.t('common.confirmDeleteBtn'),
                  danger: true,
                  onConfirm: function () {
                    state.have = state.have.filter(function (x) { return x.id !== item.id; });
                    if (byId('have-edit-id').value === item.id) resetHaveForm();
                    if (persistState()) {
                      showToast(I18n.t('have.deleted'));
                    }
                    renderHave();
                    renderHomeOverview();
                  }
                });
              }
            })
          ])
        ])
      ]);
      listEl.appendChild(card);
    });
  }

  function handleHaveSubmit(e) {
    e.preventDefault();
    const text = byId('have-text').value.trim();
    const category = byId('have-category').value;
    const memo = byId('have-memo').value.trim();

    if (!text && !memo) {
      showToast(I18n.t('common.emptyRequired'), true);
      byId('have-text').focus();
      return;
    }

    const editId = byId('have-edit-id').value;
    const now = Storage.nowIso();

    if (editId) {
      const target = state.have.find(function (x) { return x.id === editId; });
      if (target) {
        target.text = text || memo.slice(0, 80);
        target.category = category;
        target.memo = memo;
        target.updatedAt = now;
      }
      resetHaveForm();
      if (persistState()) showToast(I18n.t('have.updated'));
    } else {
      state.have.unshift({
        id: Storage.generateId('have'),
        text: text || memo.slice(0, 80),
        category: category,
        memo: memo,
        createdAt: now,
        updatedAt: now
      });
      resetHaveForm();
      if (persistState()) showToast(I18n.t('have.added'));
    }
    renderHave();
    renderHomeOverview();
  }

  /* ========================================================================
     5-2. Sorting Desires
     ======================================================================== */

  function resetDesireForm() {
    byId('desire-edit-id').value = '';
    byId('desire-title').value = '';
    byId('desire-reason').value = '';
    byId('desire-kind').value = '';
    byId('desire-memo').value = '';
    byId('btn-desire-submit').textContent = I18n.t('common.add');
    byId('btn-desire-cancel').hidden = true;
  }

  function renderDesires() {
    const chipsContainer = byId('desire-filter-chips');
    clearEl(chipsContainer);
    const kinds = I18n.getMap('desires.kinds');

    chipsContainer.appendChild(el('button', {
      type: 'button',
      className: 'chip-btn' + (desireFilter === 'all' ? ' is-active' : ''),
      'aria-pressed': desireFilter === 'all' ? 'true' : 'false',
      text: I18n.t('common.all'),
      onClick: function () {
        desireFilter = 'all';
        renderDesires();
      }
    }));

    Storage.VALID_DESIRE_KINDS.filter(Boolean).forEach(function (kindKey) {
      chipsContainer.appendChild(el('button', {
        type: 'button',
        className: 'chip-btn' + (desireFilter === kindKey ? ' is-active' : ''),
        'aria-pressed': desireFilter === kindKey ? 'true' : 'false',
        text: kinds[kindKey] || kindKey,
        onClick: function () {
          desireFilter = kindKey;
          renderDesires();
        }
      }));
    });

    const listEl = byId('desire-list');
    clearEl(listEl);

    const filtered = desireFilter === 'all'
      ? state.desires
      : state.desires.filter(function (item) { return item.kind === desireFilter; });

    if (!filtered.length) {
      listEl.appendChild(el('div', {
        className: 'empty-state',
        text: state.desires.length ? I18n.t('desires.emptyFilter') : I18n.t('desires.empty')
      }));
      return;
    }

    filtered.forEach(function (item) {
      const badges = [];
      if (item.kind && kinds[item.kind]) {
        badges.push(el('span', { className: 'badge badge-accent', text: kinds[item.kind] }));
      }

      const card = el('article', { className: 'entry-card' }, [
        badges.length ? el('div', { className: 'entry-badges' }, badges) : null,
        item.title ? el('p', { className: 'entry-card-title', text: item.title }) : null,
        item.reason ? el('p', { className: 'entry-card-sub', text: I18n.t('desires.reasonPrefix') + item.reason }) : null,
        item.memo && item.memo.trim() ? el('p', { className: 'entry-card-sub', text: item.memo }) : null,
        el('div', { className: 'entry-footer' }, [
          el('span', { className: 'entry-timestamps', text: formatDateTime(item.updatedAt || item.createdAt) }),
          el('div', { className: 'entry-actions' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-ghost',
              text: I18n.t('common.edit'),
              onClick: function () {
                byId('desire-edit-id').value = item.id;
                byId('desire-title').value = item.title || '';
                byId('desire-reason').value = item.reason || '';
                byId('desire-kind').value = item.kind || '';
                byId('desire-memo').value = item.memo || '';
                byId('btn-desire-submit').textContent = I18n.t('common.saveEdit');
                byId('btn-desire-cancel').hidden = false;
                byId('desire-title').focus();
              }
            }),
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-ghost',
              text: I18n.t('common.delete'),
              onClick: function () {
                openConfirmModal({
                  title: I18n.t('common.confirmDeleteTitle'),
                  message: I18n.t('common.confirmDeleteMsg'),
                  detail: item.title || item.reason || item.memo,
                  confirmLabel: I18n.t('common.confirmDeleteBtn'),
                  danger: true,
                  onConfirm: function () {
                    state.desires = state.desires.filter(function (x) { return x.id !== item.id; });
                    if (byId('desire-edit-id').value === item.id) resetDesireForm();
                    if (persistState()) showToast(I18n.t('desires.deleted'));
                    renderDesires();
                    renderHomeOverview();
                  }
                });
              }
            })
          ])
        ])
      ]);
      listEl.appendChild(card);
    });
  }

  function handleDesireSubmit(e) {
    e.preventDefault();
    const title = byId('desire-title').value.trim();
    const reason = byId('desire-reason').value.trim();
    const kind = byId('desire-kind').value;
    const memo = byId('desire-memo').value.trim();

    if (!title && !reason && !memo) {
      showToast(I18n.t('common.emptyRequired'), true);
      byId('desire-title').focus();
      return;
    }

    const editId = byId('desire-edit-id').value;
    const now = Storage.nowIso();

    if (editId) {
      const target = state.desires.find(function (x) { return x.id === editId; });
      if (target) {
        target.title = title;
        target.reason = reason;
        target.kind = kind;
        target.memo = memo;
        target.updatedAt = now;
      }
      resetDesireForm();
      if (persistState()) showToast(I18n.t('desires.updated'));
    } else {
      state.desires.unshift({
        id: Storage.generateId('desire'),
        title: title,
        reason: reason,
        kind: kind,
        memo: memo,
        createdAt: now,
        updatedAt: now
      });
      resetDesireForm();
      if (persistState()) showToast(I18n.t('desires.added'));
    }
    renderDesires();
    renderHomeOverview();
  }

  /* ========================================================================
     5-3. My Enough (Current Reflection + History)
     ======================================================================== */

  function renderEnough() {
    const cur = state.enough.current;
    ENOUGH_KEYS.forEach(function (k) {
      const field = byId('enough-' + k);
      if (field && field.value !== (cur[k] || '')) {
        field.value = cur[k] || '';
      }
    });

    const updatedLabel = byId('enough-updated-label');
    if (updatedLabel) {
      updatedLabel.textContent = cur.updatedAt
        ? I18n.t('enough.lastUpdated', { date: formatDateTime(cur.updatedAt) })
        : I18n.t('enough.notSavedYet');
    }

    const historyEl = byId('enough-history-list');
    clearEl(historyEl);

    if (!state.enough.history.length) {
      historyEl.appendChild(el('div', {
        className: 'empty-state',
        text: I18n.t('enough.historyEmpty')
      }));
      return;
    }

    state.enough.history.forEach(function (snap) {
      const dl = el('dl', { className: 'history-qa-list' });
      ENOUGH_KEYS.forEach(function (k) {
        if (snap[k] && snap[k].trim()) {
          const wrap = el('div', { className: 'history-qa-item' }, [
            el('dt', { text: I18n.t('enough.' + k) }),
            el('dd', { text: snap[k].trim() })
          ]);
          dl.appendChild(wrap);
        }
      });

      const card = el('article', { className: 'entry-card' }, [
        el('div', { className: 'entry-card-top' }, [
          el('span', { className: 'badge', text: formatDateTime(snap.savedAt) })
        ]),
        dl,
        el('div', { className: 'entry-footer' }, [
          el('span', { className: 'entry-timestamps', text: '' }),
          el('div', { className: 'entry-actions' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-soft',
              text: I18n.t('enough.loadToEditor'),
              onClick: function () {
                ENOUGH_KEYS.forEach(function (k) {
                  state.enough.current[k] = snap[k] || '';
                });
                state.enough.current.updatedAt = Storage.nowIso();
                persistState();
                renderEnough();
                renderHomeOverview();
                showToast(I18n.t('enough.loadedToEditor'));
              }
            }),
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-ghost',
              text: I18n.t('common.delete'),
              onClick: function () {
                openConfirmModal({
                  title: I18n.t('common.confirmDeleteTitle'),
                  message: I18n.t('common.confirmDeleteMsg'),
                  detail: formatDateTime(snap.savedAt),
                  confirmLabel: I18n.t('common.confirmDeleteBtn'),
                  danger: true,
                  onConfirm: function () {
                    state.enough.history = state.enough.history.filter(function (h) { return h.id !== snap.id; });
                    if (persistState()) showToast(I18n.t('enough.historyDeleted'));
                    renderEnough();
                    renderHomeOverview();
                  }
                });
              }
            })
          ])
        ])
      ]);
      historyEl.appendChild(card);
    });
  }

  function handleEnoughInput() {
    ENOUGH_KEYS.forEach(function (k) {
      const field = byId('enough-' + k);
      state.enough.current[k] = field ? field.value : '';
    });
    setSaveStatus('dirty');
    const draftEl = byId('enough-draft-status');
    if (draftEl) draftEl.textContent = I18n.t('enough.draftDirty');

    if (enoughSaveTimer) window.clearTimeout(enoughSaveTimer);
    enoughSaveTimer = window.setTimeout(function () {
      state.enough.current.updatedAt = Storage.nowIso();
      if (persistState()) {
        const updatedLabel = byId('enough-updated-label');
        if (updatedLabel) {
          updatedLabel.textContent = I18n.t('enough.lastUpdated', { date: formatDateTime(state.enough.current.updatedAt) });
        }
        if (draftEl) draftEl.textContent = I18n.t('enough.draftSaved');
        renderHomeOverview();
      } else if (draftEl) {
        draftEl.textContent = I18n.t('status.error');
      }
    }, 450);
  }

  function handleEnoughSaveSnapshot(e) {
    e.preventDefault();
    if (enoughSaveTimer) {
      window.clearTimeout(enoughSaveTimer);
      enoughSaveTimer = null;
    }

    const values = {};
    let hasContent = false;
    ENOUGH_KEYS.forEach(function (k) {
      const val = (byId('enough-' + k).value || '').trim();
      values[k] = val;
      state.enough.current[k] = byId('enough-' + k).value || '';
      if (val) hasContent = true;
    });

    if (!hasContent) {
      showToast(I18n.t('enough.snapshotEmpty'), true);
      byId('enough-q1').focus();
      return;
    }

    const now = Storage.nowIso();
    state.enough.current.updatedAt = now;
    state.enough.history.unshift({
      id: Storage.generateId('enough'),
      q1: values.q1,
      q2: values.q2,
      q3: values.q3,
      q4: values.q4,
      q5: values.q5,
      savedAt: now
    });

    if (persistState()) {
      const draftEl = byId('enough-draft-status');
      if (draftEl) draftEl.textContent = I18n.t('enough.draftSaved');
      showToast(I18n.t('enough.snapshotSaved'));
    }
    renderEnough();
    renderHomeOverview();
  }

  /* ========================================================================
     5-4. Small Joys
     ======================================================================== */

  function resetJoyForm() {
    byId('joy-edit-id').value = '';
    byId('joy-title').value = '';
    byId('joy-memo').value = '';
    byId('btn-joy-submit').textContent = I18n.t('common.add');
    byId('btn-joy-cancel').hidden = true;
  }

  function renderJoys() {
    const listEl = byId('joy-list');
    clearEl(listEl);

    if (!state.joys.length) {
      listEl.appendChild(el('div', {
        className: 'empty-state',
        text: I18n.t('joys.empty')
      }));
      return;
    }

    state.joys.forEach(function (joy) {
      const card = el('article', { className: 'joy-card' }, [
        el('div', {}, [
          el('p', { className: 'joy-card-title', text: joy.title }),
          joy.memo && joy.memo.trim() ? el('p', { className: 'joy-card-memo', text: joy.memo }) : null
        ]),
        el('div', { className: 'joy-card-actions' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-ghost',
            text: I18n.t('common.edit'),
            onClick: function () {
              byId('joy-edit-id').value = joy.id;
              byId('joy-title').value = joy.title;
              byId('joy-memo').value = joy.memo || '';
              byId('btn-joy-submit').textContent = I18n.t('common.saveEdit');
              byId('btn-joy-cancel').hidden = false;
              byId('joy-title').focus();
            }
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-ghost',
            text: I18n.t('common.delete'),
            onClick: function () {
              openConfirmModal({
                title: I18n.t('common.confirmDeleteTitle'),
                message: I18n.t('common.confirmDeleteMsg'),
                detail: joy.title,
                confirmLabel: I18n.t('common.confirmDeleteBtn'),
                danger: true,
                onConfirm: function () {
                  state.joys = state.joys.filter(function (j) { return j.id !== joy.id; });
                  if (byId('joy-edit-id').value === joy.id) resetJoyForm();
                  if (persistState()) showToast(I18n.t('joys.deleted'));
                  renderJoys();
                  renderHomeOverview();
                }
              });
            }
          })
        ])
      ]);
      listEl.appendChild(card);
    });
  }

  function handleJoySubmit(e) {
    e.preventDefault();
    const title = byId('joy-title').value.trim();
    const memo = byId('joy-memo').value.trim();
    if (!title) {
      showToast(I18n.t('common.emptyRequired'), true);
      byId('joy-title').focus();
      return;
    }

    const editId = byId('joy-edit-id').value;
    const now = Storage.nowIso();

    if (editId) {
      const target = state.joys.find(function (j) { return j.id === editId; });
      if (target) {
        target.title = title;
        target.memo = memo;
        target.isDefaultSample = false;
        target.sampleIndex = null;
        target.updatedAt = now;
      }
      resetJoyForm();
      if (persistState()) showToast(I18n.t('joys.updated'));
    } else {
      state.joys.unshift({
        id: Storage.generateId('joy'),
        title: title,
        memo: memo,
        isDefaultSample: false,
        sampleIndex: null,
        createdAt: now,
        updatedAt: now
      });
      resetJoyForm();
      if (persistState()) showToast(I18n.t('joys.added'));
    }
    renderJoys();
    renderHomeOverview();
  }

  function handleJoySuggest() {
    const out = byId('joy-suggestion-output');
    if (!state.joys.length) {
      out.hidden = true;
      showToast(I18n.t('joys.suggestEmpty'));
      return;
    }

    let pool = state.joys;
    if (state.joys.length > 1 && lastJoySuggestedId) {
      pool = state.joys.filter(function (j) { return j.id !== lastJoySuggestedId; });
    }
    const picked = pool[Math.floor(Math.random() * pool.length)];
    lastJoySuggestedId = picked.id;

    byId('joy-suggestion-text').textContent = picked.title;
    const noteEl = byId('joy-suggestion-note');
    noteEl.textContent = picked.memo || '';
    noteEl.hidden = !picked.memo;
    out.hidden = false;
  }

  /* ========================================================================
     5-5. Free Notes
     ======================================================================== */

  function parseTagInput(str) {
    if (!str) return [];
    return str
      .split(/[,、，\s]+/)
      .map(function (s) { return s.replace(/^#/, '').trim(); })
      .filter(Boolean)
      .filter(function (s, idx, arr) { return arr.indexOf(s) === idx; })
      .slice(0, 20);
  }

  function resetNoteForm() {
    byId('note-edit-id').value = '';
    byId('note-title').value = '';
    byId('note-date').value = Storage.todayDateString();
    byId('note-body').value = '';
    byId('note-tags').value = '';
    byId('btn-note-submit').textContent = I18n.t('notes.saveBtn');
    byId('btn-note-cancel').hidden = true;
  }

  function renderNotes() {
    // Collect unique tags
    const tagSet = [];
    state.notes.forEach(function (note) {
      (note.tags || []).forEach(function (tg) {
        if (tagSet.indexOf(tg) === -1) tagSet.push(tg);
      });
    });
    if (noteTagFilter !== 'all' && tagSet.indexOf(noteTagFilter) === -1) {
      noteTagFilter = 'all';
    }

    const chipContainer = byId('note-tag-chips');
    clearEl(chipContainer);

    if (tagSet.length || noteDateFilter) {
      chipContainer.appendChild(el('button', {
        type: 'button',
        className: 'chip-btn' + (noteTagFilter === 'all' ? ' is-active' : ''),
        'aria-pressed': noteTagFilter === 'all' ? 'true' : 'false',
        text: I18n.t('common.all'),
        onClick: function () {
          noteTagFilter = 'all';
          renderNotes();
        }
      }));

      tagSet.forEach(function (tg) {
        chipContainer.appendChild(el('button', {
          type: 'button',
          className: 'chip-btn' + (noteTagFilter === tg ? ' is-active' : ''),
          'aria-pressed': noteTagFilter === tg ? 'true' : 'false',
          text: '#' + tg,
          onClick: function () {
            noteTagFilter = tg;
            renderNotes();
          }
        }));
      });

      if (noteDateFilter) {
        chipContainer.appendChild(el('button', {
          type: 'button',
          className: 'chip-btn',
          text: I18n.t('notes.clearDateFilter') + ' (' + noteDateFilter + ')',
          onClick: function () {
            noteDateFilter = '';
            byId('note-date-filter').value = '';
            renderNotes();
          }
        }));
      }
    }

    // Filter & sort notes (newest recordDate then updatedAt)
    const q = noteSearchQuery.trim().toLowerCase();
    const filtered = state.notes
      .filter(function (note) {
        if (noteTagFilter !== 'all' && (note.tags || []).indexOf(noteTagFilter) === -1) {
          return false;
        }
        if (noteDateFilter && note.recordDate !== noteDateFilter) {
          return false;
        }
        if (q) {
          const hay = [
            note.title || '',
            note.body || '',
            (note.tags || []).join(' ')
          ].join(' ').toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      })
      .slice()
      .sort(function (a, b) {
        if (a.recordDate !== b.recordDate) {
          return (b.recordDate || '').localeCompare(a.recordDate || '');
        }
        return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
      });

    const listEl = byId('note-list');
    clearEl(listEl);

    if (!filtered.length) {
      listEl.appendChild(el('div', {
        className: 'empty-state',
        text: state.notes.length ? I18n.t('notes.emptySearch') : I18n.t('notes.empty')
      }));
      return;
    }

    filtered.forEach(function (note) {
      const badges = [];
      if (note.recordDate) {
        badges.push(el('span', { className: 'badge badge-accent', text: note.recordDate }));
      }
      (note.tags || []).forEach(function (tg) {
        badges.push(el('span', { className: 'badge', text: '#' + tg }));
      });

      const tsParts = [I18n.t('common.createdAt') + ': ' + formatDateTime(note.createdAt)];
      if (note.updatedAt && note.updatedAt !== note.createdAt) {
        tsParts.push(I18n.t('common.updatedAt') + ': ' + formatDateTime(note.updatedAt));
      }

      const card = el('article', { className: 'entry-card' }, [
        badges.length ? el('div', { className: 'entry-badges' }, badges) : null,
        el('h3', { className: 'entry-card-title', text: note.title || I18n.t('common.untitled') }),
        note.body ? el('p', { className: 'entry-card-body', text: note.body }) : null,
        el('div', { className: 'entry-footer' }, [
          el('span', { className: 'entry-timestamps', text: tsParts.join(' / ') }),
          el('div', { className: 'entry-actions' }, [
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-ghost',
              text: I18n.t('common.edit'),
              onClick: function () {
                byId('note-edit-id').value = note.id;
                byId('note-title').value = note.title || '';
                byId('note-date').value = note.recordDate || Storage.todayDateString();
                byId('note-body').value = note.body || '';
                byId('note-tags').value = (note.tags || []).join(', ');
                byId('btn-note-submit').textContent = I18n.t('common.saveEdit');
                byId('btn-note-cancel').hidden = false;
                byId('note-body').focus();
              }
            }),
            el('button', {
              type: 'button',
              className: 'btn btn-sm btn-ghost',
              text: I18n.t('common.delete'),
              onClick: function () {
                openConfirmModal({
                  title: I18n.t('common.confirmDeleteTitle'),
                  message: I18n.t('common.confirmDeleteMsg'),
                  detail: note.title || note.body.slice(0, 80),
                  confirmLabel: I18n.t('common.confirmDeleteBtn'),
                  danger: true,
                  onConfirm: function () {
                    state.notes = state.notes.filter(function (n) { return n.id !== note.id; });
                    if (byId('note-edit-id').value === note.id) resetNoteForm();
                    if (persistState()) showToast(I18n.t('notes.deleted'));
                    renderNotes();
                    renderHomeOverview();
                  }
                });
              }
            })
          ])
        ])
      ]);
      listEl.appendChild(card);
    });
  }

  function handleNoteSubmit(e) {
    e.preventDefault();
    const title = byId('note-title').value.trim();
    const body = byId('note-body').value.trim();
    const recordDate = byId('note-date').value || Storage.todayDateString();
    const tags = parseTagInput(byId('note-tags').value);

    if (!title && !body) {
      showToast(I18n.t('common.emptyRequired'), true);
      byId('note-body').focus();
      return;
    }

    const editId = byId('note-edit-id').value;
    const now = Storage.nowIso();

    if (editId) {
      const target = state.notes.find(function (n) { return n.id === editId; });
      if (target) {
        target.title = title;
        target.body = body;
        target.recordDate = recordDate;
        target.tags = tags;
        target.updatedAt = now;
      }
      resetNoteForm();
      if (persistState()) showToast(I18n.t('notes.updated'));
    } else {
      state.notes.unshift({
        id: Storage.generateId('note'),
        title: title,
        body: body,
        recordDate: recordDate,
        tags: tags,
        createdAt: now,
        updatedAt: now
      });
      resetNoteForm();
      if (persistState()) showToast(I18n.t('notes.added'));
    }
    renderNotes();
    renderHomeOverview();
  }

  /* ========================================================================
     Settings: Export JSON, Import JSON, Export Markdown, Delete All
     ======================================================================== */

  function updateSettingsMeta() {
    const schemaEl = byId('settings-schema-info');
    const sizeEl = byId('settings-storage-size');
    if (schemaEl) {
      schemaEl.textContent = I18n.t('settings.schemaLabel', { v: Storage.SCHEMA_VERSION });
    }
    if (sizeEl) {
      sizeEl.textContent = I18n.t('settings.sizeLabel', { kb: Storage.estimateSizeKb(state) });
    }
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function handleExportJson() {
    const json = Storage.buildJsonExport(state);
    const filename = 'enough-backup-' + Storage.todayDateString() + '.json';
    downloadFile(json, filename, 'application/json;charset=utf-8');
    showToast(I18n.t('settings.exportedJson'));
  }

  function handleExportMarkdown() {
    const includeAll = Boolean(byId('chk-md-include-all') && byId('chk-md-include-all').checked);
    const md = Storage.buildMarkdownExport(state, includeAll);
    const filename = 'enough-notes-' + Storage.todayDateString() + '.md';
    downloadFile(md, filename, 'text/markdown;charset=utf-8');
    showToast(I18n.t('settings.exportedMd'));
  }

  function handleImportFileSelected(e) {
    const input = e.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function () {
      const result = Storage.parseAndValidateJson(String(reader.result || ''));
      if (!result.ok) {
        showToast(I18n.t('settings.importErrorInvalid'), true);
        return;
      }

      const summaryText = I18n.t('settings.importSummary', result.summary);
      openConfirmModal({
        title: I18n.t('settings.importConfirmTitle'),
        message: I18n.t('settings.importConfirmMsg'),
        detail: summaryText,
        confirmLabel: I18n.t('settings.importConfirmBtn'),
        danger: false,
        onConfirm: function () {
          state = result.data;
          rawCorruptBackup = null;
          hideStorageAlert();
          applyLanguage(state.preferences.language, false);
          applyTheme(state.preferences.theme);
          if (persistState()) {
            showToast(I18n.t('settings.importSuccess'));
          }
          resetHaveForm();
          resetDesireForm();
          resetJoyForm();
          resetNoteForm();
          renderAll();
        }
      });
    };
    reader.onerror = function () {
      showToast(I18n.t('settings.importErrorInvalid'), true);
    };
    reader.readAsText(file, 'utf-8');
  }

  function handleDeleteAll() {
    openConfirmModal({
      title: I18n.t('settings.deleteAllConfirmTitle'),
      message: I18n.t('settings.deleteAllConfirmMsg'),
      confirmLabel: I18n.t('settings.deleteAllConfirmBtn'),
      danger: true,
      onConfirm: function () {
        const lang = state.preferences.language;
        const theme = state.preferences.theme;
        Storage.clearAll();
        rawCorruptBackup = null;
        hideStorageAlert();
        state = Storage.createEmptyState({
          language: lang,
          theme: theme,
          seedJoys: false
        });
        resetHaveForm();
        resetDesireForm();
        resetJoyForm();
        resetNoteForm();
        byId('joy-suggestion-output').hidden = true;
        if (persistState()) {
          showToast(I18n.t('settings.deletedAll'));
        }
        renderAll();
      }
    });
  }

  /* ========================================================================
     Render All & Event Wiring
     ======================================================================== */

  function renderAll() {
    renderQuietPrompt();
    renderHomeOverview();
    renderHave();
    renderDesires();
    renderEnough();
    renderJoys();
    renderNotes();
    updateSettingsMeta();
  }

  function bindEvents() {
    // Navigation buttons
    document.querySelectorAll('[data-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigateTo(btn.getAttribute('data-nav'));
      });
    });

    // Quick lang & theme toggles
    byId('btn-lang-toggle').addEventListener('click', function () {
      const next = I18n.getLang() === 'ja' ? 'en' : 'ja';
      applyLanguage(next, true);
    });

    byId('btn-theme-toggle').addEventListener('click', function () {
      const next = state.preferences.theme === 'dark' ? 'light' : 'dark';
      state.preferences.theme = next;
      applyTheme(next);
      persistState();
    });

    // Settings lang & theme segmented buttons
    byId('btn-set-lang-ja').addEventListener('click', function () {
      applyLanguage('ja', true);
    });
    byId('btn-set-lang-en').addEventListener('click', function () {
      applyLanguage('en', true);
    });
    byId('btn-set-theme-light').addEventListener('click', function () {
      state.preferences.theme = 'light';
      applyTheme('light');
      persistState();
    });
    byId('btn-set-theme-dark').addEventListener('click', function () {
      state.preferences.theme = 'dark';
      applyTheme('dark');
      persistState();
    });

    // Quiet prompt controls
    byId('btn-toggle-prompt').addEventListener('click', function () {
      const panel = byId('prompt-panel');
      panel.hidden = !panel.hidden;
      if (!panel.hidden && currentPromptIndex < 0) {
        currentPromptIndex = pickNextPromptIndex();
      }
      renderQuietPrompt();
    });

    byId('btn-next-prompt').addEventListener('click', function () {
      currentPromptIndex = pickNextPromptIndex();
      renderQuietPrompt();
    });

    byId('btn-prompt-to-note').addEventListener('click', function () {
      const promptText = byId('quiet-prompt-text').textContent || '';
      navigateTo('notes');
      resetNoteForm();
      byId('note-title').value = promptText;
      byId('note-body').focus();
    });

    // Forms
    byId('form-have').addEventListener('submit', handleHaveSubmit);
    byId('btn-have-cancel').addEventListener('click', resetHaveForm);

    byId('form-desire').addEventListener('submit', handleDesireSubmit);
    byId('btn-desire-cancel').addEventListener('click', resetDesireForm);

    byId('form-enough').addEventListener('submit', handleEnoughSaveSnapshot);
    ENOUGH_KEYS.forEach(function (k) {
      byId('enough-' + k).addEventListener('input', handleEnoughInput);
    });

    byId('form-joy').addEventListener('submit', handleJoySubmit);
    byId('btn-joy-cancel').addEventListener('click', resetJoyForm);
    byId('btn-joy-suggest').addEventListener('click', handleJoySuggest);

    byId('form-note').addEventListener('submit', handleNoteSubmit);
    byId('btn-note-cancel').addEventListener('click', resetNoteForm);
    byId('note-search').addEventListener('input', function (e) {
      noteSearchQuery = e.target.value;
      renderNotes();
    });
    byId('note-date-filter').addEventListener('change', function (e) {
      noteDateFilter = e.target.value;
      renderNotes();
    });

    // Settings data actions
    byId('btn-export-json').addEventListener('click', handleExportJson);
    byId('btn-export-md').addEventListener('click', handleExportMarkdown);
    byId('btn-import-json').addEventListener('click', function () {
      byId('input-import-json').click();
    });
    byId('input-import-json').addEventListener('change', handleImportFileSelected);
    byId('btn-delete-all').addEventListener('click', handleDeleteAll);

    // Confirmation modal
    byId('btn-modal-cancel').addEventListener('click', closeConfirmModal);
    byId('btn-modal-confirm').addEventListener('click', function () {
      const fn = modalState.onConfirm;
      closeConfirmModal();
      if (typeof fn === 'function') fn();
    });
    byId('confirm-modal').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) {
        closeConfirmModal();
      }
    });
    document.addEventListener('keydown', handleModalKeydown);

    // Flush pending debounced draft save if user leaves quickly
    window.addEventListener('pagehide', function () {
      if (enoughSaveTimer) {
        window.clearTimeout(enoughSaveTimer);
        enoughSaveTimer = null;
        ENOUGH_KEYS.forEach(function (k) {
          const field = byId('enough-' + k);
          if (field) state.enough.current[k] = field.value;
        });
        state.enough.current.updatedAt = Storage.nowIso();
        Storage.save(state);
      }
    });
  }

  /* ========================================================================
     Initialization
     ======================================================================== */

  function init() {
    const loaded = Storage.load();
    state = loaded.data;

    byId('note-date').value = Storage.todayDateString();
    bindEvents();

    applyLanguage(state.preferences.language, false);
    applyTheme(state.preferences.theme);

    if (loaded.status === 'ok') {
      setSaveStatus('saved', state.updatedAt);
    } else if (loaded.status === 'empty') {
      // Seed initial state softly on first visit
      const res = Storage.save(state);
      if (res.ok) {
        setSaveStatus('ready');
      } else {
        setSaveStatus('error');
        showStorageAlert(
          res.reason === 'quota' ? I18n.t('errors.quotaExceeded') : I18n.t('errors.saveFailed'),
          []
        );
      }
    } else if (loaded.status === 'corrupted') {
      rawCorruptBackup = loaded.rawCorrupt;
      setSaveStatus('error');
      showStorageAlert(I18n.t('errors.corruptedData'), [
        {
          label: I18n.t('errors.exportRawCorrupt'),
          className: 'btn-secondary',
          onClick: function () {
            downloadFile(rawCorruptBackup || '', 'enough-corrupted-raw.txt', 'text/plain;charset=utf-8');
          }
        },
        {
          label: I18n.t('errors.resetCorrupt'),
          className: 'btn-danger',
          onClick: function () {
            rawCorruptBackup = null;
            hideStorageAlert();
            persistState();
          }
        }
      ]);
    } else if (loaded.status === 'unavailable') {
      setSaveStatus('error');
      showStorageAlert(I18n.t('errors.saveFailed'), []);
    }

    navigateTo('home');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
