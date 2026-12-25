# mdloom

単一のMarkdownファイルを、GFM準拠でパステルカラー調の見栄えの良い単一のHTMLファイルへ変換するCLIツール。

Markdown中のMermaid記法、またはVega/Vega-Lite仕様(```vega / ```vega-lite フェンス)の図はSVG化してHTMLへ埋め込まれ、クリックすると別タブで拡大表示できます(Diagram Viewer)。フォント/CSS(Theme)は変換時に差し替え可能です。

## インストール

npmレジストリへは公開していません。`mdloom`コマンドをグローバルに使えるようにするには、インストールスクリプトを実行してください。

```sh
curl -fsSL https://raw.githubusercontent.com/backpaper0/mdloom/main/install.sh | sh
```

内部では次のことを行っています(手元で個別に実行しても構いません)。

```sh
git clone https://github.com/backpaper0/mdloom.git ~/.mdloom
cd ~/.mdloom
npm ci     # devDependenciesも含めてインストールし、prepareスクリプト(tsup)でビルドします
npm link   # distのCLIをグローバルコマンドとしてリンクします
```

アップグレードも同じスクリプトを再実行するだけです(既にcloneされている場合は`git pull`してから再ビルド・再リンクします)。手元で個別に行う場合は、cloneしたディレクトリで`git pull && npm ci && npm link`を実行してください。

`npm install -g github:backpaper0/mdloom`のようなグローバルインストールは失敗します。`-g`インストールではdevDependencies(ビルドに必要な`tsup`)がインストールされないため、`prepare`スクリプトのビルドが失敗するためです。

インストール時に依存パッケージ`puppeteer`の`postinstall`が実行され、Mermaid記法のSVG化に使うChromiumのフルダウンロード(Linuxで約280MB)が走ります。`ignore-scripts`設定や一部のパッケージマネージャの安全設定(pnpmの`allow-scripts`等)で`postinstall`がブロックされている環境では、Chromiumのダウンロードがスキップされ、Mermaid記法を含むDocumentの変換時に実行時エラーになります。その場合は次のいずれかで対処してください。なお、Vega/Vega-Lite仕様の図のSVG化はChromiumを使わないため、この制約を受けません。

- `npx puppeteer browsers install chrome` を手動実行してChromiumを取得する
- 既存のChrome/Chromiumを使う場合は`PUPPETEER_EXECUTABLE_PATH`でその実行ファイルを指定する

インストールせずに`npx`から直接実行することもできます。

```sh
npx github:backpaper0/mdloom <input.md> -o <output.html>
```

## Getting Started

リポジトリに同梱されている`examples/example.md`をDocumentとして変換すると、GFM記法やMermaid記法・Vega/Vega-Lite仕様のDiagramがOutputへ正しく埋め込まれる様子をすぐに確認できます。

```sh
git clone https://github.com/backpaper0/mdloom.git
cd mdloom
npx mdloom examples/example.md -o example.html
```

生成された`example.html`をブラウザで開いてください。

- テキスト装飾・リスト・表などのGFM記法がHTMLへ変換されていること
- フローチャートやシーケンス図(Mermaid記法)、棒グラフや円グラフ(Vega/Vega-Lite仕様)のDiagramがOutputへ埋め込まれていること(クリックするとDiagram Viewerで別タブ表示されます)
- 「Markdownソースを表示」ボタンから、DocumentのMarkdownソースがSource Viewerで別タブ表示されること

が確認できれば、変換は正しく行われています。

## 使い方

```sh
mdloom <input.md> -o <output.html> [--theme <name>] [--css <path>] [--font <path>] [--toc]
```

- `<input.md>`: 変換対象のMarkdownファイル(Document)
- `-o, --output <output.html>`: 出力先のHTMLファイル(Output)
- `--theme <name>`: 使用するTheme名を指定します(省略時はDefault Theme)。存在しない名前を指定するとエラーになります。
- `--css <path>`: Themeの代わりに使う独自のCSSファイル(`--theme`との同時指定はエラーになります)
- `--font <path>`: フォントを差し替えるCSSファイル(フォントファイルの埋め込み自体は行わないため、`@font-face`等の記述はこのCSS側で用意してください)
- `--toc`: Documentのh2〜h3見出しへのリンクを並べたTable of Contents(目次)をOutputの先頭(Documentがh1で始まる場合はその直後)に挿入します。`--css`で独自CSSを使う場合、Table of Contentsのスタイル(`.mdloom-toc`)は独自CSS側で用意してください。

`--toc`の有無に関係なく、すべての見出しにはGitHub互換の`id`(例: `## 使い方` → `id="使い方"`)が付くため、Document内に`[使い方](#使い方)`のように書いた見出しへのリンクもOutputでそのまま機能します。

Document中に書いた`<br>`は、表のセル内を含めてOutputに改行として反映されます(属性は捨てられます)。`<br>`以外の生のHTMLタグはOutputに出力されません。

> [!NOTE]
> `<br>`で行を始めて、そのすぐ次の行に文章を続けると、GFMの仕様で全体が1つのHTMLブロックとして扱われ、文章ごとOutputに出力されません。`<br>`だけの行の後には空行を入れてください。

### 編集しながら仕上がりを確認する

`mdloom preview`は、Documentの変更に追従してブラウザの表示を更新します(Preview)。Outputのファイルは書き出しません。

```sh
mdloom preview <input.md> [--theme <name>] [--css <path>] [--font <path>] [--toc] [--port <number>] [--host <address>] [--open]
```

表示されたURL(既定では`http://localhost:4000/`)をブラウザで開いてください。終了するには`Ctrl+C`を押します。

- `--theme`・`--css`・`--font`・`--toc`: 通常の変換と同じです。
- `--port <number>`: ポート番号を指定します。使用中ならエラーになります。省略時は4000から順に、空いている番号を使います。
- `--host <address>`: 接続を受け付けるアドレスを指定します(省略時は`localhost`で、自分のマシンからだけ開けます)。`0.0.0.0`を指定すると、同じネットワークの他のマシンからも開けるようになります。
- `--open`: 起動時にブラウザを開きます。

Documentのほか、参照しているローカルの画像と、`--css`・`--font`のファイルの変更にも追従します。変換エラーは直前の表示に重ねて表示され、直すと自動で消えます。

> [!NOTE]
> 一部の共有フォルダーやネットワークドライブでは、OSから変更が通知されず、表示が更新されないことがあります。

### 表の列を折り返さないようにする

表は内容に合わせた幅になり、本文幅を超える場合は表だけが横スクロールします。特定の列を折り返したくない場合は、表の直前にHTMLコメントで指定します。

```md
<!-- mdloom-table: nowrap=1,3 -->
| 手順 | 内容 | 担当 |
| ---- | ---- | ---- |
| 変換 | Documentを用意して`mdloom`コマンドを実行する | 開発チーム |
```

- 列は左から1始まりの番号で、カンマ区切りで指定します。`nowrap`だけを書くと全列が対象になります。
- 見出しのセルも対象になります。セル内の`<br>`による改行は有効なままです。
- 存在しない列番号、書式の誤り、直後に表がないコメントは、行番号付きのエラーになります。
- `nowrap`は`--css`で独自CSSを使う場合も効きます。表の幅や横スクロールのスタイル(`.mdloom-table`)は、独自CSS側で用意してください。

### Themeの一覧とCSSの書き出し

利用可能なTheme名の一覧表示や、ThemeのCSSをファイルへ書き出したい場合は`mdloom theme`サブコマンドを使います。

```sh
mdloom theme list
mdloom theme css [name] > my-theme.css
```

## ライセンス

MIT
