/**
 * Solo Play DCG Garden - Game Catalog Data & Renderer
 *
 * 新しい1人用デジタルカードゲームを追加するときは、
 * 下の SOLO_DCG_TITLES 配列にオブジェクトを1件追加してください。
 *
 * 例:
 * {
 *   id: 'sample-card-game',
 *   title: 'Sample Card Game',
 *   subtitle: 'デッキ構築ローグライク',
 *   description: '1人でじっくり遊べるオリジナルカードゲームの説明文。',
 *   url: '/games/soloplaydcggarden/sample-card-game/',
 *   icon: '/games/soloplaydcggarden/sample-card-game/icon.svg',
 *   status: 'released', // 'released' | 'beta' | 'wip'
 *   playtime: '約10〜15分',
 *   tags: ['デッキ構築', 'ローグライク']
 * }
 */

const SOLO_DCG_TITLES = [
    {
        id: 'ecsaga',
        title: 'EC Saga',
        subtitle: 'サイバーパンク EC経営ローグライクDCG',
        description:
            '近未来都市で独立系ネットショップを立ち上げ、商品開発・仕入れ・広告・自動化プロトコル・資金繰りを駆使して年商10億円または事業売却3億円を目指す1人用デッキ構築経営シミュレーション。日英対応。',
        url: './ecsaga/',
        icon: './ecsaga/icon.svg',
        status: 'released',
        playtime: '約30〜60分 / 日英対応',
        tags: ['経営シミュレーション', 'デッキ構築', 'ローグライク', 'イラストレス']
    },
    {
        id: 'streaminguntilthegoal',
        title: '目標達成まで配信中!',
        subtitle: 'Streaming Until the Goal! / ライバー活動ソロDCG',
        description:
            'ライバーとして配信・企画・交流・休養のカードを操り、同接数・登録者数・活動資金・エネルギーを管理して目標達成を目指すイラストレス1人用デジタルカードゲーム（プロトタイプ）。',
        url: './streaminguntilthegoal/',
        icon: './streaminguntilthegoal/icon.svg',
        status: 'beta',
        playtime: '約3〜15分 / 3モード対応',
        tags: ['ライバー活動', 'リソース管理', 'イラストレス']
    },
    {
        id: 'drawtozero',
        title: 'Draw to Zero',
        subtitle: 'ドローチェイン・コンボカードパズル',
        description:
            'ライフ・手札・捨て札・山札を相互に変換しながら、1ターンで30枚の山札をすべて引き切ることを目指す1人用コンボカードゲーム。通常・シード・チュートリアルの3モードを搭載（テスト開発中）。',
        url: './drawtozero/',
        icon: './drawtozero/icon.svg',
        status: 'beta',
        playtime: '約2〜5分 / 3モード対応',
        tags: ['コンボパズル', 'リソース管理', 'イラストレス']
    }
];

const STATUS_META = {
    released: { label: '公開中', className: 'status-released', buttonText: 'プレイする' },
    beta: { label: 'テスト公開', className: 'status-beta', buttonText: '試遊する' },
    wip: { label: '開発中', className: 'status-wip', buttonText: '準備中' }
};

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function updateGardenStats() {
    const publishedCount = SOLO_DCG_TITLES.filter(
        (game) => game.status === 'released' || game.status === 'beta'
    ).length;
    const wipCount = SOLO_DCG_TITLES.filter((game) => game.status === 'wip').length;

    const publishedEl = document.getElementById('stat-published');
    const wipEl = document.getElementById('stat-wip');

    if (publishedEl) {
        publishedEl.textContent = String(publishedCount);
    }
    if (wipEl) {
        wipEl.textContent = String(wipCount);
    }
}

