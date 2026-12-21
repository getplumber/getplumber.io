/**
 * * Components available in the Keystatic editor
 *
 * Each key must match the name of an MDX component auto-imported in astro.config.mjs, and each
 * schema must cover every prop the posts use: a component or a prop Keystatic does not know is
 * shown as a "Raw MDX" code block instead of a visual block (see rawMdx.ts).
 */
import { fields } from "@keystatic/core";
import { block, inline, wrapper } from "@keystatic/core/content-components";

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
          { value: "info", label: "Note" },
          { value: "tip", label: "Tip" },
          { value: "caution", label: "Warning" },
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

const Admonition = note(
  "Callout",
  "Highlighted box: Note (info), Tip, Warning (caution) or Danger",
);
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

// ---- Article blocks (src/components/Blog, Figma Blog-Article1 White) ----

const gradeOptions = ["A", "B", "C", "D", "E"].map((value) => ({ value, label: value }));

// title, subtitle, source and note shared by the two charts
const chartFields = {
  title: fields.text({ label: "Title", validation: { isRequired: true } }),
  subtitle: fields.text({ label: "Subtitle", description: "Optional, under the title." }),
  source: fields.text({ label: "Source", description: 'Optional, shown as "Source: ...".' }),
  note: fields.text({ label: "Note", description: "Optional, e.g. the sample size." }),
  unit: fields.text({ label: "Unit", description: 'Appended to every value: "%", " days"...' }),
  max: fields.number({ label: "End of the scale", description: "Optional." }),
};

const Grade = inline({
  label: "Grade badge",
  description: "Plumber Score ring with its letter, A to E (also works in table cells)",
  ContentView: (props) => <span>({props.value.value})</span>,
  schema: {
    value: fields.select({ label: "Grade", options: gradeOptions, defaultValue: "A" }),
    size: fields.integer({ label: "Size in px", description: "Optional, 28 by default." }),
  },
});

const ScoreChange = block({
  label: "Score before / after",
  description: "Card with two grade rings, before and after",
  ContentView: (props) => (
    <p>
      Plumber Score: {props.value.from} to {props.value.to}
    </p>
  ),
  schema: {
    from: fields.select({ label: "Before", options: gradeOptions, defaultValue: "E" }),
    to: fields.select({ label: "After", options: gradeOptions, defaultValue: "A" }),
    title: fields.text({ label: "Title", description: 'Optional, "Plumber Score" by default.' }),
    caption: fields.text({
      label: "Caption",
      description: 'Optional, "before / after" by default.',
    }),
  },
});

const Stats = block({
  label: "Key numbers",
  description: "Row of big numbers with a label (3 or 4 work best)",
  ContentView: (props) => (
    <p>{props.value.items.map((item) => `${item.value} ${item.label}`).join(" | ")}</p>
  ),
  schema: {
    items: fields.array(
      fields.object({
        value: fields.text({ label: "Number", validation: { isRequired: true } }),
        label: fields.text({ label: "Label", validation: { isRequired: true } }),
      }),
      {
        label: "Numbers",
        itemLabel: (props) => `${props.fields.value.value} ${props.fields.label.value}`,
      },
    ),
  },
});

const Summary = block({
  label: "Summary box",
  description: "Teal box of label / value rows",
  ContentView: (props) => (
    <ul>
      {props.value.items.map((item, index) => (
        <li key={index}>
          {item.label}: {item.value}
        </li>
      ))}
    </ul>
  ),
  schema: {
    title: fields.text({ label: "Title", description: 'Optional, "Summary" by default.' }),
    items: fields.array(
      fields.object({
        label: fields.text({ label: "Label", validation: { isRequired: true } }),
        value: fields.text({ label: "Text", validation: { isRequired: true } }),
      }),
      { label: "Rows", itemLabel: (props) => props.fields.label.value },
    ),
  },
});

const ScoreReport = block({
  label: "Score report",
  description: "The card that ends a `plumber analyze` run: gauge, points bar, worst case, fix",
  ContentView: (props) => (
    <p>
      plumber analyze: {props.value.score} pts ({props.value.grade})
    </p>
  ),
  schema: {
    score: fields.integer({ label: "Score", validation: { isRequired: true }, defaultValue: 34 }),
    grade: fields.select({ label: "Grade", options: gradeOptions, defaultValue: "D" }),
    max: fields.integer({ label: "Maximum", description: "Optional, 100 by default." }),
    status: fields.select({
      label: "Status",
      options: [
        { value: "failed", label: "Failed" },
        { value: "passed", label: "Passed" },
      ],
      defaultValue: "failed",
    }),
    gate: fields.integer({ label: "Gate", description: "Optional: points the CI gate requires." }),
    command: fields.text({ label: "Command", description: "Optional header text." }),
    worstCase: fields.text({ label: "Worst case", description: "Optional." }),
    fix: fields.object(
      {
        text: fields.text({ label: "Fix" }),
        detail: fields.text({ label: "Detail" }),
        delta: fields.text({ label: "Points gained", description: 'e.g. "+15 pts"' }),
        result: fields.text({ label: "Result", description: 'e.g. "49 / 100 (D)"' }),
      },
      { label: "Best fix", description: "Optional." },
    ),
  },
});

