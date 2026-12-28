(function () {
    'use strict';

    const PRESETS = {
        apparel: {
            name: 'オーガニックコットン ワイドTシャツ',
            catchCopy: 'やわらかな肌ざわりと程よいゆとりで、毎日のコーディネートに取り入れやすいコットンTシャツです。',
            points: '通気性の良いオーガニックコットン100%生地を使用\n身体のラインを拾いにくいリラックスシルエット\n首まわりがヨレにくいバインダー仕様',
            scenes: '普段着のワンマイルコーデから、ジャケットのインナーまで幅広い季節で活躍します。',
            specs: [
                { k: '素材', v: '綿100%（オーガニックコットン）' },
                { k: 'サイズ', v: 'M（着丈68cm / 身幅56cm） / L（着丈71cm / 身幅59cm）' },
                { k: '生産国', v: '日本' }
            ],
            caution: '洗濯ネットをご使用のうえ、中性洗剤での洗濯をおすすめします。乾燥機のご使用は縮みの原因となるためお控えください。',
            shipping: 'ご注文確認後、通常2〜4営業日以内に発送いたします。お客様都合による返品・交換は未使用品に限り到着後7日以内にご連絡ください。'
        },
        handmade: {
            name: '手織りリネンのミニトートバッグ',
            catchCopy: '日常のちょっとしたお出かけに寄り添う、軽やかで風合い豊かなリネン素材のミニトートです。',
            points: '長財布・スマートフォン・500mlボトルが収まる実用サイズ\n内ポケット付きで鍵や小物を整理しやすい設計\n使い込むほどに柔らかく馴染む天然リネン生地',
            scenes: 'ランチバッグや近所へのお買い物、旅行時のサブバッグとしておすすめです。',
            specs: [
                { k: 'サイズ', v: '約 横28cm × 縦21cm × マチ10cm' },
                { k: '素材', v: '表地：リネン100% / 裏地：コットン100%' },
                { k: '仕様', v: '内ポケット×1、マグネットボタン開閉' }
            ],
            caution: '一点ずつ手作業で制作しているため、サイズや風合いに若干の個体差があります。モニター環境により実物と色味が異なって見える場合があります。',
            shipping: 'ご入金確認後、5営業日以内にクリックポストまたは宅配便にて発送いたします。'
        },
        food: {
            name: '自家焙煎 エチオピア中浅煎りコーヒー豆（200g）',
            catchCopy: '華やかな香りとすっきりとした後味を楽しめる、注文後に焙煎してお届けするシングルオリジンコーヒーです。',
            points: '注文を受けてから少量ずつ丁寧に自家焙煎\n柑橘系を思わせる爽やかな香りとやさしい甘み\n豆のまま／中細挽き（ドリップ用）から選択可能',
            scenes: '朝の一杯や休日のハンドドリップ、コーヒー好きな方へのちょっとしたギフトにも適しています。',
            specs: [
                { k: '名称', v: 'レギュラーコーヒー（豆／粉）' },
                { k: '内容量', v: '200g' },
                { k: '賞味期限', v: '焙煎日より常温で60日（開封後は早めにお召し上がりください）' },
                { k: '保存方法', v: '直射日光・高温多湿を避けて保存' }
            ],
            caution: '食品のため、商品不良・誤配送を除き返品はお受けできません。あらかじめご了承ください。',
            shipping: '焙煎後、通常3営業日以内にポスト投函便にて発送いたします。'
        },
        digital: {
            name: '配信・SNS向け シンプルフレーム素材セット（全12種）',
            catchCopy: '画面になじみやすく視認性を損なわない、PNG透過済みの配信・サムネイル向けフレーム素材セットです。',
            points: '1920×1080px（Full HD）対応の透過PNGファイル12種を収録\nOBS Studioや各種画像編集ソフトに読み込むだけですぐに利用可能\n個人配信・収益化チャンネルでの商用利用に対応',
            scenes: '雑談配信・作業配信・YouTubeサムネイル・SNS告知画像の装飾に活用いただけます。',
            specs: [
                { k: 'ファイル形式', v: '透過PNG（ZIP形式にて一括ダウンロード）' },
                { k: '解像度', v: '1920 × 1080 px' },
                { k: '利用範囲', v: '個人・商用利用可（再配布・自作発言・素材単体での再販売は不可）' }
            ],
            caution: 'デジタル商品の性質上、購入後のキャンセル・返金はお受けできません。対応ソフトをご確認のうえご購入ください。',
            shipping: '決済完了後、ダウンロードリンクよりすぐにお受け取りいただけます（物理発送はありません）。'
        }
    };

    const CAUTION_TERMS = [
        { word: '絶対', reason: '断定・誇大表現に該当する恐れ' },
        { word: '100%', reason: '根拠のない断定表現に注意（素材表記以外）' },
        { word: '必ず', reason: '効果や結果の断定表現に注意' },
        { word: '日本一', reason: '客観的根拠が必要な最上級表現（景表法）' },
        { word: '世界一', reason: '客観的根拠が必要な最上級表現（景表法）' },
        { word: 'No.1', reason: '調査根拠の明示が必要（景表法）' },
        { word: '業界最安', reason: '客観的根拠が必要な有利誤認リスク' },
        { word: '治る', reason: '医薬品的な効能表現に注意（薬機法）' },
        { word: '完治', reason: '医薬品的な効能表現に注意（薬機法）' },
        { word: '予防する', reason: '疾病予防の効能表現に注意（薬機法）' },
        { word: '痩せる', reason: '根拠のない痩身効果表現に注意' },
        { word: '奇跡', reason: '過度な誇張表現に注意' }
    ];

    const TONE_LABELS = {
        polite: '丁寧で誠実、安心感のある文体（過度な煽り表現を避ける）',
        natural: 'ナチュラルで親しみやすく、暮らしに寄り添う柔らかい文体',
        concise: '簡潔で箇条書きを活かし、スマートフォンで一目で読める文体',
        craft: '素材や制作のこだわり・背景を静かに伝える落ち着いた文体'
    };

    const el = {
        name: document.getElementById('prod-name'),
        catchCopy: document.getElementById('prod-catch'),
        points: document.getElementById('prod-points'),
        scenes: document.getElementById('prod-scenes'),
        specRows: document.getElementById('spec-rows'),
        btnAddSpec: document.getElementById('btn-add-spec'),
        caution: document.getElementById('prod-caution'),
        shipping: document.getElementById('prod-shipping'),
        headingStyle: document.getElementById('style-heading'),
        aiTone: document.getElementById('ai-tone'),
        output: document.getElementById('output-area'),
        htmlPreview: document.getElementById('html-preview'),
        modeDesc: document.getElementById('mode-desc'),
        charCount: document.getElementById('char-count'),
        btnCopy: document.getElementById('btn-copy'),
        btnDownload: document.getElementById('btn-download'),
        status: document.getElementById('status-msg'),
        complianceBox: document.getElementById('compliance-box'),
        complianceText: document.getElementById('compliance-text'),
        complianceChips: document.getElementById('compliance-chips')
    };

    let currentMode = 'text';
    let specs = [];

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatHeading(title) {
        const style = el.headingStyle.value;
        if (style === 'bracket') return `【${title}】`;
        if (style === 'line') return `━━ ${title} ━━`;
        return `■ ${title}`;
    }

    function getValues() {
        return {
            name: el.name.value.trim(),
            catchCopy: el.catchCopy.value.trim(),
            points: el.points.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
            scenes: el.scenes.value.trim(),
            specs: specs.filter(s => s.k.trim() || s.v.trim()),
            caution: el.caution.value.trim(),
            shipping: el.shipping.value.trim()
        };
    }

    function buildPlainText(v) {
        const blocks = [];
        if (v.name) blocks.push(v.name);
        if (v.catchCopy) blocks.push(v.catchCopy);

        if (v.points.length > 0) {
            blocks.push(`${formatHeading('おすすめポイント')}\n${v.points.map(p => `・${p}`).join('\n')}`);
        }
        if (v.scenes) {
            blocks.push(`${formatHeading('おすすめの使い方・シーン')}\n${v.scenes}`);
        }
        if (v.specs.length > 0) {
            const specLines = v.specs.map(s => `${s.k.trim() || '項目'}：${s.v.trim()}`).join('\n');
            blocks.push(`${formatHeading('商品仕様')}\n${specLines}`);
        }
        if (v.caution) {
            blocks.push(`${formatHeading('お手入れ・注意事項')}\n${v.caution}`);
        }
        if (v.shipping) {
            blocks.push(`${formatHeading('発送・返品について')}\n${v.shipping}`);
        }
        return blocks.join('\n\n');
    }

    function buildHtml(v) {
        const parts = [];
        if (v.catchCopy) {
            parts.push(`<p>${escapeHtml(v.catchCopy).replace(/\n/g, '<br>')}</p>`);
        }
        if (v.points.length > 0) {
            parts.push(`<h3>おすすめポイント</h3>\n<ul>\n${v.points.map(p => `  <li>${escapeHtml(p)}</li>`).join('\n')}\n</ul>`);
        }
        if (v.scenes) {
            parts.push(`<h3>おすすめの使い方・シーン</h3>\n<p>${escapeHtml(v.scenes).replace(/\n/g, '<br>')}</p>`);
        }
        if (v.specs.length > 0) {
            const trs = v.specs.map(s => `    <tr>\n      <th>${escapeHtml(s.k.trim() || '項目')}</th>\n      <td>${escapeHtml(s.v.trim())}</td>\n    </tr>`).join('\n');
            parts.push(`<h3>商品仕様</h3>\n<table>\n  <tbody>\n${trs}\n  </tbody>\n</table>`);
        }
        if (v.caution) {
            parts.push(`<h3>お手入れ・注意事項</h3>\n<p>${escapeHtml(v.caution).replace(/\n/g, '<br>')}</p>`);
        }
        if (v.shipping) {
            parts.push(`<h3>発送・返品について</h3>\n<p>${escapeHtml(v.shipping).replace(/\n/g, '<br>')}</p>`);
        }
        return parts.join('\n\n');
    }

    function buildAiPrompt(v) {
        const tone = TONE_LABELS[el.aiTone.value] || TONE_LABELS.polite;
        const specText = v.specs.length > 0
            ? v.specs.map(s => `- ${s.k.trim() || '項目'}：${s.v.trim()}`).join('\n')
            : '- （記載なし）';
        const pointsText = v.points.length > 0
            ? v.points.map(p => `- ${p}`).join('\n')
            : '- （記載なし）';

        return [
            'あなたはネットショップの編集担当者です。以下の商品情報をもとに、購入検討者が安心して判断できる商品説明文を作成してください。',
            '',
            '【作成条件】',
            `- 文体・トーン：${tone}`,
            '- 文字数目安：400〜700文字程度（スマートフォンでも読みやすい改行・箇条書き構成）',
            '- 情報源にない仕様・数値・効果・実績は創作しないこと',
            '- 誇大表現・断定表現（絶対・日本一・必ず治る 等）や購入を過度に煽る表現を避けること',
            '- 出力後に人間が確認・微調整しやすいよう、見出しごとに整理すること',
            '',
            '【商品情報】',
            `商品名：${v.name || '（未入力）'}`,
            `導入メモ：${v.catchCopy || '（未入力）'}`,
            '',
            '特徴・ポイント：',
            pointsText,
            '',
            `想定シーン：${v.scenes || '（未入力）'}`,
            '',
            '商品仕様：',
            specText,
            '',
            `お手入れ・注意事項：${v.caution || '（未入力）'}`,
            `発送・返品案内：${v.shipping || '（未入力）'}`,
            '',
            '【出力形式】',
            '1. キャッチコピー案（2パターン）',
            '2. ネットショップ掲載用の商品説明文本文（プレーンテキスト）',
            '3. 不足している確認事項があれば箇条書きで提案'
        ].join('\n');
    }

    function runComplianceCheck(text) {
        const hits = [];
        CAUTION_TERMS.forEach(item => {
            if (text.includes(item.word)) {
                // 素材の「綿100%」「コットン100%」「リネン100%」等は除外
                if (item.word === '100%') {
                    const stripped = text.replace(/(綿|コットン|リネン|ウール|絹|シルク|ポリエステル|麻)\s*100%/g, '');
                    if (!stripped.includes('100%')) return;
                }
                hits.push(item);
            }
        });

        if (hits.length === 0) {
            el.complianceBox.className = 'check-box is-ok';
            el.complianceText.textContent = '誇大表現や注意が必要な定型ワードは検出されませんでした。公開前にサイズ・価格・配送条件などの事実確認を行ってください。';
            el.complianceChips.innerHTML = '';
        } else {
            el.complianceBox.className = 'check-box is-warn';
            el.complianceText.textContent = `注意が必要な語句が ${hits.length} 件含まれています。根拠の有無や景品表示法・薬機法上の問題がないか確認してください。`;
            el.complianceChips.innerHTML = hits.map(h => `<span class="check-chip" title="${escapeHtml(h.reason)}">${escapeHtml(h.word)}（${escapeHtml(h.reason)}）</span>`).join('');
        }
    }

    function updateOutput() {
        const v = getValues();
        let out = '';
        if (currentMode === 'html') {
            out = buildHtml(v);
            el.modeDesc.textContent = 'ShopifyなどのHTML編集欄に貼り付けできる構造化HTMLです（下に表示プレビューが出ます）。';
            el.htmlPreview.innerHTML = out || '<p style="color:#64748b;">左側に商品情報を入力するとプレビューが表示されます。</p>';
            el.htmlPreview.classList.remove('hidden');
        } else if (currentMode === 'prompt') {
            out = buildAiPrompt(v);
            el.modeDesc.textContent = 'ChatGPTやGemini等にそのまま貼り付けて商品説明文をブラッシュアップできる指示文です。';
            el.htmlPreview.classList.add('hidden');
        } else {
            out = buildPlainText(v);
            el.modeDesc.textContent = 'BASEや汎用ECの説明欄にそのまま貼り付けできるプレーンテキスト形式です。';
            el.htmlPreview.classList.add('hidden');
        }

        el.output.value = out;
        el.charCount.textContent = String(out.length);

        const checkTarget = buildPlainText(v);
        runComplianceCheck(checkTarget);
    }

    function renderSpecRows() {
        el.specRows.innerHTML = specs.map((s, idx) => `
            <div class="spec-row" data-idx="${idx}">
                <input type="text" class="js-spec-k" value="${escapeHtml(s.k)}" placeholder="項目名（例：サイズ）" aria-label="仕様項目名${idx + 1}">
                <input type="text" class="js-spec-v" value="${escapeHtml(s.v)}" placeholder="内容（例：幅30cm）" aria-label="仕様内容${idx + 1}">
                <button type="button" class="btn-remove js-spec-del" aria-label="仕様行${idx + 1}を削除">×</button>
            </div>
        `).join('');
    }

    function loadPreset(key) {
        const p = PRESETS[key];
        if (!p) return;
        el.name.value = p.name;
        el.catchCopy.value = p.catchCopy;
        el.points.value = p.points;
        el.scenes.value = p.scenes;
        el.caution.value = p.caution;
        el.shipping.value = p.shipping;
        specs = p.specs.map(s => ({ k: s.k, v: s.v }));
        renderSpecRows();

        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.preset === key);
        });
        el.status.textContent = '';
        updateOutput();
    }

    function copyText(text, okMsg) {
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => { el.status.textContent = okMsg; }).catch(() => fallbackCopy(text, okMsg));
        } else {
            fallbackCopy(text, okMsg);
        }
    }

    function fallbackCopy(text, okMsg) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try {
            document.execCommand('copy');
            el.status.textContent = okMsg;
        } catch (_) {
            el.status.textContent = 'コピーに失敗しました。手動で選択してコピーしてください。';
        }
        document.body.removeChild(ta);
    }

    // Events
    [el.name, el.catchCopy, el.points, el.scenes, el.caution, el.shipping].forEach(inp => {
        inp.addEventListener('input', updateOutput);
    });
    [el.headingStyle, el.aiTone].forEach(sel => sel.addEventListener('change', updateOutput));

    el.specRows.addEventListener('input', e => {
        const row = e.target.closest('.spec-row');
        if (!row) return;
        const idx = Number(row.dataset.idx);
        if (e.target.classList.contains('js-spec-k')) specs[idx].k = e.target.value;
        if (e.target.classList.contains('js-spec-v')) specs[idx].v = e.target.value;
        updateOutput();
    });

    el.specRows.addEventListener('click', e => {
        if (!e.target.closest('.js-spec-del')) return;
        const row = e.target.closest('.spec-row');
        const idx = Number(row.dataset.idx);
        specs.splice(idx, 1);
        renderSpecRows();
        updateOutput();
    });

    el.btnAddSpec.addEventListener('click', () => {
        specs.push({ k: '', v: '' });
        renderSpecRows();
        const inputs = el.specRows.querySelectorAll('.js-spec-k');
        if (inputs.length) inputs[inputs.length - 1].focus();
        updateOutput();
    });

    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => loadPreset(btn.dataset.preset));
    });

    document.querySelectorAll('.tab-btn').forEach(tab => {
        tab.addEventListener('click', () => {
            currentMode = tab.dataset.mode;
            document.querySelectorAll('.tab-btn').forEach(t => {
                const act = t === tab;
                t.classList.toggle('active', act);
                t.setAttribute('aria-selected', act ? 'true' : 'false');
            });
            el.status.textContent = '';
            updateOutput();
        });
    });

    el.btnCopy.addEventListener('click', () => {
        copyText(el.output.value, '出力内容をクリップボードにコピーしました。');
    });

    el.btnDownload.addEventListener('click', () => {
        const ext = currentMode === 'html' ? 'html' : 'txt';
        const mime = currentMode === 'html' ? 'text/html;charset=utf-8;' : 'text/plain;charset=utf-8;';
        const blob = new Blob([el.output.value], { type: mime });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ec-description_${currentMode}.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        el.status.textContent = `ec-description_${currentMode}.${ext} を保存しました。`;
    });

    loadPreset('apparel');
})();
