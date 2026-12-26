(function () {
    'use strict';

    const PRESETS = {
        ec: {
            label: 'EC物販（標準）',
            planName: 'EC物販プラン',
            price: 3980,
            cost: 1200,
            shipping: 520,
            feeRate: 10,
            fixedFee: 40,
            extraCost: 120,
            monthlyFixed: 15000,
            targetProfit: 100000
        },
        digital: {
            label: 'BOOTH・デジタル商品',
            planName: 'デジタル販売プラン',
            price: 1500,
            cost: 0,
            shipping: 0,
            feeRate: 5.6,
            fixedFee: 45,
            extraCost: 0,
            monthlyFixed: 3000,
            targetProfit: 50000
        },
        handmade: {
            label: 'ハンドメイド・小ロット',
            planName: 'ハンドメイドプラン',
            price: 2800,
            cost: 750,
            shipping: 210,
            feeRate: 10,
            fixedFee: 0,
            extraCost: 150,
            monthlyFixed: 5000,
            targetProfit: 60000
        }
    };

    const inputs = {
        planName: document.getElementById('plan-name'),
        price: document.getElementById('input-price'),
        cost: document.getElementById('input-cost'),
        shipping: document.getElementById('input-shipping'),
        feeRate: document.getElementById('input-fee-rate'),
        fixedFee: document.getElementById('input-fixed-fee'),
        extraCost: document.getElementById('input-extra-cost'),
        monthlyFixed: document.getElementById('input-monthly-fixed'),
        targetProfit: document.getElementById('input-target-profit')
    };

    const savedPlans = [];

    function num(el) {
        const v = parseFloat(el.value);
        return Number.isFinite(v) && v >= 0 ? v : 0;
    }

    function yen(n) {
        return '¥' + Math.round(n).toLocaleString('ja-JP');
    }

    function compute() {
        const price = num(inputs.price);
        const cost = num(inputs.cost);
        const shipping = num(inputs.shipping);
        const feeRate = num(inputs.feeRate);
        const fixedFee = num(inputs.fixedFee);
        const extraCost = num(inputs.extraCost);
        const monthlyFixed = num(inputs.monthlyFixed);
        const targetProfit = num(inputs.targetProfit);

        const percentFee = price * (feeRate / 100);
        const totalFee = percentFee + fixedFee;
        const variableCost = cost + shipping + totalFee + extraCost;
        const profit = price - variableCost;
        const margin = price > 0 ? (profit / price) * 100 : 0;
        const payout = price - totalFee;

        const breakEvenUnits = profit > 0 ? Math.ceil(monthlyFixed / profit) : null;
        const targetUnits = profit > 0 ? Math.ceil((monthlyFixed + targetProfit) / profit) : null;

        return {
            planName: (inputs.planName.value || 'プラン').trim(),
            price,
            cost,
            shipping,
            totalFee,
            extraCost,
            variableCost,
            profit,
            margin,
            payout,
            monthlyFixed,
            targetProfit,
            breakEvenUnits,
            targetUnits
        };
    }

    function updateUI() {
        const r = compute();

        const profitCard = document.getElementById('kpi-profit-card');
        profitCard.classList.toggle('is-negative', r.profit < 0);
        profitCard.classList.toggle('highlight', r.profit >= 0);

        document.getElementById('out-profit').textContent = yen(r.profit);
        document.getElementById('out-margin').textContent = `${r.margin.toFixed(1)}%`;
        document.getElementById('out-payout').textContent = yen(r.payout);
        document.getElementById('out-fee-detail').textContent = `手数料計 ${yen(r.totalFee)} / 変動費計 ${yen(r.variableCost)}`;

        document.getElementById('out-breakeven').textContent =
            r.breakEvenUnits !== null ? `${r.breakEvenUnits.toLocaleString('ja-JP')} 個` : '達成不可（赤字）';
        document.getElementById('out-target-units').textContent =
            r.targetUnits !== null
                ? `目標利益達成には ${r.targetUnits.toLocaleString('ja-JP')} 個（売上 ${yen(r.targetUnits * r.price)}）`
                : '1個あたりの利益がプラスになる価格へ調整してください';

        const denom = Math.max(r.price, r.variableCost, 1);
        const wCost = Math.min(100, ((r.cost + r.extraCost) / denom) * 100);
        const wShip = Math.min(100 - wCost, (r.shipping / denom) * 100);
        const wFee = Math.min(100 - wCost - wShip, (r.totalFee / denom) * 100);
        const wProfit = r.profit > 0 ? Math.max(0, 100 - wCost - wShip - wFee) : 0;

        document.getElementById('bar-cost').style.width = `${wCost}%`;
        document.getElementById('bar-ship').style.width = `${wShip}%`;
        document.getElementById('bar-fee').style.width = `${wFee}%`;
        document.getElementById('bar-profit').style.width = `${wProfit}%`;

        document.getElementById('leg-cost').textContent = `原価・経費 ${yen(r.cost + r.extraCost)}`;
        document.getElementById('leg-ship').textContent = `送料 ${yen(r.shipping)}`;
        document.getElementById('leg-fee').textContent = `手数料 ${yen(r.totalFee)}`;
        document.getElementById('leg-profit').textContent = `純利益 ${yen(r.profit)}`;
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    }

    function renderComparison() {
        const tbody = document.getElementById('compare-tbody');
        const empty = document.getElementById('compare-empty');
        if (savedPlans.length === 0) {
            tbody.innerHTML = '';
            empty.style.display = 'block';
            return;
        }
        empty.style.display = 'none';
        tbody.innerHTML = savedPlans.map((p, idx) => `
            <tr>
                <td><strong>${escapeHtml(p.planName)}</strong></td>
                <td>${yen(p.price)}</td>
                <td>${yen(p.variableCost)}</td>
                <td style="color:${p.profit >= 0 ? '#00f0ff' : '#ff6b6b'}; font-weight:700;">${yen(p.profit)}</td>
                <td>${p.margin.toFixed(1)}%</td>
                <td>${p.targetUnits !== null ? p.targetUnits.toLocaleString('ja-JP') + '個' : '赤字'}</td>
                <td><button type="button" class="del-btn" data-del="${idx}">削除</button></td>
            </tr>
        `).join('');
    }

    function applyPreset(key) {
        const p = PRESETS[key];
        if (!p) return;
        inputs.planName.value = p.planName;
        inputs.price.value = p.price;
        inputs.cost.value = p.cost;
        inputs.shipping.value = p.shipping;
        inputs.feeRate.value = p.feeRate;
        inputs.fixedFee.value = p.fixedFee;
        inputs.extraCost.value = p.extraCost;
        inputs.monthlyFixed.value = p.monthlyFixed;
        inputs.targetProfit.value = p.targetProfit;

        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.preset === key);
        });
        updateUI();
    }

    Object.values(inputs).forEach(el => {
        el.addEventListener('input', updateUI);
    });

    document.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    document.getElementById('btn-save-plan').addEventListener('click', () => {
        const r = compute();
        if (savedPlans.length >= 5) {
            savedPlans.shift();
        }
        savedPlans.push(r);
        renderComparison();
        document.getElementById('calc-feedback').textContent = `「${r.planName}」を比較表に追加しました。`;
    });

    document.getElementById('btn-copy-result').addEventListener('click', () => {
        const r = compute();
        const text = [
            `【ProfitCalc 計算結果】${r.planName}`,
            `販売価格：${yen(r.price)}`,
            `変動費計：${yen(r.variableCost)}（原価・経費 ${yen(r.cost + r.extraCost)} / 送料 ${yen(r.shipping)} / 手数料 ${yen(r.totalFee)}）`,
            `1個あたり純利益：${yen(r.profit)}（利益率 ${r.margin.toFixed(1)}%）`,
            `損益分岐販売数：${r.breakEvenUnits !== null ? r.breakEvenUnits + '個' : '達成不可'}`,
            `目標利益（${yen(r.targetProfit)}）達成必要数：${r.targetUnits !== null ? r.targetUnits + '個' : '達成不可'}`
        ].join('\n');

        const fb = document.getElementById('calc-feedback');
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(text).then(() => {
                fb.textContent = '計算結果をクリップボードにコピーしました。';
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            fb.textContent = '計算結果をコピーしました。';
        }
    });

    document.getElementById('compare-tbody').addEventListener('click', (e) => {
        const btn = e.target.closest('[data-del]');
        if (!btn) return;
        const idx = parseInt(btn.dataset.del, 10);
        if (!Number.isNaN(idx)) {
            savedPlans.splice(idx, 1);
            renderComparison();
        }
    });

    applyPreset('ec');
    renderComparison();
})();
