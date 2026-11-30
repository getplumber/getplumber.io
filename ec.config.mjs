import { defineEcConfig } from "astro-expressive-code";

/**
 * Expressive Code options. They live here rather than in astro.config.mjs because the
 * `<Code>` component (issue pages) loads the config itself and needs this file once the
 * options hold functions (theme selector, per-theme background).
 */
export default defineEcConfig({
  // One high-contrast theme per site mode (the same on every OS), switched by the
  // `.dark` class the theme toggle sets; the frame colours come from styleOverrides.
  themes: ["github-dark-high-contrast", "github-light-high-contrast"],
  themeCssSelector: (theme) => (theme.type === "dark" ? ".dark" : ":root:not(.dark)"),
  useDarkModeMediaQuery: false,
  // Ensure syntax token contrast (URLs, strings, paths) meets accessibility.
  minSyntaxHighlightingColorContrast: 5.5,
  // Figma docs terminal: tint surfaces, 8px radius (the site rule: Expressive Code adds the
  // 1px border to this radius on the outer frame, so 7px gives the 8px corner), Geist Mono,
  // flat header.
  // Light values from Docs_White: white code area, #6D6D6D at 5% header and chips, 35%
  // strokes, #2F2F2F labels.
  styleOverrides: {
    borderRadius: "7px",
    borderColor: ({ theme }) =>
      theme.type === "dark" ? "rgba(92, 98, 98, 0.25)" : "rgba(109, 109, 109, 0.35)",
    borderWidth: "1px",
    codeFontFamily: '"Geist Mono Variable", "SFMono-Regular", Menlo, Consolas, monospace',
    codeFontSize: "0.875rem",
    codeLineHeight: "1.75",
    codePaddingBlock: "1.5rem",
    codePaddingInline: "1.5rem",
    // dark: tint-5 composited over the page colour; light: white (Docs_White). Opaque, so
    // the contrast pass (minSyntaxHighlightingColorContrast) measures each theme against
    // its real surface
    codeBackground: ({ theme }) => (theme.type === "dark" ? "#101010" : "#ffffff"),
    uiFontFamily: '"InterVariable", Inter, sans-serif',
    uiFontSize: "0.875rem",
    frames: {
      shadowColor: "transparent",
      frameBoxShadowCssValue: "none",
      editorBackground: ({ theme }) =>
        theme.type === "dark" ? "rgba(92, 98, 98, 0.05)" : "transparent",
      editorTabBarBackground: ({ theme }) =>
        theme.type === "dark" ? "rgba(92, 98, 98, 0.05)" : "rgba(109, 109, 109, 0.05)",
      editorTabBarBorderBottomColor: ({ theme }) =>
        theme.type === "dark" ? "rgba(92, 98, 98, 0.25)" : "rgba(109, 109, 109, 0.35)",
      editorTabBarBorderColor: "transparent",
      editorActiveTabBackground: "transparent",
      editorActiveTabForeground: ({ theme }) => (theme.type === "dark" ? "#8d9596" : "#2f2f2f"),
      editorActiveTabIndicatorTopColor: "transparent",
      editorActiveTabIndicatorBottomColor: "#09c3c3",
      terminalBackground: ({ theme }) =>
        theme.type === "dark" ? "rgba(92, 98, 98, 0.05)" : "transparent",
      terminalTitlebarBackground: ({ theme }) =>
        theme.type === "dark" ? "rgba(92, 98, 98, 0.05)" : "rgba(109, 109, 109, 0.05)",
      terminalTitlebarBorderBottomColor: ({ theme }) =>
        theme.type === "dark" ? "rgba(92, 98, 98, 0.25)" : "rgba(109, 109, 109, 0.35)",
      terminalTitlebarDotsForeground: "#8d9596",
      terminalTitlebarDotsOpacity: "0",
      terminalTitlebarForeground: ({ theme }) => (theme.type === "dark" ? "#8d9596" : "#2f2f2f"),
      inlineButtonBackground: ({ theme }) =>
        theme.type === "dark" ? "rgba(141, 149, 150, 0.05)" : "rgba(109, 109, 109, 0.05)",
      inlineButtonBackgroundIdleOpacity: "1",
      inlineButtonBackgroundHoverOrFocusOpacity: "1",
      inlineButtonBorder: ({ theme }) =>
        theme.type === "dark" ? "rgba(141, 149, 150, 0.25)" : "rgba(109, 109, 109, 0.35)",
      inlineButtonBorderOpacity: "1",
      inlineButtonForeground: ({ theme }) => (theme.type === "dark" ? "#8d9596" : "#2f2f2f"),
      tooltipSuccessBackground: "#09c3c3",
      tooltipSuccessForeground: "#0c0c0c",
    },
  },
});
