/**
 * Tegral Lab 共同開発・販売パートナー募集ページ（日英バイリンガル）データ定義
 * Product Development & Sales Partnerships (JA / EN)
 */
(function (global) {
    'use strict';

    const PARTNERSHIP_DATA = {
        contactEmail: 'tegral@tegralconnect.com',
        gumroadAffiliateUrl: 'https://quietformstudio.gumroad.com/affiliates',
        policyUrl: '/pages/policy-and-guideline.html',
        fieldLimits: {
            name: 100,
            email: 254,
            company: 120,
            url: 300,
            genre: 150,
            audience: 300,
            idea: 1500,
            notes: 1000
        },
        ja: {
            htmlLang: 'ja',
            seo: {
                title: '共同開発・販売パートナー募集 | デジタル商品共同開発・レベニューシェア・アフィリエイト - Tegral Lab',
                description: 'Tegral Labの共同開発・販売パートナー募集ページ。顧客ニーズや市場の需要を持つブロガー・YouTuber・事業者の方と協力し、AIツールや業務効率化ツールなどのデジタル商品をレベニューシェアで共同開発・販売します。Gumroad（Quietform Studio）のアフィリエイト参加も案内しています。',
                keywords: '共同開発パートナー募集, デジタル商品共同開発, 販売パートナー募集, レベニューシェア, アフィリエイトパートナー募集, AIツール共同開発, 業務効率化ツール開発, Tegral Lab, Quietform Studio',
                ogTitle: '共同開発・販売パートナー募集 | Tegral Lab',
                ogDescription: 'あなたの知識と販売力を、デジタル商品に。Tegral Labは顧客の需要を理解するパートナーと実用的なデジタルツールを共同開発・販売します。',
                ogLocale: 'ja_JP'
            },
            nav: {
                about: 'このサイトについて',
                service: 'Webツール制作',
                ecSupport: 'EC運営サポート',
                partnership: 'パートナー募集',
                mtg: 'MTG特集',
                tools: 'ツール一覧',
                games: 'ゲーム一覧',
                policy: 'ポリシー&ガイドライン',
                contact: 'お問い合わせ',
                menuOpen: 'メニューを開く',
                menuClose: 'メニューを閉じる',
                footerSupport: 'BOOTHで支援する',
                footerPartner: 'パートナー募集',
                footerMtg: 'MTG特集へ',
                footerTools: 'ツール一覧へ戻る'
            },
            breadcrumb: {
                home: 'ホーム',
                current: '共同開発・販売パートナー募集'
            },
            langLabel: '言語切り替え',
            hero: {
                badge: 'PRODUCT DEVELOPMENT & SALES PARTNERSHIPS',
                title: 'あなたの知識と販売力を、デジタル商品に。',
                desc: 'Tegral Labは、顧客の悩みや市場の需要を理解しているパートナーと協力し、実用的なデジタルツールを企画・開発・販売します。',
                sub: 'あなたが需要を見つけ、私たちが形にする。\nお互いの強みを活かした、持続可能なパートナーシップを目指します。',
                pills: [
                    '共同開発：レベニューシェア基本',
                    'Gumroadアフィリエイト参加可',
                    'オンライン完結・日英対応'
                ],
                primaryCta: 'パートナーシップを相談する',
                secondaryCta: 'Gumroadアフィリエイトを見る',
                tertiaryCta: 'パートナーシップの種類を見る'
            },
            partners: {
                eyebrow: 'WHO WE PARTNER WITH',
                title: '募集するパートナー',
                lead: '発信活動や事業を通じて、特定の顧客層や現場の課題を深く理解している方との協業を歓迎しています。',
                items: [
                    'ブロガー',
                    'YouTuber',
                    'ニュースレター運営者',
                    'SNSやオンラインコミュニティの運営者',
                    'アフィリエイター',
                    'コンサルタント',
                    'デジタル商品の販売経験者',
                    'EC、ネットショップ運営者',
                    '特定の業界や顧客層に詳しい方',
                    '顧客の課題を把握している事業者'
                ],
                calloutTitle: '規模やフォロワー数よりも「顧客ニーズの理解」を重視します',
                calloutBody: 'フォロワー数や事業規模の大きさだけで判断することはありません。小規模なメディアやニッチな専門領域であっても、「誰が何に困っているか」「どのようなツールがあれば本当に役立つか」を具体的に理解している方との協業を大切にしています。'
            },
            types: {
                eyebrow: 'PARTNERSHIP MODELS',
                title: 'パートナーシップの種類',
                lead: '目的や関わり方に応じて、3つの協業スタイルをご用意しています。新商品の共同開発だけでなく、既存商品の紹介・販売からの参加も可能です。',
                cards: [
                    {
                        id: 'co-development',
                        badge: 'PARTNERSHIP 01',
                        title: '共同商品開発パートナー',
                        subtitle: 'Product Development Partner',
                        desc: 'パートナーから顧客の悩み、市場の需要、商品アイデアなどを提供していただき、それをもとにTegral Labが商品を開発します。商品企画から販売まで協力し、合意した条件に基づいて売上を分配します。',
                        points: [
                            '需要や課題をもとに実用的なデジタルツールを共同企画',
                            '開発・UI設計・動作検証はTegral Labが担当',
                            '開発開始前に役割と収益分配条件を個別に合意'
                        ],
                        ctaLabel: '共同商品開発について相談する',
                        actionType: 'select-form',
                        formValue: 'co-development',
                        styleClass: ''
                    },
                    {
                        id: 'affiliate',
                        badge: 'PARTNERSHIP 02',
                        title: '販売・アフィリエイトパートナー',
                        subtitle: 'Sales & Affiliate Partner',
                        desc: 'Tegral Labが開発した既存のデジタル商品を紹介・販売していただき、販売実績に応じた報酬を受け取る方式です。新商品の共同開発を希望しない方も、既存商品の紹介のみでご参加いただけます。',
                        points: [
                            '新商品の共同開発を行わずに参加可能',
                            'Gumroad（Quietform Studio）対象商品は専用ページから申請',
                            'Gumroad以外の販売連携についてもメールでご相談可能'
                        ],
                        ctaLabel: 'Gumroadアフィリエイト案内へ',
                        actionType: 'scroll-gumroad',
                        formValue: 'affiliate',
                        styleClass: 'is-affiliate'
                    },
                    {
                        id: 'long-term',
                        badge: 'PARTNERSHIP 03',
                        title: '継続的な事業パートナー',
                        subtitle: 'Long-Term Business Partner',
                        desc: '複数のデジタル商品の企画・開発・販売について、継続的に協力する方式です。お互いの得意分野を活かし、長期的に商品ラインナップを充実させていくことを目指します。',
                        points: [
                            '単発にとどまらず複数のツール・商品を継続展開',
                            '顧客フィードバックをもとに改善と新企画を循環',
                            '案件ごとの合意を積み重ねる持続可能な提携'
                        ],
                        ctaLabel: '継続的な事業提携を相談する',
                        actionType: 'select-form',
                        formValue: 'long-term',
                        styleClass: 'is-longterm'
                    }
                ],
                compareTitle: '「共同商品開発」と「販売・アフィリエイト」の違い',
                compareLead: '申し込み窓口や進め方が異なります。ご希望に合う方をお選びください。',
                compareHeaders: ['項目', '共同商品開発 / 継続提携', '販売・アフィリエイト（Gumroad）'],
                compareRows: [
                    ['対象となる商品', 'パートナーの知見・需要をもとに新規開発するツール', 'Tegral Lab（Quietform Studio）が販売中の対象デジタル商品'],
                    ['パートナーの主な関わり方', '課題・アイデア提供、試作品フィードバック、集客・販売促進', '既存商品の紹介・宣伝（新商品の企画や開発への関与は不要）'],
                    ['収益・報酬の考え方', '開発開始前に合意した条件でのレベニューシェア（成果報酬）', 'Gumroadアフィリエイトの仕組みに基づく販売実績に応じた報酬'],
                    ['申し込み方法', '本ページ下部のお問い合わせフォーム（メール）から相談', 'Gumroadの専用アフィリエイトページから申請（別窓口）']
                ]
            },
            roles: {
                eyebrow: 'ROLES & RESPONSIBILITIES',
                title: '役割分担',
                lead: '開発と顧客理解・販売の専門性を持ち寄ることで、お互いが強みに集中できる体制を目指します。',
                tegralBadge: 'TEGRAL LAB',
                tegralTitle: 'Tegral Labの主な役割',
                tegralItems: [
                    '商品企画の技術的な検討',
                    'AIを活用したソフトウェア開発',
                    'Webツールの開発',
                    'ローカルツールの開発',
                    'UI・UXの設計',
                    '動作検証',
                    'マニュアル制作',
                    '日本語版・英語版の制作',
                    '合意した範囲での機能改善',
                    '合意した範囲での技術サポート'
                ],
                partnerBadge: 'PARTNER',
                partnerTitle: 'パートナーの主な役割',
                partnerItems: [
                    '顧客ニーズの調査',
                    '商品アイデアの提案',
                    'ターゲット顧客の把握',
                    '開発中の商品へのフィードバック',
                    '集客、宣伝、販売促進',
                    '購入者からのフィードバック収集'
                ],
                note: '※上記の役割分担は基本例です。実際の担当範囲や進行方法は、案件の性質や双方の状況に合わせて個別に柔軟にご相談いただけます。'
            },
            products: {
                eyebrow: 'WHAT WE CAN BUILD',
                title: '開発可能な商品例',
                lead: 'AIを活用したWebツール、ローカル環境で動作するソフトウェア、日々の実務を支える小規模業務支援ツールまで幅広く対応可能です。',
                items: [
                    '業務効率化ツール',
                    'CSV加工・変換ツール',
                    'データ整理ツール',
                    '文章作成支援ツール',
                    'EC運営支援ツール',
                    'ブロガー向けツール',
                    'PDF生成ツール',
                    '計算ツール、シミュレーター',
                    'ブラウザ上で動作するWebアプリ',
                    'ローカル環境で動作するソフトウェア',
                    '特定業種に特化した小規模な業務支援ツール'
                ],
                note1: '※上記は一例です。リストに当てはまらない分野でも、具体的な顧客課題にもとづくパートナーからの商品提案を歓迎します。',
                note2: '※開発の可否は、技術的な実現可能性、安全性、関連法令、および各外部サービスの利用規約などを確認・考慮したうえで判断します。',
                toolsLinkLead: 'Tegral Labがこれまでに公開している無料Webツールの雰囲気や動作感は、',
                toolsLinkText: '無料公開ツール一覧',
                toolsLinkTail: 'からご覧いただけます。'
            },
            revenue: {
                eyebrow: 'REVENUE MODEL',
                title: '収益モデル',
                lead: '共同開発では、双方の貢献と成果に応じて利益を分かち合うレベニューシェア方式を基本としています。',
                points: [
                    '共同開発における初期開発費は原則不要',
                    '売上に応じた成果報酬型',
                    '報酬分配率は双方の役割や負担に応じて個別に協議',
                    '販売プラットフォームの手数料などを考慮する',
                    '販売数や収益を保証するものではない',
                    '商品開発の開始前に条件を合意する',
                    '継続的な収益分配にも対応可能',
                    '案件によっては別の契約形態も相談可能'
                ],
                disclaimerTitle: '共同開発の審査・合意に関する大切なご案内',
                disclaimerBody1: '「初期開発費が原則不要」という記載は、すべての開発依頼を無償で受け付けるという意味ではありません。市場性、開発工数、販売計画、技術的な実現性などを確認し、双方が合意した共同開発案件を対象とします。',
                disclaimerBody2Prefix: '共同開発ではなく、自社専用ツールの受託制作（買い切り・ソースコード納品）をご希望の場合は、',
                disclaimerBody2Link: 'Webツール制作サービスページ',
                disclaimerBody2Suffix: 'をご覧ください。'
            },
            gumroad: {
                eyebrow: 'GUMROAD AFFILIATE PROGRAM',
                badge: 'EXISTING PRODUCTS / AFFILIATE',
                title: 'Gumroadでのアフィリエイト参加',
                body1: 'Tegral Labは、Gumroad上では「Quietform Studio」という名義でデジタル商品を販売しています。',
                body2: 'Gumroadで販売している対象商品のアフィリエイトパートナーをご希望の方は、以下の専用ページから参加申請が可能です。',
                brandLabel1: '開発・運営ブランド名',
                brandVal1: 'Tegral Lab',
                brandLabel2: 'Gumroad上の販売名義',
                brandVal2: 'Quietform Studio',
                ctaLabel: 'Gumroadアフィリエイトに参加する',
                notes: [
                    'Gumroadアフィリエイトへの参加申請と、本ページのフォームからの「共同商品開発パートナー」への申し込みは別の手続きです。',
                    '新商品の共同開発を行わず、既存商品の紹介・販売のみを希望される方もGumroadアフィリエイトからご参加いただけます。',
                    '対象商品、承認の可否、報酬条件、支払いルールなどの最新条件はGumroadの専用ページおよびGumroadの規約に従います（申請による自動承認や特定の報酬率・収益を保証するものではありません）。'
                ]
            },
            flow: {
                eyebrow: 'HOW IT WORKS',
                title: 'パートナーシップ開始までの流れ',
                lead: 'お問い合わせから試作品の確認、公開・売上分配まで、合意を積み重ねながら段階的に進めます。',
                steps: [
                    { step: '01', title: 'お問い合わせ', desc: '本ページのフォームまたはメールから、ご活動内容やご関心のある提携形態をお知らせください。' },
                    { step: '02', title: '商品アイデア・顧客ニーズの共有', desc: 'ターゲット顧客の悩み、想定される用途、解決したい課題などをメールで共有いただきます。' },
                    { step: '03', title: '技術的な実現可能性と市場性の確認', desc: '実現方法、開発工数、安全性・規約面、市場性・販売計画の観点から実施可否を確認します。' },
                    { step: '04', title: '役割分担・収益分配・販売方法の合意', desc: '開発開始前に、双方の役割、分配条件、権利関係、販売方法、サポート範囲を明確に合意します。' },
                    { step: '05', title: '試作品の開発', desc: '合意した企画・要件をもとに、Tegral Labが実用的な試作品（プロトタイプ）を開発します。' },
                    { step: '06', title: '動作検証・フィードバック', desc: '実際の利用シーンを想定して動作検証を行い、パートナーからのフィードバックを反映して仕上げます。' },
                    { step: '07', title: '商品の公開・販売', desc: 'マニュアルや日英表記（必要に応じて）を整え、合意した販売チャネルにて公開・販売を開始します。' },
                    { step: '08', title: '売上の分配・必要に応じた改善', desc: '合意条件に基づいて売上を分配し、購入者からの声をもとに必要に応じて機能改善を検討します。' }
                ]
            },
            communication: {
                eyebrow: 'COMMUNICATION POLICY',
                title: 'コミュニケーション方針',
                lead: 'パートナーとのやり取りは、原則としてメールなどの非同期コミュニケーションを中心に行います。時差や本業のスケジュールに左右されず、落ち着いて判断できる進行を大切にしています。',
                items: [
                    { title: 'オンラインで完結するパートナーシップ', desc: '初回のご相談から企画検討、試作品の確認、公開・運用まで、すべてオンラインで完結します。居住地域を問わず協業可能です。' },
                    { title: '日本語、英語に対応', desc: '日本語・英語のいずれでもやり取りいただけます。海外向けのデジタル商品企画や英語版の制作についてもご相談ください。' },
                    { title: 'お互いの時間と作業負担を尊重する', desc: 'メール等のテキスト連絡を基本とし、無理な会議設定を避けて各自の集中時間や生活リズムを尊重します。' },
                    { title: '十分な相談と合意を重視する', desc: '曖昧なまま開発に着手せず、条件や範囲をテキストで確認・合意しながら進めます。' },
                    { title: '無理な営業や販売ノルマを求めない', desc: '強引な煽り訴求や一方的な販売ノルマは設けません。読者・顧客からの信頼を損なわない誠実な紹介を重視します。' },
                    { title: '誠実で持続可能な関係を目指す', desc: '短期的な利益ではなく、購入者にもパートナーにも価値が残る長期的な協業関係を目指します。' }
                ],
                note: '※非同期コミュニケーションを基本としているため、即時返信や24時間対応は行っておりません。いただいたご連絡は内容を確認のうえ、順次丁寧にお返事いたします。'
            },
            faq: {
                eyebrow: 'FAQ',
                title: 'よくある質問',
                lead: '権利関係、収益分配、サポート範囲、契約終了後の取り扱いなどの詳細条件は、開発開始前に個別に協議・合意します。',
                items: [
                    {
                        q: '開発費用は必要ですか？',
                        a: '双方が合意した共同商品開発（レベニューシェア）案件では、原則として初期開発費は不要です。ただし、すべての開発依頼を無償で受け付けるものではなく、市場性・開発工数・販売計画などを確認のうえ実施可否を判断します。買い切りでの受託開発をご希望の場合はWebツール制作サービスにて承ります。'
                    },
                    {
                        q: '報酬分配率はどのように決まりますか？',
                        a: '一律の固定比率は設けていません。企画の具体性、開発・保守の負担、集客・販売促進の役割、販売プラットフォームの手数料などを踏まえ、開発開始前に双方で協議して個別に合意します。'
                    },
                    {
                        q: '商品アイデアだけでも相談できますか？',
                        a: 'はい、ご相談いただけます。ただし、アイデア単体だけでなく「どのような顧客が何に困っているか」「どのように届けるか」といった需要や販売イメージも併せて共有いただくと、実現可能性を判断しやすくなります。'
                    },
                    {
                        q: 'フォロワーが少なくても応募できますか？',
                        a: 'はい、ご応募いただけます。フォロワー数や事業規模だけを重視するのではなく、特定の顧客層や現場の課題をどれだけ深く理解しているか、誠実に届けられるかを重視しています。'
                    },
                    {
                        q: '既存商品のアフィリエイトだけでも参加できますか？',
                        a: 'はい、可能です。新商品の共同開発を希望されない方も、Gumroad（Quietform Studio名義）で販売している対象商品のアフィリエイトパートナーとしてご参加いただけます。本ページの「Gumroadアフィリエイトに参加する」ボタンより専用ページへお進みください。'
                    },
                    {
                        q: 'Gumroad以外の販売方法も相談できますか？',
                        a: 'はい、ご相談いただけます。対象顧客や商品の特性に応じて、Gumroad以外のプラットフォームや販売方法についても、開発開始前の協議で検討可能です。'
                    },
                    {
                        q: '海外からでも応募できますか？',
                        a: 'はい、オンライン完結かつ日本語・英語でのやり取りに対応しているため、海外からのご応募も歓迎しています。報酬の受け渡し方法や決済プラットフォームの対応状況は、個別の協議時に確認します。'
                    },
                    {
                        q: '商品の著作権や知的財産権はどうなりますか？',
                        a: 'ソースコード、デザイン、マニュアル、名称などの著作権や知的財産権の帰属・利用範囲は、案件の役割分担に応じて異なります。開発開始前に必ず双方で協議し、合意したうえで進めます。'
                    },
                    {
                        q: '購入者へのサポートは誰が担当しますか？',
                        a: '不具合の確認など技術的なサポートは合意した範囲でTegral Labが担当し、購入者からの声の収集や一次窓口をパートナーが担うなど、商品特性に応じて事前に役割を整理します。具体的なサポート範囲や対応条件は開発開始前に個別に合意します。'
                    },
                    {
                        q: 'パートナーシップを終了することはできますか？',
                        a: 'はい、協議のうえ終了できるよう取り決めます。終了手続き、販売中の商品の扱い、未精算分の売上分配、権利の取り扱いなどについても、トラブルを防ぐため開発開始前に個別に協議・合意します。'
                    }
                ]
            },
            related: {
                eyebrow: 'RELATED SERVICES',
                title: 'Tegral Labのその他のサービス',
                lead: '共同開発・アフィリエイト以外にも、受託でのWebツール制作やEC運営サポートを提供しています。',
                cards: [
                    {
                        badge: '受託制作（買い切り）',
                        title: 'Webツール制作サービス',
                        desc: '計算機・診断ツール・業務効率化ツールなどをオーダーメイドで買い切り制作（40,000円〜）。ソースコード一式を納品します。',
                        href: '/pages/service.html',
                        cta: 'Webツール制作を見る',
                        styleClass: ''
                    },
                    {
                        badge: 'EC裏方・効率化',
                        title: 'EC・ネットショップ運営サポート',
                        desc: 'BASE・Shopify等の商品登録・CSV管理から、AI活用・GAS・スプレッドシートによる業務効率化まで個別見積もりで支援します。',
                        href: '/pages/ec-support.html',
                        cta: 'EC運営サポートを見る',
                        styleClass: 'is-ec-highlight'
                    },
                    {
                        badge: '公開ツール参考',
                        title: '無料公開ツール一覧',
                        desc: 'Tegral Labが開発・公開しているブラウザツールをご覧いただけます。UIの雰囲気や実装力の参考にご確認ください。',
                        href: '/pages/tools.html',
                        cta: 'ツール一覧を見る',
                        styleClass: 'is-partner-highlight'
                    }
                ]
            },
            inquiry: {
                eyebrow: 'PARTNERSHIP INQUIRY',
                title: 'パートナーシップのお問い合わせ',
                lead: '共同商品開発、継続的な事業提携、販売連携に関するご相談はこちらからお送りください。内容を確認のうえ、メールにてお返事いたします。',
                directLabel: 'パートナーシップ相談用メールアドレス',
                directSub: '直接メールをお送りいただくことも可能です。なお、ご相談の時点で契約や義務が発生することはありません。',
                directMailBtn: 'メールアプリで直接連絡する',
                copyEmailBtn: 'メールアドレスをコピー',
                copyEmailSuccess: 'メールアドレス（tegral@tegralconnect.com）をコピーしました。',
                noticeTitle: 'メール送信方式のご案内（重要）：',
                noticeBody: '本フォームはサーバーへの自動送信機能を持たない<strong>メール作成（mailto）方式</strong>です。入力内容がこのサイトのサーバーへ送信・保存されることはありません。「相談メールを作成する」ボタンを押すとメール本文が整形されますので、<strong>ご自身のメールアプリ（またはWebメール）から tegral@tegralconnect.com 宛てに送信</strong>してください。',
                requiredBadge: '必須',
                optionalBadge: '任意',
                fields: {
                    name: { label: '名前または活動名', placeholder: '例：山田 太郎 / 活動名・ハンドルネーム' },
                    email: { label: 'メールアドレス', placeholder: '例：name@example.com' },
                    company: { label: '会社名・屋号', placeholder: '例：株式会社〇〇 / 〇〇スタジオ（個人の場合は空欄可）' },
                    url: { label: 'Webサイト・SNS・活動ページのURL', placeholder: '例：https://example.com' },
                    type: { label: '希望するパートナーシップの種類', placeholder: '選択してください' },
                    genre: { label: '主な活動ジャンル', placeholder: '例：EC運営、業務効率化、ブログ運営、デザイン、英語学習など' },
                    audience: { label: 'ターゲットとしている顧客層', placeholder: '例：個人ECショップ運営者、フリーランスライター、中小企業の事務担当者など' },
                    idea: { label: '商品アイデアや顧客の課題', placeholder: '例：読者や顧客からよく寄せられる悩み、欲しいツールのイメージなど（まだ具体的でなくても構いません）' },
                    notes: { label: 'その他の相談事項', placeholder: '例：販売方法の相談、スケジュール感、確認したい事項など' },
                    commLang: { label: '希望するコミュニケーション言語' }
                },
                typeOptions: [
                    { value: 'co-development', label: '共同商品開発' },
                    { value: 'affiliate', label: '販売・アフィリエイト' },
                    { value: 'long-term', label: '継続的な事業提携' },
                    { value: 'other', label: 'その他' },
                    { value: 'undecided', label: 'まだ決まっていない' }
                ],
                commLangOptions: [
                    { value: 'ja', label: '日本語' },
                    { value: 'en', label: 'English（英語）' },
                    { value: 'either', label: '日本語・英語どちらでも可' }
                ],
                consentDescPrefix: 'メールでお送りいただいた情報は、パートナーシップのご相談への返信・検討のみに利用します。基本方針は',
                consentPolicyLink: 'プライバシーポリシー・ガイドライン',
                consentDescSuffix: 'をご確認ください。',
                consentLabel: 'プライバシーポリシーに同意し、メールアプリから自身で送信する方式であることを確認しました',
                submitBtn: '相談メールを作成する（メールアプリ起動・確認）',
                charCountUnit: '文字',
                selectedToastPrefix: '希望するパートナーシップの種類に「',
                selectedToastSuffix: '」を選択しました（フォーム内で変更できます）。',
                errors: {
                    summaryPrefix: '入力内容をご確認ください',
                    summaryUnit: '件',
                    nameRequired: '名前または活動名を入力してください。',
                    nameMax: '名前または活動名は100文字以内で入力してください。',
                    emailRequired: 'メールアドレスを入力してください。',
                    emailInvalid: '正しいメールアドレスの形式で入力してください（例: name@example.com）。',
                    emailMax: 'メールアドレスは254文字以内で入力してください。',
                    companyMax: '会社名・屋号は120文字以内で入力してください。',
                    urlInvalid: 'URLは http:// または https:// から始まる正しい形式で入力してください。',
                    urlMax: 'URLは300文字以内で入力してください。',
                    typeRequired: '希望するパートナーシップの種類を選択してください。',
                    genreMax: '主な活動ジャンルは150文字以内で入力してください。',
                    audienceMax: 'ターゲットとしている顧客層は300文字以内で入力してください。',
                    ideaMax: '商品アイデアや顧客の課題は1500文字以内で入力してください。',
                    notesMax: 'その他の相談事項は1000文字以内で入力してください。',
                    consentRequired: 'プライバシーポリシーへの同意にチェックを入れてください。'
                },
                draft: {
                    badge: 'まだ送信されていません（メール本文の作成完了）',
                    title: 'メールアプリから送信を完了してください',
                    desc: 'このページからは自動送信されません。下のボタンからメールアプリを起動して送信するか、文面をコピーしてお使いのメールサービス（Gmail等）から tegral@tegralconnect.com 宛てにお送りください。',
                    openMailBtn: 'メールアプリを起動して送信する',
                    copyDraftBtn: 'メール本文をコピーする',
                    previewLabel: '作成されたメール内容（確認・手動コピー用）：',
                    copySuccess: 'メール文面をコピーしました。お使いのメールアプリまたはWebメールから tegral@tegralconnect.com 宛てに送信してください。',
                    copyFail: 'コピーに失敗しました。下のテキスト欄を選択して手動でコピーしてください。',
                    longMailtoWarn: '※入力内容が長いため、一部のメールアプリでは本文が途中で切れる場合があります。その場合は「メール本文をコピーする」ボタンをご利用ください。'
                },
                mailSubjectPrefix: '【パートナーシップのご相談】',
                directMailSubject: '【パートナーシップのご相談】Tegral Lab',
                donationNote: '※フッター等に掲載しているBOOTHの支援リンクは無料公開ツール・ゲームに対する任意のドネーションであり、パートナーシップ提携やアフィリエイトとは別のお取り扱いです。'
            }
        },
        en: {
            htmlLang: 'en',
            seo: {
                title: 'Product Development & Sales Partnerships | Digital Product Collaboration & Revenue Share - Tegral Lab',
                description: 'Partner with Tegral Lab to build and sell practical digital tools through a revenue-share partnership or join our Gumroad affiliate program (Quietform Studio). Open to bloggers, YouTubers, consultants, and businesses worldwide.',
                keywords: 'Digital Product Development Partner, Software Development Partnership, Revenue Share Partnership, Affiliate Partner Program, Digital Product Collaboration, AI Tool Development Partner, Gumroad Affiliate Partner, Tegral Lab, Quietform Studio',
                ogTitle: 'Product Development & Sales Partnerships | Tegral Lab',
                ogDescription: 'Turn Your Expertise and Audience Into Digital Products. Partner with Tegral Lab to design, develop, and sell practical digital tools based on real customer needs.',
                ogLocale: 'en_US'
            },
            nav: {
                about: 'About',
                service: 'Web Tools',
                ecSupport: 'EC Support',
                partnership: 'Partnerships',
                mtg: 'MTG Hub',
                tools: 'Tools',
                games: 'Games',
                policy: 'Policy',
                contact: 'Contact',
                menuOpen: 'Open menu',
                menuClose: 'Close menu',
                footerSupport: 'Support on BOOTH',
                footerPartner: 'Partnerships',
                footerMtg: 'MTG Hub',
                footerTools: 'All Tools'
            },
            breadcrumb: {
                home: 'Home',
                current: 'Product Development & Sales Partnerships'
            },
            langLabel: 'Language switcher',
            hero: {
                badge: 'PRODUCT DEVELOPMENT & SALES PARTNERSHIPS',
                title: 'Turn Your Expertise and Audience Into Digital Products.',
                desc: 'Tegral Lab partners with creators, publishers, consultants, and businesses to design, develop, and sell practical digital tools based on real customer needs.',
                sub: 'You understand your audience. We build the tools.\nTogether, we create valuable digital products and share the rewards.',
                pills: [
                    'Revenue-Share Co-Development',
                    'Gumroad Affiliate Program Available',
                    '100% Online · EN & JA'
                ],
                primaryCta: 'Inquire About a Partnership',
                secondaryCta: 'Explore Gumroad Affiliates',
                tertiaryCta: 'View Partnership Models'
            },
            partners: {
                eyebrow: 'WHO WE PARTNER WITH',
                title: 'Who We Are Looking For',
                lead: 'We welcome collaborations with creators, specialists, and businesses who deeply understand a specific audience and the everyday problems they face.',
                items: [
                    'Bloggers & content publishers',
                    'YouTubers & video creators',
                    'Newsletter publishers',
                    'Social media & online community operators',
                    'Affiliate marketers',
                    'Consultants & advisors',
                    'Experienced digital product sellers',
                    'E-commerce & online store owners',
                    'Specialists with deep knowledge of a niche industry or audience',
                    'Businesses that clearly understand their customers’ pain points'
                ],
                calloutTitle: 'Audience Insight Matters More Than Audience Size',
                calloutBody: 'We do not evaluate potential partners solely on follower count or business scale. Even if you run a small newsletter or serve a focused niche, what matters most is a genuine understanding of what your audience struggles with and what practical tool would truly help them.'
            },
            types: {
                eyebrow: 'PARTNERSHIP MODELS',
                title: 'Types of Partnerships',
                lead: 'We offer three flexible ways to collaborate depending on your goals. You can join to co-create new digital products or simply promote existing tools.',
                cards: [
                    {
                        id: 'co-development',
                        badge: 'PARTNERSHIP 01',
                        title: 'Product Development Partner',
                        subtitle: 'Joint Digital Product Creation',
                        desc: 'You bring customer pain points, market demand, and product ideas. Tegral Lab designs and develops the tool. We collaborate from product planning through launch and share revenue based on mutually agreed terms.',
                        points: [
                            'Co-plan practical digital tools grounded in real audience demand',
                            'Tegral Lab handles software development, UI/UX, and testing',
                            'Roles and revenue split are agreed upon before development starts'
                        ],
                        ctaLabel: 'Discuss Product Development',
                        actionType: 'select-form',
                        formValue: 'co-development',
                        styleClass: ''
                    },
                    {
                        id: 'affiliate',
                        badge: 'PARTNERSHIP 02',
                        title: 'Sales & Affiliate Partner',
                        subtitle: 'Promote Existing Digital Products',
                        desc: 'Recommend and promote existing digital products developed by Tegral Lab and earn performance-based commissions. You are welcome to participate even if you do not want to co-develop new products.',
                        points: [
                            'No new product development required to get started',
                            'Apply for eligible Gumroad (Quietform Studio) products via our affiliate page',
                            'Open to discussing other sales or promotional collaborations by email'
                        ],
                        ctaLabel: 'Go to Gumroad Affiliate Info',
                        actionType: 'scroll-gumroad',
                        formValue: 'affiliate',
                        styleClass: 'is-affiliate'
                    },
                    {
                        id: 'long-term',
                        badge: 'PARTNERSHIP 03',
                        title: 'Long-Term Business Partner',
                        subtitle: 'Ongoing Multi-Product Collaboration',
                        desc: 'Collaborate continuously on planning, building, and selling multiple digital products over time. By combining our strengths, we aim to grow a thoughtful, high-utility product lineup together.',
                        points: [
                            'Build a portfolio of complementary tools beyond a single release',
                            'Turn real buyer feedback into iterative improvements and new ideas',
                            'Sustainable, trust-based collaboration agreed project by project'
                        ],
                        ctaLabel: 'Discuss Long-Term Partnership',
                        actionType: 'select-form',
                        formValue: 'long-term',
                        styleClass: 'is-longterm'
                    }
                ],
                compareTitle: 'Co-Development vs. Sales & Affiliate',
                compareLead: 'These two tracks have different scopes and application paths. Choose the option that best matches how you want to collaborate.',
                compareHeaders: ['Aspect', 'Product Development / Long-Term', 'Sales & Affiliate (Gumroad)'],
                compareRows: [
                    ['Products Covered', 'New digital tools built around your audience’s needs and ideas', 'Existing eligible digital products sold under Quietform Studio on Gumroad'],
                    ['Your Main Role', 'Sharing customer insights, giving prototype feedback, and driving promotion', 'Promoting and recommending existing products (no product planning required)'],
                    ['Compensation Model', 'Revenue share negotiated and agreed upon before development starts', 'Performance-based affiliate commissions managed through Gumroad'],
                    ['How to Apply', 'Submit an inquiry via the form or email at the bottom of this page', 'Apply directly through our dedicated Gumroad affiliate page (separate process)']
                ]
            },
            roles: {
                eyebrow: 'ROLES & RESPONSIBILITIES',
                title: 'Division of Responsibilities',
                lead: 'Each side focuses on what it does best—technical execution on our side, audience insight and distribution on yours.',
                tegralBadge: 'TEGRAL LAB',
                tegralTitle: 'What Tegral Lab Handles',
                tegralItems: [
                    'Technical feasibility review and product architecture',
                    'AI-assisted software development',
                    'Web tool development',
                    'Local / desktop tool development',
                    'UI & UX design',
                    'Testing and quality verification',
                    'User manuals and documentation',
                    'Japanese and English localization',
                    'Feature improvements within agreed scope',
                    'Technical support within agreed scope'
                ],
                partnerBadge: 'PARTNER',
                partnerTitle: 'What Partners Handle',
                partnerItems: [
                    'Researching customer pain points and needs',
                    'Proposing product concepts and use cases',
                    'Understanding and defining the target audience',
                    'Providing feedback during prototype and development stages',
                    'Audience outreach, promotion, and marketing',
                    'Gathering post-launch feedback from buyers'
                ],
                note: '* The breakdown above is a general baseline. Exact responsibilities are flexible and can be tailored to each project through discussion.'
            },
            products: {
                eyebrow: 'WHAT WE CAN BUILD',
                title: 'Examples of Products We Can Build',
                lead: 'From lightweight browser apps to local utilities and niche workflow tools, we focus on practical software that solves concrete problems.',
                items: [
                    'Workflow & productivity tools',
                    'CSV processing & conversion tools',
                    'Data cleaning & organization utilities',
                    'Writing & content creation assistants',
                    'E-commerce operations support tools',
                    'Tools for bloggers and publishers',
                    'PDF generation tools',
                    'Calculators & interactive simulators',
                    'Browser-based web applications',
                    'Local desktop software tools',
                    'Focused micro-tools for specific industries'
                ],
                note1: '* These are only examples—original product proposals tailored to your specific audience are warmly welcomed.',
                note2: '* All proposals are reviewed for technical feasibility, safety, legal compliance, and adherence to relevant third-party platform Terms of Service before deciding whether to proceed.',
                toolsLinkLead: 'To get a feel for the style and usability of Tegral Lab’s browser tools, you can explore our ',
                toolsLinkText: 'Free Public Tools Directory',
                toolsLinkTail: '.'
            },
            revenue: {
                eyebrow: 'REVENUE MODEL',
                title: 'Revenue Model',
                lead: 'Product development partnerships are primarily structured around a fair, transparent revenue-share model.',
                points: [
                    'No upfront development fee in principle for agreed co-development projects',
                    'Performance-based compensation tied directly to actual sales',
                    'Revenue split is negotiated individually based on each party’s role and workload',
                    'Sales platform fees and transaction costs are factored into net calculations',
                    'Sales volume and earnings are not guaranteed',
                    'All terms are mutually agreed upon before any development begins',
                    'Ongoing revenue sharing is supported',
                    'Alternative contract structures can also be discussed depending on the project'
                ],
                disclaimerTitle: 'Important Note on Project Selection & Scope',
                disclaimerBody1: 'Offering revenue-share co-development with no upfront fee does not mean we accept every development request for free. We review market demand, development effort, sales plans, and technical feasibility, and proceed only on co-development projects that both sides mutually agree to pursue.',
                disclaimerBody2Prefix: 'If you are looking for paid custom tool development (one-time fee with full source code delivery) rather than a revenue-share partnership, please visit our ',
                disclaimerBody2Link: 'Web Tool Production Service page',
                disclaimerBody2Suffix: ' (Japanese).'
            },
            gumroad: {
                eyebrow: 'GUMROAD AFFILIATE PROGRAM',
                badge: 'EXISTING PRODUCTS / AFFILIATE',
                title: 'Join Our Gumroad Affiliate Program',
                body1: 'Tegral Lab sells digital products on Gumroad under the name "Quietform Studio."',
                body2: 'If you are interested in becoming an affiliate partner for our eligible Gumroad products, you can apply through our dedicated affiliate page below.',
                brandLabel1: 'Developer / Brand Name',
                brandVal1: 'Tegral Lab',
                brandLabel2: 'Storefront Name on Gumroad',
                brandVal2: 'Quietform Studio',
                ctaLabel: 'Become a Gumroad Affiliate',
                notes: [
                    'Applying for the Gumroad affiliate program is separate from applying for a Product Development Partnership through the inquiry form on this page.',
                    'You are welcome to apply solely as an affiliate for existing products—no co-development commitment is required.',
                    'Product eligibility, approval decisions, commission rates, and payout rules are governed by the Gumroad affiliate page and Gumroad’s platform terms. Applying does not guarantee automatic approval, specific rates, or earnings.'
                ]
            },
            flow: {
                eyebrow: 'HOW IT WORKS',
                title: 'How a Partnership Works',
                lead: 'We move step by step with clear written alignment at every stage—from your first email to launch and ongoing improvements.',
                steps: [
                    { step: '01', title: 'Initial Inquiry', desc: 'Reach out via the inquiry form or email with a brief overview of your work and preferred partnership track.' },
                    { step: '02', title: 'Share Ideas & Needs', desc: 'Share your audience’s challenges, product concepts, and practical use cases by email.' },
                    { step: '03', title: 'Feasibility & Market Review', desc: 'We evaluate technical feasibility, development scope, compliance, and market/sales potential.' },
                    { step: '04', title: 'Agree on Terms', desc: 'Before development begins, we agree in writing on roles, revenue share, rights, and sales channels.' },
                    { step: '05', title: 'Prototype Development', desc: 'Tegral Lab builds a working prototype based on our agreed scope and user flow.' },
                    { step: '06', title: 'Testing & Feedback', desc: 'We verify functionality and refine the product based on your real-world audience feedback.' },
                    { step: '07', title: 'Launch & Sales', desc: 'We finalize documentation and localization (JA/EN as agreed) and launch through the chosen channel.' },
                    { step: '08', title: 'Revenue Share & Iteration', desc: 'Revenue is distributed per our agreement, with optional improvements guided by buyer feedback.' }
                ]
            },
            communication: {
                eyebrow: 'COMMUNICATION POLICY',
                title: 'How We Communicate',
                lead: 'We primarily work through asynchronous communication such as email, making it easy to collaborate thoughtfully across time zones and busy schedules.',
                items: [
                    { title: '100% Online Collaboration', desc: 'From initial discussion and prototyping to launch and ongoing updates, everything is handled smoothly online regardless of location.' },
                    { title: 'English & Japanese Support', desc: 'Communicate in either English or Japanese. We can also discuss bilingual (EN/JA) product releases when relevant.' },
                    { title: 'Respect for Time & Focus', desc: 'Written asynchronous communication lets both sides review details carefully without unnecessary meetings or scheduling pressure.' },
                    { title: 'Clear Alignment Before Action', desc: 'We prioritize thorough discussion and written mutual agreement before starting work so expectations stay clear.' },
                    { title: 'No High-Pressure Sales or Quotas', desc: 'We never impose sales quotas or ask for hype-driven promotion. Honest recommendations that protect your audience’s trust come first.' },
                    { title: 'Built for Sustainable Relationships', desc: 'We aim for calm, honest, long-term collaborations that deliver genuine value to both buyers and partners.' }
                ],
                note: '* Because we work asynchronously, we cannot promise instant replies or 24/7 availability. Every inquiry is read carefully and answered thoughtfully as soon as possible.'
            },
            faq: {
                eyebrow: 'FAQ',
                title: 'Frequently Asked Questions',
                lead: 'Specific contract terms—including intellectual property, revenue split, support responsibilities, and exit terms—are always discussed and agreed upon individually before development starts.',
                items: [
                    {
                        q: 'Is there an upfront development fee?',
                        a: 'In principle, there is no upfront development fee for mutually agreed revenue-share co-development projects. However, we do not accept every request for free—we review market demand, scope, and sales plans before agreeing to proceed. For paid custom development, please see our Web Tool Production Service.'
                    },
                    {
                        q: 'How is the revenue share percentage determined?',
                        a: 'There is no one-size-fits-all split. Revenue share is discussed and agreed individually before development begins, taking into account each party’s role, workload, ongoing responsibilities, and platform fees.'
                    },
                    {
                        q: 'Can I reach out if I only have a product idea?',
                        a: 'Yes, you are welcome to reach out. Sharing who the target users are, what problem they face, and how you plan to reach them alongside the idea helps us evaluate feasibility much more effectively.'
                    },
                    {
                        q: 'Can I apply even if I have a small audience?',
                        a: 'Yes. We do not judge solely by follower count or company size. Deep understanding of a real audience problem and an honest relationship with your readers or customers matter far more.'
                    },
                    {
                        q: 'Can I join only as an affiliate for existing products?',
                        a: 'Yes. You do not need to co-develop a new product to partner with us. You can apply to promote our eligible existing Gumroad products (sold under Quietform Studio) via the "Become a Gumroad Affiliate" button on this page.'
                    },
                    {
                        q: 'Can we discuss sales platforms other than Gumroad?',
                        a: 'Yes. Depending on the product type and target market, we are happy to discuss alternative sales platforms or distribution methods before starting development.'
                    },
                    {
                        q: 'Can I apply from outside Japan?',
                        a: 'Yes. Our partnerships are 100% online and we communicate in both English and Japanese. Payout methods and supported platforms are confirmed during our pre-development discussion.'
                    },
                    {
                        q: 'How are copyright and intellectual property rights handled?',
                        a: 'Ownership and usage rights for source code, designs, branding, and documentation depend on the structure and contributions of each project. These terms are always discussed and agreed upon explicitly before development begins.'
                    },
                    {
                        q: 'Who handles customer support for buyers?',
                        a: 'Support responsibilities are tailored to each product—for example, Tegral Lab handling technical issues within an agreed scope while the partner helps gather buyer feedback. Exact support duties and boundaries are agreed upon in advance.'
                    },
                    {
                        q: 'Can a partnership be ended?',
                        a: 'Yes. Before development starts, we discuss and agree on clear terms for ending a partnership, including notice procedures, handling of live products, settlement of any accrued revenue, and post-termination rights.'
                    }
                ]
            },
            related: {
                eyebrow: 'RELATED SERVICES',
                title: 'More from Tegral Lab',
                lead: 'In addition to partnerships, Tegral Lab offers custom web tool development, e-commerce operations support, and free public browser tools.',
                cards: [
                    {
                        badge: 'Custom Order (JA)',
                        title: 'Web Tool Production Service',
                        desc: 'One-time fee custom browser tools (calculators, quizzes, workflow utilities) delivered with full HTML/CSS/JS source code.',
                        href: '/pages/service.html',
                        cta: 'View Service Page',
                        styleClass: ''
                    },
                    {
                        badge: 'E-Commerce Support (JA)',
                        title: 'EC & Online Store Support',
                        desc: 'Catalog management, CSV workflows, AI assistance, and Google Apps Script tools for online store operators.',
                        href: '/pages/ec-support.html',
                        cta: 'View EC Support',
                        styleClass: 'is-ec-highlight'
                    },
                    {
                        badge: 'Public Portfolio',
                        title: 'Free Public Tools Directory',
                        desc: 'Browse the free browser-based utilities already built and published by Tegral Lab.',
                        href: '/pages/tools.html',
                        cta: 'Browse Tools',
                        styleClass: 'is-partner-highlight'
                    }
                ]
            },
            inquiry: {
                eyebrow: 'PARTNERSHIP INQUIRY',
                title: 'Start a Partnership Conversation',
                lead: 'Interested in product co-development, long-term collaboration, or sales partnerships? Use the form below or email us directly.',
                directLabel: 'Direct Partnership Inquiry Email',
                directSub: 'You are also welcome to email us directly. Sending an inquiry does not create any contract or obligation.',
                directMailBtn: 'Email Us Directly',
                copyEmailBtn: 'Copy Email Address',
                copyEmailSuccess: 'Copied tegral@tegralconnect.com to your clipboard.',
                noticeTitle: 'How This Form Works (Important):',
                noticeBody: 'This static website does not automatically transmit or store form submissions on a server. Clicking the button below prepares a formatted email using your device’s <strong>email app (mailto)</strong>—you will need to <strong>send the email yourself to tegral@tegralconnect.com</strong> (or copy the generated draft into your webmail client).',
                requiredBadge: 'Required',
                optionalBadge: 'Optional',
                fields: {
                    name: { label: 'Name or Creator / Brand Name', placeholder: 'e.g., Alex Morgan' },
                    email: { label: 'Email Address', placeholder: 'e.g., name@example.com' },
                    company: { label: 'Company / Business Name', placeholder: 'e.g., Studio Name LLC (leave blank if individual)' },
                    url: { label: 'Website, Social Media, or Profile URL', placeholder: 'e.g., https://example.com' },
                    type: { label: 'Preferred Partnership Type', placeholder: 'Please select an option' },
                    genre: { label: 'Main Niche / Industry', placeholder: 'e.g., E-commerce, productivity, blogging, SaaS, education' },
                    audience: { label: 'Target Audience', placeholder: 'e.g., Independent Shopify sellers, freelance writers, small business teams' },
                    idea: { label: 'Product Ideas or Customer Pain Points', placeholder: 'Share recurring problems your audience faces or tool ideas you have in mind (early-stage ideas are welcome).' },
                    notes: { label: 'Additional Questions or Notes', placeholder: 'Any other details, sales channel ideas, or questions you would like to discuss.' },
                    commLang: { label: 'Preferred Communication Language' }
                },
                typeOptions: [
                    { value: 'co-development', label: 'Product Development Partnership' },
                    { value: 'affiliate', label: 'Sales & Affiliate Partnership' },
                    { value: 'long-term', label: 'Long-Term Business Partnership' },
                    { value: 'other', label: 'Other' },
                    { value: 'undecided', label: 'Not decided yet' }
                ],
                commLangOptions: [
                    { value: 'ja', label: 'Japanese (日本語)' },
                    { value: 'en', label: 'English' },
                    { value: 'either', label: 'Either Japanese or English' }
                ],
                consentDescPrefix: 'Information you send by email is used solely to review and reply to your partnership inquiry. Please see our ',
                consentPolicyLink: 'Privacy Policy & Guidelines',
                consentDescSuffix: ' for details.',
                consentLabel: 'I agree to the Privacy Policy and understand that I must send the prepared email from my own email app',
                submitBtn: 'Prepare Inquiry Email (Open Email App / Preview)',
                charCountUnit: 'chars',
                selectedToastPrefix: 'Selected "',
                selectedToastSuffix: '" as your preferred partnership type (you can change this anytime below).',
                errors: {
                    summaryPrefix: 'Please review the highlighted fields',
                    summaryUnit: 'issue(s)',
                    nameRequired: 'Please enter your name or creator/brand name.',
                    nameMax: 'Name must be 100 characters or fewer.',
                    emailRequired: 'Please enter your email address.',
                    emailInvalid: 'Please enter a valid email address (e.g., name@example.com).',
                    emailMax: 'Email address must be 254 characters or fewer.',
                    companyMax: 'Company / business name must be 120 characters or fewer.',
                    urlInvalid: 'Please enter a valid URL starting with http:// or https://.',
                    urlMax: 'URL must be 300 characters or fewer.',
                    typeRequired: 'Please select a preferred partnership type.',
                    genreMax: 'Main niche / industry must be 150 characters or fewer.',
                    audienceMax: 'Target audience must be 300 characters or fewer.',
                    ideaMax: 'Product ideas / customer pain points must be 1,500 characters or fewer.',
                    notesMax: 'Additional notes must be 1,000 characters or fewer.',
                    consentRequired: 'Please check the box to agree to the Privacy Policy.'
                },
                draft: {
                    badge: 'Not Sent Yet — Email Draft Ready',
                    title: 'Please Send the Email From Your Mail App',
                    desc: 'Nothing has been submitted automatically. Click the button below to open your email app and send the message, or copy the draft and paste it into Gmail or another webmail service addressed to tegral@tegralconnect.com.',
                    openMailBtn: 'Open Email App to Send',
                    copyDraftBtn: 'Copy Email Draft',
                    previewLabel: 'Formatted Email Preview (for review or manual copy):',
                    copySuccess: 'Copied email draft to clipboard. Please paste and send it to tegral@tegralconnect.com from your email client.',
                    copyFail: 'Copy failed. Please select and copy the text from the preview box below.',
                    longMailtoWarn: 'Note: Because your message is detailed, some email clients may truncate long mailto links. If anything is cut off, please use the "Copy Email Draft" button.'
                },
                mailSubjectPrefix: '[Partnership Inquiry] ',
                directMailSubject: '[Partnership Inquiry] Tegral Lab',
                donationNote: '* The BOOTH support link in the footer is an optional donation for Tegral Lab’s free public tools and games, and is unrelated to commercial partnerships or affiliate programs.'
            }
        }
    };

    global.TEGRAL_PARTNERSHIP_DATA = PARTNERSHIP_DATA;
})(window);
