(function (global) {
    'use strict';

    function esc(v) {
        return String(v === undefined || v === null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    const ICONS = {
        viewers:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
        subscribers:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M16 11h6"/></svg>',
        funds:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9 8l3 4 3-4M12 12v6M9 14h6"/></svg>',
        energy:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
        positive:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>',
        negative:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
        neutral:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
        talent:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
        mission:
            '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>'
    };

    function getIcon(key) {
        return ICONS[key] || '';
    }

    function renderEffectPills(effects, config) {
        const efMod = global.STG.effects;
        if (!Array.isArray(effects) || effects.length === 0) {
            return '<span class="effect-pill">変化なし</span>';
        }
        return effects
            .map((ef) => {
                if (ef.type === 'modifyResource') {
                    const text = efMod.formatResourceDelta(ef.resource, ef.value, config);
                    const cls = ef.value < 0 ? 'res-neg' : `res-${ef.resource}`;
                    return `<span class="effect-pill ${cls}">${getIcon(ef.resource)}${esc(text)}</span>`;
                }
                const desc = efMod.describeEffect(ef, config);
                return `<span class="effect-pill">${esc(desc)}</span>`;
            })
            .join('');
    }

    function renderActionCard(card, config, options) {
        const opts = options || {};
        const interactive = Boolean(opts.interactive);
        const selected = Boolean(opts.selected);
        const playability = opts.playability || null;
        const talentLabel = opts.talentLabel || null;
        const uid = opts.uid || '';

        const effectiveEnergy = playability ? playability.effectiveEnergyCost : Number(card.energyCost) || 0;
        const fundCost = Number(card.fundCost) || 0;
        const isRecoverOnly = effectiveEnergy === 0 && fundCost === 0 && (card.effects || []).some((e) => e.type === 'modifyResource' && e.resource === 'energy' && e.value > 0);
        const unplayable = playability && !playability.canPlay;

        let costBadge = '';
        if (fundCost > 0 && effectiveEnergy === 0) {
            costBadge = `<span class="card-cost-pill cost-funds">${getIcon('funds')} -${fundCost}円</span>`;
        } else if (isRecoverOnly) {
            const rec = (card.effects || []).find((e) => e.resource === 'energy');
            costBadge = `<span class="card-cost-pill cost-recover">${getIcon('energy')} +${rec ? rec.value : 0}</span>`;
        } else {
            const discountMark =
                playability && playability.effectiveEnergyCost < (card.energyCost || 0)
                    ? ` (元${card.energyCost})`
                    : '';
            costBadge = `<span class="card-cost-pill cost-spend">${getIcon('energy')} -${effectiveEnergy}${discountMark}</span>`;
        }

        const tagsHtml = (card.tags || [])
            .map((t) => `<span class="card-tag">${esc((config.tags && config.tags[t]) || t)}</span>`)
            .join('');

        const bonusHtml = card.bonus
            ? `<div class="card-bonus-box">
                   <strong>追加経費 ${card.bonus.fundCost}円：${esc(card.bonus.label || 'ボーナス')}</strong>
                   <div class="effect-pill-list">${renderEffectPills(card.bonus.effects, config)}</div>
               </div>`
            : '';

        const talentHtml = talentLabel
            ? `<div class="card-talent-synergy">${getIcon('talent')} ${esc(talentLabel)}</div>`
            : '';

        const reasonHtml = unplayable
            ? `<div class="card-reason-alert">使用不可：${esc(playability.reason)}</div>`
            : '';

        const classes = ['game-card', 'type-action'];
        if (interactive) classes.push('is-interactive');
        if (selected) classes.push('is-selected');
        if (unplayable) classes.push('is-unplayable');

        const tagName = interactive ? 'button' : 'article';
        const attr = interactive
            ? `type="button" data-action="select-hand-card" data-uid="${esc(uid)}" aria-pressed="${selected ? 'true' : 'false'}"`
            : '';

        return `
            <${tagName} class="${classes.join(' ')}" ${attr}>
                <div class="card-top-bar">
                    <span class="card-kind-badge">ACTION</span>
                    ${costBadge}
                </div>
                <div class="card-emblem-strip emblem-action" aria-hidden="true">
                    <span class="emblem-geo-line"></span>
                    <span class="emblem-tag-mark">${esc((card.tags || []).map((t) => (config.tags && config.tags[t]) || t).join(' · ') || 'ACTION')}</span>
                    <span class="emblem-geo-line"></span>
                </div>
                <h4 class="card-name">${esc(card.name)}</h4>
                <div class="card-tags">${tagsHtml}</div>
                <div class="card-effect-box">
                    <div class="effect-pill-list">${renderEffectPills(card.effects, config)}</div>
                </div>
                ${bonusHtml}
                ${talentHtml}
                ${reasonHtml}
                <div class="card-footer-id">
                    <span>${esc(card.id)}</span>
                    ${selected ? '<span style="color:var(--res-viewers);font-weight:700;">選択中</span>' : ''}
                </div>
            </${tagName}>
        `;
    }

    function renderEventCard(ev, config, options) {
        const opts = options || {};
        const compact = Boolean(opts.compact);
        const polarityMap = {
            positive: { label: 'ポジティブ (+)', cls: 'type-event-positive', icon: getIcon('positive') },
            negative: { label: 'ネガティブ (!)', cls: 'type-event-negative', icon: getIcon('negative') },
            neutral: { label: '中立・変化 (~)', cls: 'type-event-neutral', icon: getIcon('neutral') }
        };
        const p = polarityMap[ev.polarity] || polarityMap.neutral;
        const effectsHtml = ev.effects
            ? renderEffectPills(ev.effects, config)
            : `<span class="effect-pill">${esc(ev.effectText || '変化なし')}</span>`;

        return `
            <article class="game-card ${p.cls}${compact ? ' is-compact' : ''}">
                <div class="card-top-bar">
                    <span class="card-kind-badge">EVENT</span>
                    <span class="card-kind-badge" style="display:inline-flex;align-items:center;gap:0.25rem;">${p.icon} ${p.label}</span>
                </div>
                ${
                    compact
                        ? ''
                        : `<div class="card-emblem-strip emblem-event-${esc(ev.polarity || 'neutral')}" aria-hidden="true">
                               <span class="emblem-geo-line"></span>
                               <span class="emblem-tag-mark">${p.icon}</span>
                               <span class="emblem-geo-line"></span>
                           </div>`
                }
                <h4 class="card-name">${esc(ev.name)}</h4>
                ${ev.summary ? `<p class="muted-text" style="margin:0 0 0.55rem;font-size:0.8rem;">${esc(ev.summary)}</p>` : ''}
                <div class="card-effect-box" style="margin-bottom:0.45rem;">
                    <div class="effect-pill-list">${effectsHtml}</div>
                </div>
                <div class="card-footer-id">
                    <span>${esc(ev.id)}</span>
                    ${ev.turn ? `<span>Turn ${ev.turn}</span>` : ''}
                </div>
            </article>
        `;
    }

    function renderTalentCard(talent, config, masteryLevel, options) {
        const opts = options || {};
        const lvl = Number(masteryLevel) || 0;
        const val = global.STG.effects.getEffectiveTalentValue(talent, lvl, config);
        const ab = talent.ability || {};
        const effectiveDesc =
            lvl > 0
                ? `${talent.description}（熟達Lv.${lvl}適用後：${ab.modifierType === 'energyCostReduction' ? `-${val}` : `+${val}`}）`
                : talent.description;

        const interactive = Boolean(opts.interactive);
        const selected = Boolean(opts.selected);
        const disabled = Boolean(opts.disabled);
        const statusLabel = opts.statusLabel || '';
        const dataAttr = opts.dataAttr || '';
        const classes = ['game-card', 'type-talent'];
        if (interactive) classes.push('is-interactive');
        if (selected) classes.push('is-selected', 'is-talent-selected');
        if (disabled) classes.push('is-unplayable');

        const tagName = interactive ? 'button' : 'article';
        const attr = interactive
            ? `type="button" ${dataAttr} aria-pressed="${selected ? 'true' : 'false'}" ${disabled ? 'disabled' : ''}`
            : '';

        return `
            <${tagName} class="${classes.join(' ')}" ${attr}>
                <div class="card-top-bar">
                    <span class="card-kind-badge">TALENT / ${esc(talent.badge || 'LIVER')}</span>
                    ${
                        lvl > 0
                            ? `<span class="card-cost-pill" style="background:rgba(192,132,252,0.2);color:#e9d5ff;border:1px solid var(--type-talent);">熟達Lv.${lvl}</span>`
                            : statusLabel
                            ? `<span class="card-kind-badge" style="color:var(--type-talent);">${esc(statusLabel)}</span>`
                            : ''
                    }
                </div>
                <div class="card-emblem-strip emblem-talent" aria-hidden="true">
                    <span class="emblem-geo-line"></span>
                    <span class="emblem-tag-mark">${getIcon('talent')} ${esc(talent.badge || 'LIVER')}</span>
                    <span class="emblem-geo-line"></span>
                </div>
                <h4 class="card-name">${esc(talent.name)}</h4>
                <div class="card-effect-box" style="margin-bottom:0.45rem;">
                    <span>${esc(effectiveDesc)}</span>
                </div>
                <div class="card-footer-id">
                    <span>${esc(talent.id)}</span>
                    ${selected ? '<span style="color:var(--type-talent);font-weight:700;">選択中</span>' : ''}
                </div>
            </${tagName}>
        `;
    }

    function formatMissionTargetText(targets, config) {
        if (!Array.isArray(targets) || targets.length === 0) return '-';
        return targets
            .map((t) => {
                if (t.kind === 'deckRemaining') return `山札残り${t.value}枚`;
                const spec = config.resources[t.resource];
                const label = spec ? spec.shortLabel : t.resource;
                const unit = spec ? spec.unit : '';
                return `${label}${t.value}${unit}以上`;
            })
            .join(' かつ ');
    }

    function renderMissionCard(mission, config) {
        const quickText = formatMissionTargetText(mission.targetsByMode.quick, config);
        const stdText = formatMissionTargetText(mission.targetsByMode.standard, config);
        return `
            <article class="game-card type-mission">
                <div class="card-top-bar">
                    <span class="card-kind-badge">MISSION</span>
                    <span>${getIcon('mission')}</span>
                </div>
                <div class="card-emblem-strip emblem-mission" aria-hidden="true">
                    <span class="emblem-geo-line"></span>
                    <span class="emblem-tag-mark">${getIcon('mission')} GOAL</span>
                    <span class="emblem-geo-line"></span>
                </div>
                <h4 class="card-name">${esc(mission.name)}</h4>
                <p class="muted-text" style="margin:0 0 0.55rem;font-size:0.8rem;">${esc(mission.description || '')}</p>
                <div class="card-effect-box" style="margin-bottom:0.45rem;">
                    <div><strong>スタンダード / 3回：</strong>${esc(stdText)}</div>
                    <div style="margin-top:0.25rem;color:var(--text-secondary);"><strong>クイック：</strong>${esc(quickText)}</div>
                </div>
                <div class="card-footer-id">
                    <span>${esc(mission.id)}</span>
                </div>
            </article>
        `;
    }

    global.STG = global.STG || {};
    global.STG.uiIcons = {
        esc,
        getIcon,
        renderEffectPills,
        renderActionCard,
        renderEventCard,
        renderTalentCard,
        renderMissionCard,
        formatMissionTargetText
    };
})(window);
