# Business Theme: color conventions & decoration restraint

## Question

Issue #29 will add a new "business" Theme to mdloom (alongside default/ocean/
forest/sunset/stone) aimed at business proposal / corporate-document output.
Before that ticket picks exact hex values, this note establishes sensible
*ranges* for a navy/gray/slate palette, the minimum text-contrast guideline to
respect, and the general decoration posture (border-radius, box-shadow)
expected of business/enterprise design versus the playful, rounded,
shadow-heavy style of the existing Themes. It does not pick final hex values —
that is issue #29's job. Deep WCAG/accessibility auditing is out of scope;
only the simple numeric contrast-ratio rule is needed here.

## Summary / Recommendation

- **Base neutrals (headings/dark elements):** dark navy/slate colors in
  real-world corporate/enterprise design systems commonly land around
  **10–20% lightness** with **saturation roughly 25–50%** when the hue is a
  true "navy" blue, or **15–35% lightness / ~5–35% saturation** when the hue
  is pulled toward neutral gray-slate rather than blue. A safe target range
  for a "business" Theme's darkest text/heading colors: **~12–35% lightness,
  ~5–35% saturation**, hue anchored in the blue/blue-gray band (roughly
  205–260° on the HSL wheel) rather than a saturated primary blue.
- **Backgrounds:** near-white, very low-saturation grays, typically
  **95–99% lightness, 0–5% saturation** (essentially neutral, with at most a
  faint cool or warm cast).
- **Minimum text contrast ratio:** **4.5:1** for normal text, **3:1** for
  large-scale text (≥18pt, or ≥14pt bold), per **WCAG Success Criterion 1.4.3
  Contrast (Minimum), Level AA** —
  <https://www.w3.org/TR/WCAG21/#contrast-minimum> (unchanged in WCAG 2.2:
  <https://www.w3.org/TR/WCAG22/#contrast-minimum>). This is the one numeric
  rule to keep in mind when the next ticket picks final foreground/background
  hex pairs; no broader accessibility audit is needed.
- **Decoration:** business/enterprise design consistently trends toward
  *smaller* border-radius (sharper, more geometric corners) and *subtle-to-
  absent* box-shadow, compared to consumer/playful UI which favors large
  radii and pronounced, colorful shadows. For mdloom's existing Theme format,
  this means the business Theme should use border-radius and box-shadow
  values noticeably smaller/lighter than `STONE_THEME_CSS` (which is already
  the most restrained existing Theme, at 12px/8px/6px radii and
  `rgba(...,0.15)` shadows) — e.g. tighter radii and lower shadow
  opacity/blur, or dropping shadow entirely on some elements.

## Findings

### 1. Text contrast ratio — primary source: W3C WCAG

Fetched directly from the W3C spec at
<https://www.w3.org/TR/WCAG21/#contrast-minimum> (Success Criterion 1.4.3
Contrast (Minimum), Level AA):

- Normal text and images of text: contrast ratio of **at least 4.5:1**.
- Large-scale text and images of large-scale text: contrast ratio of **at
  least 3:1**.
- "Large-scale" text is defined as at least 18 point, or 14 point bold, or an
  equivalent size for CJK fonts (relevant to mdloom, which ships CJK-capable
  fonts in its font stack).

This criterion is unchanged between WCAG 2.0/2.1/2.2 (Level AA, SC 1.4.3);
the WCAG 2.2 version lives at
<https://www.w3.org/TR/WCAG22/#contrast-minimum>. The related technique page
(secondary/explanatory, still W3C-hosted) restates the same numbers in
worked-example form: <https://www.w3.org/WAI/WCAG22/Techniques/general/G18>.
No deeper AAA-level (7:1) research was done — out of scope per the task.

Practical takeaway for issue #29: whatever `--business-text` /
`--business-bg` and `--business-heading` / `--business-bg` pairs get chosen,
they should be checked against 4.5:1 (body text) and 3:1 (large headings) —
a simple calculator/tool check is enough, no full audit.

### 2. Navy/gray/slate saturation & lightness ranges — design-system evidence

