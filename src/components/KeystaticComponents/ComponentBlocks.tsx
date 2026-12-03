/**
 * * Components available in the Keystatic editor
 *
 * Each key must match the name of an MDX component auto-imported in astro.config.mjs, and each
 * schema must cover every prop the posts use: Keystatic refuses to open an entry holding a
 * component or a prop it does not know.
 */
import { fields } from "@keystatic/core";
import { block, wrapper } from "@keystatic/core/content-components";

// preview components
import KeystaticAdmonition from "./KeystaticAdmonition";

// Admonition (blog) and Aside (docs) share the same props and look
const note = (label: string, description: string) =>
  wrapper({
    label,
    description,
    ContentView: (props) => (
      <KeystaticAdmonition variant={props.value.variant} title={props.value.title}>
        {props.children}
      </KeystaticAdmonition>
    ),
    schema: {
      variant: fields.select({
        label: "Variant",
        options: [
          { value: "info", label: "Info" },
          { value: "tip", label: "Tip" },
          { value: "caution", label: "Caution" },
          { value: "danger", label: "Danger" },
        ],
        defaultValue: "info",
      }),
      title: fields.text({
        label: "Title",
        description: "Optional, defaults to the variant name.",
      }),
    },
  });

const Admonition = note("Admonition", "Highlighted note: info, tip, caution or danger");
const Aside = note("Aside", "Same as Admonition, in the docs style");

const Steps = wrapper({
  label: "Steps",
  description: "Put one numbered list inside to render it as steps",
  schema: {
    class: fields.text({ label: "CSS classes", description: "Optional" }),
  },
});

const Button = wrapper({
  label: "Button",
  description: "Link styled as a button",
  schema: {
    href: fields.text({ label: "Link", validation: { isRequired: true } }),
    variant: fields.select({
      label: "Variant",
      options: [
        { value: "primary", label: "Primary" },
        { value: "secondary", label: "Secondary" },
        { value: "outline", label: "Outline" },
        { value: "ghost", label: "Ghost" },
      ],
      defaultValue: "primary",
    }),
    size: fields.select({
      label: "Size",
      options: [
        { value: "sm", label: "Small" },
        { value: "md", label: "Medium" },
        { value: "lg", label: "Large" },
      ],
      defaultValue: "md",
    }),
  },
});

const ReleaseVersions = block({
  label: "Release versions",
  description: "Version footer for CLI release notes",
  ContentView: () => <p>Plumber CLI, GitLab component and GitHub Action versions</p>,
  schema: {},
});

const OriginalAuthor = block({
  label: "Original author",
  description: "Credit card for an article republished from Stéphane Robert's blog",
  ContentView: (props) => <p>Originally published at {props.value.href}</p>,
  schema: {
    href: fields.url({ label: "Original article URL", validation: { isRequired: true } }),
  },
});

export default {
  Admonition,
  Aside,
  Steps,
  Button,
  ReleaseVersions,
  OriginalAuthor,
};
