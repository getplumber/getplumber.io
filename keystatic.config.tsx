/**
 * * This is the Keystatic configuration file. It is used to define the collections and fields that will be used in the Keystatic CMS.
 *
 * ! This works in conjunction with Astro content collections. If you update one, you must update the other.
 *
 * Access keystatic interface at /admin or /keystatic
 * Local mode in dev (files on disk), GitHub mode in prod (commits through a GitHub App)
 * Docs: https://keystatic.com/docs/github-mode
 */

import Collections from "@components/KeystaticComponents/Collections";
import { config } from "@keystatic/core";

// PUBLIC_KEYSTATIC_STORAGE=github runs GitHub mode in dev: needed once, to create the GitHub App
const useGitHub = !import.meta.env.DEV || import.meta.env.PUBLIC_KEYSTATIC_STORAGE === "github";

export default config({
  // main only accepts pull requests, so posts are written on blog/* branches (a free-form name
  // could hit the "Forbidden branches" ruleset: v*, d*, release/*)
  storage: useGitHub
    ? { kind: "github", repo: "getplumber/getplumber.io", branchPrefix: "blog/" }
    : { kind: "local" },
  ui: {
    brand: { name: "Plumber" },
  },
  collections: {
    blogEN: Collections.Blog("en"),

    // for now there is a limitation with keystatic where relationship fields don't work well with i18n features
    // If you need multiple languages here (you might not) just create multiple variants of the same author
    // this might look like "author-1-en" and "author-1-fr"
    authors: Collections.Authors(""),

    otherPagesEN: Collections.OtherPages("en"),
  },
});