const Figure = wrapper({
  label: "Image with caption",
  description: "Put one image inside; the optional caption shows under it",
  schema: {
    caption: fields.text({ label: "Caption" }),
    width: fields.integer({
      label: "Maximum width in px",
      description: "Optional, for a logo or a small screenshot. Full width without it.",
    }),
  },
});

const Gallery = wrapper({
  label: "Photo gallery",
  description:
    "Put images inside (3 work best): the first one is larger, a click opens a photo with its alt text as caption",
  schema: {},
});

const YouTube = block({
  label: "YouTube video",
  description: "Video player, loaded when the reader scrolls to it",
  ContentView: (props) => <p>YouTube: {props.value.id}</p>,
  schema: {
    id: fields.text({
      label: "Video link or id",
      validation: { isRequired: true },
    }),
    title: fields.text({ label: "Title", description: "For screen readers." }),
  },
});

const LinkedInPost = block({
  label: "LinkedIn post",
  description: "Official LinkedIn embed in a card. Put two in Columns to show them side by side.",
  ContentView: (props) => <p>LinkedIn: {props.value.url}</p>,
  schema: {
    url: fields.text({
      label: "Embed link",
      description:
        'On the post: "..." then "Embed this post", and paste the link found in src="..." (it holds urn:li:share:... or urn:li:ugcPost:...).',
      validation: { isRequired: true },
    }),
    title: fields.text({ label: "Title", description: "For screen readers." }),
    height: fields.integer({ label: "Height in px", description: "Optional, 520 by default." }),
  },
});

const Columns = wrapper({
  label: "Columns",
  description: 'Blocks side by side: put "Column" blocks inside (stacked on phones)',
  schema: {},
});

const Column = wrapper({
  label: "Column",
  description: "One column of Columns, with an optional tag above it (Dangerous / Safer)",
  schema: {
    label: fields.text({ label: "Tag", description: "Optional." }),
  },
});

const BarChart = block({
  label: "Bar chart",
  description: "Horizontal bars with their values and a data table",
  ContentView: (props) => <p>Bar chart: {props.value.title}</p>,
  schema: {
    ...chartFields,
    labelHeading: fields.text({
      label: "Data table: first column",
      description: 'Optional, "Metric".',
    }),
    valueHeading: fields.text({
      label: "Data table: second column",
      description: 'Optional, "Value".',
    }),
    data: fields.array(
      fields.object({
        label: fields.text({ label: "Label", validation: { isRequired: true } }),
        detail: fields.text({ label: "Second line", description: "Optional, in grey." }),
        value: fields.number({ label: "Value", validation: { isRequired: true } }),
      }),
      { label: "Bars", itemLabel: (props) => props.fields.label.value },
    ),
  },
});

const LineChart = block({
  label: "Line chart",
  description: "One series as a line with its values and a data table",
  ContentView: (props) => <p>Line chart: {props.value.title}</p>,
  schema: {
    ...chartFields,
    labelHeading: fields.text({
      label: "Data table: first column",
      description: 'Optional, "Period".',
    }),
    valueHeading: fields.text({
      label: "Data table: second column",
      description: 'Optional, "Value".',
    }),
    data: fields.array(
      fields.object({
        label: fields.text({ label: "Label", validation: { isRequired: true } }),
        value: fields.number({ label: "Value", validation: { isRequired: true } }),
      }),
      { label: "Points", itemLabel: (props) => props.fields.label.value },
    ),
  },
});

const Checklist = wrapper({
  label: "Checklist",
  description: "Put one bulleted list inside: the bullets become teal check squares",
  schema: {},
});

const Sources = wrapper({
  label: "Sources",
  description: "Put one numbered list inside: the references at the end of the article",
  schema: {
    title: fields.text({ label: "Title", description: 'Optional, "Sources" by default.' }),
  },
});

const Quote = wrapper({
  label: "Testimonial",
  description: "Quote card with a name, a role and an avatar. Write the quote inside.",
  schema: {
    name: fields.text({ label: "Name", validation: { isRequired: true } }),
    role: fields.text({ label: "Role, company" }),
    avatar: fields.text({
      label: "Avatar",
      description: "Optional: image URL or a path under /public. Initials are shown without it.",
    }),
  },
});

const Accordion = wrapper({
  label: "Accordion",
  description:
    "Collapsible section, e.g. one FAQ entry: the title stays visible, a click reveals the content",
  schema: {
    title: fields.text({
      label: "Title",
      description: "**bold** works.",
      validation: { isRequired: true },
    }),
    open: fields.checkbox({ label: "Open on load", defaultValue: false }),
  },
});

export default {
  Admonition,
  Aside,
  Steps,
  Button,
  ReleaseVersions,
  OriginalAuthor,
  Columns,
  Column,
  Figure,
  Gallery,
  YouTube,
  LinkedInPost,
  Quote,
  Accordion,
  Grade,
  ScoreChange,
  Stats,
  Summary,
  ScoreReport,
  BarChart,
  LineChart,
  Checklist,
  Sources,
};
