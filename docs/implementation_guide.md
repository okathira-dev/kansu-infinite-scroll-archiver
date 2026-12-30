# Kansu: infinite scroll archiver 実装ガイド

## 1. このドキュメントの目的

このガイドでは、[機能要件](requirements.md#4-機能要件mvp)（`FR-*`）と[非機能要件](requirements.md#5-非機能要件)（`NFR-*`）をどう実装するか説明します。対象は Manifest V3 の実行モデル、データモデルと IndexedDB の設計、Content Script と Background 間のメッセージ契約、抽出・検索・ソート・インポート・エクスポートの実装方針です。

### 1.1. 位置づけと読み方（重要）

このガイドは[実装計画の基本方針](implementation_plan.md#1-基本方針)を補足する。実装や改修の判断では、[要件](requirements.md#4-機能要件mvp)、既存のソースコード、テスト、メッセージ型や入力検証で定めた契約の順に優先する。

図や箇条書きには詳細を省いた箇所がある。要件やコードと食い違う場合は、説明が古くなっている可能性もあるため、コードとテストを確認する。データベースの設計意図は[ストレージと DB 設計](storage-and-db-design.md#設計意図)を参照する。

## 2. 設計原則

### 2.1. MV3前提のイベント駆動

- Service Worker は停止後に再起動するため、グローバル変数の値が残ることを前提にしない（`NFR-10`）。
  挙動は
  [Chrome Extensions: service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
  を参照。
- 復元可能な状態はIndexedDB/`chrome.storage`へ保存する
- 処理は再入可能・冪等（同一メッセージの再処理に耐える）にする

### 2.2. 最小権限・ローカル完結

- 権限は最小化し、不要な `host_permissions` を持たない（`NFR-21`）
- 抽出データはローカル保存のみで、外部送信しない（`NFR-20`）

### 2.3. 高頻度DOM変更への耐性

- `MutationObserver` コールバックでは重い処理を直接実行しない（`NFR-03`）。
  API は
  [MDN: MutationObserver](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver)
  を参照。
- 変更通知をキュー化して、抽出処理はバッチで実行する（`FR-13`）

## 3. 技術スタック

| 領域 | 採用技術 | 用途 |
| --- | --- | --- |
| 拡張基盤 | WXT + Manifest V3 | エントリーポイント管理、ビルド |
| UI | React + Tailwind CSS + Shadcn/ui | Popup/Options/メインUI |
| 状態管理 | Zustand | UI状態とフォーム状態 |
| 永続化 | Dexie (IndexedDB) | 設定・抽出データ保存 |
| 品質 | Biome + MarkdownLint | lint/format/doc規約 |
| テスト | Vitest + Playwright（UI コンポーネントの網羅に Testing Library 等を併用しうる） | 単体/統合/コンポーネント/E2E |

## 4. アーキテクチャ

```mermaid
flowchart LR
    WebPage[Web Page DOM]
    CS[Content Script]
    BG[Background Service Worker]
    DB[(IndexedDB via Dexie)]
    Popup[Popup UI]
    Options[Options UI]

    WebPage -->|DOM変更| CS
    CS -->|抽出データ送信| BG
    BG -->|upsert/query| DB
    Popup -->|UI表示切替| CS
    Options -->|設定更新| BG
    CS -->|検索要求| BG
    BG -->|検索結果| CS
```

### 4.1. 配置とルーティング前提

- プロジェクトのソースコードは `src` 配下に集約する
- WXT のファイル構成に従い、役割ごとにエントリーポイントを分ける
  - `src/entrypoints/content/` … Content Script（エントリは `index.ts`。補助モジュールは同じディレクトリに置く。`content.ts` と `content/index.ts` を両方置かない）
  - `src/entrypoints/background.ts` … Background（Service Worker）
  - `src/entrypoints/popup/*`: ブラウザアクションUI
  - `src/entrypoints/options/*`: 設定管理UI（WXT の Options エントリ）
- 参照: <https://wxt.dev/guide/essentials/project-structure.html#adding-a-src-directory>

### 4.2. 各エントリーポイントの責務

- **Content Script**
  - ページ内でのデータ操作の主担当
  - URL 一致判定と抽出パイプライン（監視・パース・Background への送信）
  - メインUIの注入と管理（検索、検索対象項目選択、ソート、ページネーション、表示件数変更）
  - 保存済みデータの一覧表示（検索・ソート条件を受け取り、Background 経由で取得した結果の再描画）
  - Popup からのメインUI表示トグルとの連携
- **Background Service Worker**
  - メッセージルーティング
  - IndexedDBへの保存/検索
  - Popup/Optionsからのデータ要求への応答
  - インポート/エクスポート制御
- **Popup**
  - ブラウザツールバーアイコンのクリック時に表示されるUI
  - 現在タブでのメインUI表示トグル
  - Options を開く操作
- **Options**
  - サービス設定CRUD
  - データ管理（サービス単位のインポート/エクスポートを基本とし、全体操作への拡張余地を確保）

### 4.3. 共有モジュール

- 型定義（`ServiceConfig`, `ExtractedRecord`, メッセージ型など）を集約し、Content/Background/Popup/Options間で共有する
- ユーティリティ（正規化、比較関数、バリデーション）を共通化する
- 共通UIコンポーネント（例: `Toast`, `Modal`）を再利用可能な形で管理する

### 4.4. データフロー

#### 抽出・保存フロー

1. Content ScriptがDOM変更を検知し、対象要素を抽出する
2. 抽出データをBackgroundへ送信する
3. Backgroundがデータ検証後、Dexie経由でIndexedDBへupsertする

#### 検索・表示フロー

1. メインUIが表示要求または検索要求をBackgroundへ送信する
2. BackgroundがIndexedDBから条件に応じて取得する（正規化検索、ソート、ページング）
3. メインUIが受信データで再レンダリングする

#### 設定フロー

1. Options UI でサービス設定を更新する（グローバル設定 UI は後続フェーズ）
2. Options UI が Background へ保存要求を送る
3. 設定保存・取り込みともに、Service Worker でも使える `css-selector-parser` で構文を調べる。DOM があれば空の DocumentFragment でも検査する。実ページに一致する要素があるかは問わない。フィールド名は前後の空白を除いて重複を検査する。
4. Background は IndexedDB への保存結果を一度返してから表示を更新する。バッジ更新の失敗は警告に留める。設定と保存データの同時削除は両テーブルを含む単一の書き込みトランザクションで行う。

Options では削除の確認画面を開くときに、保存データも削除するかどうかの選択を初期化する。キャンセルしたときの選択を次の削除に引き継がない。

Options で保存や削除に失敗したときは、ハンドラがトーストで理由を知らせる。同じエラーをストアの `error` とトーストの両方に表示しない。一覧の取得（`fetchConfigs`）に失敗した場合などは、画面にストアの `error` を表示してよい。

設定変更の通知を受けたタブは設定を再取得し、適用する設定が変わったら監視・保留中の処理を中止してバッジを解除する。並行する取得では最後の要求だけを採用する。送信済みの抽出結果についても、書き込みと同じトランザクションで設定の存在と有効状態を確認する。

## 5. データモデル

### 5.1. 型定義（例）

```ts
export type FieldType = "text" | "linkUrl" | "imageUrl" | "regex";

export interface FieldRule {
  name: string;
  selector: string;
  type: FieldType;
  regex?: string;
}

export interface ServiceConfig {
  id: string;
  name: string;
  urlPatterns: string[];
  observeRootSelector: string;
  itemSelector: string;
  uniqueKeyField: string;
  fieldRules: FieldRule[];
  enabled: boolean;
  notificationSettings: {
    badge: { showMonitoringIndicator: boolean; showTotalSavedCount: boolean };
    toast: { enabled: boolean; showIncrementCount: boolean };
  };
  updatedAt: string;
}

export interface RecordFieldValue {
  raw: string;
  normalized: string;
}

export interface ExtractedRecord {
  serviceId: string;
  uniqueKey: string;
  extractedAt: string;
  fieldValues: Record<string, RecordFieldValue>;
}

export interface SearchQuery {
  serviceId: string;
  keyword: string;
  /** 検索照合に使うフィールド名（`fieldValues[name].normalized` のみ） */
  targetFieldNames: string[];
  sortBy: string;
  sortOrder: "asc" | "desc";
  page: number;
  pageSize: number;
}
```

### 5.2. IndexedDBスキーマ方針

動的にオブジェクトストアを増やす設計は、IndexedDBバージョン管理を複雑化しやすいため採用しません
（
[MDN: IDBDatabase.createObjectStore()](https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/createObjectStore)、
[MDN: IDBOpenDBRequest upgradeneeded](https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/upgradeneeded_event)
）。  
保存先は `kansu-archive-v1` です。新規作成時に通知の4項目を初期化し、保存時とインポート時に必須項目として検証します。

固定テーブル + 複合キーで管理します（`FR-20`, `NFR-12`）。
詳細な意図は
[storage-and-db-design.md の「固定ストアとバージョン管理」](storage-and-db-design.md#固定ストアとバージョン管理)
を参照。

```ts
db.version(1).stores({
  serviceConfigs: "&id",
  records: "&[serviceId+uniqueKey], serviceId",
});
```

- 重複防止: `records` の主キーを `"[serviceId+uniqueKey]"` にする
- 保存性能: 複数件保存は `bulkPut` + transaction を使う（`NFR-04`）。
  `bulkPut` の挙動は
  [Dexie: Table.bulkPut()](https://dexie.org/docs/Table/Table.bulkPut())
  を参照。
- 注意: `bulkPut` をtransaction外で使うと部分成功が残る可能性があるため、原則transactionで囲む

### 5.3. データ構造の関係（概念）

```mermaid
erDiagram
    SERVICE_CONFIG ||--o{ FIELD_RULE : has
    SERVICE_CONFIG ||--o{ RECORD : owns
    RECORD ||--o{ RECORD_FIELD_VALUE : "fieldValues"
```

- `SERVICE_CONFIG`: サービスごとの抽出設定（URL、セレクタ、主キー定義）
- `FIELD_RULE`: 各フィールドの抽出ルール（text/link/image/regex）。設定上の配列キーは `fieldRules`
- `RECORD`: 抽出結果 1 件（`serviceId`, `uniqueKey`, `extractedAt` とフィールド値のマップ）
- `RECORD_FIELD_VALUE`: フィールド名ごとの `raw`（表示用）と `normalized`（検索用）。永続化上は `ExtractedRecord.fieldValues` のエントリとして格納

## 6. メッセージ契約

### 6.1. メッセージ型（契約）

```ts
export type RequestMessage =
  | { type: "records/bulkUpsert"; payload: { records: ExtractedRecord[] } }
  | { type: "records/search"; payload: SearchQuery }
  | { type: "configs/list" }
  | { type: "configs/save"; payload: ServiceConfig }
  | { type: "data/export"; payload: { serviceId: string } }
  | { type: "data/import"; payload: ImportPayload };

export type ResponseMessage<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; details?: unknown } };
```

- 実装ファイル:
  - `src/lib/messages/contracts.ts`（request/response 契約）
  - `src/lib/messages/parser.ts`（メッセージ payload 検証）
  - `src/lib/types/validation.ts`（`ServiceConfig`・検索条件・import/export の型ガード）

### 6.2. ハンドラ実装ルール

- `onMessage` で非同期応答する場合、互換性のため `return true` + `sendResponse` を基本にする（
  [Chrome Extensions: messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging)
  ）。
- Promise返却による応答は利用可能な環境が広がっているが、互換性差を吸収する実装を優先する
- 返却値は必ずシリアライズ可能なJSONに限定する
- 検証失敗時は `VALIDATION_ERROR` を返し、`details` に検証エラー配列（`field`, `message`）を含める

### 体験用の設定

ポップアップで「チュートリアルを試す」を押すと、選んだ例の識別子を `configs/prepareTutorial` で送る。本棚、配信のコメント欄、タイムラインには、それぞれ専用の URL と設定 ID がある。初回は IndexedDB の同じトランザクションで設定の有無を確認して登録する。登録後に決まった URL を新しいタブで開く。インストール時や更新時に自動では開かない。

同じ ID の設定が無効になっている場合や、別の URL が登録されている場合は、設定の確認を案内する。体験用の設定もほかのサービスと同様に編集・削除できる。

体験ページは架空の本、コメント、投稿をローカルで生成する。各体験ページの固定 URL に限り、専用の有効な設定を広域の URL パターンより優先する。拡張は通常の DOM 抽出経路だけを使い、設定や保存データをページに渡さない。

## 7. 抽出エンジン設計（Content Script）

### 7.1. 起動シーケンス

1. 現在URLに一致する `ServiceConfig` を取得（`FR-01`）
2. 対象設定が有効なら監視開始
3. 監視開始直後に初回抽出を実行（`FR-10`）
4. 初回保存中も DOM の追加を受け付け、保存完了後にまとめて再抽出する。初回と再抽出は同じ `MutationBatchProcessor` で順に実行する（`FR-11`、`FR-13`）

### 7.2. MutationObserver最適化

- 監視対象は `observeRootSelector` 配下に限定
- 変化通知はキューへ積み、`setTimeout` または `requestAnimationFrame` で一定間隔に集約
- コールバック内でレイアウト計算を誘発する処理を避ける
- UI非表示や対象外ページ遷移時は `disconnect()` する

### 7.3. 抽出アルゴリズム（擬似手順）

1. `itemSelector` で候補要素を取得
2. 各 `FieldRule` を評価し値を抽出
3. `uniqueKeyField` から主キーを生成
4. `fieldValues[fieldName] = { raw, normalized }` を生成
5. `records/bulkUpsert` をBackgroundへ送信

## 8. 検索・ソート・ページネーション

### 8.1. 文字列正規化

- 検索語/対象文字列ともに `String.prototype.normalize("NFKC")` を適用
  （
  [MDN: String.prototype.normalize()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize)
  ）。
- かな差吸収のため `wanakana.toHiragana` を適用し、`passRomaji: true` / `convertLongVowelMark: false` を固定して英字の過変換と長音の過展開を避ける
- JSON 取り込み時も `raw` から正規化し直す。正規化は保存時に `fieldValues.*.normalized` へ事前計算し、検索時は `targetFieldNames` の対象だけ照合する（`FR-21`, `NFR-01`）
- 辞書同梱は行わず、自動読み変換（漢字→かな）は対象外とする

### 8.2. ソート

- 文字列比較は `Intl.Collator("ja", { numeric: true, sensitivity: "base" })` を再利用
  （
  [MDN: Intl.Collator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator)
  ）。
- 不変性維持のため `toSorted()`（またはコピー後sort）を利用する

### 8.3. ページング

- DB取得時に `offset`/`limit` を適用
- 検索条件変更時はページを先頭に戻す
- 1ページ件数は設定可能（`FR-23`）

### 8.4. メイン UI の検索と契約の分界

- **Background 経路**: `validateSearchQuery` により、`targetFieldNames` が空の `SearchQuery` は不正として拒否する（メッセージ契約上も空配列は許容しない）。
- **Content / メイン UI**: `serviceId`、`sortBy`、`targetFieldNames` のいずれかが空の場合など、検索できないときは `records/search` を送らず、クライアント側のストアで検索結果を空に戻す。画面での「対象フィールドなし」の表示と API での検証を分ける。
- **インクリメンタル検索の競合**: 入力デバウンス等で複数の `sendMessage` が重なる場合、古い応答が新しい結果を上書きしないよう、ストア側でリクエスト世代などの打ち消しを行う。

## 9. インポート/エクスポート

### 9.1. 形式

```json
{
  "schemaVersion": 2,
  "service": {},
  "records": [],
  "meta": {
    "exportedAt": "ISO-8601 string"
  }
}
```

### 9.2. ルール

- `schemaVersion` は 2 のみ受け付ける。通知設定を含む必須項目と、全レコードの `serviceId` が `service.id` と一致することを保存前に検証する（`FR-41`）。未対応の形式は `UNSUPPORTED_SCHEMA_VERSION` で判定する。
- 主キー衝突時はupsertで統一（`FR-42`）
- 1サービス単位でtransaction実行し、途中失敗時はロールバック

### 9.3. ランタイム検証の実装方針（将来含む）

- ファイルから読み込んだ JSON は、パース直後には `unknown` または同等の未検証の型として扱う。構造を検証せずに `as ImportPayload` などで型を指定するのは避ける。
- 手書きの検証でも、上記の手順を段階的に実行すれば要件を満たせる。スキーマが増えたら、周辺ツールや利用慣行が充実した Zod や、バンドルを最適化しやすい Valibot などへの移行を検討する。
- スキーマライブラリを使う場合は、次の方法を推奨する。
  - `schemaVersion` ごとに別スキーマを定義し、`safeParse` / 同等 API で分岐する。
  - ライブラリ固有のエラー表現を、既存の検証エラー配列（例: `field`, `message`）へ変換してから `VALIDATION_ERROR` の `details` に載せる。
- ダウンロード時には、ファイル名にパスの区切り文字が混じらないようにする。ファイル名を整える処理は型の検証と分ける。

## 10. セキュリティ・権限設計

- 権限は用途ベースで最小化（`storage`, `scripting`, 必要最小限のhost許可）
- 外部通信を行わない構成を原則とする（`NFR-20`）
- インポートJSONはサイズ上限・構造検証を行う（`NFR-23`）
- CSP違反となる動的コード実行（`eval` 等）を行わない
- **Content Script の注入範囲**: 実装では `matches` を広く取りうるが、`NFR-21`（最小権限）に照らし、リリース前に対象 URL と `host_permissions` を再評価する（実装計画 Phase 6 の権限見直しと一体で扱う）。

## 11. テスト戦略

### 11.1. ユニット/統合（Vitest）

- 抽出ロジック（field type別）
- 正規化ロジック（NFKC、かなfold）
- DB upsert/search/pagination
- メッセージハンドラの異常系

### 11.2. E2E（Playwright）

- 拡張はpersistent contextで起動（
  [Playwright: Chrome extensions](https://playwright.dev/docs/chrome-extensions)
  ）。
- MV3 Service Worker取得（`context.serviceWorkers()`）をfixture化
- Popup から Options、Content Script へ進む主な操作のテストを自動化
- CI上でも再現できるシナリオのみを必須ケースにする

### 11.3. コンポーネント

- フォーム・一覧・通知などの UI は、**Vitest + React Testing Library** で補う選択肢がある。導入時は依存に `@testing-library/react` 等を追加する。

### 11.4. 主要 UI 要件とテストの対応（参照用）

| 要件 | 実装の主な所在 | 主なテスト |
| --- | --- | --- |
| `FR-21` | `RecordRepository.search` / 正規化 / メイン UI `SearchBar` / `searchStore` | 単体（正規化・リポジトリ・`searchStore`）、E2E `mainUiSearch` |
| `FR-22` | リポジトリソート / メイン UI | 単体、E2E `mainUiSearch` |
| `FR-23` | ページネーション UI / リポジトリ | 単体、E2E `mainUiSearch` |
| `FR-30` | Popup / Content のメイン UI トグル | E2E `popup.spec.ts` |
| `FR-31` | Options の CRUD | E2E `optionsCrud.spec.ts` |
| `FR-32` | `sonner` 等のトースト（メイン UI・Options） | コンポーネント・手動確認 |
| `FR-33` | メイン UI のキーボードショートカット（例: Alt+矢印） | 単体 E2E は任意。利用者向け説明の有無は製品方針で決める |

## 12. 運用・計測

- 主要操作（検索、ソート、抽出バッチ）の処理時間を開発時に計測可能にする
- パフォーマンス劣化を検知しやすいように、テストデータセット（例: 5,000件）を固定化する
- 障害調査向けに、開発モード限定のデバッグログレベルを用意する

### 12.1. 開発運用ポリシー

- バージョン管理はGit/GitHubを利用する
- ブランチ戦略はGitHub Flow（`main` を常にデプロイ可能に保つ）を採用する
- コミットメッセージはConventional Commits準拠とする

## 13. 要件トレーサビリティ（抜粋）

- `FR-01`〜`FR-03`: 4章, 5章, 6章
- `FR-10`〜`FR-13`: 7章
- `FR-20`〜`FR-23`: 5章, 8章
- `FR-30`〜`FR-33`: 4章, 8章（8.4）, 11章（11.4 の表）
- `FR-40`〜`FR-42`: 9章
- `NFR-01`〜`NFR-04`: 5章, 7章, 8章
- `NFR-10`〜`NFR-12`: 2章, 6章
- `NFR-20`〜`NFR-23`: 2章, 9章, 10章
- `NFR-30`〜`NFR-31`: 3章, 11章, 12章

## 14. 参考（ベストプラクティス）

- [Chrome Extensions: service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)
- [Chrome Extensions: messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging)
- [Chrome Web Store: best practices](https://developer.chrome.com/docs/webstore/best-practices)
- [MDN: MutationObserver](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver)
- [MDN: String.prototype.normalize](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/normalize)
- [MDN: Intl.Collator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator)
- [Playwright: Chrome extensions](https://playwright.dev/docs/chrome-extensions)
- [Dexie: Table.bulkPut()](https://dexie.org/docs/Table/Table.bulkPut())

## ページ内のフローティングパネル

Shadow DOM 内の手動ポップオーバーでパネルと Select の描画先を同じトップレイヤーに置く。ポップオーバー自体は寸法を持たず、外側のクリックはホストページへ届く。パネルのヘッダーと操作辺はスクロール領域から分離する。位置と寸法は開いている間だけ保持し、画面のリサイズ時に表示範囲へ収める。

## 検索結果の表示

列の表示順はサービスごとに画面上で管理し、抽出ルールや検索クエリには書き戻さない。検索語を入力したときだけ検索を遅らせ、ページ移動や並べ替えではすぐに検索する。

保存した URL のうち、リンクにするのは認証情報を含まない HTTP(S) の URL に限る。現在のページに読み込み済みの画像があれば、canvas に縮小して描画する。保存した値は画像の src に指定しない。画像がない場合も URL は残す。

## 保存データを閲覧する画面

`src/components/archive/ArchiveBrowser` がサービスの選択と検索を担い、`ArchiveView` が表と検索条件を描画する。ページ内では初期選択時のみ閲覧先に合う設定を優先する。選択変更時は検索条件を初期化し、前のサービスへの応答を破棄する。監視の有効・無効は保存済みデータの閲覧に影響しない。

ポップアップでは検索条件を初期状態で折りたたむ。別ウィンドウは拡張内の `archive.html` を開き、ポップアップとは独立して検索状態を保持する。どの画面も同じメッセージ経由で端末内のデータを参照する。

「再読み込み」でサービス設定を再取得し、選択中のサービスで再検索する。削除されたフィールドは検索対象から除外し、選択した項目がすべて消えた場合は現在の全項目に戻す。選択中のサービス自体が消えた場合は初期選択に戻る。
