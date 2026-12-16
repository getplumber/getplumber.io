import { glob } from "astro/loaders";
import { defineCollection, reference, z } from "astro:content";

// Type-check frontmatter using a schema
const blogCollection = defineCollection({
  loader: glob({
    pattern: "**/[^_]*{md,mdx}",
    base: "./src/data/blog",
    retainBody: false,
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      // reference the authors collection https://docs.astro.build/en/guides/content-collections/#defining-collection-references
      authors: z.array(reference("authors")),
      // Transform string to Date object
      pubDate: z
        .string()
        .or(z.date())
        .transform((val) => new Date(val)),
      // Keystatic writes an unquoted YAML date, which is parsed as a Date
      updatedDate: z
        .string()
        .or(z.date())
        .optional()
        .transform((val) => (val ? new Date(val) : undefined)),
      heroImage: image(),
      // show heroImage as the large cover under the article header (monthly articles)
      showCover: z.boolean().optional(),
      categories: z.array(z.string().optional()).optional(),
      // mappingKey allows you to match entries across languages for SEO purposes
      mappingKey: z.string().optional(),
      // blog posts will be excluded from build if draft is "true"
      draft: z.boolean().optional(),
      // Optional map of heading slug -> astro-icon name for sidebar TOC (per-post only)
      tocHeadingIcons: z.record(z.string(), z.string()).optional(),
    }),
});

// authors
const authorsCollection = defineCollection({
  loader: glob({
    pattern: "**/[^_]*{md,mdx}",
    base: "./src/data/authors",
    retainBody: false,
  }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      avatar: image(),
      about: z.string(),
      email: z.string(),
      authorLink: z.string(), // author page link. Could be a personal website, github, twitter, whatever you want
    }),
});

// other pages
const pagesCollection = defineCollection({
  loader: glob({
    pattern: "**/[^_]*{md,mdx}",
    base: "./src/data/otherPages",
    retainBody: false,
  }),
  schema: () =>
    z.object({
      title: z.string(),
      description: z.string(),
      // mappingKey allows you to match entries across languages for SEO purposes
      mappingKey: z.string().optional(),
      draft: z.boolean().optional(),
    }),
});

const docsCollection = defineCollection({
  loader: glob({
    pattern: "**/[^_]*{md,mdx}",
    base: "./src/docs/data/docs",
    retainBody: false,
  }),
  schema: () =>
    z.object({
      title: z.string(),
      // Optional meta-title override for search engines; the visible H1 stays `title`
      seoTitle: z.string().optional(),
      description: z.string().optional(),
      // shown under the H1 (Figma lead paragraph); omitted pages render nothing there
      lead: z.string().optional(),
      // shown in the page footer as "Last updated" when present
      lastUpdated: z.coerce.date().optional(),
      sidebar: z
        .object({
          label: z.string().optional(),
          order: z.number().optional(),
          indent: z.boolean().optional(),
          icon: z.string().optional(),
          hidden: z.boolean().optional(),
          // within a grouped section: false lifts the page out of the section's
          // sub-list, rendering it as a direct link at the parent group level
          grouped: z.boolean().optional(), // hide from sidebar nav; page still builds (used for pages aliased into another tab)
          badge: z
            .object({
              text: z.string(),
              variant: z.enum(["note", "tip", "caution", "danger", "info"]).default("note"),
            })
            .optional(),
        })
        .optional(),
      tableOfContents: z
        .object({
          minHeadingLevel: z.number().min(1).max(6).optional(),
          maxHeadingLevel: z.number().min(1).max(6).optional(),
        })
        .optional(),
      pagefind: z.boolean().optional(),
      mappingKey: z.string().optional(),
      draft: z.boolean().optional(),
    }),
});

export const collections = {
  blog: blogCollection,
  docs: docsCollection,
  authors: authorsCollection,
  otherPages: pagesCollection,
};
