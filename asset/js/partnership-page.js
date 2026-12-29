/**
 * Tegral Lab 共同開発・販売パートナー募集ページ 制御スクリプト
 * - 日本語 / English の即時切り替え（URLクエリ ?lang=ja|en、localStorage保持、SEOメタ動的更新）
 * - partnership-data.js から全セクションを描画
 * - フォーム検証（必須・メール形式・URL形式・文字数制限）、文字数カウント、
 *   適切なエンコードによる mailto 起動および下書きコピー機能
 *   （自動送信を行わない方式であることを明示し、送信完了を偽装しない）
 */
(function () {
    'use strict';

    const data = window.TEGRAL_PARTNERSHIP_DATA;
    if (!data) {
        return;
    }

    const STORAGE_KEY = 'tegral_partnership_lang';
    let currentLang = 'ja';
    let userTouchedCommLang = false;
    let isGenerating = false;
    let latestDraftText = '';

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function setText(id, value) {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = value;
        }
    }

    function setHtml(id, html) {
        const el = document.getElementById(id);
        if (el) {
            el.innerHTML = html;
        }
    }

    function setMetaContent(selector, value) {
        const el = document.querySelector(selector);
        if (el && value) {
            el.setAttribute('content', value);
        }
    }

    function detectInitialLang() {
        const params = new URLSearchParams(window.location.search);
        const queryLang = (params.get('lang') || '').toLowerCase();
        if (queryLang === 'en' || queryLang === 'ja') {
            return queryLang;
        }
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved === 'en' || saved === 'ja') {
                return saved;
            }
        } catch (err) {
            // ignore storage restrictions
        }
        return 'ja';
    }

    function updateUrlLangParam(lang) {
        if (!window.history || !window.history.replaceState) return;
        try {
            const url = new URL(window.location.href);
            if (lang === 'en') {
                url.searchParams.set('lang', 'en');
            } else {
                url.searchParams.delete('lang');
            }
            window.history.replaceState(null, '', url.toString());
        } catch (err) {
            // ignore URL errors under file://
        }
    }

    function updateSeoMeta(t) {
        document.documentElement.lang = t.htmlLang;
        document.title = t.seo.title;
        setMetaContent('meta[name="description"]', t.seo.description);
        setMetaContent('meta[name="keywords"]', t.seo.keywords);
        setMetaContent('meta[property="og:title"]', t.seo.ogTitle);
        setMetaContent('meta[property="og:description"]', t.seo.ogDescription);
        setMetaContent('meta[property="og:locale"]', t.seo.ogLocale);
        setMetaContent('meta[name="twitter:title"]', t.seo.ogTitle);
        setMetaContent('meta[name="twitter:description"]', t.seo.ogDescription);
    }

    function localizeGlobalChrome(t) {
        const navMap = {
            '/pages/about.html': t.nav.about,
            '/pages/service.html': t.nav.service,
            '/pages/ec-support.html': t.nav.ecSupport,
            '/pages/partnership.html': t.nav.partnership,
            '/pages/mtg.html': t.nav.mtg,
            '/pages/tools.html': t.nav.tools,
            '/pages/games.html': t.nav.games,
            '/pages/policy-and-guideline.html': t.nav.policy,
            '/pages/contact.html': t.nav.contact
        };

        document.querySelectorAll('#global-header .nav-links a').forEach(link => {
            const href = link.getAttribute('href');
            if (href && navMap[href]) {
                link.textContent = navMap[href];
            }
            if (href === '/pages/partnership.html') {
                link.setAttribute('aria-current', 'page');
            }
        });

        const toggleBtn = document.querySelector('#global-header .menu-toggle');
        if (toggleBtn) {
            const isExpanded = toggleBtn.getAttribute('aria-expanded') === 'true';
            toggleBtn.setAttribute('aria-label', isExpanded ? t.nav.menuClose : t.nav.menuOpen);
        }

        document.querySelectorAll('#global-footer .footer-links a').forEach(link => {
            const href = link.getAttribute('href') || '';
            if (href.indexOf('booth.pm') !== -1) {
                link.textContent = t.nav.footerSupport;
            } else if (href === '/pages/partnership.html') {
                link.textContent = t.nav.footerPartner;
            } else if (href === '/pages/mtg.html') {
                link.textContent = t.nav.footerMtg;
            } else if (href === '/pages/tools.html') {
                link.textContent = t.nav.footerTools;
            }
        });
    }

    function observeGlobalChrome() {
        const targets = [
            document.getElementById('global-header'),
            document.getElementById('global-footer')
        ].filter(Boolean);

        if (!targets.length || typeof MutationObserver === 'undefined') return;

        targets.forEach(target => {
            const observer = new MutationObserver(() => {
                localizeGlobalChrome(data[currentLang]);
            });
            observer.observe(target, { childList: true, subtree: false });
        });
    }

    function renderHero(t) {
        setText('bc-home', t.breadcrumb.home);
        setText('bc-current', t.breadcrumb.current);

        const switcher = document.getElementById('lang-switcher');
        if (switcher) {
            switcher.setAttribute('aria-label', t.langLabel);
        }

        document.querySelectorAll('.lang-btn').forEach(btn => {
            const isSelected = btn.getAttribute('data-lang') === currentLang;
            btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        });

        setText('hero-badge', t.hero.badge);
        setText('hero-heading', t.hero.title);
        setText('hero-desc', t.hero.desc);
        setHtml('hero-sub', escapeHtml(t.hero.sub).replace(/\n/g, '<br>'));

        const pillsEl = document.getElementById('hero-pills');
        if (pillsEl) {
            pillsEl.innerHTML = t.hero.pills.map((pill, idx) =>
                `<span class="partner-pill${idx === 1 ? ' is-accent' : ''}">${escapeHtml(pill)}</span>`
            ).join('');
        }

        setText('hero-cta-primary', t.hero.primaryCta);
        setText('hero-cta-gumroad', t.hero.secondaryCta);
        setText('hero-cta-types', t.hero.tertiaryCta);
    }

    function renderPartners(t) {
        setText('partners-eyebrow', t.partners.eyebrow);
        setText('partners-heading', t.partners.title);
        setText('partners-lead', t.partners.lead);

        const listEl = document.getElementById('partners-profiles-list');
        if (listEl) {
            listEl.innerHTML = t.partners.items.map(item => `
                <li class="partner-profile-item">
                    <span class="partner-profile-check" aria-hidden="true">✓</span>
                    <span>${escapeHtml(item)}</span>
                </li>
            `).join('');
        }

        setText('partners-callout-title', t.partners.calloutTitle);
        setText('partners-callout-body', t.partners.calloutBody);
    }

    function renderPartnershipTypes(t) {
        setText('types-eyebrow', t.types.eyebrow);
        setText('types-heading', t.types.title);
        setText('types-lead', t.types.lead);

        const gridEl = document.getElementById('partner-types-grid');
        if (gridEl) {
            gridEl.innerHTML = t.types.cards.map(card => {
                const isAffiliate = card.actionType === 'scroll-gumroad';
                const btnHtml = isAffiliate
                    ? `<a href="#gumroad-affiliate" class="svc-btn svc-btn-gumroad" style="width:100%;">${escapeHtml(card.ctaLabel)}</a>`
                    : `<button type="button" class="svc-btn ${card.styleClass === 'is-longterm' ? 'svc-btn-outline-custom' : 'svc-btn-outline-accent'} js-select-partnership" data-partnership="${escapeHtml(card.formValue)}">${escapeHtml(card.ctaLabel)}</button>`;

                return `
                    <article class="partner-type-card ${escapeHtml(card.styleClass)}">
                        <div>
                            <span class="partner-type-num">${escapeHtml(card.badge)}</span>
                            <h3 class="partner-type-title">${escapeHtml(card.title)}</h3>
                            <p class="partner-type-subtitle">${escapeHtml(card.subtitle)}</p>
                            <p class="partner-type-desc">${escapeHtml(card.desc)}</p>
                            <ul class="partner-type-points">
                                ${card.points.map(pt => `<li>${escapeHtml(pt)}</li>`).join('')}
                            </ul>
                        </div>
                        <div class="menu-card-footer">
                            ${btnHtml}
                        </div>
                    </article>
                `;
            }).join('');
        }

        setText('compare-title', t.types.compareTitle);
        setText('compare-lead', t.types.compareLead);

        const tableEl = document.getElementById('compare-table');
        if (tableEl) {
            const headers = t.types.compareHeaders;
            const headHtml = `
                <thead>
                    <tr>
                        <th scope="col">${escapeHtml(headers[0])}</th>
                        <th scope="col" class="is-codev">${escapeHtml(headers[1])}</th>
                        <th scope="col" class="is-affiliate">${escapeHtml(headers[2])}</th>
                    </tr>
                </thead>
            `;
            const bodyHtml = `
                <tbody>
                    ${t.types.compareRows.map(row => `
                        <tr>
                            <th scope="row">${escapeHtml(row[0])}</th>
                            <td>${escapeHtml(row[1])}</td>
                            <td>${escapeHtml(row[2])}</td>
                        </tr>
                    `).join('')}
                </tbody>
            `;
            tableEl.innerHTML = headHtml + bodyHtml;
        }
    }

    function renderRoles(t) {
        setText('roles-eyebrow', t.roles.eyebrow);
        setText('roles-heading', t.roles.title);
        setText('roles-lead', t.roles.lead);

        setText('role-tegral-badge', t.roles.tegralBadge);
        setText('role-tegral-title', t.roles.tegralTitle);
        setHtml('role-tegral-list', t.roles.tegralItems.map(item => `<li>${escapeHtml(item)}</li>`).join(''));

        setText('role-partner-badge', t.roles.partnerBadge);
        setText('role-partner-title', t.roles.partnerTitle);
        setHtml('role-partner-list', t.roles.partnerItems.map(item => `<li>${escapeHtml(item)}</li>`).join(''));

        setText('roles-note', t.roles.note);
    }

    function renderProducts(t) {
        setText('products-eyebrow', t.products.eyebrow);
        setText('products-heading', t.products.title);
        setText('products-lead', t.products.lead);

        const listEl = document.getElementById('product-examples-list');
        if (listEl) {
            listEl.innerHTML = t.products.items.map(item => `
                <li class="example-chip">
                    <span class="example-chip-dot" aria-hidden="true"></span>
                    <span>${escapeHtml(item)}</span>
                </li>
            `).join('');
        }

        setHtml('products-note-box', `
            <p>${escapeHtml(t.products.note1)}</p>
            <p>${escapeHtml(t.products.note2)}</p>
            <p>${escapeHtml(t.products.toolsLinkLead)}<a href="/pages/tools.html">${escapeHtml(t.products.toolsLinkText)}</a>${escapeHtml(t.products.toolsLinkTail)}</p>
        `);
    }

    function renderRevenue(t) {
        setText('revenue-eyebrow', t.revenue.eyebrow);
        setText('revenue-heading', t.revenue.title);
        setText('revenue-lead', t.revenue.lead);

        const listEl = document.getElementById('revenue-points-list');
        if (listEl) {
            listEl.innerHTML = t.revenue.points.map(pt => `<li class="revenue-point-item">${escapeHtml(pt)}</li>`).join('');
        }

        setText('revenue-disclaimer-title', t.revenue.disclaimerTitle);
        setText('revenue-disclaimer-body1', t.revenue.disclaimerBody1);
        setHtml('revenue-disclaimer-body2',
            `${escapeHtml(t.revenue.disclaimerBody2Prefix)}<a href="/pages/service.html">${escapeHtml(t.revenue.disclaimerBody2Link)}</a>${escapeHtml(t.revenue.disclaimerBody2Suffix)}`
        );
    }

    function renderGumroad(t) {
        setText('gumroad-eyebrow', t.gumroad.eyebrow);
        setText('gumroad-badge', t.gumroad.badge);
        setText('gumroad-heading', t.gumroad.title);
        setText('gumroad-body1', t.gumroad.body1);
        setText('gumroad-body2', t.gumroad.body2);
        setText('gumroad-brand-label1', t.gumroad.brandLabel1);
        setText('gumroad-brand-val1', t.gumroad.brandVal1);
        setText('gumroad-brand-label2', t.gumroad.brandLabel2);
        setText('gumroad-brand-val2', t.gumroad.brandVal2);

        const ctaEl = document.getElementById('gumroad-cta-btn');
        if (ctaEl) {
            ctaEl.textContent = t.gumroad.ctaLabel;
            ctaEl.setAttribute('href', data.gumroadAffiliateUrl);
        }

        setHtml('gumroad-notes-list', t.gumroad.notes.map(note => `<li>${escapeHtml(note)}</li>`).join(''));
    }

    function renderFlow(t) {
        setText('flow-eyebrow', t.flow.eyebrow);
        setText('flow-heading', t.flow.title);
        setText('flow-lead', t.flow.lead);

        const gridEl = document.getElementById('partner-flow-grid');
        if (gridEl) {
            gridEl.innerHTML = t.flow.steps.map(step => `
                <article class="partner-flow-step">
                    <span class="flow-num">STEP ${escapeHtml(step.step)}</span>
                    <h3 class="flow-title">${escapeHtml(step.title)}</h3>
                    <p class="flow-desc">${escapeHtml(step.desc)}</p>
                </article>
            `).join('');
        }
    }

    function renderCommunication(t) {
        setText('comm-eyebrow', t.communication.eyebrow);
        setText('comm-heading', t.communication.title);
        setText('comm-lead', t.communication.lead);

        const gridEl = document.getElementById('comm-grid');
        if (gridEl) {
            gridEl.innerHTML = t.communication.items.map(item => `
                <article class="comm-card">
                    <h3>${escapeHtml(item.title)}</h3>
                    <p>${escapeHtml(item.desc)}</p>
                </article>
            `).join('');
        }

        setText('comm-note', t.communication.note);
    }

    function renderFaq(t) {
        setText('faq-eyebrow', t.faq.eyebrow);
        setText('faq-heading', t.faq.title);
        setText('faq-lead', t.faq.lead);

        const openStates = Array.from(document.querySelectorAll('#partner-faq-list details')).map(d => d.open);
        const listEl = document.getElementById('partner-faq-list');
        if (listEl) {
            listEl.innerHTML = t.faq.items.map((item, idx) => {
                const isOpen = openStates.length ? openStates[idx] : idx === 0;
                return `
                    <details class="faq-item"${isOpen ? ' open' : ''}>
                        <summary class="faq-question">Q. ${escapeHtml(item.q)}</summary>
                        <div class="faq-answer">A. ${escapeHtml(item.a)}</div>
                    </details>
                `;
            }).join('');
        }
    }

    function renderRelated(t) {
        setText('related-eyebrow', t.related.eyebrow);
        setText('related-heading', t.related.title);
        setText('related-lead', t.related.lead);

        const gridEl = document.getElementById('related-services-grid');
        if (gridEl) {
            gridEl.innerHTML = t.related.cards.map(card => `
                <article class="cross-service-card ${escapeHtml(card.styleClass)}">
                    <div>
                        <span class="menu-tier-tag">${escapeHtml(card.badge)}</span>
                        <h3>${escapeHtml(card.title)}</h3>
                        <p>${escapeHtml(card.desc)}</p>
                    </div>
                    <div class="cross-service-actions">
                        <a href="${escapeHtml(card.href)}" class="svc-btn svc-btn-secondary">${escapeHtml(card.cta)}</a>
                    </div>
                </article>
            `).join('');
        }
    }

    function renderInquirySection(t) {
        const inq = t.inquiry;
        setText('inquiry-eyebrow', inq.eyebrow);
        setText('inquiry-heading', inq.title);
        setText('inquiry-lead', inq.lead);

        setText('direct-mail-label', inq.directLabel);
        setText('direct-mail-sub', inq.directSub);
        setText('direct-mail-btn', inq.directMailBtn);
        setText('copy-direct-email-btn', inq.copyEmailBtn);

        const directHref = `mailto:${data.contactEmail}?subject=${encodeURIComponent(inq.directMailSubject)}`;
        const directLink = document.getElementById('direct-mail-address');
        const directBtn = document.getElementById('direct-mail-btn');
        if (directLink) directLink.setAttribute('href', directHref);
        if (directBtn) directBtn.setAttribute('href', directHref);

        setHtml('form-notice-banner', `<strong>${escapeHtml(inq.noticeTitle)}</strong> ${inq.noticeBody}`);

        const reqBadge = `<span class="badge-required">${escapeHtml(inq.requiredBadge)}</span>`;
        const optBadge = `<span class="badge-optional">${escapeHtml(inq.optionalBadge)}</span>`;

        setHtml('label-partner-name', `${escapeHtml(inq.fields.name.label)} ${reqBadge}`);
        setHtml('label-partner-email', `${escapeHtml(inq.fields.email.label)} ${reqBadge}`);
        setHtml('label-partner-company', `${escapeHtml(inq.fields.company.label)} ${optBadge}`);
        setHtml('label-partner-url', `${escapeHtml(inq.fields.url.label)} ${optBadge}`);
        setHtml('label-partner-type', `${escapeHtml(inq.fields.type.label)} ${reqBadge}`);
        setHtml('label-partner-genre', `${escapeHtml(inq.fields.genre.label)} ${optBadge}`);
        setHtml('label-partner-audience', `${escapeHtml(inq.fields.audience.label)} ${optBadge}`);
        setHtml('label-partner-idea', `${escapeHtml(inq.fields.idea.label)} ${optBadge}`);
        setHtml('label-partner-notes', `${escapeHtml(inq.fields.notes.label)} ${optBadge}`);
        setHtml('legend-partner-commlang', `${escapeHtml(inq.fields.commLang.label)} ${optBadge}`);

        const placeholderMap = {
            'partner-name': inq.fields.name.placeholder,
            'partner-email': inq.fields.email.placeholder,
            'partner-company': inq.fields.company.placeholder,
            'partner-url': inq.fields.url.placeholder,
            'partner-genre': inq.fields.genre.placeholder,
            'partner-audience': inq.fields.audience.placeholder,
            'partner-idea': inq.fields.idea.placeholder,
            'partner-notes': inq.fields.notes.placeholder
        };

        Object.keys(placeholderMap).forEach(id => {
            const el = document.getElementById(id);
            if (el) el.setAttribute('placeholder', placeholderMap[id]);
        });

        // パートナーシップ種類のプルダウン（選択値を維持）
        const typeSelect = document.getElementById('partner-type');
        if (typeSelect) {
            const prevValue = typeSelect.value;
            typeSelect.innerHTML = [
                `<option value="">${escapeHtml(inq.fields.type.placeholder)}</option>`,
                ...inq.typeOptions.map(opt => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`)
            ].join('');
            if (prevValue) {
                typeSelect.value = prevValue;
            }
        }

        // 希望コミュニケーション言語（ユーザー未変更時は現在言語に追従）
        const commLangGroup = document.getElementById('partner-commlang-group');
        if (commLangGroup) {
            const checkedInput = commLangGroup.querySelector('input[name="commLang"]:checked');
            const selectedVal = userTouchedCommLang && checkedInput ? checkedInput.value : currentLang;
            commLangGroup.innerHTML = inq.commLangOptions.map(opt => `
                <label class="radio-option">
                    <input type="radio" name="commLang" value="${escapeHtml(opt.value)}"${opt.value === selectedVal ? ' checked' : ''}>
                    <span>${escapeHtml(opt.label)}</span>
                </label>
            `).join('');
        }

        setHtml('consent-desc-text',
            `${escapeHtml(inq.consentDescPrefix)}<a href="${escapeHtml(data.policyUrl)}">${escapeHtml(inq.consentPolicyLink)}</a>${escapeHtml(inq.consentDescSuffix)}`
        );
        setHtml('label-partner-consent', `${escapeHtml(inq.consentLabel)} ${reqBadge}`);
        setText('partner-submit-btn', inq.submitBtn);

        // 下書き確認パネルの文言更新
        setText('draft-status-badge', inq.draft.badge);
        setText('draft-result-title', inq.draft.title);
        setText('draft-result-desc', inq.draft.desc);
        setText('open-mailer-btn', inq.draft.openMailBtn);
        setText('copy-draft-btn', inq.draft.copyDraftBtn);
        setText('draft-preview-label', inq.draft.previewLabel);
        setText('mailto-length-warning', inq.draft.longMailtoWarn);
        setText('donation-distinction', inq.donationNote);

        updateCharCounters();
        clearAllErrors();
    }

    function updateCharCounters() {
        const t = data[currentLang];
        const pairs = [
            { inputId: 'partner-idea', counterId: 'counter-idea', max: data.fieldLimits.idea },
            { inputId: 'partner-notes', counterId: 'counter-notes', max: data.fieldLimits.notes }
        ];
        pairs.forEach(({ inputId, counterId, max }) => {
            const input = document.getElementById(inputId);
            const counter = document.getElementById(counterId);
            if (!input || !counter) return;
            const len = input.value.length;
            counter.textContent = `${len} / ${max} ${t.inquiry.charCountUnit}`;
            counter.classList.toggle('is-over', len > max);
        });
    }

    function setFieldError(inputEl, message) {
        if (!inputEl) return;
        inputEl.setAttribute('aria-invalid', 'true');
        const errorId = inputEl.getAttribute('aria-describedby');
        if (errorId) {
            const errorEl = document.getElementById(errorId);
            if (errorEl) errorEl.textContent = message;
        }
    }

    function clearFieldError(inputEl) {
        if (!inputEl) return;
        inputEl.removeAttribute('aria-invalid');
        const errorId = inputEl.getAttribute('aria-describedby');
        if (errorId) {
            const errorEl = document.getElementById(errorId);
            if (errorEl) errorEl.textContent = '';
        }
    }

    function clearAllErrors() {
        const form = document.getElementById('partnership-form');
        if (form) {
            form.querySelectorAll('[aria-invalid="true"]').forEach(el => clearFieldError(el));
        }
        const summary = document.getElementById('form-error-summary');
        if (summary) {
            summary.textContent = '';
            summary.classList.remove('is-visible');
        }
    }

    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    }

    function isValidHttpUrl(value) {
        try {
            const parsed = new URL(value);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch (err) {
            return false;
        }
    }

    function getOptionLabel(options, value) {
        const found = options.find(opt => opt.value === value);
        return found ? found.label : value;
    }

    function buildMailDraft(values) {
        const t = data[currentLang];
        const inq = t.inquiry;
        const typeLabel = getOptionLabel(inq.typeOptions, values.type);
        const commLangLabel = getOptionLabel(inq.commLangOptions, values.commLang);
        const subject = `${inq.mailSubjectPrefix}${typeLabel} (${values.name})`;

        if (currentLang === 'en') {
            const lines = [
                'Hello Tegral Lab,',
                '',
                'I am reaching out regarding a potential partnership.',
                '',
                '[Contact Information]',
                `- Name / Creator Name: ${values.name}`,
                `- Email Address: ${values.email}`,
                `- Company / Business Name: ${values.company || 'Not provided'}`,
                `- Website / Social URL: ${values.url || 'Not provided'}`,
                `- Preferred Communication Language: ${commLangLabel}`,
                '',
                '[Partnership Details]',
                `- Preferred Partnership Type: ${typeLabel}`,
                `- Main Niche / Industry: ${values.genre || 'Not provided'}`,
                `- Target Audience: ${values.audience || 'Not provided'}`,
                '',
                '[Product Ideas / Customer Pain Points]',
                values.idea || 'Not provided',
                '',
                '[Additional Notes / Questions]',
                values.notes || 'None',
                '',
                'Best regards,',
                values.name
            ];
            return { subject, body: lines.join('\n') };
        }

        const lines = [
            'Tegral Lab ご担当者様',
            '',
            '共同開発・販売パートナーシップについて相談いたします。',
            '',
            '■ ご連絡者情報',
            `・お名前／活動名：${values.name}`,
            `・メールアドレス：${values.email}`,
            `・会社名・屋号：${values.company || '未入力'}`,
            `・Webサイト・SNS・活動ページURL：${values.url || '未入力'}`,
            `・希望するコミュニケーション言語：${commLangLabel}`,
            '',
            '■ パートナーシップのご希望',
            `・希望するパートナーシップの種類：${typeLabel}`,
            `・主な活動ジャンル：${values.genre || '未入力'}`,
            `・ターゲットとしている顧客層：${values.audience || '未入力'}`,
            '',
            '■ 商品アイデアや顧客の課題',
            values.idea || '未入力',
            '',
            '■ その他の相談事項',
            values.notes || 'なし',
            '',
            'ご確認のほどよろしくお願いいたします。'
        ];
        return { subject, body: lines.join('\n') };
    }

    function copyTextToClipboard(text, feedbackEl, successMessage, failMessage) {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => {
                if (feedbackEl) feedbackEl.textContent = successMessage;
            }).catch(() => {
                fallbackCopy(text, feedbackEl, successMessage, failMessage);
            });
        } else {
            fallbackCopy(text, feedbackEl, successMessage, failMessage);
        }
    }

    function fallbackCopy(text, feedbackEl, successMessage, failMessage) {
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
            if (feedbackEl) feedbackEl.textContent = failMessage;
        }
        document.body.removeChild(temp);
    }

    function selectPartnershipType(typeValue, shouldScroll) {
        const select = document.getElementById('partner-type');
        const toast = document.getElementById('selected-type-toast');
        const section = document.getElementById('inquiry');
        const t = data[currentLang];

        if (!select) return;
        const validValues = t.inquiry.typeOptions.map(o => o.value);
        if (!validValues.includes(typeValue)) return;

        select.value = typeValue;
        clearFieldError(select);

        const label = getOptionLabel(t.inquiry.typeOptions, typeValue);
        if (toast) {
            toast.textContent = `${t.inquiry.selectedToastPrefix}${label}${t.inquiry.selectedToastSuffix}`;
            toast.classList.add('is-visible');
        }

        if (shouldScroll && section) {
            section.scrollIntoView({ behavior: 'smooth', block: 'start' });
            const nameInput = document.getElementById('partner-name');
            if (nameInput) {
                setTimeout(() => {
                    nameInput.focus({ preventScroll: true });
                }, 400);
            }
        }
    }

    function applyLanguage(lang, persist) {
        if (lang !== 'ja' && lang !== 'en') return;
        currentLang = lang;
        const t = data[currentLang];

        if (persist) {
            try {
                localStorage.setItem(STORAGE_KEY, currentLang);
            } catch (err) {
                // ignore storage errors
            }
            updateUrlLangParam(currentLang);
        }

        updateSeoMeta(t);
        localizeGlobalChrome(t);
        renderHero(t);
        renderPartners(t);
        renderPartnershipTypes(t);
        renderRoles(t);
        renderProducts(t);
        renderRevenue(t);
        renderGumroad(t);
        renderFlow(t);
        renderCommunication(t);
        renderFaq(t);
        renderRelated(t);
        renderInquirySection(t);

        const toast = document.getElementById('selected-type-toast');
        if (toast) {
            toast.classList.remove('is-visible');
            toast.textContent = '';
        }
        const directCopyFeedback = document.getElementById('direct-copy-feedback');
        if (directCopyFeedback) directCopyFeedback.textContent = '';
        const draftCopyFeedback = document.getElementById('draft-copy-feedback');
        if (draftCopyFeedback) draftCopyFeedback.textContent = '';
        const draftPanel = document.getElementById('draft-result-panel');
        if (draftPanel) draftPanel.classList.remove('is-visible');
    }

    function setupEvents() {
        document.querySelectorAll('.lang-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetLang = btn.getAttribute('data-lang');
                if (targetLang && targetLang !== currentLang) {
                    applyLanguage(targetLang, true);
                }
            });
        });

        document.addEventListener('click', event => {
            const btn = event.target.closest('.js-select-partnership');
            if (!btn) return;
            const typeVal = btn.getAttribute('data-partnership');
            if (typeVal) {
                selectPartnershipType(typeVal, true);
            }
        });

        const commLangGroup = document.getElementById('partner-commlang-group');
        if (commLangGroup) {
            commLangGroup.addEventListener('change', () => {
                userTouchedCommLang = true;
            });
        }

        const directCopyBtn = document.getElementById('copy-direct-email-btn');
        const directCopyFeedback = document.getElementById('direct-copy-feedback');
        if (directCopyBtn) {
            directCopyBtn.addEventListener('click', () => {
                const inq = data[currentLang].inquiry;
                copyTextToClipboard(
                    data.contactEmail,
                    directCopyFeedback,
                    inq.copyEmailSuccess,
                    inq.draft.copyFail
                );
            });
        }

        const form = document.getElementById('partnership-form');
        if (!form) return;

        const fields = {
            name: document.getElementById('partner-name'),
            email: document.getElementById('partner-email'),
            company: document.getElementById('partner-company'),
            url: document.getElementById('partner-url'),
            type: document.getElementById('partner-type'),
            genre: document.getElementById('partner-genre'),
            audience: document.getElementById('partner-audience'),
            idea: document.getElementById('partner-idea'),
            notes: document.getElementById('partner-notes'),
            consent: document.getElementById('partner-consent')
        };

        Object.values(fields).forEach(el => {
            if (!el) return;
            const evt = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
            el.addEventListener(evt, () => {
                clearFieldError(el);
                if (el === fields.idea || el === fields.notes) {
                    updateCharCounters();
                }
            });
        });

        const submitBtn = document.getElementById('partner-submit-btn');
        const errorSummary = document.getElementById('form-error-summary');
        const draftPanel = document.getElementById('draft-result-panel');
        const draftPreview = document.getElementById('draft-mail-preview');
        const openMailerBtn = document.getElementById('open-mailer-btn');
        const copyDraftBtn = document.getElementById('copy-draft-btn');
        const draftCopyFeedback = document.getElementById('draft-copy-feedback');
        const longWarning = document.getElementById('mailto-length-warning');

        form.addEventListener('submit', event => {
            event.preventDefault();
            if (isGenerating) return;

            isGenerating = true;
            if (submitBtn) submitBtn.disabled = true;

            const t = data[currentLang];
            const errMsg = t.inquiry.errors;
            const limits = data.fieldLimits;
            const errors = [];

            const nameVal = fields.name.value.trim();
            if (!nameVal) {
                setFieldError(fields.name, errMsg.nameRequired);
                errors.push({ el: fields.name, label: t.inquiry.fields.name.label });
            } else if (nameVal.length > limits.name) {
                setFieldError(fields.name, errMsg.nameMax);
                errors.push({ el: fields.name, label: t.inquiry.fields.name.label });
            } else {
                clearFieldError(fields.name);
            }

            const emailVal = fields.email.value.trim();
            if (!emailVal) {
                setFieldError(fields.email, errMsg.emailRequired);
                errors.push({ el: fields.email, label: t.inquiry.fields.email.label });
            } else if (emailVal.length > limits.email) {
                setFieldError(fields.email, errMsg.emailMax);
                errors.push({ el: fields.email, label: t.inquiry.fields.email.label });
            } else if (!isValidEmail(emailVal)) {
                setFieldError(fields.email, errMsg.emailInvalid);
                errors.push({ el: fields.email, label: t.inquiry.fields.email.label });
            } else {
                clearFieldError(fields.email);
            }

            const companyVal = fields.company.value.trim();
            if (companyVal.length > limits.company) {
                setFieldError(fields.company, errMsg.companyMax);
                errors.push({ el: fields.company, label: t.inquiry.fields.company.label });
            } else {
                clearFieldError(fields.company);
            }

            const urlVal = fields.url.value.trim();
            if (urlVal) {
                if (urlVal.length > limits.url) {
                    setFieldError(fields.url, errMsg.urlMax);
                    errors.push({ el: fields.url, label: t.inquiry.fields.url.label });
                } else if (!isValidHttpUrl(urlVal)) {
                    setFieldError(fields.url, errMsg.urlInvalid);
                    errors.push({ el: fields.url, label: t.inquiry.fields.url.label });
                } else {
                    clearFieldError(fields.url);
                }
            } else {
                clearFieldError(fields.url);
            }

            const typeVal = fields.type.value;
            if (!typeVal) {
                setFieldError(fields.type, errMsg.typeRequired);
                errors.push({ el: fields.type, label: t.inquiry.fields.type.label });
            } else {
                clearFieldError(fields.type);
            }

            const genreVal = fields.genre.value.trim();
            if (genreVal.length > limits.genre) {
                setFieldError(fields.genre, errMsg.genreMax);
                errors.push({ el: fields.genre, label: t.inquiry.fields.genre.label });
            } else {
                clearFieldError(fields.genre);
            }

            const audienceVal = fields.audience.value.trim();
            if (audienceVal.length > limits.audience) {
                setFieldError(fields.audience, errMsg.audienceMax);
                errors.push({ el: fields.audience, label: t.inquiry.fields.audience.label });
            } else {
                clearFieldError(fields.audience);
            }

            const ideaVal = fields.idea.value.trim();
            if (ideaVal.length > limits.idea) {
                setFieldError(fields.idea, errMsg.ideaMax);
                errors.push({ el: fields.idea, label: t.inquiry.fields.idea.label });
            } else {
                clearFieldError(fields.idea);
            }

            const notesVal = fields.notes.value.trim();
            if (notesVal.length > limits.notes) {
                setFieldError(fields.notes, errMsg.notesMax);
                errors.push({ el: fields.notes, label: t.inquiry.fields.notes.label });
            } else {
                clearFieldError(fields.notes);
            }

            if (!fields.consent.checked) {
                setFieldError(fields.consent, errMsg.consentRequired);
                errors.push({ el: fields.consent, label: t.inquiry.consentPolicyLink });
            } else {
                clearFieldError(fields.consent);
            }

            if (errors.length > 0) {
                if (errorSummary) {
                    const sep = currentLang === 'ja' ? '、' : ', ';
                    errorSummary.innerHTML = `<strong>${escapeHtml(errMsg.summaryPrefix)} (${errors.length} ${escapeHtml(errMsg.summaryUnit)}):</strong> ${errors.map(e => escapeHtml(e.label)).join(sep)}`;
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

            const commLangChecked = form.querySelector('input[name="commLang"]:checked');
            const commLangVal = commLangChecked ? commLangChecked.value : currentLang;

            const draft = buildMailDraft({
                name: nameVal,
                email: emailVal,
                company: companyVal,
                url: urlVal,
                type: typeVal,
                genre: genreVal,
                audience: audienceVal,
                idea: ideaVal,
                notes: notesVal,
                commLang: commLangVal
            });

            const headerTo = currentLang === 'ja' ? '宛先：' : 'To: ';
            const headerSub = currentLang === 'ja' ? '件名：' : 'Subject: ';
            latestDraftText = `${headerTo}${data.contactEmail}\n${headerSub}${draft.subject}\n\n${draft.body}`;

            if (draftPreview) {
                draftPreview.value = latestDraftText;
            }

            const mailtoHref = `mailto:${data.contactEmail}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
            if (openMailerBtn) {
                openMailerBtn.setAttribute('href', mailtoHref);
            }

            if (longWarning) {
                longWarning.classList.toggle('is-visible', mailtoHref.length > 1800);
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
                const draftText = data[currentLang].inquiry.draft;
                copyTextToClipboard(
                    latestDraftText,
                    draftCopyFeedback,
                    draftText.copySuccess,
                    draftText.copyFail
                );
            });
        }
    }

    function applyInitialQueryOptions() {
        const params = new URLSearchParams(window.location.search);
        const typeParam = params.get('type');
        if (typeParam) {
            selectPartnershipType(typeParam, window.location.hash === '#inquiry');
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const initialLang = detectInitialLang();
        observeGlobalChrome();
        applyLanguage(initialLang, false);
        setupEvents();
        applyInitialQueryOptions();
    });
})();
