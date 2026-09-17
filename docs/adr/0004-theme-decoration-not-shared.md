# 業務向けTheme追加にあたり、装飾(box-shadow/border-radius等)もThemeごとに独立してよいとする

[ADR 0003](0003-theme-self-contained-css.md)は、各Themeを共通CSS変数を持たない自己完結したCSS文字列として実装する方針を定めた。ただしこれまで追加してきたocean/forest/sunset/stoneの4Themeは、配色(CSS変数の値)のみが異なり、セレクタ構成だけでなくbox-shadowのalpha(`rgba(...,0.15)`)やborder-radius(h2:8px、pre/table/img等:12px、inline code:6px)といった装飾の量そのものは、実質的にDefault Themeと共通のまま踏襲されてきた。装飾自体をTheme間で変えてよいかどうかは、ADR 0003では明示的に扱っていなかった。

business Theme(見出しやビジネスシーンでの利用を意図したnavy/slate系の低彩度Theme)の追加にあたり、この装飾トーンの自由度を初めて実際に使う。業務文書らしい抑制の効いた見た目にするため、box-shadowのalphaを既存Themeの約半分(0.08)に、border-radiusを4px前後まで縮小し、h1のグラデーション見出しに掛けていたborder-imageを単色のborder-bottomに簡素化するなど、装飾の量・種類そのものを既存Themeの構成から変更する。

ADR 0003が定めた「各Themeは共通CSS変数を持たない自己完結したCSS文字列」という制約自体には、装飾をTheme間で揃えることを求める技術的な理由は含まれていない。そこで本ADRでは、装飾(box-shadow/border-radius/border-image等の量・有無)もCSS変数の値と同様にTheme固有の設計判断であり、既存Themeとの統一を維持すべき不変条件ではないことを明文化する。一方で、セレクタ構成(どのクラス・要素に装飾を適用するか)はADR 0003の方針通り、既存Themeと揃えたまま値のみを変える。

## Consequences

- 今後新規Themeを追加する際、配色だけでなく装飾の強さ(shadowのalpha、border-radiusの大きさ、装飾要素の有無)もTheme固有に決めてよい。既存Themeの装飾量に合わせる必要はない。
- business Themeで装飾差分を導入することは、既存4Theme(default/ocean/forest/sunset/stone)の装飾を遡及的に変更するものではない。既存Themeはそのまま維持する。
- セレクタ構成(`.markdown-body h1`等、どの要素にどのプロパティを適用するか)は引き続き全Theme共通とし、値のみがTheme間で異なる(ADR 0003の方針を継続)。
