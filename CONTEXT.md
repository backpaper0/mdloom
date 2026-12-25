# mdloom

単一のMarkdownファイルを、GFM準拠でパステルカラー調の見栄えの良い単一のHTMLファイルへ変換するCLIツール。

## Language

**Document**:
変換対象となる、単一のMarkdownファイル。
_Avoid_: ソースファイル、入力ファイル

**Output**:
変換によって生成される単一のHTMLファイル。DocumentのMarkdown本文とDiagramのSVG、Imageのdata URI、Themeが1ファイルに埋め込まれている。
_Avoid_: 成果物、生成物

**Diagram**:
Document中にMermaid記法、またはVega/Vega-Lite仕様で書かれた図。変換時にSVG化され、Outputへ埋め込まれる。
_Avoid_: チャート、図表

**Diagram Viewer**:
Output内でDiagramを開くと別タブで表示される、拡大閲覧専用のビュー。
_Avoid_: プレビュー、ポップアップ

**Source Viewer**:
Output内のボタンから開くと、DocumentのMarkdownソースを別タブでプレーンテキスト表示する専用のビュー。Diagram Viewerと同じくOutput内で完結し、外部アセットに依存しない。
_Avoid_: プレビュー、ポップアップ

**Image**:
Document中に`![alt](path)`で参照されるローカル画像ファイル。変換時にdata URIへ変換され、Outputへ埋め込まれる。
_Avoid_: 画像ファイル、アセット

**Image Viewer**:
Output内でImageを開くと別タブで表示される、拡大閲覧専用のビュー。Diagram Viewer・Source Viewerと同じくOutput内で完結し、外部アセットに依存しない。
_Avoid_: プレビュー、ポップアップ

**Table of Contents**:
`--toc`指定時にOutputの先頭(Documentが見出しh1で始まる場合はその直後)へ置かれる、Documentのh2〜h3見出しへのリンクを入れ子で並べた目次。略称はTOC。
_Avoid_: 目次リスト、インデックス

**Preview**:
Documentの変更に追従して、Output相当の内容をブラウザに表示し続ける機能(`mdloom preview`)。Outputのファイルは書き出さない。Diagram Viewer・Source Viewer・Image Viewerとは別の概念であり、それらをプレビューとは呼ばない。
_Avoid_: ビューアー、開発サーバー

**Theme**:
Outputに適用されるフォントとCSSの組。変換時に差し替え可能。
_Avoid_: スタイル、スキン

**Default Theme**:
mdloomが標準で同梱する複数のThemeのうち、既定で使われるパステルカラー調のTheme。backpaper0/markserveのトーンを参考にする。
