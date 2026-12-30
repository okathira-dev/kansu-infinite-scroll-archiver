# Chrome Web Store リリース手順（Kansu）

この文書は、**開発者がローカルでコマンドを実行し**、ビルド成果物を Chrome Web Store に提出するまでの手順と、ストア周りの要点をまとめたものです。掲載用 URL と確認事項は「登録情報だけを更新する場合」を参照してください。

## Chrome Web Store の流れ（概要）

公開までのおおまかな順序は次のとおりです。

1. **開発者登録** … [Chrome デベロッパー ダッシュボード](https://chrome.google.com/webstore/devconsole) に初回アクセスし、規約同意と**一回限りの登録料**の支払いが必要です。詳細は [Register your developer account](https://developer.chrome.com/docs/webstore/register) を参照してください。料金額は支払い画面の表示に従ってください。
2. **アカウント設定** … [Set up your developer account](https://developer.chrome.com/docs/webstore/set-up-account)
3. **拡張の準備** … manifest・テスト・ZIP など。[Prepare your extension](https://developer.chrome.com/docs/webstore/prepare)
4. **アップロード** … ZIP をダッシュボードにアップロード。[Publish in the Chrome Web Store](https://developer.chrome.com/docs/webstore/publish)
5. **各タブの入力** … Store Listing / Privacy / Distribution /（必要なら）Test instructions
6. **審査提出** … Submit for review。審査後、即時公開か遅延公開かを選べます（[Publish 文書の Deferred publishing](https://developer.chrome.com/docs/webstore/publish)）。

**制約の例**（公式 Publish 文書より）: 1 開発者アカウントあたり**公開できる拡張機能は最大 20 件**（テーマは別扱い）。ZIP 最大 **2GB**。

## 前提

- Node.js / pnpm（[package.json](../package.json) の `engines`・`packageManager` に準拠）
- Google Chrome（拡張の手動検証用）
- Chrome Web Store 開発者登録済みの Google アカウント（未登録なら上記「開発者登録」から実施）

## Chrome Web Store 掲載用素材（`store/`）

リポジトリ直下の [`store/`](../store/) に、ダッシュボードの **Store Listing** 向け素材と、**Privacy タブ用のプライバシーポリシー**（[`privacy-policy.md`](../store/privacy-policy.md)）を集約しています（スクリーンショット PNG、ストア用アイコン、長文説明の転記元テキストなど）。ZIP 成果物（`.output/`）とは別物であり、**人間がストア画面にアップロード・転記する**前提です。

画像を差し替えるときは次のファイルを使います。審査提出時の `store/0.2.0/` は比較用に残しています。

拡張機能とショップのアイコン、公式サイトのファビコンとヘッダーには共通の [mark.svg](../site/mark.svg) を使います。原画を変更したら、Playwright の Chromium を用意し、`node scripts/export-shopicon.mjs` で [拡張機能用の PNG](../public/icon/) とショップアイコンを書き出します。128 px 版はショップと拡張機能で同一です。

| 登録欄 | ファイル | 形式 |
| --- | --- | --- |
| ショップ アイコン | [shopicon.png](../store/shopicon.png) | 128×128、透過 PNG |
| プロモーション タイル（小） | [promo.png](../store/illustrated/promo.png) | 440×280、24 ビット PNG |
| マーキー プロモーション タイル | [marquee.png](../store/illustrated/marquee.png) | 1400×560、24 ビット PNG |
| スクリーンショット | [ページ内検索](../store/illustrated/screen01.png)、[別ウィンドウ](../store/illustrated/screen02.png)、[抽出設定](../store/illustrated/screen03.png) | 各 1280×800、24 ビット PNG |

スクリーンショットは 0.2.0 の [体験用の本棚](https://okathira.github.io/kansu-infinite-scroll-archiver/tutorial/) に「表紙」（`img.cover`、画像 URL）を追加し、架空の本だけで撮影しました。ページ内では読み込み済みの表紙を表示し、別ウィンドウでは URL を表示します。再撮影するときも開発用ページ、アドレスバー、拡張 ID、個人情報の写り込みを確認してください。

## 0.2.0 の掲載記録

0.2.0 は限定公開済みです。[詳細説明](../store/0.2.0/description-ja.txt) と [画面写真 3 枚](../store/0.2.0/) は掲載時の記録です。公式 URL、ホームページ、サポートとプライバシーのリンク先は [#429](https://github.com/okathira/kansu-infinite-scroll-archiver/issues/429) で確認しました。

## 1.0.0 の提出準備

0.2.1 は表示名と画像をまとめた開発上の区切りです。次の提出候補には 1.0.0 の ZIP を使います。

1. ZIP 直下の `manifest.json` で表示名が `Kansu - Infinite Scroll Archiver`、バージョンが `1.0.0` であることを確認します。権限と対象 URL を配布版と比較します。
2. **0.x の設定と保存データは引き継がれません。旧版の JSON もインポートできません。** 旧 DB は削除しません。既存利用者への案内と公開時期を決めてから提出します。
3. 空の初期状態、体験用の本棚の表紙、検索、1.0.0 で書き出した JSON の復元を確認します。
4. 同じストアアイテムに ZIP と上記の掲載画像6点を登録します。配布範囲と公開タイミングを確認してから審査に提出します。

動作確認にはポップアップの「チュートリアルを試す」を使います。開いた本棚を下にスクロールしてから「別ウィンドウで検索」で「海」を検索し、結果を確認します。ログインは不要です。

## 登録情報だけを更新する場合

1. [サイトの公開手順](site.md) に沿って各ページを確認します。ストア管理アカウントの Search Console で <https://okathira.github.io/kansu-infinite-scroll-archiver/> を URL プレフィックスとして登録し、[所有権確認](https://support.google.com/webmasters/answer/9008080?hl=ja) に使ったメタタグを `site/layout.html` に残します。
2. ストアの公式 URL の候補に正しいサイトが出たことを確認し、下表の各 URL、詳細説明、掲載画像、[プライバシー欄の文面とチェック項目](../store/chrome-web-store-privacy-ja.md) を確認して更新します。未配布の機能やバージョンを掲載しないでください。
3. 新しい ZIP はアップロードしません。配布範囲を確認し、下書きに別のパッケージや意図しない変更が含まれていないことを確認して審査に提出します。
4. 反映後は掲載ページ、サポートハブ、プライバシー欄から各リンクを開き、移管前の URL や転送への依存が残っていないことを確認します。限定公開のインストール先や管理画面の URL、拡張 ID は公開 Issue に書きません。

## 提出前のローカル検証（コマンドは開発者が実行）

リポジトリルートで、次の順に実行してください。

```bash
pnpm check
pnpm test
pnpm e2e
pnpm zip
```

- `pnpm e2e` は [package.json](../package.json) の定義どおり内部で `pnpm build` を実行するため、この列に **単独の `pnpm build` は不要**です。`pnpm zip` も本番向けビルドを行ったうえで ZIP を生成します。
- CI（[.github/workflows/ci.yml](../.github/workflows/ci.yml)）は `check` / `test` / `build` / E2E までです。**ストア提出用 ZIP は CI では生成していません**（必要ならローカルまたは別ジョブで `pnpm zip`）。

## 成果物（ZIP）の場所

`pnpm zip` は本番向けにビルドしたうえで ZIP を生成します。

- **生成ファイル（例）**: `.output/kansu-infinite-scroll-archiver-0.0.0-chrome.zip`
- **命名規則**: `kansu-infinite-scroll-archiver-<package.json の version>-chrome.zip`（`package.json` の `name`・`version` に連動）

アップロードする ZIP 内では **manifest がルート**にある必要があります（[Zip your extension files](https://developer.chrome.com/docs/webstore/prepare)）。WXT が生成する ZIP はこの形式に従います。

ビルド済みの展開先（参照・手動検証用）: `.output/chrome-mv3/`（`.gitignore` 対象のためコミットされません）。

## manifest（提出前に人間が確認すること）

[Prepare your extension](https://developer.chrome.com/docs/webstore/prepare) にあるとおり、アップロード後は **manifest 内のメタデータはダッシュボードから編集できません**。修正する場合は manifest を直し、**version を上げて**から再 ZIP・再アップロードします。

確認項目の例:

- `name` … ストアとブラウザでの表示名は [wxt.config.ts](../wxt.config.ts) の `manifest.name` で指定します。`package.json` の `name` はパッケージと ZIP の命名に使います。
- `version` … 初回も更新も、**常に前回より大きい**必要があります。初回は低め（例: `0.0.0.1`）から始めると更新の余地が残りやすいです（[Version](https://developer.chrome.com/docs/extensions/mv3/manifest/version)）。
- `description` … **132 文字以内**（[Description](https://developer.chrome.com/docs/extensions/mv3/manifest/description)）。
- `icons` … 少なくとも 128px など必須サイズを満たすこと。

### 本リポジトリの権限・挙動（審査・Privacy 記載の参考）

- Content Script は `matches: ["<all_urls>"]` で**全 URL に注入**されます（[`src/entrypoints/content/index.ts`](../src/entrypoints/content/index.ts)）。ユーザーが訪問したページの DOM を読み取り、設定に従い抽出します。
- **`host_permissions` は付与していません**。提出前に ZIP 内の manifest と [要件](requirements.md) の NFR-21 を照合してください。
- 抽出データは **IndexedDB にローカル保存**し、要件 **NFR-20**（外部サーバーへ送信しない）に沿った設計です。詳細は [requirements.md の 5.3](requirements.md#53-セキュリティプライバシー) を参照。

## ダッシュボードでの操作順（初回公開）

[Publish in the Chrome Web Store](https://developer.chrome.com/docs/webstore/publish) に従います。

1. [デベロッパー ダッシュボード](https://chrome.google.com/webstore/devconsole) を開く。
2. **Add new item** → 生成した ZIP をアップロード。
3. 左メニューから各タブを埋める:
   - **Package** … アップロード済みパッケージの情報（初回は manifest 由来が表示される）。
   - **Store Listing** … 説明・スクリーンショットなど。[Store listing](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)、[Creating a great listing page](https://developer.chrome.com/docs/webstore/best_listing)
   - **Privacy** … 単一目的・ユーザーデータの扱いの宣言。[Privacy practices](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy)
   - **Distribution** … 公開範囲・国など。[Distribution](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution)
   - **Test instructions** … 審査員向け。ログインや再現手順が必要な場合のみ。[Test instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions)
4. **Submit for review**。ダイアログで、審査通過後に**すぐ公開するか／手動で公開時期を選ぶか**（Deferred publishing）を指定できます。

審査の目安・プロセス: [Understanding the review process](https://developer.chrome.com/docs/webstore/review-process)

## 更新版の公開

- [Update your Chrome Web Store item](https://developer.chrome.com/docs/webstore/update)
- 新しい ZIP をアップロードし、**manifest の `version` を前回より大きく**する。

## リリースチェックリスト（コピー用）

提出前に次を確認してください。

- [ ] `pnpm check` / `pnpm test` / `pnpm e2e` が通過している
- [ ] `pnpm zip` で ZIP を生成し、パスとファイルサイズを確認した
- [ ] `package.json` の `version`（および必要なら表示用 `name`）が意図どおりか（WXT manifest 設定を含む）
- [ ] `.output/chrome-mv3/manifest.json` で `description` が 132 文字以内か（初回は日本語文案どおりか）
- [ ] アイコンが揃っているか（ビルド出力 `icon/` を確認）
- [ ] 権限が最小限であることの説明を、ストアの Privacy / 説明文で矛盾なく書けるか（上記「本リポジトリの権限・挙動」を参照）
- [ ] 主要シナリオの手動確認（Options で設定 → 対象 URL で抽出 → メイン UI で検索 → インポート/エクスポート など）
- [ ] スクリーンショット・掲載文案・[サポート](https://okathira.github.io/kansu-infinite-scroll-archiver/support/)・[プライバシーポリシー](https://okathira.github.io/kansu-infinite-scroll-archiver/privacy/) が揃っている
- [ ] Store の詳細説明は [store/chrome-web-store-store-listing-long-ja.txt](../store/chrome-web-store-store-listing-long-ja.txt) から転記し、文字数上限と [requirements.md](requirements.md) との矛盾がないか確認した
- [ ] `store/` のスクリーンショット・アイコンが、提出時点の画面・解像度要件を満たしている

## 提出用メタ情報草案（テンプレート）

**オーナーがストア画面に転記・推敲してください。**

**初回リリースの方針**: 利用者・掲載の主言語は**日本語**とする。manifest の `description` と Store Listing の短い説明・詳細説明は**日本語を正本**とし、英語版のストア掲載や manifest の英語化は後続リリースで検討する。

| 項目 | 草案 / メモ |
| ---- | ----------- |
| 拡張の名前 | package.json の `name` |
| manifest の `description` | package.json の `description` |
| 詳細説明 | [store/chrome-web-store-store-listing-long-ja.txt](../store/chrome-web-store-store-listing-long-ja.txt) |
| カテゴリ | ツール |
| 言語 | **日本語**（初回。英語 UI や英語ストアは後続で検討） |
| Homepage URL | <https://okathira.github.io/kansu-infinite-scroll-archiver/> |
| Support URL | <https://okathira.github.io/kansu-infinite-scroll-archiver/support/> |
| Official URL | [所有権確認済みのサイト](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) から <https://okathira.github.io/kansu-infinite-scroll-archiver/> を選択 |
| Privacy | [単一目的の説明、ホスト権限の理由、リモートコード、データの使用と宣誓](../store/chrome-web-store-privacy-ja.md) |
| Privacy Policy URL | <https://okathira.github.io/kansu-infinite-scroll-archiver/privacy/> |
| スクリーンショット（1280×800 または 640×400 推奨など） | [best_listing](https://developer.chrome.com/docs/webstore/best_listing) を参照し枚数・サイズを満たす。 |

manifest の `description` とストアの長文説明は**別フィールド**ですが、初回は**日本語で矛盾のない事実**（権限・ローカル保存・非送信）を両方に書くと審査・利用者の理解が取りやすいです。ストア側で画面別の訴求や手順を補足してください。

## プライバシーポリシー（ストア提出用 URL）

Chrome Web Store の **Privacy → プライバシー ポリシーの URL** には [公式サイトのプライバシーポリシー](https://okathira.github.io/kansu-infinite-scroll-archiver/privacy/) を指定します。リポジトリ内の正本は [`store/privacy-policy.md`](../store/privacy-policy.md) です。ポリシーを更新したら Pages の再デプロイを確認します。

## プライバシー方針文のたたき台（技術事実ベース）

以下は **実装・要件に基づく説明用ドラフト**であり、**法的なプライバシーポリシーとしての十分性は保証しません**。公開文書として使う場合はオーナー側で法務・ポリシーを確認してください。ストア提出用の本文は上記 [`store/privacy-policy.md`](../store/privacy-policy.md) を正とする。

- 本拡張は、ユーザーが指定したウェブページ上の**表示済みの内容**を、ユーザーが定義したルールに基づき読み取り、**ユーザー端末内の IndexedDB に保存**します。
- **収集した情報を開発者のサーバーへ送信したり、第三者と共有したりする行為は行いません**（要件 NFR-20）。
- 設定・抽出・検索・インポート/エクスポートは、原則として**端末内で完結**します。
- コンテンツスクリプトは `matches` に従いページに注入されますが、**追加の `host_permissions` による任意ホストへのネットワークアクセス権限は要求しません**（現行実装）。

Chrome Web Store の **Privacy** タブでは、フォームの設問に正確に答える必要があります。最新の要件は [Privacy practices tab](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) を参照してください。

## 公式ドキュメント一覧

| 内容 | URL |
| ---- | --- |
| 開発者登録 | <https://developer.chrome.com/docs/webstore/register> |
| アカウント設定 | <https://developer.chrome.com/docs/webstore/set-up-account> |
| 提出前の準備（manifest・ZIP 等） | <https://developer.chrome.com/docs/webstore/prepare> |
| 初回公開フロー | <https://developer.chrome.com/docs/webstore/publish> |
| 更新 | <https://developer.chrome.com/docs/webstore/update> |
| 審査プロセス | <https://developer.chrome.com/docs/webstore/review-process> |
| プログラムポリシー（利用規約） | <https://developer.chrome.com/docs/webstore/program-policies/terms> |
| ベストプラクティス | <https://developer.chrome.com/docs/webstore/best-practices> |
| 掲載ページの作り方 | <https://developer.chrome.com/docs/webstore/best_listing> |
| Store Listing タブ | <https://developer.chrome.com/docs/webstore/cws-dashboard-listing> |
| Privacy タブ | <https://developer.chrome.com/docs/webstore/cws-dashboard-privacy> |
| Distribution タブ | <https://developer.chrome.com/docs/webstore/cws-dashboard-distribution> |
| Test instructions タブ | <https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions> |
| ローカルでの拡張読み込み（検証） | <https://developer.chrome.com/docs/extensions/mv3/getstarted/development-basics#load-unpacked> |
| デベロッパー ダッシュボード | <https://chrome.google.com/webstore/devconsole> |

## リポジトリ内の関連ドキュメント

- 実装計画 Phase 6: [implementation_plan.md](implementation_plan.md) の「3.7. Phase 6」
- 要件（セキュリティ・プライバシー）: [requirements.md](requirements.md) の「5.3. セキュリティ・プライバシー」
