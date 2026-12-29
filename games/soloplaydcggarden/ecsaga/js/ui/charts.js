(function (root) {
  'use strict';

  function renderRevenueChartSvg(history, i18n) {
    if (!history || history.length === 0) {
      return `<p class="empty-note">${i18n.getLang() === 'ja' ? 'まだ決算履歴がありません。' : 'No monthly settlement data yet.'}</p>`;
    }

    const w = Math.max(540, history.length * 42 + 80);
    const h = 260;
    const padL = 64;
    const padR = 24;
    const padT = 22;
    const padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const maxRev = Math.max(1000000, ...history.map((x) => x.revenue || 0));
    const minVal = Math.min(0, ...history.map((x) => x.profit || 0));
    const maxVal = Math.max(maxRev, ...history.map((x) => x.profit || 0));
    const range = Math.max(1, maxVal - minVal);

    const xOf = (idx) =>
      history.length === 1
        ? padL + plotW / 2
        : padL + (idx / (history.length - 1)) * plotW;
    const yOf = (val) => padT + plotH - ((val - minVal) / range) * plotH;
    const zeroY = yOf(0);

    const revPoints = history.map((item, idx) => `${xOf(idx).toFixed(1)},${yOf(item.revenue).toFixed(1)}`).join(' ');
    const profPoints = history.map((item, idx) => `${xOf(idx).toFixed(1)},${yOf(item.profit).toFixed(1)}`).join(' ');

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = minVal + range * t;
      const y = yOf(val);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="#1e2945" stroke-width="1"/>
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#6f80a2" font-size="10" font-family="JetBrains Mono, monospace">${i18n.formatYen(val, true)}</text>
      `;
    }).join('');

    const bars = history.map((item, idx) => {
      const cx = xOf(idx);
      const y = yOf(item.revenue);
      const bh = Math.max(1, zeroY - y);
      return `<rect x="${(cx - 8).toFixed(1)}" y="${y.toFixed(1)}" width="16" height="${bh.toFixed(1)}" fill="rgba(0,229,255,0.22)" stroke="#00e5ff" stroke-width="1"/>`;
    }).join('');

    const xLabels = history.map((item, idx) => {
      if (history.length > 18 && idx % 2 !== 0) return '';
      return `<text x="${xOf(idx).toFixed(1)}" y="${h - 10}" text-anchor="middle" fill="#a2b2cf" font-size="10" font-family="JetBrains Mono, monospace">T${item.turn}</text>`;
    }).join('');

    const dots = history.map((item, idx) => {
      const cx = xOf(idx).toFixed(1);
      const py = yOf(item.profit).toFixed(1);
      const color = item.profit >= 0 ? '#ff2e97' : '#f43f5e';
      return `<circle cx="${cx}" cy="${py}" r="3.2" fill="${color}"/>`;
    }).join('');

    const lblRev = i18n.getLang() === 'ja' ? '月間売上' : 'Monthly Revenue';
    const lblProf = i18n.getLang() === 'ja' ? '月間純利益' : 'Net Profit';

    return `
      <div class="chart-wrap">
        <div style="display:flex;gap:16px;font-size:12px;margin-bottom:6px;">
          <span style="color:#00e5ff;">■ ${lblRev}</span>
          <span style="color:#ff2e97;">● ${lblProf}</span>
        </div>
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${lblRev}">
          ${gridLines}
          <line x1="${padL}" y1="${zeroY.toFixed(1)}" x2="${w - padR}" y2="${zeroY.toFixed(1)}" stroke="#475c8a" stroke-width="1.2"/>
          ${bars}
          <polyline fill="none" stroke="#00e5ff" stroke-width="2" points="${revPoints}"/>
          <polyline fill="none" stroke="#ff2e97" stroke-width="2" points="${profPoints}"/>
          ${dots}
          ${xLabels}
        </svg>
      </div>
    `;
  }

  const exported = { renderRevenueChartSvg };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.ECSaga = root.ECSaga || {};
  root.ECSaga.charts = exported;
})(typeof globalThis !== 'undefined' ? globalThis : window);
