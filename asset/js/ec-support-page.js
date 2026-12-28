/**
 * Tegral Lab EC・ネットショップ運営サポート ページ制御スクリプト
 * - ec-support-data.js から各セクションを描画
 * - テンプレート付き mailto リンク（「メールで相談する」）の設定
 * - 相談メール作成フォームの入力検証、二重実行防止、mailtoリンク生成および本文コピー機能
 *   （サーバーへの自動送信を行わない方式であることを明示する）
 */
(function () {
    'use strict';

    const data = window.TEGRAL_EC_SUPPORT_DATA;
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

    function buildMailtoHref(subject, body) {
        return `mailto:${data.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }

    function applyDefaultMailtoLinks() {
        const href = buildMailtoHref(data.defaultMailSubject, data.defaultMailBody);
        document.querySelectorAll('.js-ec-mailto-btn').forEach(link => {
            link.setAttribute('href', href);
        });
    }

    function renderSupportCategories() {
        const container = document.getElementById('ec-support-categories-grid');
        if (!container) return;
        container.innerHTML = data.supportCategories.map(cat => `
            <article class="menu-card">
                <div>
                    <div class="menu-card-top">
                        <span class="menu-tier-tag">${escapeHtml(cat.badge)}</span>
                    </div>
                    <h3 class="menu-title">${escapeHtml(cat.title)}</h3>
                    <p class="menu-desc">${escapeHtml(cat.lead)}</p>
                    <div class="menu-examples-box">
                        <div class="menu-examples-label">主な対応内容</div>
                        <ul class="menu-examples-list">
                            ${cat.items.map(item => `<li>${escapeHtml(item)}</li>`).join('')}
                        </ul>
                    </div>
                </div>
                <div class="menu-card-footer">
                    <button type="button" class="svc-btn svc-btn-outline-accent js-select-ec-plan" data-plan="${escapeHtml(cat.planValue)}" data-task-hint="${escapeHtml(cat.title)}">
                        ${escapeHtml(cat.ctaLabel)}
                    </button>
                </div>
            </article>
        `).join('');
    }

    function renderPlatforms() {
        const container = document.getElementById('ec-platforms-grid');
        if (!container) return;
        container.innerHTML = data.platforms.map(pf => `
            <article class="value-card ec-platform-card">
                <span class="ec-platform-tag">${escapeHtml(pf.tag)}</span>
                <h3>${escapeHtml(pf.name)}</h3>
                <p>${escapeHtml(pf.description)}</p>
            </article>
        `).join('');
    }

    function renderFeatures() {
        const container = document.getElementById('ec-features-grid');
        if (!container) return;
        container.innerHTML = data.features.map(item => `
            <article class="value-card">
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.text)}</p>
            </article>
        `).join('');
    }

    function renderTargetCustomers() {
        const container = document.getElementById('ec-targets-list');
        if (!container) return;
        container.innerHTML = data.targetCustomers.map(item => `
            <li class="ec-target-item">${escapeHtml(item)}</li>
        `).join('');
    }

    function renderPricingPlans() {
        const container = document.getElementById('ec-pricing-grid');
        if (!container) return;
        container.innerHTML = data.pricingPlans.map(plan => `
            <article class="menu-card ec-pricing-card">
                <div>
                    <div class="menu-card-top">
                        <span class="menu-tier-tag">${escapeHtml(plan.badge)}</span>
                        <span class="menu-price">${escapeHtml(plan.price)}</span>
                    </div>
                    <h3 class="menu-title">${escapeHtml(plan.title)}</h3>
                    <p class="menu-desc">${escapeHtml(plan.description)}</p>
                    <div class="menu-examples-box">
                        <div class="menu-examples-label">ご相談例</div>
                        <ul class="menu-examples-list">
                            ${plan.examples.map(ex => `<li>${escapeHtml(ex)}</li>`).join('')}
                        </ul>
                    </div>
                </div>
                <div class="menu-card-footer">
                    <button type="button" class="svc-btn svc-btn-outline-accent js-select-ec-plan" data-plan="${escapeHtml(plan.id)}">
                        ${escapeHtml(plan.ctaLabel)}
                    </button>
                </div>
            </article>
        `).join('');
    }

    function renderWorkflow() {
        const container = document.getElementById('ec-workflow-grid');
        if (!container) return;
        container.innerHTML = data.workflow.map(step => `
            <article class="flow-step">
                <span class="flow-num">STEP ${escapeHtml(step.step)}</span>
                <h3 class="flow-title">${escapeHtml(step.title)}</h3>
                <p class="flow-desc">${escapeHtml(step.description)}</p>
            </article>
        `).join('');
    }

    function renderRelatedTools() {
        const container = document.getElementById('ec-related-tools-grid');
        if (!container) return;
        container.innerHTML = data.relatedTools.map(tool => `
            <a href="${escapeHtml(tool.url)}" class="sample-card">
                <img src="${escapeHtml(tool.icon)}" alt="${escapeHtml(tool.name)} アイコン" class="sample-icon">
                <div>
                    <div class="sample-meta">${escapeHtml(tool.category)}</div>
                    <div class="sample-name">${escapeHtml(tool.name)}</div>
                    <div class="sample-desc">${escapeHtml(tool.description)}</div>
                    <span class="sample-link-text">無料ツールを開く ➔</span>
                </div>
            </a>
        `).join('');
    }

    function renderFaqs() {
        const container = document.getElementById('ec-faq-list');
        if (!container) return;
        container.innerHTML = data.faqs.map((faq, index) => `
            <details class="faq-item"${index === 0 ? ' open' : ''}>
                <summary class="faq-question">Q. ${escapeHtml(faq.q)}</summary>
                <div class="faq-answer">A. ${escapeHtml(faq.a)}</div>
            </details>
        `).join('');
    }

    function populateFormSelects() {
        const platformSelect = document.getElementById('ec-platform');
        if (platformSelect) {
            platformSelect.innerHTML = [
                '<option value="">選択してください</option>',
                ...data.platformOptions.map(pf => `<option value="${escapeHtml(pf)}">${escapeHtml(pf)}</option>`)
            ].join('');
        }

        const engagementSelect = document.getElementById('ec-engagement');
        if (engagementSelect) {
            engagementSelect.innerHTML = [
                '<option value="">選択してください</option>',
                ...data.planOptions.map(opt => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`)
            ].join('');
        }
    }

    function getPlanLabel(planValue) {
        const found = data.planOptions.find(opt => opt.value === planValue);
        return found ? found.label : '';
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

    function selectPlanAndScroll(planValue, taskHint, shouldScroll) {
        const engagementSelect = document.getElementById('ec-engagement');
        const toast = document.getElementById('ec-selected-plan-toast');
        const section = document.getElementById('consultation');
        if (!engagementSelect) return;

        const validValues = data.planOptions.map(o => o.value);
        if (validValues.includes(planValue)) {
            engagementSelect.value = planValue;
            clearFieldError(engagementSelect);
        }

        const label = getPlanLabel(planValue);
        if (toast && label) {
            const extra = taskHint ? `（${taskHint}）` : '';
            toast.textContent = `希望形態に「${label}」${extra}を選択しました（フォーム内で自由に変更できます）。`;
            toast.classList.add('is-visible');
        }

        if (shouldScroll && section) {
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
            const nameInput = document.getElementById('ec-name');
            if (nameInput) {
                setTimeout(() => {
                    nameInput.focus({ preventScroll: true });
                }, 400);
            }
        }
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

    function buildMailDraft(values) {
        const subject = data.defaultMailSubject;
        const platformText = values.platformDetail
            ? `${values.platform}（${values.platformDetail}）`
            : values.platform;

        const lines = [
            `- お名前・事業者名：${values.name}`,
            `- 利用しているECプラットフォーム：${platformText}`,
            `- ご相談内容：${values.summary}`,
            `- 希望する作業内容：${values.tasks}`,
            `- 単発・継続の希望：${values.engagementLabel}`,
            `- ご予算（任意）：${values.budget || '未定・相談希望'}`,
            `- その他：${values.other || '特になし'}`
        ];
        return {
            subject,
            body: lines.join('\n')
        };
    }

    function setupConsultationForm() {
        const form = document.getElementById('ec-consultation-form');
        const submitBtn = document.getElementById('ec-submit-btn');
        const errorSummary = document.getElementById('ec-form-error-summary');
        const draftPanel = document.getElementById('ec-draft-result-panel');
        const draftPreview = document.getElementById('ec-draft-mail-preview');
        const openMailerBtn = document.getElementById('ec-open-mailer-btn');
        const copyDraftBtn = document.getElementById('ec-copy-draft-btn');
        const draftCopyFeedback = document.getElementById('ec-draft-copy-feedback');

        const directCopyBtn = document.getElementById('ec-copy-direct-email-btn');
        const directCopyFeedback = document.getElementById('ec-direct-copy-feedback');
        const copyTemplateBtn = document.getElementById('ec-copy-template-btn');

        if (directCopyBtn) {
            directCopyBtn.addEventListener('click', () => {
                copyTextToClipboard(
                    data.contactEmail,
                    directCopyFeedback,
                    `メールアドレス（${data.contactEmail}）をコピーしました。`
                );
            });
        }

        if (copyTemplateBtn) {
            copyTemplateBtn.addEventListener('click', () => {
                const templateText = `宛先：${data.contactEmail}\n件名：${data.defaultMailSubject}\n\n${data.defaultMailBody}`;
                copyTextToClipboard(
                    templateText,
                    directCopyFeedback,
                    'メールテンプレート（宛先・件名・本文）をコピーしました。'
                );
            });
        }

        if (!form) return;

        const fields = {
            name: document.getElementById('ec-name'),
            platform: document.getElementById('ec-platform'),
            platformDetail: document.getElementById('ec-platform-detail'),
            summary: document.getElementById('ec-summary'),
            tasks: document.getElementById('ec-tasks'),
            engagement: document.getElementById('ec-engagement'),
            budget: document.getElementById('ec-budget'),
            other: document.getElementById('ec-other'),
            consent: document.getElementById('ec-consent')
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
                setFieldError(fields.name, 'お名前または事業者名を入力してください。');
                errors.push({ el: fields.name, msg: 'お名前・事業者名' });
            } else {
                clearFieldError(fields.name);
            }

            const platformVal = fields.platform.value;
            if (!platformVal) {
                setFieldError(fields.platform, '利用しているECプラットフォームを選択してください。');
                errors.push({ el: fields.platform, msg: '利用しているECプラットフォーム' });
            } else {
                clearFieldError(fields.platform);
            }

            const summaryVal = fields.summary.value.trim();
            if (!summaryVal) {
                setFieldError(fields.summary, 'ご相談内容を入力してください。');
                errors.push({ el: fields.summary, msg: 'ご相談内容' });
            } else {
                clearFieldError(fields.summary);
            }

            const tasksVal = fields.tasks.value.trim();
            if (!tasksVal) {
                setFieldError(fields.tasks, '希望する作業内容を入力してください。');
                errors.push({ el: fields.tasks, msg: '希望する作業内容' });
            } else {
                clearFieldError(fields.tasks);
            }

            const engagementVal = fields.engagement.value;
            if (!engagementVal) {
                setFieldError(fields.engagement, '単発・継続の希望を選択してください。');
                errors.push({ el: fields.engagement, msg: '単発・継続の希望' });
            } else {
                clearFieldError(fields.engagement);
            }

            if (!fields.consent.checked) {
                setFieldError(fields.consent, '個人情報の取り扱いおよびご相談時の前提にご同意ください。');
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

            const draft = buildMailDraft({
                name: nameVal,
                platform: platformVal,
                platformDetail: fields.platformDetail ? fields.platformDetail.value.trim() : '',
                summary: summaryVal,
                tasks: tasksVal,
                engagementLabel: getPlanLabel(engagementVal),
                budget: fields.budget.value.trim(),
                other: fields.other.value.trim()
            });

            latestDraftText = `宛先：${data.contactEmail}\n件名：${draft.subject}\n\n${draft.body}`;
            if (draftPreview) {
                draftPreview.value = latestDraftText;
            }

            if (openMailerBtn) {
                openMailerBtn.setAttribute('href', buildMailtoHref(draft.subject, draft.body));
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

    function bindPlanButtons() {
        document.addEventListener('click', function (event) {
            const btn = event.target.closest('.js-select-ec-plan');
            if (!btn) return;
            const planValue = btn.getAttribute('data-plan');
            const taskHint = btn.getAttribute('data-task-hint') || '';
            if (planValue) {
                selectPlanAndScroll(planValue, taskHint, true);
            }
        });
    }

    function applyInitialQuerySelection() {
        const params = new URLSearchParams(window.location.search);
        const planParam = params.get('plan');
        if (planParam) {
            selectPlanAndScroll(planParam, '', window.location.hash === '#consultation');
        }
    }

    document.addEventListener('DOMContentLoaded', function () {
        applyDefaultMailtoLinks();
        renderSupportCategories();
        renderPlatforms();
        renderFeatures();
        renderTargetCustomers();
        renderPricingPlans();
        renderWorkflow();
        renderRelatedTools();
        renderFaqs();
        populateFormSelects();
        bindPlanButtons();
        setupConsultationForm();
        applyInitialQuerySelection();
    });
})();
