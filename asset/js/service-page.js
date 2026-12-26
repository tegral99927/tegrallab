/**
 * Tegral Lab Webツール制作サービス ページ制御スクリプト
 * - service-data.js から各セクションを単一データソースで描画
 * - メニューカードの相談ボタン／URLクエリから希望メニューを自動選択
 * - 入力検証、二重実行防止、mailtoリンク生成および本文コピー機能
 *   （サーバー送信を行わない未接続フォームであることを明示し、送信完了を偽装しない）
 */
(function () {
    'use strict';

    const data = window.TEGRAL_SERVICE_DATA;
    if (!data) {
        return;
    }

    let isGenerating = false;

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function renderValuePoints() {
        const container = document.getElementById('value-points-grid');
        if (!container) return;
        container.innerHTML = data.valuePoints.map(item => `
            <article class="value-card">
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.text)}</p>
            </article>
        `).join('');
    }

    function renderMenuCards() {
        const container = document.getElementById('service-menu-grid');
        if (!container) return;
        container.innerHTML = data.menus.map(menu => {
            const isCustom = menu.tier === 'custom';
            const btnClass = isCustom ? 'svc-btn svc-btn-outline-custom' : 'svc-btn svc-btn-outline-accent';
            const examplesHtml = menu.examples.map(ex => `<li>${escapeHtml(ex)}</li>`).join('');
            const noteHtml = menu.note ? `<p class="menu-note">${escapeHtml(menu.note)}</p>` : '';
            const sampleHtml = menu.sampleTool
                ? `<a href="${escapeHtml(menu.sampleTool.url)}" class="svc-btn svc-btn-sample">動作サンプルを試す：${escapeHtml(menu.sampleTool.name)} ➔</a>`
                : '';
            return `
                <article class="menu-card ${isCustom ? 'is-custom' : ''}" data-menu-id="${escapeHtml(menu.id)}">
                    <div>
                        <div class="menu-card-top">
                            <span class="menu-tier-tag">${escapeHtml(menu.tierLabel)}</span>
                            <span class="menu-price">${escapeHtml(menu.price)}</span>
                        </div>
                        <h3 class="menu-title">${escapeHtml(menu.name)}</h3>
                        <p class="menu-target"><strong>想定される用途・対象：</strong>${escapeHtml(menu.target)}</p>
                        <p class="menu-desc">${escapeHtml(menu.description)}</p>
                        <div class="menu-examples-box">
                            <div class="menu-examples-label">制作可能な例</div>
                            <ul class="menu-examples-list">${examplesHtml}</ul>
                        </div>
                        ${noteHtml}
                    </div>
                    <div class="menu-card-footer">
                        ${sampleHtml}
                        <button type="button" class="${btnClass} js-select-menu-btn" data-select-menu="${escapeHtml(menu.id)}">
                            ${escapeHtml(menu.ctaLabel)}
                        </button>
                    </div>
                </article>
            `;
        }).join('');
    }

    function renderPricingComparison() {
        const container = document.getElementById('pricing-comparison-grid');
        if (!container) return;
        const oneTime = data.pricingPlans.oneTime;
        const maint = data.pricingPlans.maintenance;

        container.innerHTML = `
            <article class="plan-card is-primary">
                <span class="plan-badge">${escapeHtml(oneTime.badge)}</span>
                <h3 class="plan-title">${escapeHtml(oneTime.title)}</h3>
                <div class="plan-price-row">
                    <span class="plan-price-main">${escapeHtml(oneTime.priceMain)}</span>
                    <span class="plan-price-sub">${escapeHtml(oneTime.priceSub)}</span>
                </div>
                <p class="plan-summary">${escapeHtml(oneTime.summary)}</p>
                <div class="plan-subtitle">基本制作に含まれる目安・条件</div>
                <ul class="plan-list">
                    ${oneTime.highlights.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
                </ul>
                <p class="plan-note">${escapeHtml(oneTime.note)}</p>
            </article>

            <article class="plan-card is-optional">
                <span class="plan-badge">${escapeHtml(maint.badge)}</span>
                <h3 class="plan-title">${escapeHtml(maint.title)}</h3>
                <div class="plan-price-row">
                    <span class="plan-price-main">${escapeHtml(maint.priceMain)}</span>
                    <span class="plan-price-sub">${escapeHtml(maint.priceSub)}</span>
                </div>
                <p class="plan-summary">${escapeHtml(maint.summary)}</p>
                <div class="plan-subtitle">保守プランに含まれる内容</div>
                <ul class="plan-list">
                    ${maint.included.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
                </ul>
                <div class="plan-subtitle">保守プランに含まれない内容</div>
                <ul class="plan-list is-muted">
                    ${maint.excluded.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
                </ul>
                <p class="plan-note">${escapeHtml(maint.note)}</p>
            </article>
        `;
    }

    function renderScope() {
        const includedEl = document.getElementById('scope-included-list');
        const excludedEl = document.getElementById('scope-excluded-list');
        if (includedEl) {
            includedEl.innerHTML = data.deliverablesAndScope.included
                .map(item => `<li>${escapeHtml(item)}</li>`).join('');
        }
        if (excludedEl) {
            excludedEl.innerHTML = data.deliverablesAndScope.excluded
                .map(item => `<li>${escapeHtml(item)}</li>`).join('');
        }
    }

    function renderReferenceSamples() {
        const container = document.getElementById('reference-sample-grid');
        if (!container) return;
        container.innerHTML = data.referenceSamples.map(sample => `
            <a href="${escapeHtml(sample.url)}" class="sample-card">
                <img src="${escapeHtml(sample.icon)}" alt="${escapeHtml(sample.name)} アイコン" class="sample-icon">
                <div>
                    <div class="sample-meta">${escapeHtml(sample.category)}</div>
                    <div class="sample-name">${escapeHtml(sample.name)}</div>
                    <div class="sample-desc">${escapeHtml(sample.description)}</div>
                    <span class="sample-link-text">動作サンプルを開く ➔</span>
                </div>
            </a>
        `).join('');
    }

    function renderWorkflow() {
        const container = document.getElementById('workflow-grid');
        if (!container) return;
        container.innerHTML = data.workflow.map(step => `
            <article class="flow-step">
                <span class="flow-num">STEP ${escapeHtml(step.step)}</span>
                <h3 class="flow-title">${escapeHtml(step.title)}</h3>
                <p class="flow-desc">${escapeHtml(step.description)}</p>
            </article>
        `).join('');
    }

    function renderFaqs() {
        const container = document.getElementById('faq-list');
        if (!container) return;
        container.innerHTML = data.faqs.map((faq, index) => `
            <details class="faq-item"${index === 0 ? ' open' : ''}>
                <summary class="faq-question">Q. ${escapeHtml(faq.q)}</summary>
                <div class="faq-answer">A. ${escapeHtml(faq.a)}</div>
            </details>
        `).join('');
    }

    function populateMenuSelect() {
        const select = document.getElementById('consult-menu');
        if (!select) return;
        const optionsHtml = [
            '<option value="">選択してください</option>',
            ...data.menus.map(menu => `<option value="${escapeHtml(menu.id)}">${escapeHtml(menu.name)}（${escapeHtml(menu.price)}）</option>`),
            '<option value="undecided">相談して決めたい</option>'
        ].join('');
        select.innerHTML = optionsHtml;
    }

    function getMenuDisplayLabel(menuId) {
        if (menuId === 'undecided') {
            return '相談して決めたい';
        }
        const found = data.menus.find(m => m.id === menuId);
        return found ? `${found.name}（${found.price}）` : '';
    }

    function selectMenuAndScroll(menuId, shouldScroll) {
        const select = document.getElementById('consult-menu');
        const toast = document.getElementById('selected-menu-toast');
        const section = document.getElementById('consultation');
        if (!select) return;

        const validValues = [...data.menus.map(m => m.id), 'undecided'];
        if (!validValues.includes(menuId)) return;

        select.value = menuId;
        clearFieldError(select);

        const label = getMenuDisplayLabel(menuId);
        if (toast && label) {
            toast.textContent = `希望メニューに「${label}」を選択しました（フォーム内で変更できます）。`;
            toast.classList.add('is-visible');
        }

        if (shouldScroll && section) {
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
            const nameInput = document.getElementById('consult-name');
            if (nameInput) {
                setTimeout(() => {
                    nameInput.focus({ preventScroll: true });
                }, 400);
            }
        }
    }

    function setFieldError(inputEl, message) {
        if (!inputEl) return;
        inputEl.setAttribute('aria-invalid', 'true');
        const errorId = inputEl.getAttribute('aria-describedby');
        if (errorId) {
            const errorEl = document.getElementById(errorId);
            if (errorEl) {
                errorEl.textContent = message;
            }
        }
    }

    function clearFieldError(inputEl) {
        if (!inputEl) return;
        inputEl.removeAttribute('aria-invalid');
        const errorId = inputEl.getAttribute('aria-describedby');
        if (errorId) {
            const errorEl = document.getElementById(errorId);
            if (errorEl) {
                errorEl.textContent = '';
            }
        }
    }

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    }

    function buildMailDraft(values) {
        const subject = `【Webツール制作のご相談】${values.menuLabel}（${values.name}様）`;
        const lines = [
            'Tegral Lab ご担当者様',
            '',
            'Webツール制作サービスについて見積り・制作の相談をいたします。',
            '',
            '■ ご相談者情報',
            `・お名前／ご担当者名：${values.name}`,
            `・返信先メールアドレス：${values.email}`,
            '',
            '■ ご相談内容',
            `・希望メニュー：${values.menuLabel}`,
            '・制作目的・想定利用者：',
            values.purpose,
            '',
            '・希望機能・入力項目・出力結果：',
            values.features,
            '',
            '■ 補足情報（任意項目）',
            `・掲載予定サイトURL・CMS：${values.siteUrl || '未入力'}`,
            `・参考ツールやイメージ：${values.reference || '未入力'}`,
            `・希望納期：${values.deadline || '未入力'}`,
            `・予算目安：${values.budget || '未入力'}`,
            `・月額保守（月額5,000円・任意）への関心：${values.maintenance}`,
            `・補足事項：${values.notes || 'なし'}`,
            '',
            '※上記内容をもとに、まずは概算・対応可否・条件のご確認をお願いいたします。'
        ];
        return {
            subject,
            body: lines.join('\n')
        };
    }

    function copyTextToClipboard(text, feedbackEl, successMessage) {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => {
                if (feedbackEl) feedbackEl.textContent = successMessage;
            }).catch(() => {
                fallbackCopy(text, feedbackEl, successMessage);
            });
        } else {
            fallbackCopy(text, feedbackEl, successMessage);
        }
    }

    function fallbackCopy(text, feedbackEl, successMessage) {
        const temp = document.createElement('textarea');
        temp.value = text;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        try {
            document.execCommand('copy');
            if (feedbackEl) feedbackEl.textContent = successMessage;
        } catch (err) {
            if (feedbackEl) feedbackEl.textContent = 'コピーに失敗しました。手動で選択してコピーしてください。';
        }
        document.body.removeChild(temp);
    }

    function setupConsultationForm() {
        const form = document.getElementById('consultation-form');
        const submitBtn = document.getElementById('consult-submit-btn');
        const errorSummary = document.getElementById('form-error-summary');
        const draftPanel = document.getElementById('draft-result-panel');
        const draftPreview = document.getElementById('draft-mail-preview');
        const openMailerBtn = document.getElementById('open-mailer-btn');
        const copyDraftBtn = document.getElementById('copy-draft-btn');
        const draftCopyFeedback = document.getElementById('draft-copy-feedback');

        const directCopyBtn = document.getElementById('copy-direct-email-btn');
        const directCopyFeedback = document.getElementById('direct-copy-feedback');

        if (directCopyBtn) {
            directCopyBtn.addEventListener('click', () => {
                copyTextToClipboard(
                    data.contactEmail,
                    directCopyFeedback,
                    `メールアドレス（${data.contactEmail}）をコピーしました。`
                );
            });
        }

        if (!form) return;

        const fields = {
            name: document.getElementById('consult-name'),
            email: document.getElementById('consult-email'),
            menu: document.getElementById('consult-menu'),
            purpose: document.getElementById('consult-purpose'),
            features: document.getElementById('consult-features'),
            siteUrl: document.getElementById('consult-site-url'),
            reference: document.getElementById('consult-reference'),
            deadline: document.getElementById('consult-deadline'),
            budget: document.getElementById('consult-budget'),
            notes: document.getElementById('consult-notes'),
            consent: document.getElementById('consult-consent')
        };

        Object.values(fields).forEach(el => {
            if (!el) return;
            const evt = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
            el.addEventListener(evt, () => clearFieldError(el));
        });

        let latestDraftText = '';

        form.addEventListener('submit', function (event) {
            event.preventDefault();
            if (isGenerating) return;

            isGenerating = true;
            if (submitBtn) submitBtn.disabled = true;

            const errors = [];

            const nameVal = fields.name.value.trim();
            if (!nameVal) {
                setFieldError(fields.name, '氏名または担当者名を入力してください。');
                errors.push({ el: fields.name, msg: '氏名または担当者名' });
            } else {
                clearFieldError(fields.name);
            }

            const emailVal = fields.email.value.trim();
            if (!emailVal) {
                setFieldError(fields.email, '返信先メールアドレスを入力してください。');
                errors.push({ el: fields.email, msg: '返信先メールアドレス' });
            } else if (!isValidEmail(emailVal)) {
                setFieldError(fields.email, '正しいメールアドレスの形式で入力してください（例: name@example.com）。');
                errors.push({ el: fields.email, msg: '返信先メールアドレスの形式' });
            } else {
                clearFieldError(fields.email);
            }

            const menuVal = fields.menu.value;
            if (!menuVal) {
                setFieldError(fields.menu, '希望メニューを選択してください。');
                errors.push({ el: fields.menu, msg: '希望メニュー' });
            } else {
                clearFieldError(fields.menu);
            }

            const purposeVal = fields.purpose.value.trim();
            if (!purposeVal) {
                setFieldError(fields.purpose, '制作目的・想定利用者を入力してください。');
                errors.push({ el: fields.purpose, msg: '制作目的・想定利用者' });
            } else {
                clearFieldError(fields.purpose);
            }

            const featuresVal = fields.features.value.trim();
            if (!featuresVal) {
                setFieldError(fields.features, '希望機能・入力項目・出力結果を入力してください。');
                errors.push({ el: fields.features, msg: '希望機能・入力項目・出力結果' });
            } else {
                clearFieldError(fields.features);
            }

            const siteUrlVal = fields.siteUrl.value.trim();
            if (siteUrlVal && !/^https?:\/\/\S+/i.test(siteUrlVal) && !/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(siteUrlVal)) {
                // CMS名のみ（例: WordPress）入力されるケースも許容するため、明らかに不正な文字列以外はエラーにしない
                clearFieldError(fields.siteUrl);
            } else {
                clearFieldError(fields.siteUrl);
            }

            if (!fields.consent.checked) {
                setFieldError(fields.consent, '個人情報の取り扱いおよび相談の前提にご同意ください。');
                errors.push({ el: fields.consent, msg: '同意チェック' });
            } else {
                clearFieldError(fields.consent);
            }

            if (errors.length > 0) {
                if (errorSummary) {
                    errorSummary.innerHTML = `<strong>入力内容をご確認ください（${errors.length}件）：</strong> ${errors.map(e => escapeHtml(e.msg)).join('、')}`;
                    errorSummary.classList.add('is-visible');
                }
                if (draftPanel) {
                    draftPanel.classList.remove('is-visible');
                }
                errors[0].el.focus();
                isGenerating = false;
                if (submitBtn) submitBtn.disabled = false;
                return;
            }

            if (errorSummary) {
                errorSummary.textContent = '';
                errorSummary.classList.remove('is-visible');
            }

            const maintenanceChecked = form.querySelector('input[name="maintenance"]:checked');
            const maintenanceVal = maintenanceChecked ? maintenanceChecked.value : '未選択';

            const draft = buildMailDraft({
                name: nameVal,
                email: emailVal,
                menuLabel: getMenuDisplayLabel(menuVal),
                purpose: purposeVal,
                features: featuresVal,
                siteUrl: siteUrlVal,
                reference: fields.reference.value.trim(),
                deadline: fields.deadline.value.trim(),
                budget: fields.budget.value.trim(),
                maintenance: maintenanceVal,
                notes: fields.notes.value.trim()
            });

            latestDraftText = `宛先：${data.contactEmail}\n件名：${draft.subject}\n\n${draft.body}`;
            if (draftPreview) {
                draftPreview.value = latestDraftText;
            }

            if (openMailerBtn) {
                const mailtoHref = `mailto:${encodeURIComponent(data.contactEmail)}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
                openMailerBtn.setAttribute('href', mailtoHref);
            }

            if (draftCopyFeedback) {
                draftCopyFeedback.textContent = '';
            }

            if (draftPanel) {
                draftPanel.classList.add('is-visible');
                draftPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                draftPanel.focus({ preventScroll: true });
            }

            setTimeout(() => {
                isGenerating = false;
                if (submitBtn) submitBtn.disabled = false;
            }, 300);
        });

        if (copyDraftBtn) {
            copyDraftBtn.addEventListener('click', () => {
                if (!latestDraftText) return;
                copyTextToClipboard(
                    latestDraftText,
                    draftCopyFeedback,
                    `相談内容をコピーしました。メールソフトまたはWebメールから ${data.contactEmail} 宛てにお送りください。`
                );
            });
        }
    }

    function bindMenuButtons() {
        document.addEventListener('click', function (event) {
            const btn = event.target.closest('.js-select-menu-btn');
            if (!btn) return;
            const menuId = btn.getAttribute('data-select-menu');
            if (menuId) {
                selectMenuAndScroll(menuId, true);
            }
        });
    }

    function applyInitialQuerySelection() {
        const params = new URLSearchParams(window.location.search);
        const menuParam = params.get('menu');
        if (menuParam) {
            selectMenuAndScroll(menuParam, window.location.hash === '#consultation');
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        renderValuePoints();
        renderMenuCards();
        renderPricingComparison();
        renderScope();
        renderReferenceSamples();
        renderWorkflow();
        renderFaqs();
        populateMenuSelect();
        bindMenuButtons();
        setupConsultationForm();
        applyInitialQuerySelection();
    });
})();
