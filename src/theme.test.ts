import { describe, expect, it } from "vitest";
import {
  BUSINESS_THEME_CSS,
  DEFAULT_THEME_CSS,
  FOREST_THEME_CSS,
  getThemeCss,
  listThemeNames,
  OCEAN_THEME_CSS,
  STONE_THEME_CSS,
  SUNSET_THEME_CSS,
} from "./theme.js";

describe("getThemeCss", () => {
  it("resolves the registered Theme names", () => {
    expect(getThemeCss("default")).toBe(DEFAULT_THEME_CSS);
    expect(getThemeCss("ocean")).toBe(OCEAN_THEME_CSS);
    expect(getThemeCss("forest")).toBe(FOREST_THEME_CSS);
    expect(getThemeCss("sunset")).toBe(SUNSET_THEME_CSS);
    expect(getThemeCss("stone")).toBe(STONE_THEME_CSS);
    expect(getThemeCss("business")).toBe(BUSINESS_THEME_CSS);
  });

  it("returns undefined for an unknown theme name", () => {
    expect(getThemeCss("nope")).toBeUndefined();
  });

  it.each(["constructor", "toString", "hasOwnProperty", "__proto__"])(
    "returns undefined for the Object.prototype property name %s",
    (name) => {
      expect(getThemeCss(name)).toBeUndefined();
    },
  );

  it("lists exactly the registered theme names", () => {
    expect(listThemeNames()).toEqual([
      "default",
      "ocean",
      "forest",
      "sunset",
      "stone",
      "business",
    ]);
  });

  it.each(listThemeNames())(
    "styles the Table of Contents in the %s Theme",
    (name) => {
      const css = getThemeCss(name);
      expect(css).toContain(".markdown-body .mdloom-toc {");
      expect(css).toContain(".markdown-body .mdloom-toc-title {");
    },
  );

  it.each(listThemeNames())(
    "sizes tables to their content and scrolls wide ones in the %s Theme",
    (name) => {
      const css = getThemeCss(name);
      expect(css).toMatch(
        /\.markdown-body \.mdloom-table \{[^}]*width: fit-content;[^}]*max-width: 100%;[^}]*overflow-x: auto;/,
      );
      expect(css).not.toMatch(/\.markdown-body table \{[^}]*width:/);
    },
  );
});
