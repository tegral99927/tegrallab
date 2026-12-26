(function () {
    'use strict';

    const QUESTIONS = [
        {
            id: 'siteType',
            title: 'Q1. ツールを導入したいサイト・事業のタイプは？',
            hint: 'もっとも近いものを1つ選んでください。',
            options: [
                { label: 'ブログ・比較メディア・情報サイト', sub: '記事を読むだけでなく操作できるコンテンツを増やしたい', weights: { calc: 2, diagnosis: 2 } },
                { label: 'ECサイト・ネットショップ・店舗', sub: '料金の目安や商品選びをお客様自身で確認できるようにしたい', weights: { calc: 3, diagnosis: 2 } },
                { label: '個人事業主・中小企業の業務サポート', sub: '毎日の集計・変換・定型作成などの軽作業を減らしたい', weights: { efficiency: 3, custom: 1 } },
                { label: '教室・教材・学習コンテンツ運営', sub: 'クイズや問題演習など体験して学べる機能を入れたい', weights: { education: 3, diagnosis: 1 } }
            ]
        },
        {
            id: 'goal',
            title: 'Q2. いちばん解決したい課題はどれですか？',
            hint: '優先度の高い目的を選んでください。',
            options: [
                { label: '料金・送料・条件計算をその場で確認してほしい', sub: '毎回同じ計算や見積りの問い合わせが発生している', weights: { calc: 4 } },
                { label: '選択肢からおすすめやタイプを案内したい', sub: '商品・サービス選びで迷う訪問者を整理して案内したい', weights: { diagnosis: 4 } },
                { label: 'CSV整形や文字加工など繰り返し作業を自動化したい', sub: '手作業のミスや手間をブラウザツールで減らしたい', weights: { efficiency: 4 } },
                { label: 'クイズ・パズル・練習問題で理解を深めてほしい', sub: '操作しながら楽しく学べる教材を作りたい', weights: { education: 4 } },
                { label: '複数の機能や独自ルールを組み合わせて作りたい', sub: '既存の型にはまらないオリジナル仕様を設計したい', weights: { custom: 5 } }
            ]
        },
        {
            id: 'complexity',
            title: 'Q3. 想定している画面数や機能のボリュームは？',
            hint: '現時点でのイメージで構いません。',
            options: [
                { label: '1画面・主要機能1つのシンプルなツール', sub: '基本制作（買い切り40,000円〜）の目安に収まる規模', weights: { calc: 1, diagnosis: 1, efficiency: 1, education: 1 } },
                { label: '結果の比較や出力（コピー・印刷）も少し欲しい', sub: '1画面ベース＋実用的な補助機能', weights: { calc: 1, efficiency: 1, education: 1, custom: 1 } },
                { label: '複数画面や複雑な条件分岐・独自ロジックが必要', sub: 'オーダーメイド枠（60,000円〜）での個別設計向き', weights: { custom: 4 } }
            ]
        },
        {
            id: 'environment',
            title: 'Q4. ツールを設置する予定の環境は？',
            hint: '環境によってHTML/JSの設置方法が変わります。',
            options: [
                { label: 'WordPress などのCMS', sub: 'JSの読み込み制限や設置箇所を事前確認します', envNote: 'WordPress等のCMSではカスタムHTMLやテーマ設定によりJavaScriptの記述制限がある場合があるため、事前の環境確認がおすすめです。' },
                { label: '静的HTMLサイト・自社Webサーバー', sub: '納品したHTML・CSS・JSをそのまま配置しやすい環境です', envNote: '静的HTMLや自社サーバー環境は、納品するHTML・CSS・JS一式をそのまま配置しやすく相性が良好です。' },
                { label: '自分や社内メンバーのPCブラウザで直接開いて使う', sub: '公開サーバー不要でローカル完結利用も可能です', envNote: 'ブラウザ完結ツールのため、サーバー公開せずにPC上でローカルHTMLとして開いて業務利用する運用も可能です。' },
                { label: 'まだ未定・相談して決めたい', sub: '運用しやすい設置方法を一緒に整理します', envNote: '設置環境が未定の場合も、運用負担の少ない導入方法を事前相談の中でご提案できます。' }
            ]
        },
        {
            id: 'maintenance',
            title: 'Q5. 納品後の運用・保守のイメージは？',
            hint: '保守プランは任意加入です。',
            options: [
                { label: '買い切りのみでシンプルに運用したい', sub: '納品ツール自体の月額利用料は不要です', maintNote: '基本制作は買い切りのため、月額保守に加入しなくても納品ツールを継続利用いただけます。' },
                { label: '月1回の動作確認や文言調整も任せたい（任意保守を検討）', sub: '月額5,000円の任意保守プランで軽微な修正に対応', maintNote: '月1回の基本動作確認・軽微な文言/色調整・簡易相談を含む「任意の月額保守プラン（月額5,000円）」をご案内可能です。' },
                { label: '納品後に様子を見てから判断したい', sub: '必要になった時点で個別相談できます', maintNote: '保守加入は強制ではないため、まずは買い切り制作から始めて必要に応じてご相談いただけます。' }
            ]
        }
    ];

    const RESULTS = {
        calc: {
            id: 'calc',
            name: '計算・シミュレーションツール制作',
            price: '基準価格：40,000円〜（買い切り）',
            summary: '数値や条件を入力してその場で結果を確認できる計算機・シミュレーターが最適です。',
            ideas: ['料金・送料・利益シミュレーター', '条件別の概算見積りツール', '複数プランの比較計算表'],
            specHints: ['入力項目：数値・選択条件・単価や数量', '出力：リアルタイム計算結果・内訳グラフ・結果コピー'],
            sampleUrl: '/tools/profitcalc/',
            sampleName: 'ProfitCalc（利益シミュレーター）'
        },
        diagnosis: {
            id: 'diagnosis',
            name: '診断・チェックツール制作',
            price: '基準価格：40,000円〜（買い切り）',
            summary: '選択肢やチェック項目から最適な案内やタイプを表示する診断ツールが相性抜群です。',
            ideas: ['商品・サービス選びのステップ診断', '条件別おすすめプラン判定', 'セルフチェック＆情報整理ツール'],
            specHints: ['入力項目：3〜8問程度の選択式質問・チェックリスト', '出力：診断タイプ・理由・おすすめアクション表示'],
            sampleUrl: '/tools/toolfit/',
            sampleName: 'ToolFit（本ツール）'
        },
        efficiency: {
            id: 'efficiency',
            name: '業務効率化ツール制作',
            price: '基準価格：40,000円〜（買い切り）',
            summary: '毎回同じ手順で行うデータ整形・変換・チェックをブラウザ内で完結させる専用ツールが最適です。',
            ideas: ['CSV・JSONの変換・バリデーションツール', '文字数集計・定型文・簡易帳票生成', '表記ゆれ・データチェック補助'],
            specHints: ['入力項目：テキスト貼り付け・CSV/JSONデータ', '出力：整形結果・エラー箇所一覧・ワンクリックコピー/保存'],
            sampleUrl: '/tools/datatidy/',
            sampleName: 'DataTidy（テキスト＆CSV/JSON整形）'
        },
        education: {
            id: 'education',
            name: '教育・パズルツール制作',
            price: '基準価格：40,000円〜（買い切り）',
            summary: '操作しながら理解を深められるクイズ・演習ドリル・自動問題生成ツールがおすすめです。',
            ideas: ['難易度別の選択式クイズ・正誤判定', 'ランダム問題生成＆解説表示', '印刷対応の練習ドリルジェネレーター'],
            specHints: ['入力項目：難易度選択・解答ボタン・ヒント開閉', '出力：即時正誤フィードバック・正答率・解説表示'],
            sampleUrl: '/tools/logicdrill/',
            sampleName: 'LogicDrill（論理パズル＆計算ドリル）'
        },
        custom: {
            id: 'custom',
            name: 'オーダーメイドWebツール制作',
            price: '基準価格：60,000円〜（買い切り）',
            summary: '複数機能や独自の条件ロジックを組み合わせた個別設計ツールが適しています。',
            ideas: ['診断＋概算見積りを組み合わせた複合ツール', '複数ステップ・独自ルール対応の専用Webアプリ', '既存運用に合わせたカスタム入力・出力ツール'],
            specHints: ['入力項目：複数画面・独自パラメータ・プリセット管理', '出力：カスタムレポート・データ出力・個別UI設計'],
            sampleUrl: '/pages/tools.html',
            sampleName: 'Tegral Lab 公開ツール一覧'
        }
    };

    let currentStep = 0;
    const answers = new Array(QUESTIONS.length).fill(null);

    const quizView = document.getElementById('quiz-view');
    const resultView = document.getElementById('result-view');
    const stepText = document.getElementById('step-text');
    const progressFill = document.getElementById('progress-fill');
    const qTitle = document.getElementById('question-title');
    const qHint = document.getElementById('question-hint');
    const optionsList = document.getElementById('options-list');
    const prevBtn = document.getElementById('btn-prev');
    const nextBtn = document.getElementById('btn-next');

    function renderStep() {
        const q = QUESTIONS[currentStep];
        stepText.textContent = `質問 ${currentStep + 1} / ${QUESTIONS.length}`;
        progressFill.style.width = `${((currentStep + 1) / QUESTIONS.length) * 100}%`;
        qTitle.textContent = q.title;
        qHint.textContent = q.hint;

        optionsList.innerHTML = '';
        q.options.forEach((opt, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'option-btn' + (answers[currentStep] === idx ? ' selected' : '');
            btn.innerHTML = `<span class="option-title"></span><span class="option-sub"></span>`;
            btn.querySelector('.option-title').textContent = opt.label;
            btn.querySelector('.option-sub').textContent = opt.sub;
            btn.addEventListener('click', () => {
                answers[currentStep] = idx;
                renderStep();
            });
            optionsList.appendChild(btn);
        });

        prevBtn.disabled = currentStep === 0;
        nextBtn.disabled = answers[currentStep] === null;
        nextBtn.textContent = currentStep === QUESTIONS.length - 1 ? '診断結果を見る' : '次へ進む';
    }

    function calculateResult() {
        const scores = { calc: 1, diagnosis: 1, efficiency: 1, education: 1, custom: 1 };
        let envNote = '';
        let maintNote = '';

        QUESTIONS.forEach((q, idx) => {
            const chosen = q.options[answers[idx]];
            if (!chosen) return;
            if (chosen.weights) {
                Object.entries(chosen.weights).forEach(([k, v]) => {
                    scores[k] = (scores[k] || 0) + v;
                });
            }
            if (chosen.envNote) envNote = chosen.envNote;
            if (chosen.maintNote) maintNote = chosen.maintNote;
        });

        const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
        const topId = sorted[0][0];
        const maxScore = Math.max(sorted[0][1], 1);

        return {
            top: RESULTS[topId],
            scores: sorted.map(([id, val]) => ({
                id,
                name: RESULTS[id].name.replace('ツール制作', '').replace('Web', ''),
                percent: Math.round((val / maxScore) * 100)
            })),
            envNote,
            maintNote
        };
    }

    let latestSummaryText = '';

    function showResult() {
        const res = calculateResult();
        quizView.classList.add('hidden');
        resultView.classList.remove('hidden');

        document.getElementById('res-name').textContent = res.top.name;
        document.getElementById('res-price').textContent = res.top.price;
        document.getElementById('res-summary').textContent = res.top.summary;

        const ideasUl = document.getElementById('res-ideas');
        ideasUl.innerHTML = '';
        res.top.ideas.forEach(item => {
            const li = document.createElement('li');
            li.textContent = item;
            ideasUl.appendChild(li);
        });

        const notesUl = document.getElementById('res-notes');
        notesUl.innerHTML = '';
        [...res.top.specHints, res.envNote, res.maintNote].filter(Boolean).forEach(item => {
            const li = document.createElement('li');
            li.textContent = item;
            notesUl.appendChild(li);
        });

        const bars = document.getElementById('res-scores');
        bars.innerHTML = '';
        res.scores.forEach(s => {
            const row = document.createElement('div');
            row.className = 'score-row';
            row.innerHTML = `<span></span><div class="score-track"><div class="score-fill"></div></div><span style="text-align:right;"></span>`;
            row.children[0].textContent = s.name;
            row.querySelector('.score-fill').style.width = `${s.percent}%`;
            row.children[2].textContent = `${s.percent}%`;
            bars.appendChild(row);
        });

        const consultLink = document.getElementById('res-consult-link');
        consultLink.setAttribute('href', `/pages/service.html?menu=${encodeURIComponent(res.top.id)}#consultation`);

        latestSummaryText = [
            '【ToolFit 導入ツール診断結果】',
            `おすすめメニュー：${res.top.name}（${res.top.price}）`,
            `概要：${res.top.summary}`,
            `導入アイデア：${res.top.ideas.join(' / ')}`,
            `環境メモ：${res.envNote}`,
            `運用メモ：${res.maintNote}`
        ].join('\n');

        document.getElementById('diag-feedback').textContent = '';
    }

    prevBtn.addEventListener('click', () => {
        if (currentStep > 0) {
            currentStep--;
            renderStep();
        }
    });

    nextBtn.addEventListener('click', () => {
        if (answers[currentStep] === null) return;
        if (currentStep < QUESTIONS.length - 1) {
            currentStep++;
            renderStep();
        } else {
            showResult();
        }
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
        answers.fill(null);
        currentStep = 0;
        resultView.classList.add('hidden');
        quizView.classList.remove('hidden');
        renderStep();
    });

    document.getElementById('btn-copy-diag').addEventListener('click', () => {
        const fb = document.getElementById('diag-feedback');
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(latestSummaryText).then(() => {
                fb.textContent = '診断結果メモをコピーしました。メール相談の補足欄にもそのまま貼り付けできます。';
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = latestSummaryText;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            fb.textContent = '診断結果メモをコピーしました。';
        }
    });

    renderStep();
})();
