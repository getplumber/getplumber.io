import type { DocsSidebarNavData } from "../types/configDataTypes";

/**
 * Combined sidebar navigation data for the English locale
 */
const sidebarNavData: DocsSidebarNavData = {
  /**
   * Documentation tabs configuration
   * These define the different top-level documentation section tabs
   */
  tabs: [
    {
      id: "api",
      title: "Documentation",
      description: "Plumber documentation",
      icon: "pixel/file-text",
      // Ordered list of sidebar sections for the single 'api' tab
      // The "id" of each section should match a folder in the docs content collection,
      // except 'cli' whose navLinks below drive the /docs/cli/* alias routes
      // generated in src/pages/docs/[...slug].astro:85-104.
      sections: [
        {
          id: "getting-started",
          title: "Getting Started",
        },
        {
          id: "plumber-score",
          title: "Plumber Score",
        },
        {
          id: "cli",
          title: "CLI",
          // Issues is the catalog: every control is reached from its issues (by its
          // CTRL-nnn id) and configured on the Controls configuration page.
          navLinks: [
            // Just before Configuration (order 5).
            { text: "Issues", href: "/docs/use-plumber/issues", order: 4.5 },
            // Last on purpose: the detailed walk-through of the analysis, read after the rest.
            { text: "How the analysis works", href: "/docs/cli/how-the-analysis-works" },
          ],
        },
        {
          id: "installation",
          title: "Installation",
          group: "Platform",
        },
        {
          id: "use-plumber",
          title: "Usage",
          group: "Platform",
          navLinks: [{ text: "API Reference", href: "/docs/api-reference" }],
        },
        // Last section, outside the Platform group: the v1 install guides kept
        // for existing installations (new installs use the v2 Installation section).
        // Folded by default, and opened automatically on a v1 page.
        {
          id: "legacy",
          title: "Legacy (v1)",
          collapsed: true,
        },
      ],
    },
  ],
};

export default sidebarNavData;
