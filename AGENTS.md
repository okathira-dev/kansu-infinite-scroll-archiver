# Kansu の開発

Kansu は、利用者が指定したページの DOM から情報を抽出し、ブラウザ内の IndexedDB に保存する WXT 拡張です。抽出したデータを外部へ送信しない設計を維持してください。

## 作業の入口

- 説明、コミット、PR、コードコメント、テスト名は日本語で書きます。外部 API のキーやエラーコードは契約に従います。
- Node.js と pnpm は [package.json](package.json) の `engines` と `packageManager` に合わせます。初回は `pnpm install --frozen-lockfile`、手元での動作確認は `pnpm dev` です。
- 仕様を変更したら対応するテストと [要件](docs/requirements.md) を更新します。設計上の判断は [実装ガイド](docs/implementation_guide.md) に、進捗は Issue や PR に記録します。

## コードの境界

- 単一機能専用の型や処理はその機能の近くに置きます。複数のエントリが共有する型、メッセージ、ドメインロジックは `src/lib/` に集約します。原則として名前付き export を使います。
- Content Script の起動点は `src/entrypoints/content/index.ts` です。`src/entrypoints/content.ts` を併設すると WXT のエントリが重複します。開発時の調査は [WXT デバッグ手順](docs/wxt-dev-debug.md) を参照してください。
- UI の配置と副作用の境界は [用語集](docs/ubiquitous-language.md)、表示例は [Storybook のガイド](docs/storybook-ui-review.md) に従います。
- 抽出ルールは `ServiceConfig.fieldRules`、検索対象は `SearchQuery.targetFieldNames` です。選択されたフィールドの正規化済みの値だけを照合します。正規化の範囲は FR-21、永続化は [ストレージ設計](docs/storage-and-db-design.md) を確認します。

## 変更後の検証

| 変更 | 確認方法 |
| --- | --- |
| コミット前 | `pnpm check` で Biome・型・Markdown を検査。`pnpm check:fix` には型検査が含まれません |
| 挙動や共有契約 | `pnpm test`。Storybook のみの確認は `pnpm test:storybook` |
| 利用者の操作や拡張のビルド | `pnpm e2e` でビルドして検証。既に同じ変更をビルド済みの場合のみ `pnpm e2e:only` |

ブラウザテストの初回は `pnpm exec playwright install chromium` で Chromium を準備します。E2E では固定時間の待機を避け、画面や通信の状態を検証します。待ち時間の上限は [共通定数](e2e/constants.ts) を使います。

CI の Node.js と pnpm は [共通セットアップ](.github/actions/setup-node-pnpm/action.yml) から取得します。ストアへの提出は [リリース手順](docs/chrome-web-store-release.md) に沿った別作業です。
