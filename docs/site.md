# GitHub Pages の運用

[公式サイト](https://okathira.github.io/kansu-infinite-scroll-archiver/) は GitHub Pages の標準のプロジェクト URL で配信する。独自ドメインの設定は不要。

## 手元での確認

1. ルートで `pnpm install --frozen-lockfile` を実行する。
2. `pnpm site:preview` を実行し、表示されたローカル URL の `/kansu-infinite-scroll-archiver/` を開く。ファイルを変更したら再実行する。
3. トップ、`guide/`、`tutorial/`、`chat/`、`timeline/`、`support/`、`privacy/` を直接開き、スマートフォン幅での表示、問い合わせ先、ページ間の移動を確認する。

本棚とタイムラインでは、末尾までスクロールすると本や投稿が増えることを確認する。配信のコメント欄では、再生すると新しいコメントが届き、最新の5件だけが残ることと、一時停止できることを確認する。拡張機能から各例を開くと、画面から消えたコメントの「月明かり」や投稿の「灯台」を検索できる。ページの表示件数と拡張機能が保存した件数は別々に数える。ページ側では拡張機能の有無や保存状況を調べない。

表紙には `site/covers/` の 01〜24 の WebP 画像を書名順に使い、続巻でも同じ画像を使う。画像は公式サイトから配信する。「チュートリアルを試す」で追加する設定には表紙の抽出ルールがあり、拡張機能は `img.cover` の URL だけを保存する。

## PR のプレビュー

サイトを変更した PR では、GitHub Pages の実行画面の Artifacts から `site-preview` をダウンロードできる。保存期間は30日間。ZIP を展開し、配信のコメント欄は `chat/index.html`、タイムラインは `timeline/index.html`、本棚は `tutorial/index.html` をブラウザで開く。手元では `pnpm site:build --offline` で同じ内容を生成できる。

ファイルを直接開くと、ページの動きや例同士の移動を試せる。拡張機能の体験用設定は公式サイトの URL にだけ適用される。公開前に保存と検索の連携を確認するには `pnpm e2e` を使う。

## 更新と公開

- 各ページの本文は `site/` 内の HTML、共通部分は `site/layout.html`、見た目は `site/style.css` で変更する。プライバシーポリシーの変更は [Markdown の原本](../store/privacy-policy.md) だけに加える。サイトを公開した後も、所有権の確認に使ったタグは共通テンプレートに残す。
- `pnpm site:build` がサイト内のリンクと公開対象を検査して `site-dist/` に出力する。限定公開中のストア URL、拡張 ID、設定や保存データを掲載しない。外部の解析や広告を読み込まない。
- 初回はリポジトリの Settings → Pages → Source で GitHub Actions を指定する。PR ではビルドを検証し、main に反映されると [GitHub Pages ワークフロー](../.github/workflows/pages.yml) がサイトだけを公開する。再配信は Actions で main を指定して手動実行する。
- 公開後はログインしていないブラウザで公式サイトを開き、HTTPS 接続、CSS、アイコン、リンクを確認する。修正が必要な場合は、原因となった変更を取り消す PR を作り、再デプロイする。サイトは拡張機能の ZIP に含めず、ストアにも提出しない。
