# Solo Play DCG Garden

Tegral Lab が今後制作・公開していく **1人用デジタルカードゲーム（DCG）** をまとめて掲載するポータルページです。

## ファイル構成

- `index.html`: ポータルページ本体
- `style.css`: Solo Play DCG Garden 専用スタイル
- `games.js`: 掲載タイトルのデータ定義および一覧・タグ絞り込み描画スクリプト
- `icon.svg`: ページ用アイコン

## 新しいゲームの追加方法

1. `games/soloplaydcggarden/<gamefolder>/`（または `games/<gamefolder>/`）にゲームを配置します（フォルダ・ファイル名は小文字）。
2. `games/soloplaydcggarden/games.js` の `SOLO_DCG_TITLES` 配列にオブジェクトを追加します。

```js
{
    id: 'my-solo-dcg',
    title: 'My Solo DCG',
    subtitle: 'デッキ構築ローグライク',
    description: 'ゲームの説明文をここに記載します。',
    url: '/games/soloplaydcggarden/my-solo-dcg/',
    icon: '/games/soloplaydcggarden/my-solo-dcg/icon.svg',
    status: 'released', // 'released' | 'beta' | 'wip'
    playtime: '約10〜15分',
    tags: ['デッキ構築', 'ローグライク']
}
```

タイトルを1件以上追加すると、自動的に「準備中」表示が切り替わり、ゲームカード一覧とタグフィルターが表示されます。
