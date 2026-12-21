(function () {
  'use strict';

  const DICT = {
    ja: {
      meta: {
        title: 'Enough — 足るを知るノート | Tegral Lab',
        description: '自分にとっての十分を見つめ直す、哲学的な思考整理ノート。幸福を競わず、今あるもの・欲望・価値観・小さな楽しみを静かに整理できます。'
      },
      a11y: {
        skipToMain: 'メインコンテンツへ移動',
        primaryNav: 'ナビゲーション',
        mainMenu: 'メインメニュー',
        footerNav: 'フッターリンク',
        toggleLang: '英語に切り替え',
        toggleThemeDark: 'ダークモードに切り替え',
        toggleThemeLight: 'ライトモードに切り替え'
      },
      brand: {
        subtitle: '足るを知るノート',
        titleSuffix: '— 足るを知るノート',
        catchcopy: 'もっと求める前に、今あるものを見つめる。'
      },
      nav: {
        home: 'ホーム',
        have: '今あるもの',
        desires: '欲望の整理',
        enough: '自分にとっての十分',
        joys: '小さな楽しみ',
        notes: '自由なノート',
        settings: '設定',
        tegralTop: 'Tegral Lab',
        toolsList: 'ツール一覧',
        policy: '利用規約・プライバシーポリシー'
      },
      status: {
        ready: 'ブラウザ内に自動保存されます',
        saved: '保存しました（ブラウザ内）',
        savedAt: '保存済み（{time}）',
        dirty: '未保存の変更があります',
        error: '保存に失敗しました（未保存）'
      },
      common: {
        add: '記録を追加',
        saveEdit: '変更を保存',
        cancelEdit: '編集をやめる',
        cancel: 'キャンセル',
        edit: '編集',
        delete: '削除',
        all: 'すべて',
        none: '未選択',
        untitled: '（無題）',
        createdAt: '作成',
        updatedAt: '更新',
        countItems: '{n}件',
        countHistory: '履歴 {n}件',
        confirmDeleteTitle: '記録を削除しますか？',
        confirmDeleteMsg: 'この記録を削除します。削除した内容は元に戻せません。',
        confirmDeleteBtn: '削除する',
        emptyRequired: '内容を入力してください。'
      },
      home: {
        eyebrow: 'Quiet Reflection Notebook',
        intro: 'ここは、誰かと比べることも、点数をつけることもない静かなノートです。書きたいときにだけ、今ここにあるものや、自分なりの「十分」をゆっくり言葉にしてみてください。',
        sectionsAria: 'ノートのページ',
        cardHave: 'すでに手元にあるものや、満たされていると感じることを書き留めます。',
        cardDesires: '欲しいものや願いを否定せず、背景や輪郭を静かに見つめます。',
        cardEnough: '今の自分にとっての「十分」を言葉にし、変化の歩みも残せます。',
        cardJoys: 'お金をあまりかけずに味わえる、日々の小さな楽しみを集めます。',
        cardNotes: '日々の気づき、幸福や価値観についての考えを、形式にとらわれず書けます。',
        openSection: '開く',
        noEntriesYet: 'まだ記録はありません。気が向いたときにどうぞ。'
      },
      prompt: {
        title: '静かな問いかけ',
        subtitle: '気が向いたときだけ開いて、少し立ち止まるための問いです。',
        open: '問いを開く',
        close: '問いを閉じる',
        next: '別の問いを見る',
        writeNote: 'この問いでノートを書く'
      },
      have: {
        title: '今あるもの',
        lead: 'すでに持っているもの、いま支えてくれていること、ささやかに満たされていることを自由に書き留められます。',
        labelText: '今あるもの・満たされていること',
        placeholderText: '例：温かいお茶を飲める静かな朝',
        labelCategory: 'カテゴリー（任意）',
        labelMemo: 'ひとことメモ（任意）',
        placeholderMemo: '思い出したことや、心地よさを感じた理由など（空欄でも構いません）',
        filterAria: 'カテゴリーで絞り込む',
        empty: 'まだ記録がありません。身近にあるささやかなものから、気が向いたときに書いてみてください。',
        emptyFilter: 'このカテゴリーの記録はまだありません。',
        added: '「今あるもの」を追加しました。',
        updated: '記録を更新しました。',
        deleted: '記録を削除しました。',
        categories: {
          '': '選択しない',
          food: '食事',
          home: '住まい',
          relationships: '人間関係',
          hobbies: '趣味',
          free_time: '自由な時間',
          health: '健康',
          creation: '創作',
          safe_environment: '安心できる環境',
          other: 'その他'
        }
      },
      desires: {
        title: '欲望の整理',
        lead: '欲しいものや実現したいことを、良い・悪いと決めつけずにそのまま書き出して眺めてみます。',
        philosophyNote: '分類は思考を整理するための目安です。どの分類を選んでも、正しい欲望・間違った欲望として評価されることはありません。',
        labelTitle: '欲しいもの・実現したいこと',
        placeholderTitle: '例：静かに読書できる椅子、もう少し余裕のある週末',
        labelReason: '欲しい理由（任意）',
        placeholderReason: 'どうして惹かれたのか、思いつく範囲で',
        labelKind: '分類（任意）',
        labelMemo: '自由記述メモ（任意）',
        placeholderMemo: '手に入れたあとの暮らしの想像や、今の気持ちなど',
        filterAria: '分類で絞り込む',
        reasonPrefix: '理由：',
        empty: 'まだ記録がありません。気になっていることや欲しいものを、評価せずに書き出してみても構いません。',
        emptyFilter: 'この分類の記録はまだありません。',
        added: '「欲望の整理」を追加しました。',
        updated: '記録を更新しました。',
        deleted: '記録を削除しました。',
        kinds: {
          '': '分類しない',
          needed_for_living: '生きるために必要なもの',
          peace_of_mind: '心を穏やかにするもの',
          pure_enjoyment: '純粋に楽しみたいもの',
          from_comparison: '他人との比較から生まれたかもしれないもの',
          unsure: 'まだ分からないもの'
        }
      },
      enough: {
        title: '自分にとっての十分',
        lead: '答えやすい問いから、今の自分にとっての「十分」を言葉にしてみます。すべてを埋める必要はありません。',
        q1: 'どのような日を過ごせたら満足できますか？',
        q2: 'どんな時間を大切にしたいですか？',
        q3: '今あるもので楽しめることは何ですか？',
        q4: '何があれば心穏やかに過ごせますか？',
        q5: '今の自分にとって、十分とは何ですか？',
        placeholder: '思いつくままに、短くても構いません',
        saveSnapshot: '現在の回答を履歴として残す',
        autoSaveHint: '入力内容は自動で下書き保存されます。価値観が変わったときに履歴へ残しておくと、あとから振り返れます。',
        lastUpdated: '最終更新：{date}',
        notSavedYet: 'まだ記入されていません',
        draftSaved: '下書きを保存しました',
        draftDirty: '編集中…',
        snapshotSaved: '現在の「十分」を履歴として残しました。',
        snapshotEmpty: 'いずれかの質問に記入してから履歴へ保存してください。',
        historyTitle: 'これまでの「十分」の履歴',
        historyDesc: '幸福の定義は季節や時期によって変わってよいものです。過去の自分の言葉も静かに残しておけます。',
        historyEmpty: 'まだ履歴はありません。今の気持ちを言葉にできたら、「現在の回答を履歴として残す」でいつでも残せます。',
        loadToEditor: '編集欄に読み込む',
        loadedToEditor: '履歴の内容を編集欄に読み込みました。',
        historyDeleted: '履歴を削除しました。'
      },
      joys: {
        title: '小さな楽しみ',
        lead: 'お金を使わずに、あるいは少ない費用で味わえる小さな楽しみを並べておけます。',
        suggestTitle: '迷ったときの小さな提案',
        suggestSub: '登録したリストから1つを静かに取り出します。気分に合わなければやらなくて大丈夫です。',
        suggestBtn: '1つ提案してもらう',
        suggestGentle: '気が向いたら、少しだけ味わってみても。見送っても構いません。',
        suggestEmpty: 'リストに楽しみを1つ以上追加すると、ランダムに提案できます。',
        labelTitle: '小さな楽しみ',
        placeholderTitle: '例：夕方の風にあたりながら少し歩く',
        labelMemo: 'メモ（任意）',
        placeholderMemo: 'お気に入りの場所、聴きたい曲、所要時間など',
        empty: 'リストは空です。ささやかな楽しみを思いついたときに追加してみてください。',
        added: '小さな楽しみを追加しました。',
        updated: '小さな楽しみを更新しました。',
        deleted: '小さな楽しみを削除しました。'
      },
      notes: {
        title: '自由なノート',
        lead: '幸福、欲望、暮らし、ふとした気づきを、日付やタグとともに自由に書き残せます。',
        labelTitle: 'タイトル（任意）',
        placeholderTitle: '空欄のままでも保存できます',
        labelDate: '記録日',
        labelBody: '本文',
        placeholderBody: 'いま頭や心にあることを、まとまっていなくてもそのまま書いてみてください。',
        labelTags: 'タグ（任意・カンマやスペース区切り）',
        placeholderTags: '例：暮らし, 静かな時間, 気づき',
        saveBtn: 'ノートを保存',
        searchLabel: 'キーワード検索',
        searchPlaceholder: 'タイトル・本文・タグから探す',
        dateFilterLabel: '日付で絞り込む（任意）',
        tagFilterAria: 'タグで絞り込む',
        clearDateFilter: '日付解除',
        empty: 'まだノートはありません。思い浮かんだことを、長さを気にせず書いてみてください。',
        emptySearch: '条件に一致するノートは見つかりませんでした。',
        added: 'ノートを保存しました。',
        updated: 'ノートを更新しました。',
        deleted: 'ノートを削除しました。',
        recordDate: '日付'
      },
      settings: {
        title: '設定とこのツールについて',
        lead: '表示の切り替え、データの書き出し・読み込み、プライバシーについて確認できます。',
        displayHeading: '表示設定',
        languageLabel: '表示言語 / Language',
        languageDesc: '日本語と英語をいつでも切り替えられます。',
        themeLabel: '外観テーマ',
        themeDesc: '昼の書斎のようなライトモードと、落ち着いたダークモードを選べます。',
        themeLight: 'ライト',
        themeDark: 'ダーク',
        dataHeading: 'データ管理',
        storageNotice: 'すべての記録はお使いのブラウザ内（localStorage）にのみ保存され、外部サーバーへ送信されることはありません。ブラウザの閲覧データ削除やシークレットモードの利用、端末の変更などにより記録が失われる場合があります。大切な記録は定期的にJSONやMarkdownで書き出して保管してください。',
        schemaLabel: 'データ形式バージョン：v{v}',
        sizeLabel: '現在の保存サイズ：約 {kb} KB',
        exportJsonTitle: 'JSON形式で全データを書き出す',
        exportJsonDesc: 'すべての記録をバックアップ用JSONファイルとして保存します。',
        exportJsonBtn: 'JSONを書き出す',
        importJsonTitle: 'JSON形式のデータを読み込む',
        importJsonDesc: '書き出したバックアップを検証のうえ復元します（現在のデータを上書きする前に確認画面を表示します）。',
        importJsonBtn: 'JSONを読み込む',
        exportMdTitle: 'Markdown形式でノートを書き出す',
        exportMdDesc: '読み返しやすいプレーンテキスト（.md）として書き出します。',
        exportMdIncludeAll: '今あるもの・欲望の整理・自分にとっての十分・小さな楽しみも含める',
        exportMdBtn: 'Markdownを書き出す',
        deleteAllTitle: 'すべてのデータを削除する',
        deleteAllDesc: 'ブラウザに保存されているEnoughの記録をすべて消去します。削除前に確認画面が表示されます。',
        deleteAllBtn: '全データを削除',
        aboutHeading: 'Enoughについて',
        aboutDesc: 'Enough（足るを知るノート）は、エピクロスや老荘思想などの哲学を背景に、幸福を最大化したり誰かと競ったりするのではなく、自分にとって何が十分なのかを静かに考えるための思考整理ノートです。',
        medicalDisclaimer: '※ Enoughは医療、心理診断、治療を目的とするツールではなく、個人の思考整理を支援するためのノートツールです。',
        exportedJson: 'JSONファイルを書き出しました。',
        exportedMd: 'Markdownファイルを書き出しました。',
        importConfirmTitle: 'データを上書きして読み込みますか？',
        importConfirmMsg: '選択したJSONファイルの内容で、現在のブラウザ内の記録を置き換えます。必要であれば先に現在のデータを書き出してください。',
        importConfirmBtn: '上書きして読み込む',
        importSummary: '今あるもの：{have}件 / 欲望の整理：{desires}件 / 十分の履歴：{history}件 / 小さな楽しみ：{joys}件 / 自由なノート：{notes}件',
        importSuccess: 'データを読み込みました。',
        importErrorInvalid: 'ファイルを読み込めませんでした。Enoughの有効なJSON形式か確認してください。',
        deleteAllConfirmTitle: 'すべてのデータを削除しますか？',
        deleteAllConfirmMsg: 'ブラウザに保存されているEnoughの記録（今あるもの、欲望の整理、自分にとっての十分、小さな楽しみ、自由なノート）をすべて削除します。この操作は取り消せません。',
        deleteAllConfirmBtn: 'すべて削除する',
        deletedAll: 'すべてのデータを削除しました。'
      },
      related: {
        heading: '関連ツール・サイト',
        epicheckDesc: ' — エピクロスの欲望診断',
        stoicsortDesc: ' — ストア派の思考整理ツール',
        toolsDesc: ' — Tegral Labの無料Webツール一覧'
      },
      support: {
        message: 'このツールは無料で利用できます。気に入っていただけたら、開発活動を応援していただけると嬉しいです。',
        linkLabel: 'BOOTHで開発を応援する（任意）',
        footerLink: 'BOOTHで支援する'
      },
      errors: {
        quotaExceeded: 'ブラウザの保存容量が不足しているため、変更を保存できませんでした。不要な記録を整理するか、JSON形式で書き出してください。',
        saveFailed: 'ブラウザへのデータ保存に失敗しました。プライベートブラウジングやストレージ制限が有効になっている可能性があります。JSON書き出しで手元に控えを残せます。',
        corruptedData: '保存されていたデータの一部が破損していたため読み込めませんでした。必要であれば破損データを書き出したうえで初期化できます。',
        exportRawCorrupt: '破損データの控えを書き出す',
        resetCorrupt: 'データを初期化する'
      },
      defaultJoys: [
        '散歩をする',
        '好きな音楽を聴く',
        '読書をする',
        '温かい飲み物を楽しむ',
        'パズルを解く',
        '創作をする',
        '友人と話す',
        '空を眺める',
        'ゆっくり休む'
      ],
      prompts: [
        '今すでに満たされているものは何ですか？',
        'それは本当に自分が望んでいるものですか？',
        '最近、何気なく楽しいと感じた瞬間はありましたか？',
        '何かを達成しなくても楽しめる時間はありますか？',
        '自分の幸福について、誰かと比較せずに考えるとしたら？',
        '今日一日の中で、少しでもほっとした瞬間はいつでしたか？',
        'もし今の暮らしから何かを一つ手放しても大丈夫だとしたら、それは何ですか？',
        '誰にも見せなくても、続けたいと思えることはありますか？',
        'お金をかけずに心が落ち着く場所や時間はどこですか？',
        '「もっと必要だ」と感じるとき、本当は何が不安なのでしょうか？',
        'すでに持っているものの中で、最近あまり意識していなかったものはありますか？',
        '今の生活で「これだけは守りたい」と思える静かな習慣は何ですか？',
        '5年前の自分が今のあなたを見たら、何をうらやましいと思うでしょうか？',
        '何も買わずに過ごせる休日は、どんな風景になりますか？',
        '今の自分にとって、心地よい忙しさと、過剰な忙しさの境目はどこですか？',
        '「これで十分かもしれない」と小さく思える領域はどこにありますか？',
        '最近、誰かとの何気ない会話で温かさを感じたことはありましたか？',
        '手に入れた直後は嬉しかったのに、すぐに慣れてしまったものは何ですか？',
        '手に入らなくても、意外と困らないかもしれないものは何ですか？',
        '食事や睡眠など、日々の基本が整っているとき、心はどう変わりますか？',
        'もし今日を「良い一日だった」と思えるなら、どんな小さな出来事があれば足りますか？',
        '今の自分の欲求の中で、急いで叶えなくてもよいものはどれですか？',
        '誰かの期待をいったん横に置いたとき、静かに残る願いは何ですか？',
        '季節の移ろいや空の色など、気づくと少し嬉しくなるものはありますか？',
        '何かを増やす代わりに、余白を増やすとしたら何をしますか？',
        '今の自分にとって、安心感の土台になっているものは何ですか？',
        '「足りない」という感覚は、どこからやって来ているのでしょうか？',
        '自分のペースで呼吸できる時間は、一週間のうちにどれくらいありますか？',
        '結果や評価を抜きにして、純粋に味わいたいことは何ですか？',
        '1年後の自分が「あれでよかった」と思える今日の過ごし方はどんなものですか？',
        '今の身の回りにある道具や物の中で、長く付き合いたいものは何ですか？',
        '自分の価値観が以前と変わってきたと感じる部分はありますか？',
        '何かを「手に入れる喜び」と「手放す軽さ」、今の自分に合うのはどちらですか？',
        '誰かをうらやましいと感じたとき、その奥にある本当の願いは何でしょうか？',
        '今日、自分にひとつだけ優しい選択をするなら、何を選びますか？',
        '今この瞬間、すでに足りているものを三つ挙げるとしたら何ですか？'
      ]
    },

    en: {
      meta: {
        title: 'Enough — A Quiet Reflection Notebook | Tegral Lab',
        description: 'A calm philosophical reflection notebook for exploring what is truly enough for you. Reflect on what you already have, sort desires without judgment, and keep personal notes locally.'
      },
      a11y: {
        skipToMain: 'Skip to main content',
        primaryNav: 'Navigation',
        mainMenu: 'Main menu',
        footerNav: 'Footer links',
        toggleLang: 'Switch to Japanese',
        toggleThemeDark: 'Switch to dark mode',
        toggleThemeLight: 'Switch to light mode'
      },
      brand: {
        subtitle: 'A Quiet Notebook on Enough',
        titleSuffix: '— Quiet Reflection Notebook',
        catchcopy: 'Before asking for more, pause and look at what is already here.'
      },
      nav: {
        home: 'Home',
        have: 'What I Have',
        desires: 'Sorting Desires',
        enough: 'My Enough',
        joys: 'Small Joys',
        notes: 'Free Notes',
        settings: 'Settings',
        tegralTop: 'Tegral Lab',
        toolsList: 'All Tools',
        policy: 'Terms & Privacy Policy'
      },
      status: {
        ready: 'Auto-saved locally in your browser',
        saved: 'Saved locally in browser',
        savedAt: 'Saved ({time})',
        dirty: 'Unsaved changes',
        error: 'Save failed (unsaved)'
      },
      common: {
        add: 'Add entry',
        saveEdit: 'Save changes',
        cancelEdit: 'Cancel edit',
        cancel: 'Cancel',
        edit: 'Edit',
        delete: 'Delete',
        all: 'All',
        none: 'None',
        untitled: '(Untitled)',
        createdAt: 'Created',
        updatedAt: 'Updated',
        countItems: '{n} items',
        countHistory: '{n} saved',
        confirmDeleteTitle: 'Delete this entry?',
        confirmDeleteMsg: 'This entry will be permanently removed from your browser.',
        confirmDeleteBtn: 'Delete',
        emptyRequired: 'Please enter some text before saving.'
      },
      home: {
        eyebrow: 'Quiet Reflection Notebook',
        intro: 'A calm notebook with no scores, no comparisons, and no obligations. Return whenever you feel like pausing to notice what is already here and what feels like enough for you.',
        sectionsAria: 'Notebook sections',
        cardHave: 'Notice and record what you already have or what quietly sustains you.',
        cardDesires: 'Look gently at what you want without judging desires as right or wrong.',
        cardEnough: 'Put your own sense of "enough" into words and keep a history as values evolve.',
        cardJoys: 'Collect simple, low-cost or free joys you can return to anytime.',
        cardNotes: 'Write freely about happiness, desires, and daily reflections with dates and tags.',
        openSection: 'Open',
        noEntriesYet: 'Nothing recorded yet. Write whenever you feel like it.'
      },
      prompt: {
        title: 'Quiet Prompts',
        subtitle: 'Open only when you wish, as a gentle invitation to pause and reflect.',
        open: 'Open a prompt',
        close: 'Close prompt',
        next: 'See another prompt',
        writeNote: 'Write a note about this'
      },
      have: {
        title: 'What I Have',
        lead: 'Freely note what you already possess, what supports your days, or moments that already feel complete.',
        labelText: 'What I already have or feel fulfilled by',
        placeholderText: 'e.g., A quiet morning with a warm cup of tea',
        labelCategory: 'Category (optional)',
        labelMemo: 'Brief note (optional)',
        placeholderMemo: 'Any small detail or feeling you want to remember (optional)',
        filterAria: 'Filter by category',
        empty: 'No entries yet. Whenever you notice something small and steady, feel free to write it down.',
        emptyFilter: 'No entries in this category yet.',
        added: 'Added to What I Have.',
        updated: 'Entry updated.',
        deleted: 'Entry deleted.',
        categories: {
          '': 'No category',
          food: 'Meals & Food',
          home: 'Home & Shelter',
          relationships: 'Relationships',
          hobbies: 'Hobbies',
          free_time: 'Free Time',
          health: 'Health',
          creation: 'Creation',
          safe_environment: 'Safe Environment',
          other: 'Other'
        }
      },
      desires: {
        title: 'Sorting Desires',
        lead: 'Write down what you want or hope to realize and look at it calmly, without labeling it good or bad.',
        philosophyNote: 'Categories are only gentle lenses for reflection—never judgments of "right" or "wrong" desires.',
        labelTitle: 'What I want or hope to realize',
        placeholderTitle: 'e.g., A quiet chair for reading, a slower weekend',
        labelReason: 'Why I want it (optional)',
        placeholderReason: 'Whatever comes to mind about why it appeals to you',
        labelKind: 'Lens / Category (optional)',
        labelMemo: 'Free reflection memo (optional)',
        placeholderMemo: 'How you imagine life with it, or how you feel right now',
        filterAria: 'Filter by lens',
        reasonPrefix: 'Reason: ',
        empty: 'No entries yet. You can jot down any wish or curiosity here without pressure.',
        emptyFilter: 'No entries in this category yet.',
        added: 'Added to Sorting Desires.',
        updated: 'Entry updated.',
        deleted: 'Entry deleted.',
        kinds: {
          '': 'Unclassified',
          needed_for_living: 'Needed for living',
          peace_of_mind: 'Brings peace of mind',
          pure_enjoyment: 'Pure enjoyment',
          from_comparison: 'Perhaps born from comparison',
          unsure: 'Not sure yet'
        }
      },
      enough: {
        title: 'My Enough',
        lead: 'Put your own idea of "enough" into words using whichever questions resonate. You do not need to answer every question.',
        q1: 'What kind of day would feel satisfying to you?',
        q2: 'What kind of time do you most want to cherish?',
        q3: 'What can you enjoy with what you already have?',
        q4: 'What helps you spend your days with peace of mind?',
        q5: 'Right now, what does "enough" mean to you?',
        placeholder: 'Write as briefly or freely as you like',
        saveSnapshot: 'Save current answers to history',
        autoSaveHint: 'Your draft is auto-saved. Save a snapshot to history whenever you want to preserve how your values look today.',
        lastUpdated: 'Last updated: {date}',
        notSavedYet: 'Not written yet',
        draftSaved: 'Draft saved',
        draftDirty: 'Editing...',
        snapshotSaved: 'Saved a snapshot of your current "Enough" to history.',
        snapshotEmpty: 'Please write in at least one field before saving a snapshot.',
        historyTitle: 'History of Your "Enough"',
        historyDesc: 'Your definition of happiness is allowed to change over time. Keep past reflections to look back gently.',
        historyEmpty: 'No snapshots yet. Whenever you want to record where you are today, save your answers to history.',
        loadToEditor: 'Load into editor',
        loadedToEditor: 'Loaded snapshot into the editor.',
        historyDeleted: 'History entry deleted.'
      },
      joys: {
        title: 'Small Joys',
        lead: 'Keep a personal list of simple things you can enjoy for free or very little cost.',
        suggestTitle: 'A quiet suggestion',
        suggestSub: 'Pick one random item from your list when you are unsure what to do. There is no obligation to do it.',
        suggestBtn: 'Suggest one joy',
        suggestGentle: 'Enjoy it if the mood fits—or simply let it pass.',
        suggestEmpty: 'Add at least one small joy to receive a random suggestion.',
        labelTitle: 'Small joy',
        placeholderTitle: 'e.g., Walk slowly in the evening breeze',
        labelMemo: 'Note (optional)',
        placeholderMemo: 'Favorite spot, music, or mood',
        empty: 'Your list is empty. Add any small, gentle enjoyment whenever it comes to mind.',
        added: 'Added to Small Joys.',
        updated: 'Small joy updated.',
        deleted: 'Small joy deleted.'
      },
      notes: {
        title: 'Free Notes',
        lead: 'Write freely about happiness, desires, life, and quiet observations with optional dates and tags.',
        labelTitle: 'Title (optional)',
        placeholderTitle: 'You can leave this blank',
        labelDate: 'Entry date',
        labelBody: 'Note',
        placeholderBody: 'Write whatever is on your mind, even if it is unfinished.',
        labelTags: 'Tags (optional, separated by commas or spaces)',
        placeholderTags: 'e.g., daily life, stillness, reflection',
        saveBtn: 'Save note',
        searchLabel: 'Keyword search',
        searchPlaceholder: 'Search titles, text, and tags',
        dateFilterLabel: 'Filter by date (optional)',
        tagFilterAria: 'Filter by tag',
        clearDateFilter: 'Clear date',
        empty: 'No notes yet. Write freely whenever a thought is worth keeping.',
        emptySearch: 'No notes matched your filter.',
        added: 'Note saved.',
        updated: 'Note updated.',
        deleted: 'Note deleted.',
        recordDate: 'Date'
      },
      settings: {
        title: 'Settings & About',
        lead: 'Adjust appearance, export or import your local data, and review privacy information.',
        displayHeading: 'Display',
        languageLabel: 'Language / 表示言語',
        languageDesc: 'Switch freely between Japanese and English at any time.',
        themeLabel: 'Appearance',
        themeDesc: 'Choose between a warm daytime ivory theme and a calm dark study theme.',
        themeLight: 'Light',
        themeDark: 'Dark',
        dataHeading: 'Data Management',
        storageNotice: 'All of your entries are stored solely inside your browser (localStorage) and are never sent to external servers. Clearing browser data, using private browsing, or changing devices may erase saved entries. Please export a JSON or Markdown backup periodically.',
        schemaLabel: 'Data schema version: v{v}',
        sizeLabel: 'Estimated local size: ~{kb} KB',
        exportJsonTitle: 'Export all data as JSON',
        exportJsonDesc: 'Download a full backup file of all your Enough entries.',
        exportJsonBtn: 'Export JSON',
        importJsonTitle: 'Import data from JSON',
        importJsonDesc: 'Validate and restore a previously exported backup. A confirmation dialog is shown before overwriting.',
        importJsonBtn: 'Import JSON',
        exportMdTitle: 'Export notes as Markdown',
        exportMdDesc: 'Save a clean, readable plain-text (.md) archive.',
        exportMdIncludeAll: 'Also include What I Have, Sorting Desires, My Enough, and Small Joys',
        exportMdBtn: 'Export Markdown',
        deleteAllTitle: 'Delete all data',
        deleteAllDesc: 'Erase all Enough entries saved in this browser. A confirmation dialog will appear first.',
        deleteAllBtn: 'Delete all data',
        aboutHeading: 'About Enough',
        aboutDesc: 'Inspired by Epicurean and Daoist reflections, Enough is a quiet thinking notebook designed not to maximize or score happiness, but to help you explore what feels truly sufficient for yourself.',
        medicalDisclaimer: 'Note: Enough is a personal reflection and thought-organization notebook. It is not intended for medical use, psychological diagnosis, or treatment.',
        exportedJson: 'JSON backup exported.',
        exportedMd: 'Markdown archive exported.',
        importConfirmTitle: 'Overwrite current data with this backup?',
        importConfirmMsg: 'Importing this JSON file will replace all current entries stored in your browser. Export your current data first if you wish to keep a copy.',
        importConfirmBtn: 'Overwrite and import',
        importSummary: 'What I Have: {have} / Desires: {desires} / Enough history: {history} / Small Joys: {joys} / Free Notes: {notes}',
        importSuccess: 'Backup imported successfully.',
        importErrorInvalid: 'Could not import this file. Please check that it is a valid Enough JSON backup.',
        deleteAllConfirmTitle: 'Delete all saved data?',
        deleteAllConfirmMsg: 'This will permanently erase all Enough entries stored in your browser (What I Have, Sorting Desires, My Enough, Small Joys, and Free Notes). This action cannot be undone.',
        deleteAllConfirmBtn: 'Delete everything',
        deletedAll: 'All browser data has been deleted.'
      },
      related: {
        heading: 'Related Tools & Site',
        epicheckDesc: ' — Epicurean Desire Check',
        stoicsortDesc: ' — Stoic Dichotomy of Control Tool',
        toolsDesc: ' — Free Web Tools on Tegral Lab'
      },
      support: {
        message: 'This tool is completely free to use. If you find it helpful, optional support for development is warmly appreciated.',
        linkLabel: 'Support on BOOTH (optional)',
        footerLink: 'Support on BOOTH'
      },
      errors: {
        quotaExceeded: 'Browser storage quota was exceeded, so changes could not be saved. Try exporting a JSON backup and freeing space.',
        saveFailed: 'Could not save data to browser storage. Private browsing or storage restrictions may be active. You can still export a JSON copy.',
        corruptedData: 'Saved browser data appeared corrupted and could not be loaded. You can export the raw copy or reset storage.',
        exportRawCorrupt: 'Export raw copy',
        resetCorrupt: 'Reset storage'
      },
      defaultJoys: [
        'Take a walk',
        'Listen to favorite music',
        'Read a book',
        'Enjoy a warm drink',
        'Solve a puzzle',
        'Create something',
        'Talk with a friend',
        'Look up at the sky',
        'Rest slowly'
      ],
      prompts: [
        'What in your life already feels quietly sufficient?',
        'Is this something you truly want for yourself?',
        'Was there a small, unforced moment of enjoyment recently?',
        'What time can you enjoy without needing to achieve anything?',
        'How would you think about your own happiness without comparing it to anyone else?',
        'When was the last moment today that you felt a little bit at ease?',
        'If you could gently let go of one thing in your life and still be fine, what would it be?',
        'What is something you would still enjoy doing even if no one ever saw it?',
        'Where or when does your mind settle down without spending money?',
        'When you feel "I need more," what quiet worry might sit underneath?',
        'Among the things you already have, what have you barely noticed lately?',
        'What quiet daily habit would you most like to protect?',
        'If your self from five years ago met you today, what might they appreciate about your life?',
        'What could a restful day look like without buying anything?',
        'Where is the line between a pleasant rhythm and overwhelming busyness for you?',
        'In which part of your life can you softly say, "This might already be enough"?',
        'Have you felt warmth in a casual conversation with someone recently?',
        'What once felt exciting to obtain, yet quickly faded into the background?',
        'What might you not actually miss much even if you never got it?',
        'How does your mind feel when simple basics like food and rest are steady?',
        'If today could feel like a good day, what small moment would be enough?',
        'Among your current wishes, which ones do not need to be hurried?',
        'When you set aside others’ expectations for a moment, what wish quietly remains?',
        'What small changes in the sky, air, or seasons quietly brighten your mood?',
        'Instead of adding something new, how could you create a little more breathing room?',
        'What forms the quiet foundation of your sense of safety right now?',
        'Where does the feeling of "not enough" usually enter your day?',
        'How much time in a week can you breathe at your own pace?',
        'What would you like to savor purely for itself, apart from outcomes or praise?',
        'How could you spend today so your future self a year from now feels gentle gratitude?',
        'Which everyday object around you do you hope to keep using for a long time?',
        'In what ways have your values quietly shifted compared to the past?',
        'Between the joy of gaining and the lightness of releasing, which fits you today?',
        'When you feel envy toward someone, what deeper need might it be pointing toward?',
        'If you make just one kind choice for yourself today, what would it be?',
        'Right at this moment, what three things are already enough?'
      ]
    }
  };

  let currentLang = 'ja';

  function getByPath(obj, path) {
    return path.split('.').reduce(function (acc, key) {
      return acc && Object.prototype.hasOwnProperty.call(acc, key) ? acc[key] : undefined;
    }, obj);
  }

  function t(key, vars) {
    let val = getByPath(DICT[currentLang], key);
    if (val === undefined) {
      val = getByPath(DICT.ja, key);
    }
    if (typeof val !== 'string') {
      return key;
    }
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        val = val.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return val;
  }

  function getList(key) {
    const val = getByPath(DICT[currentLang], key);
    if (Array.isArray(val)) return val.slice();
    const fallback = getByPath(DICT.ja, key);
    return Array.isArray(fallback) ? fallback.slice() : [];
  }

  function getMap(key) {
    const val = getByPath(DICT[currentLang], key);
    if (val && typeof val === 'object') return val;
    return getByPath(DICT.ja, key) || {};
  }

  function setLang(lang) {
    currentLang = lang === 'en' ? 'en' : 'ja';
    document.documentElement.lang = currentLang;
    document.title = t('meta.title');
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', t('meta.description'));
    }
    applyTranslations();
    return currentLang;
  }

  function getLang() {
    return currentLang;
  }

  function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-placeholder');
      el.setAttribute('placeholder', t(key));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      const key = el.getAttribute('data-i18n-aria');
      el.setAttribute('aria-label', t(key));
    });
  }

  window.EnoughI18n = {
    t: t,
    getList: getList,
    getMap: getMap,
    setLang: setLang,
    getLang: getLang,
    applyTranslations: applyTranslations
  };
})();
