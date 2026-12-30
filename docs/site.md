# GitHub Pages の運用

[公式サイト](https://okathira.github.io/kansu-infinite-scroll-archiver/) は GitHub Pages の標準のプロジェクト URL で配信する。独自ドメインの設定は不要。

## 手元での確認

1. ルートで `pnpm install --frozen-lockfile` を実行する。
2. `pnpm site:preview` を実行し、表示されたローカル URL の `/kansu-infinite-scroll-archiver/` を開く。ファイルを変更したら再実行する。
3. トップ、`guide/`、`tutorial/`、`chat/`、`timeline/`、`support/`、`privacy/` を直接開き、スマートフォン幅での表示、問い合わせ先、ページ間の移動を確認する。

本棚とタイムラインはスクロールでの追加を、ライブチャットは再生・一時停止と最新5件の表示を確認する。ポップアップで各例を選ぶと、消えたコメントの「月明かり」や投稿の「灯台」を検索できる。ページ側の表示件数と拡張の保存件数は独立しており、ページは拡張の有無や保存状況を取得しない。

表紙は `site/covers/` の 01〜24 の WebP を書名順に使い、続巻で再利用する。画像はサイト自身が配信し、拡張は `img.cover` の URL だけを保存する。「チュートリアルを試す」で作成する設定には、表紙の抽出ルールが含まれる。

## 更新と公開

- 本文は `site/` 配下の各 HTML、共通部分は `site/layout.html`、見た目は `site/style.css` を編集する。ポリシーは [Markdown 原本](../store/privacy-policy.md) だけを更新する。所有権確認用のタグは公開後も共通テンプレートで維持する。
- `pnpm site:build` がサイト内のリンクと公開対象を検査して `site-dist/` に出力する。限定公開中のストア URL、拡張 ID、設定や保存データを掲載しない。外部の解析や広告を読み込まない。
- 初回はリポジトリの Settings → Pages → Source で GitHub Actions を指定する。PR ではビルドを検証し、main に反映されると [GitHub Pages ワークフロー](../.github/workflows/pages.yml) がサイトだけを公開する。再配信は Actions で main を指定して手動実行する。
- 公開後はログインしていないブラウザで上記 URL を開き、HTTPS と CSS、アイコン、リンクを確認する。修正が必要な場合は原因の変更を戻す PR を作り、再デプロイする。拡張の ZIP への同梱、ストアへの提出は行わない。