function renderFilterButtons(activeFilter, onSelect) {
    const filterBar = document.getElementById('garden-filter-bar');
    if (!filterBar) return;

    if (SOLO_DCG_TITLES.length === 0) {
        filterBar.hidden = true;
        return;
    }

    filterBar.hidden = false;
    const tagSet = new Set();
    SOLO_DCG_TITLES.forEach((game) => {
        if (Array.isArray(game.tags)) {
            game.tags.forEach((tag) => tagSet.add(tag));
        }
    });

    const filters = [
        { key: 'all', label: `すべて (${SOLO_DCG_TITLES.length})` },
        ...Array.from(tagSet).map((tag) => ({ key: `tag:${tag}`, label: tag }))
    ];

    filterBar.innerHTML = filters
        .map((filter) => {
            const activeClass = filter.key === activeFilter ? ' is-active' : '';
            return `<button type="button" class="garden-filter-btn${activeClass}" data-filter="${escapeHtml(filter.key)}">${escapeHtml(filter.label)}</button>`;
        })
        .join('');

    filterBar.querySelectorAll('.garden-filter-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            onSelect(btn.dataset.filter || 'all');
        });
    });
}

function createGameCardHtml(game) {
    const statusInfo = STATUS_META[game.status] || STATUS_META.released;
    const isPlayable = Boolean(game.url) && game.status !== 'wip';
    const iconSrc = game.icon || '/games/soloplaydcggarden/icon.svg';
    const tagsHtml = Array.isArray(game.tags)
        ? game.tags.map((tag) => `<span class="dcg-tag">${escapeHtml(tag)}</span>`).join('')
        : '';

    const actionHtml = isPlayable
        ? `<a href="${escapeHtml(game.url)}" class="dcg-play-btn">${escapeHtml(statusInfo.buttonText)}</a>`
        : `<span class="dcg-play-btn is-disabled" aria-disabled="true">${escapeHtml(statusInfo.buttonText)}</span>`;

    return `
        <article class="dcg-card">
            <div class="dcg-card-header">
                <img src="${escapeHtml(iconSrc)}" alt="${escapeHtml(game.title)} Icon" class="dcg-card-thumb" onerror="this.src='/games/soloplaydcggarden/icon.svg'">
                <div class="dcg-card-heading">
                    <span class="dcg-status-pill ${statusInfo.className}">${escapeHtml(statusInfo.label)}</span>
                    <h3 class="dcg-card-title">${escapeHtml(game.title)}</h3>
                    ${game.subtitle ? `<p class="dcg-card-subtitle">${escapeHtml(game.subtitle)}</p>` : ''}
                </div>
            </div>
            <p class="dcg-card-desc">${escapeHtml(game.description)}</p>
            ${tagsHtml ? `<div class="dcg-card-meta">${tagsHtml}</div>` : ''}
            <div class="dcg-card-footer">
                <span class="dcg-playtime">${escapeHtml(game.playtime || '1人用 / ブラウザ')}</span>
                ${actionHtml}
            </div>
        </article>
    `;
}

function renderGameCatalog(activeFilter) {
    const gridEl = document.getElementById('dcg-grid');
    const emptyEl = document.getElementById('garden-empty-state');
    if (!gridEl || !emptyEl) return;

    if (SOLO_DCG_TITLES.length === 0) {
        gridEl.hidden = true;
        emptyEl.hidden = false;
        return;
    }

    emptyEl.hidden = true;
    gridEl.hidden = false;

    const filtered = SOLO_DCG_TITLES.filter((game) => {
        if (activeFilter === 'all') return true;
        if (activeFilter.startsWith('tag:')) {
            const targetTag = activeFilter.slice(4);
            return Array.isArray(game.tags) && game.tags.includes(targetTag);
        }
        return true;
    });

    gridEl.innerHTML = filtered.map(createGameCardHtml).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    let currentFilter = 'all';

    const refresh = () => {
        updateGardenStats();
        renderFilterButtons(currentFilter, (nextFilter) => {
            currentFilter = nextFilter;
            refresh();
        });
        renderGameCatalog(currentFilter);
    };

    refresh();
});
