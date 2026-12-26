(function () {
    'use strict';

    function randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function shuffle(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function makeNumericChoices(answer, spread) {
        const set = new Set([answer]);
        let guard = 0;
        while (set.size < 4 && guard < 100) {
            guard++;
            const delta = randInt(-spread, spread);
            if (delta === 0) continue;
            const candidate = answer + delta;
            if (answer >= 0 && candidate < 0) continue;
            set.add(candidate);
        }
        return shuffle(Array.from(set));
    }

    // --- Problem Generators (Original Algorithmic) ---
    function generateCalcProblem(level) {
        if (level === 'easy') {
            const op = Math.random() < 0.5 ? '+' : '-';
            const a = randInt(8, 45);
            const b = op === '+' ? randInt(5, 39) : randInt(3, a - 1);
            const ans = op === '+' ? a + b : a - b;
            return {
                type: '計算（初級）',
                prompt: `${a} ${op} ${b} = ?`,
                answer: ans,
                hint: op === '+' ? '十の位と一の位に分けて足してみましょう。' : '引き算は近い切りの良い数から調整すると計算しやすくなります。',
                explanation: `${a} ${op} ${b} = ${ans}`,
                choices: makeNumericChoices(ans, 9)
            };
        }
        if (level === 'medium') {
            const kind = randInt(0, 2);
            if (kind === 0) {
                const a = randInt(6, 18);
                const b = randInt(4, 12);
                const ans = a * b;
                return {
                    type: '計算（中級）',
                    prompt: `${a} × ${b} = ?`,
                    answer: ans,
                    hint: `${a} × 10 など切りの良い掛け算から調整してみてください。`,
                    explanation: `${a} × ${b} = ${ans}`,
                    choices: makeNumericChoices(ans, 14)
                };
            }
            if (kind === 1) {
                const b = randInt(3, 12);
                const ans = randInt(4, 16);
                const a = b * ans;
                return {
                    type: '計算（中級）',
                    prompt: `${a} ÷ ${b} = ?`,
                    answer: ans,
                    hint: `${b} に何を掛けると ${a} になるか考えます。`,
                    explanation: `${a} ÷ ${b} = ${ans}（検算：${b} × ${ans} = ${a}）`,
                    choices: makeNumericChoices(ans, 6)
                };
            }
            const a = randInt(12, 35);
            const b = randInt(2, 6);
            const c = randInt(4, 18);
            const ans = a + b * c;
            return {
                type: '計算（中級）',
                prompt: `${a} + ${b} × ${c} = ?`,
                answer: ans,
                hint: '掛け算を先に計算してから足し算を行います。',
                explanation: `${b} × ${c} = ${b * c}、${a} + ${b * c} = ${ans}`,
                choices: makeNumericChoices(ans, 12)
            };
        }
        // hard
        const x = randInt(3, 14);
        const k = randInt(2, 6);
        const m = randInt(4, 25);
        const rhs = k * x + m;
        return {
            type: '逆算・方程式（上級）',
            prompt: `${k} × □ + ${m} = ${rhs}　（□に入る数は？）`,
            answer: x,
            hint: `まず ${rhs} から ${m} を引いてから ${k} で割ります。`,
            explanation: `${rhs} - ${m} = ${rhs - m}、${rhs - m} ÷ ${k} = ${x}`,
            choices: makeNumericChoices(x, 5)
        };
    }

    function generateSequenceProblem(level) {
        const patternPool = level === 'easy' ? ['arith', 'arith_down'] :
            level === 'medium' ? ['diff_inc', 'geo', 'alt'] : ['fib', 'square_shift', 'diff_inc'];
        const pattern = patternPool[randInt(0, patternPool.length - 1)];

        if (pattern === 'arith') {
            const start = randInt(2, 20);
            const step = randInt(3, 11);
            const seq = [0, 1, 2, 3].map(i => start + i * step);
            const ans = start + 4 * step;
            return {
                type: '数列推理（等差）',
                prompt: `${seq.join(', ')}, [ ? ]`,
                answer: ans,
                hint: '隣り合う数の「差」に注目してみましょう。',
                explanation: `毎回 +${step} ずつ増える等差数列です。${seq[3]} + ${step} = ${ans}`,
                choices: makeNumericChoices(ans, 8)
            };
        }
        if (pattern === 'arith_down') {
            const step = randInt(3, 9);
            const start = randInt(40, 80);
            const seq = [0, 1, 2, 3].map(i => start - i * step);
            const ans = start - 4 * step;
            return {
                type: '数列推理（等差減少）',
                prompt: `${seq.join(', ')}, [ ? ]`,
                answer: ans,
                hint: '数が一定の幅で減っています。',
                explanation: `毎回 -${step} ずつ減る数列です。${seq[3]} - ${step} = ${ans}`,
                choices: makeNumericChoices(ans, 8)
            };
        }
        if (pattern === 'diff_inc') {
            const start = randInt(2, 12);
            const baseDiff = randInt(2, 5);
            const inc = randInt(2, 4);
            const seq = [start];
            for (let i = 0; i < 4; i++) {
                seq.push(seq[i] + baseDiff + i * inc);
            }
            const ans = seq.pop();
            return {
                type: '数列推理（階差）',
                prompt: `${seq.join(', ')}, [ ? ]`,
                answer: ans,
                hint: '隣り合う数の差が、さらに一定の幅で増えています。',
                explanation: `増え方が +${baseDiff}, +${baseDiff + inc}, +${baseDiff + inc * 2}, +${baseDiff + inc * 3} となる階差数列です。答えは ${ans}`,
                choices: makeNumericChoices(ans, 10)
            };
        }
        if (pattern === 'geo') {
            const start = randInt(2, 5);
            const ratio = randInt(2, 3);
            const seq = [0, 1, 2, 3].map(i => start * Math.pow(ratio, i));
            const ans = start * Math.pow(ratio, 4);
            return {
                type: '数列推理（等比）',
                prompt: `${seq.join(', ')}, [ ? ]`,
                answer: ans,
                hint: '足し算ではなく「何倍か」で考えてみましょう。',
                explanation: `毎回 ×${ratio} 倍になる等比数列です。${seq[3]} × ${ratio} = ${ans}`,
                choices: makeNumericChoices(ans, Math.max(12, Math.round(ans * 0.25)))
            };
        }
        if (pattern === 'alt') {
            const start = randInt(10, 25);
            const up = randInt(6, 12);
            const down = randInt(2, 5);
            const seq = [start, start + up, start + up - down, start + up * 2 - down];
            const ans = seq[3] - down;
            return {
                type: '数列推理（交互増減）',
                prompt: `${seq.join(', ')}, [ ? ]`,
                answer: ans,
                hint: '増える操作と減る操作が交互に繰り返されています。',
                explanation: `+${up} と -${down} が交互に繰り返されます。${seq[3]} - ${down} = ${ans}`,
                choices: makeNumericChoices(ans, 7)
            };
        }
        if (pattern === 'fib') {
            const a = randInt(2, 7);
            const b = randInt(3, 9);
            const seq = [a, b, a + b, a + 2 * b];
            const ans = seq[2] + seq[3];
            return {
                type: '数列推理（直前2項の和）',
                prompt: `${seq.join(', ')}, [ ? ]`,
                answer: ans,
                hint: '直前の2つの数字を足すと次の数字になります。',
                explanation: `${seq[2]} + ${seq[3]} = ${ans}（フィボナッチ型の数列）`,
                choices: makeNumericChoices(ans, 10)
            };
        }
        // square_shift
        const offset = randInt(1, 5);
        const startN = randInt(2, 4);
        const seq = [0, 1, 2, 3].map(i => (startN + i) * (startN + i) + offset);
        const ans = (startN + 4) * (startN + 4) + offset;
        return {
            type: '数列推理（平方数＋定数）',
            prompt: `${seq.join(', ')}, [ ? ]`,
            answer: ans,
            hint: '2乗の数（4, 9, 16, 25, 36…）から一定数ずれています。',
            explanation: `n² + ${offset} の規則です。(${startN + 4})² + ${offset} = ${ans}`,
            choices: makeNumericChoices(ans, 12)
        };
    }

    // --- Tab switching ---
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;
            document.querySelectorAll('.tab-btn').forEach(b => {
                b.classList.toggle('active', b === btn);
                b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
            });
            document.querySelectorAll('.tab-panel').forEach(p => {
                p.classList.toggle('hidden', p.id !== `panel-${target}`);
            });
        });
    });

    // --- Quiz Controller (shared helper for Calc & Sequence tabs) ---
    function setupQuiz(prefix, generator) {
        let solved = 0;
        let correct = 0;
        let streak = 0;
        let current = null;
        let answered = false;

        const levelEl = document.getElementById(`${prefix}-level`);
        const typeEl = document.getElementById(`${prefix}-type`);
        const promptEl = document.getElementById(`${prefix}-prompt`);
        const choicesEl = document.getElementById(`${prefix}-choices`);
        const feedbackEl = document.getElementById(`${prefix}-feedback`);
        const scoreEl = document.getElementById(`${prefix}-score`);

        function updateScore() {
            const rate = solved > 0 ? Math.round((correct / solved) * 100) : 0;
            scoreEl.innerHTML = `回答数：<strong>${solved}</strong> ／ 正解：<strong>${correct}</strong>（正答率 <strong>${rate}%</strong>） ／ 連続正解：<strong>${streak}</strong>`;
        }

        function nextProblem() {
            current = generator(levelEl.value);
            answered = false;
            typeEl.textContent = current.type;
            promptEl.textContent = current.prompt;
            feedbackEl.className = 'feedback-box';
            feedbackEl.textContent = '4つの選択肢から答えを選んでください。迷ったらヒントも使えます。';

            choicesEl.innerHTML = '';
            current.choices.forEach(val => {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'choice-btn';
                btn.textContent = String(val);
                btn.addEventListener('click', () => {
                    if (answered) return;
                    answered = true;
                    solved++;
                    const isRight = val === current.answer;
                    if (isRight) {
                        correct++;
                        streak++;
                        btn.classList.add('is-correct');
                        feedbackEl.className = 'feedback-box correct';
                        feedbackEl.textContent = `正解！ ${current.explanation}`;
                    } else {
                        streak = 0;
                        btn.classList.add('is-wrong');
                        Array.from(choicesEl.children).forEach(c => {
                            if (c.textContent === String(current.answer)) {
                                c.classList.add('is-correct');
                            }
                        });
                        feedbackEl.className = 'feedback-box wrong';
                        feedbackEl.textContent = `不正解（正解は ${current.answer}）。解説：${current.explanation}`;
                    }
                    Array.from(choicesEl.children).forEach(c => { c.disabled = true; });
                    updateScore();
                });
                choicesEl.appendChild(btn);
            });
        }

        document.getElementById(`${prefix}-hint-btn`).addEventListener('click', () => {
            if (!current || answered) return;
            feedbackEl.className = 'feedback-box';
            feedbackEl.textContent = `ヒント：${current.hint}`;
        });

        document.getElementById(`${prefix}-next-btn`).addEventListener('click', nextProblem);
        levelEl.addEventListener('change', nextProblem);

        updateScore();
        nextProblem();
    }

    setupQuiz('calc', generateCalcProblem);
    setupQuiz('seq', generateSequenceProblem);

    // --- Worksheet Generator ---
    let worksheetProblems = [];
    let showAnswers = false;

    function buildWorksheet() {
        const level = document.getElementById('sheet-level').value;
        const count = parseInt(document.getElementById('sheet-count').value, 10) || 8;
        worksheetProblems = [];
        for (let i = 0; i < count; i++) {
            const p = i % 2 === 0 ? generateCalcProblem(level) : generateSequenceProblem(level);
            worksheetProblems.push(p);
        }
        renderWorksheet();
    }

    function renderWorksheet() {
        const list = document.getElementById('sheet-list');
        list.innerHTML = '';
        worksheetProblems.forEach((p, idx) => {
            const li = document.createElement('li');
            li.className = 'sheet-item';
            const qDiv = document.createElement('div');
            qDiv.className = 'sheet-q';
            qDiv.textContent = `(${idx + 1}) ${p.prompt}`;
            const aDiv = document.createElement('div');
            aDiv.className = 'sheet-a' + (showAnswers ? '' : ' masked');
            aDiv.textContent = showAnswers ? `解答：${p.answer}（${p.explanation}）` : '解答：非表示（ボタンで切り替え）';
            li.appendChild(qDiv);
            li.appendChild(aDiv);
            list.appendChild(li);
        });
    }

    document.getElementById('btn-gen-sheet').addEventListener('click', buildWorksheet);
    document.getElementById('btn-toggle-ans').addEventListener('click', (e) => {
        showAnswers = !showAnswers;
        e.currentTarget.textContent = showAnswers ? '解答・解説を隠す' : '解答・解説を表示する';
        renderWorksheet();
    });
    document.getElementById('btn-print-sheet').addEventListener('click', () => window.print());
    document.getElementById('btn-copy-sheet').addEventListener('click', () => {
        const lines = ['【LogicDrill 練習問題シート】'];
        worksheetProblems.forEach((p, idx) => {
            lines.push(`(${idx + 1}) ${p.prompt}`);
        });
        lines.push('', '--- 解答・解説 ---');
        worksheetProblems.forEach((p, idx) => {
            lines.push(`(${idx + 1}) ${p.answer} ： ${p.explanation}`);
        });
        const text = lines.join('\n');
        const msg = document.getElementById('sheet-msg');
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => {
                msg.textContent = '問題と解答をクリップボードにコピーしました。';
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            msg.textContent = '問題と解答をコピーしました。';
        }
    });

    buildWorksheet();
})();
