# Kansu（巻子） - Infinite Scroll Archiver

Kansu は、無限スクロールのページから指定した情報を取り出し、ブラウザ内の IndexedDB に保存する拡張機能です。保存した内容は後から検索・整理できます。

[公式サイト](https://okathira.github.io/kansu-infinite-scroll-archiver/) ・ [使い方](https://okathira.github.io/kansu-infinite-scroll-archiver/guide/) ・ [サイトの更新手順](docs/site.md)

## できること

- CSS セレクタなどを使って、ページから取り出す情報を指定できます。
- 保存したデータを検索したり、並べ替えてページごとに表示したりできます。
- 設定とデータをインポート・エクスポートできます。

## 前提環境

主な対象ブラウザは Google Chrome です。Node.js と pnpm のバージョンは `package.json` の `engines.node` と `packageManager` に合わせます。Corepack を使う場合は `corepack enable` を実行します。

CI でも [.github/actions/setup-node-pnpm](.github/actions/setup-node-pnpm/action.yml) が同じ項目を参照します。Node.js のセットアップには `actions/setup-node` を使います。

## セットアップ

```bash
pnpm install
pnpm dev
```

## 開発コマンド

- `pnpm dev`: 開発モードを起動
- `pnpm build`: 本番ビルド
- `pnpm zip`: 拡張 ZIP を出力
- `pnpm check`: Biome の format/lint/check を実行
- `pnpm compile`: TypeScript の型チェック
- `pnpm test`: Vitest のユニットテストを実行
- `pnpm e2e`: `pnpm build` のあと Playwright の E2E を実行（`.output/chrome-mv3` の取り違え防止）
- `pnpm e2e:watch`: 同上のあと Playwright UI モード
- `pnpm e2e:only`: ビルドなしで E2E のみ（直前にビルド済みのとき／CI でアーティファクトを展開したあと）
- `pnpm lint-md`: Markdown の lint を実行
- `pnpm storybook`: Storybook（UI カタログ）を起動
- `pnpm build-storybook`: Storybook の静的ビルドを生成

拡張本体の動作確認は `pnpm dev`、デザイン確認は `pnpm storybook` を使い分ける。

### 開発時デバッグの注意点（要点）

`runtime.sendMessage` を手動で試すときは、Popup、Content Script、Options のいずれかのコンソールから送信する。Service Worker のコンソールから送ると、受信先が見つからないことがある。

IndexedDB（`kansu-archive-v1`）は、まず Popup または Options の DevTools で `Application > IndexedDB` を開いて確認する。Service Worker 側では `No IndexedDB detected` と表示されることがある。

Service Worker の DevTools では、受信ログ、例外、起動や停止の様子を確認する。詳しくは [WXT 開発モードのデバッグ・動作確認](docs/wxt-dev-debug.md) を参照。

## 依存関係の更新

依存関係のバージョンは `package.json` と `pnpm-lock.yaml` で管理する。

1. `pnpm outdated` で差分を確認する。
2. メジャーバージョンの更新は各パッケージの CHANGELOG / マイグレーションガイドを読んでから行う。
3. 範囲内だけ更新する場合は `pnpm update`。`package.json` の版を上げる場合は `pnpm dlx npm-check-updates` 等でもよい。
4. `@biomejs/biome` を上げたら `biome.json` の `$schema` を同じ版に合わせる。Tailwind v4 構文を使う CSS がある場合は `css.parser.tailwindDirectives` の要否を確認する。
5. `@playwright/test` を上げたら `pnpm exec playwright install`（CI と同様に `--with-deps` が必要な環境もある）。
6. 変更後は少なくとも `pnpm check` / `pnpm compile` / `pnpm test` / `pnpm build` / `pnpm e2e` / `pnpm lint-md` を通す。

## サプライチェーン対策

- GitHub Actions で外部のアクションを使うときは、`uses:` にコミットの SHA を40桁すべて指定する。
- 公開直後のパッケージをインストールしないよう、 `pnpm-workspace.yaml` の `minimumReleaseAge: 4320`（3日）を有効化している。
- Dependabot は `.github/dependabot.yml` で `npm` と `github-actions` の両方に `cooldown: 3 days` を設定している。
- CI の依存取得は `.github/actions/setup-node-pnpm` 内で Takumi Guard（匿名モード）を有効化してから `pnpm install` を実行する。

### Actions の更新ルール

- `uses: owner/repo@<40桁SHA>` のみで指定する。リリース名は各リポジトリ上でコミット SHA から辿る。

## ディレクトリ構成（抜粋）

- `src/entrypoints/`: WXT エントリーポイント
- `src/lib/`: 共有ロジック・ユーティリティ
- `src/components/ui/`: 再利用 UI コンポーネント
- `docs/`: 要件・実装計画・実装ガイド・ストレージ設計
- `e2e/`: Playwright の E2E テスト

## ドキュメント

- ストアの公式 URL とホームページは [公式サイト](https://okathira.github.io/kansu-infinite-scroll-archiver/)、問い合わせ先は [サポート](https://okathira.github.io/kansu-infinite-scroll-archiver/support/)、Privacy 欄は [プライバシーポリシー](https://okathira.github.io/kansu-infinite-scroll-archiver/privacy/) を指定します。
- [ポリシーの原本](store/privacy-policy.md) ・ [ストアの提出手順](docs/chrome-web-store-release.md)
- [要件定義](docs/requirements.md)
- [実装計画](docs/implementation_plan.md)
- [実装ガイド](docs/implementation_guide.md)
- [WXT 開発モードのデバッグ・動作確認](docs/wxt-dev-debug.md)
- [ストレージと DB 設計](docs/storage-and-db-design.md)

## 開発時の参照順

1. `docs/requirements.md` で要件を確認
2. `docs/implementation_plan.md` で実装方針を確認
3. `docs/implementation_guide.md` で技術仕様を確認
