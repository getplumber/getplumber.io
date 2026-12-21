import { fileURLToPath, URL } from "node:url";

import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import vercel from "@astrojs/vercel";
import keystatic from "@keystatic/astro";
import compress from "@playform/compress";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, sharpImageService } from "astro/config";
import AutoImport from "astro-auto-import";
import expressiveCode from "astro-expressive-code";
import icon from "astro-icon";

import { isDuplicatePlatformDocsSitemapUrl } from "./src/docs/js/sitemapUtils.ts";
import { getBlogLastmodByPath } from "./src/js/blogLastmod.ts";

// Truthful lastmod dates for blog posts (from frontmatter); other pages emit none
const blogLastmodByPath = getBlogLastmodByPath();

// https://astro.build/config
export default defineConfig({
  site: "https://getplumber.io",
  // The Controls page was retired (2026-10-08): customers meet controls as CTRL-nnn ids on the
  // Platform's Policies page, the issue pages carry the id, and the controls configuration
  // reference carries the fields. Both of its routes land on the issues list.
  redirects: {
    "/docs/use-plumber/controls": "/docs/use-plumber/issues",
    "/docs/cli/controls": "/docs/cli/issues",
  },
  trailingSlash: "never",
  devToolbar: {
    placement: "bottom-left",
  },
  image: {
    service: sharpImageService({
      limitInputPixels: false, // Allow processing of large images like GIFs
    }),
  },
  adapter: vercel({
    imageService: false,
  }),
  // i18n configuration must match src/config/translations.json.ts
  i18n: {
    defaultLocale: "en",
    locales: ["en"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  markdown: {
    // Astro 7's default Sätteri processor ignores `markdown.remarkPlugins`
    // (astro-auto-import injects MDX components through one) and the `gfm`
    // option. Use the unified processor so remark plugins run again and GFM
    // tables keep rendering site-wide.
    processor: unified({ gfm: true }),
    shikiConfig: {
      // Shiki Themes: https://shiki.style/themes
      theme: "css-variables",
      wrap: true,
    },
  },
  integrations: [
    // example auto import component into blog post mdx files
    AutoImport({
      imports: [
        // https://github.com/delucis/astro-auto-import
        "@components/Admonition/Admonition.astro",
        "@components/ReleaseVersions/ReleaseVersions.astro",
        "@components/OriginalAuthor/OriginalAuthor.astro",
        // article blocks (also listed in KeystaticComponents/ComponentBlocks.tsx)
        "@components/Blog/Grade.astro",
        "@components/Blog/ScoreChange.astro",
        "@components/Blog/Summary.astro",
        "@components/Blog/Figure.astro",
        "@components/Blog/Gallery.astro",
        "@components/Blog/YouTube.astro",
        "@components/Blog/LinkedInPost.astro",
        "@components/Blog/Columns.astro",
        "@components/Blog/Column.astro",
        "@components/Blog/BarChart.astro",
        "@components/Blog/LineChart.astro",
        "@components/Blog/Checklist.astro",
        "@components/Blog/Sources.astro",
        "@components/Blog/Quote.astro",
        "@components/Blog/Accordion.astro",
        "@/docs/components/mdx-components/Aside.astro",
        "@/docs/components/mdx-components/Badge.astro",
        "@/docs/components/mdx-components/Button.astro",
        "@/docs/components/mdx-components/Steps.astro",
        "@/docs/components/mdx-components/ScoreReport.astro",
        "@/docs/components/mdx-components/Tabs.astro",
        "@/docs/components/mdx-components/TabsContent.astro",
        "@/docs/components/mdx-components/TabsList.astro",
        "@/docs/components/mdx-components/TabsTrigger.astro",
        "@/docs/components/mdx-components/IssuesList.astro",
        "@/docs/components/mdx-components/ControlSurfaceFilter.astro",
        "@/docs/components/mdx-components/ControlAnchorRedirect.astro",
        "@/docs/components/mdx-components/NewControlsTable.astro",
        "@/docs/components/mdx-components/ProviderTabs.astro",
        "@/docs/components/mdx-components/Stats.astro",
        "@/docs/components/mdx-components/Card.astro",
        "@/docs/components/mdx-components/CardGrid.astro",
        "@/docs/components/mdx-components/LinkArrow.astro",
      ],
    }),
    // Expressive Code options live in ec.config.mjs: the <Code> component on the issue
    // pages loads the config itself, and ours holds functions
    expressiveCode(),
    mdx(),
    react(),
    icon(),
    keystatic(),
    sitemap({
      filter: (page) =>
        !page.includes("/animation-preview") && !isDuplicatePlatformDocsSitemapUrl(page),
      serialize: (item) => {
        const pathname = new URL(item.url).pathname.replace(/\/$/, "");
        const lastmod = blogLastmodByPath.get(pathname);
        return lastmod ? { ...item, lastmod } : item;
      },
    }),
    compress({
      HTML: true,
      JavaScript: true,
      CSS: false, // enabling this can cause issues
      Image: false, // astro:assets handles this. Enabling this can dramatically increase build times
      SVG: false, // astro-icon handles this
    }),
  ],

  vite: {
    // Astro 7 ships Vite 8 (rolldown), whose CSS resolver no longer picks up the
    // "@/" tsconfig path alias used by `@import "@/styles/..."`. Wire it explicitly.
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    plugins: [tailwindcss()],
    // stop inlining short scripts to fix issues with ClientRouter
    build: {
      assetsInlineLimit: 0,
      // Astro 7's Vite 8 defaults CSS minification to lightningcss, which can't
      // parse Tailwind's `@import "..." theme(reference)` in scoped <style> blocks.
      // Use esbuild (the pre-Vite-8 default) to keep minification working. Vite only
      // lists esbuild as an optional peer and Astro 7.3.8 stopped depending on it, so
      // esbuild is an explicit devDependency.
      cssMinify: "esbuild",
    },
  },
});