**Tailwind CSS `slate` and `gray` palettes** (official docs,
<https://tailwindcss.com/docs/colors>, current v4 OKLCH-defined scale; hex
values cross-checked against the widely-mirrored v3 hex table, e.g.
<https://tailwindcolor.com/v3/slate>). These are open-source but very widely
adopted as a de facto neutral-palette reference in corporate/SaaS product UI:

| token | hex | HSL (approx.) |
|---|---|---|
| slate-50 (bg) | `#f8fafc` | ~210°, 40% S, 98% L |
| slate-100 (bg) | `#f1f5f9` | ~210°, 40% S, 96% L |
| slate-800 (dark/heading) | `#1e293b` | ~217°, 33% S, 17% L |
| slate-900 (darkest) | `#0f172a` | ~222°, 47% S, 11% L |
| gray-50 (bg) | `#f9fafb` | ~210°, 20% S, 98% L |
| gray-800 (dark/heading) | `#1f2937` | ~215°, 28% S, 17% L |

(HSL figures above computed from the published hex values; Tailwind's own
docs now express the palette in OKLCH, but the resulting sRGB hex values are
unchanged from the widely-used v3 table.)

Reading across these: the "dark" end of a navy/slate neutral scale used for
headings/text-on-light sits around **11–17% lightness** and **28–47%
saturation** — slightly more saturated than the round "15–35%" heuristic at
its darkest (slate-900), but squarely inside it for the more commonly used
slate-800/gray-800 shades. The "light background" end sits at **96–98%
lightness** and **0–5% functional saturation** (Tailwind's neutrals carry a
faint ~20-40% HSL saturation number only because of a slight blue cast at
very high lightness — visually these read as near-white/near-gray).

**IBM Carbon Design System** (official docs,
<https://carbondesignsystem.com/elements/color/overview/> and
<https://github.com/carbon-design-system/carbon/blob/main/docs/guides/colors.md>):
Carbon's neutral **Gray** family and core **Blue** family (Blue 60 = `#0f62fe`
as the primary interactive/action color) are the dominant palette in IBM's
enterprise product UI, with Blue ranging from `Blue-10 #edf4ff` (near-white)
to `Blue-100 #051243` (near-black navy). Carbon documents color via
role-based tokens (`$text-02`, etc.) rather than raw hex in its guide pages,
but the shipped scale confirms the same shape as Tailwind's: very light,
low-chroma backgrounds at one end and near-black, moderately saturated
navy/blue at the other, with the brightest "action" blue (Blue 60,
`#0f62fe`) reserved for interactive accents rather than body backgrounds or
large surfaces.

**Secondary/supporting evidence (design-trend articles, not primary
sources):** searches on navy-blue branding (e.g. Wix's color-symbolism page,
Figma's "Navy Blue" color reference, and multiple color-psychology/marketing
articles) consistently describe navy blue as the default "trust/authority"
choice for finance, law, and enterprise-technology branding, typically paired
with white/near-white and used at low-to-moderate saturation rather than as
a saturated, high-chroma blue. This is consistent (but secondary, marketing-
oriented) confirmation of the design-system evidence above, not a numeric
source in itself.

### 3. Decoration restraint — border-radius / box-shadow trend

No single W3C-grade primary spec covers "how rounded should corporate UI be,"
so this is necessarily sourced from design-system precedent and secondary
design-trend writing:

- Corporate/enterprise design systems (Carbon, and Tailwind's own default
  component recipes) generally default to **small, consistent border-radius
  values (2–8px)** for cards/inputs/buttons, reserving larger radii (12px+)
  and pronounced shadows for marketing/consumer-facing surfaces.
- General CSS design-pattern write-ups on border-radius and box-shadow (e.g.
  Modern CSS Solutions' "Expanded Use of box-shadow and border-radius",
  <https://moderncss.dev/expanded-use-of-box-shadow-and-border-radius/>, and
  Telerik's border-radius design-system guidance,
  <https://www.telerik.com/design-system/docs/foundation/border-radius/>)
  describe border-radius magnitude as a direct lever on perceived tone:
  smaller/sharper corners read as more traditional/professional, larger
  radii read as modern/friendly/playful. These are secondary sources
  (practitioner blogs / design-tool docs), offered as supporting color for a
  trend that is otherwise visible directly in the design-system evidence
  above.
- The practical implication for mdloom: business-document readers expect
  restraint — flatter surfaces, thin/no shadow, and tight corner radii — as
  a visual signal of seriousness, in contrast to the pastel/ocean/forest/
  sunset Themes' soft, rounded, drop-shadowed cards.

## Bridge to the existing Theme implementation (ADR 0003 / `src/theme.ts`)

Per `docs/adr/0003-theme-self-contained-css.md`, every Theme is a fully
self-contained CSS string with no cross-Theme shared variables — a new
`BUSINESS_THEME_CSS` constant, following the exact same `:root` variable
naming convention (`--business-bg`, `--business-text`, `--business-heading`,
`--business-accent`, `--business-border`, `--business-link`,
`--business-code-bg`, `--business-quote-bg`, `--business-shadow`, etc., as
seen in `STONE_THEME_CSS` in `src/theme.ts`) and the same selector structure
as `DEFAULT_THEME_CSS`/`STONE_THEME_CSS`, with only the color values and a
few decoration values (border-radius, box-shadow) changed.

`STONE_THEME_CSS` is today's closest analog — a low-saturation gray/beige
theme — and is a useful concrete baseline for issue #29:

- Its heading color `#6b6b63` computes to roughly **HSL(60°, 4%, 40%)** —
  i.e. STONE is *not* dark by the "12–35% lightness" business-navy range
  above; it's a mid-lightness, essentially hue-neutral gray/beige, not a
  navy. A business Theme should push its dark/heading color noticeably
  *darker* (toward 15–30% lightness) and shift the hue into the blue/slate
  band (~205–260°) rather than the warm neutral hue STONE uses, while
  keeping saturation similarly restrained (roughly 15–35%, matching or
  slightly exceeding STONE's near-zero saturation, per the slate-800/gray-800
  evidence above).
- STONE's decoration is already the mildest of the five existing Themes:
  `border-radius: 12px` (pre/table/img), `8px` (h2), `6px` (inline code), and
  `box-shadow` using `rgba(120, 118, 110, 0.15)`. Per the restrained-
  decoration trend above, a business Theme should go further: smaller radii
  across the board (e.g. single-digit px, or 0 on some elements) and a
  lighter/absent box-shadow (lower alpha than STONE's 0.15, smaller
  blur/offset, or `box-shadow: none` on non-interactive elements), while
  keeping STONE's existing selector/property structure intact (ADR 0003:
  only values change between Themes, not selectors).

Issue #29 can act on this directly: pick concrete hex values inside the
lightness/saturation ranges above (dark navy/slate ~12–35% L / ~15–35% S for
text/headings, near-white ~95–99% L / 0–5% S for backgrounds), verify the
chosen text-on-background pairs clear 4.5:1 (body) / 3:1 (large headings),
and author `BUSINESS_THEME_CSS` as a new self-contained constant with
smaller radii and a lighter/no box-shadow than `STONE_THEME_CSS`.

## Sources

**Primary:**

- [WCAG 2.1 — Success Criterion 1.4.3 Contrast (Minimum)](https://www.w3.org/TR/WCAG21/#contrast-minimum) — W3C Recommendation. The authoritative source for the 4.5:1 / 3:1 numbers and the "large-scale text" definition used above.
- [WCAG 2.2 — Success Criterion 1.4.3 Contrast (Minimum)](https://www.w3.org/TR/WCAG22/#contrast-minimum) — W3C Recommendation. Confirms the same criterion is unchanged in the current WCAG version.
- [WCAG technique G18: Ensuring that a contrast ratio of at least 4.5:1 exists](https://www.w3.org/WAI/WCAG22/Techniques/general/G18) — W3C-hosted explanatory technique for SC 1.4.3 (still first-party W3C, more explanatory/secondary in character than the normative SC text itself).
- [Tailwind CSS — Colors](https://tailwindcss.com/docs/colors) — official documentation for the `slate`/`gray` neutral palettes used as design-system evidence for lightness/saturation ranges.
- [IBM Carbon Design System — Color overview](https://carbondesignsystem.com/elements/color/overview/) and [carbon-design-system/carbon `docs/guides/colors.md`](https://github.com/carbon-design-system/carbon/blob/main/docs/guides/colors.md) — official IBM enterprise design-system documentation for the Gray/Blue token families.

**Secondary (design-trend / practitioner sources, used only as supporting color, not for numeric guidance):**

- [Tailwind v3 Slate hex reference](https://tailwindcolor.com/v3/slate) — third-party mirror used to cross-check hex values against Tailwind's current OKLCH-defined docs.
- [Wix — The meaning behind the color Navy Blue](https://www.wix.com/wixel/colors/symbolism/navy-blue) — marketing/branding write-up on navy's association with trust/authority in corporate branding.
- [Figma — Navy Blue color reference](https://www.figma.com/colors/navy-blue/) — design-tool color reference page.
- [Modern CSS Solutions — Expanded Use of `box-shadow` and `border-radius`](https://moderncss.dev/expanded-use-of-box-shadow-and-border-radius/) — practitioner article on how radius/shadow magnitude signals design tone.
- [Telerik Design System — Border Radius foundation docs](https://www.telerik.com/design-system/docs/foundation/border-radius/) — design-system documentation on border-radius as a tone lever.
