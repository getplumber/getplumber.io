/**
 * * Keystatic Collection definitions that can take in languages and return the correct content
 * This makes it much cleaner to work with content in different languages
 */

import ComponentBlocks from "@components/KeystaticComponents/ComponentBlocks";
import { mdxWithRaw } from "@components/KeystaticComponents/rawMdx";
import { locales } from "@config/siteSettings.json";
import {
  collection,
  fields,
  // singleton,
} from "@keystatic/core";

/**
 * * Blog posts collection
 * This gets used by Astro Content Collections, so if you update this, you'll need to update the Astro Content Collections schema
 */
const Blog = (locale: (typeof locales)[number]) =>
  collection({
    label: `Blog (${locale.toUpperCase()})`,
    slugField: "title",
    path: `src/data/blog/${locale}/*/`,
    columns: ["title", "pubDate"],
    entryLayout: "content",
    format: { contentField: "content" },
    schema: {
      title: fields.slug({
        name: { label: "Title", validation: { isRequired: true } },
        slug: {
          label: "SEO-friendly slug",
          description: "Never change the slug once a file is published!",
        },
      }),
      description: fields.text({
        label: "Description",
        description:
          "Shown under the title, on the cards and in search results. Up to 400 characters; search engines show about the first 160, so put the essential there.",
        multiline: true,
        validation: { isRequired: true, length: { min: 1, max: 400 } },
      }),
      draft: fields.checkbox({
        label: "Draft",
        description: "Drafts are visible with `npm run dev` only, never on the published site.",
      }),

      authors: fields.array(
        fields.relationship({
          label: "Post author",
          collection: `authors`,
          validation: { isRequired: true },
          // authors field in keystatic.config.tsx must match the collection name here (like "authorsEN" or "authorsFR")
          // collection: `authors${locale.toUpperCase()}`,
        }),
        {
          label: "Authors",
          validation: { length: { min: 1 } },
          itemLabel: (props) => props.value || "Please select an author",
        },
      ),
      pubDate: fields.date({
        label: "Publish Date",
        description:
          "With a future date, the post stays hidden until the first deploy on or after that day.",
        defaultValue: { kind: "today" },
        validation: { isRequired: true },
      }),
      updatedDate: fields.date({
        label: "Updated Date",
        description: "If you update this post at a later date, put that date here.",
      }),
      heroImage: fields.image({
        label: "Hero Image",
        description: "PNG or JPG, landscape. Used on the cards and as the social preview.",
        publicPath: "../",
        validation: { isRequired: true },
      }),
      showCover: fields.checkbox({
        label: "Show the hero image as a cover",
        description:
          "Displays the hero image full width under the article header. For the monthly articles that have a cover image; leave off otherwise.",
        defaultValue: false,
      }),
      categories: fields.array(fields.text({ label: "Category" }), {
        label: "Categories",
        description:
          "Blog filter ids (case-sensitive): Customer Story, releases-platform (platform release notes), releases-cli (CLI / open-source releases), Guide, News. Legacy value `Releases` in URLs redirects to releases-platform.",
        itemLabel: (props) => props.value,
        // validation: { length: { min: 1 } },
      }),
      mappingKey: fields.text({
        label: "Mapping Key",
        description: "This is used to map entries between languages.",
      }),
      // set by hand in the MDX file: kept as is when the post is saved from Keystatic
      tocHeadingIcons: fields.ignored(),
      content: mdxWithRaw({
        label: "Content",
        description: "Start headings at level 2: the title is already the page's H1.",
        options: {
          bold: true,
          italic: true,
          strikethrough: true,
          code: true,
          heading: [2, 3, 4, 5, 6],
          blockquote: true,
          orderedList: true,
          unorderedList: true,
          table: true,
          link: true,
          image: {
            // Keystatic appends the slug to both: files live in the post folder and are written as
            // ../<slug>/<file>. It cannot read ./<file> (the image is turned into text on save).
            directory: `src/data/blog/${locale}/`,
            publicPath: "../",
            // schema: {
            //   title: fields.text({
            //     label: "Caption",
            //     description:
            //       "The text to display under the image in a caption.",
            //   }),
            // },
          },
          divider: true,
          codeBlock: true,
        },
        components: ComponentBlocks,
      }),
    },
  });

/**
 * * Authors collection
 * This gets used by Astro Content Collections, so if you update this, you'll need to update the Astro Content Collections schema
 */
const Authors = (locale: (typeof locales)[number] | "") =>
  collection({
    label: `Authors ${locale === "" ? "" : `(${locale.toUpperCase()})`} `,
    slugField: "name",
    path: locale === "" ? "src/data/authors/*/" : `src/data/authors/${locale}/*/`,
    columns: ["name"],
    entryLayout: "content",
    format: { contentField: "bio" },
    schema: {
      name: fields.slug({
        name: {
          label: "Name",
          validation: {
            isRequired: true,
          },
        },
        slug: {
          label: "SEO-friendly slug",
          description: "Never change the slug once this file is published!",
        },
      }),
      avatar: fields.image({
        label: "Author avatar",
        publicPath: "../",
        validation: { isRequired: true },
      }),
      about: fields.text({
        label: "About",
        description: "A short bio about the author",
        validation: { isRequired: true },
      }),
      email: fields.text({
        label: "The author's email",
        description: "This must look something like `you@email.com`",
        validation: { isRequired: true },
      }),
      authorLink: fields.url({
        label: "Author Website or Social Media Link",
        validation: { isRequired: true },
      }),
      bio: fields.mdx({
        label: "Full Bio",
        description: "The author's full bio",
        options: {
          bold: true,
          italic: true,
          strikethrough: true,
          code: true,
          heading: [2, 3, 4],
          blockquote: true,
          orderedList: true,
          unorderedList: true,
          table: false,
          link: true,
          image: {
            directory: "src/data/authors/",
            publicPath: "../",
          },
          divider: true,
          codeBlock: false,
        },
      }),
    },
  });

/**
 * * Other Pages collection
 * For items like legal pages, about pages, etc.
 * This gets used by Astro Content Collections, so if you update this, you'll need to update the Astro Content Collections schema
 */
const OtherPages = (locale: (typeof locales)[number]) =>
  collection({
    label: `Other Pages (${locale.toUpperCase()})`,
    slugField: "title",
    path: `src/data/otherPages/${locale}/*/`,
    columns: ["title"],
    entryLayout: "content",
    format: { contentField: "content" },
    schema: {
      title: fields.slug({
        name: { label: "Title", validation: { isRequired: true } },
        slug: {
          label: "SEO-friendly slug",
          description: "Never change the slug once a file is published!",
        },
      }),
      description: fields.text({
        label: "Description",
        validation: { isRequired: true, length: { min: 1, max: 160 } },
      }),
      mappingKey: fields.text({
        label: "Mapping Key",
        description: "This is used to map entries between languages.",
      }),
      draft: fields.checkbox({
        label: "Draft",
        description: "Set this page as draft to prevent it from being published.",
      }),
      content: mdxWithRaw({
        label: "Page Contents",
        options: {
          bold: true,
          italic: true,
          strikethrough: true,
          code: true,
          heading: [2, 3, 4, 5, 6],
          blockquote: true,
          orderedList: true,
          unorderedList: true,
          table: true,
          link: true,
          image: {
            directory: `src/data/otherPages/${locale}/`,
            publicPath: "../",
          },
          divider: true,
          codeBlock: true,
        },
        components: {
          Admonition: ComponentBlocks.Admonition,
        },
      }),
    },
  });

export default {
  Blog,
  Authors,
  OtherPages,
};
