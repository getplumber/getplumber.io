/**
 * Issue surfaces: what Plumber reads to raise an issue.
 *
 * The provider (GitLab or GitHub) says where a repository lives; the surface
 * says which part of it a control analyzes. A provider has two surfaces: its
 * CI configuration (`.gitlab-ci.yml`, `.github/workflows/*.yml`) and the
 * project or repository itself (settings read through the API, and
 * repository-level files such as `.github/dependabot.yml`). A tool analyzed
 * independently of the provider and of its CI, such as mise, is a surface of
 * its own and is listed once, whichever provider hosts the repository.
 *
 * The surface is a property of the control, so it is keyed by
 * `controlConfigKey`. A control absent from the maps below reads the CI
 * configuration, which is the case for most of them.
 */
import { issues, isVisibleProviderContent, type Provider } from "@/data/issues";

export type IssueSurfaceId =
  "gitlab-ci" | "gitlab-project" | "github-workflows" | "github-repository" | "mise";

export interface IssueSurface {
  id: IssueSurfaceId;
  label: string;
  /** The provider the surface belongs to; absent for a provider-independent tool. */
  provider?: Provider;
  icon: string;
  /** One line under the tab row saying what the surface covers. */
  description: string;
}

/** Tab order: GitHub, the tools, GitLab; per provider, the CI configuration first. */
export const issueSurfaces: IssueSurface[] = [
  {
    id: "github-workflows",
    label: "GitHub workflows",
    provider: "github",
    icon: "social/github",
    description: "Read from `.github/workflows/*.yml` and the actions they call.",
  },
  {
    id: "github-repository",
    label: "GitHub repository",
    provider: "github",
    icon: "social/github",
    description:
      "Read from the repository's settings (branches, tags) and its repository-level files, such as `.github/dependabot.yml`.",
  },
  {
    id: "mise",
    label: "Mise",
    icon: "pixel/terminal",
    description:
      "Read from the mise files (`mise.toml`, `mise.lock`, `.tool-versions`), on GitLab and GitHub alike, whatever the CI.",
  },
  {
    id: "gitlab-ci",
    label: "GitLab CI",
    provider: "gitlab",
    icon: "social/gitlab",
    description: "Read from `.gitlab-ci.yml` and the files it includes.",
  },
  {
    id: "gitlab-project",
    label: "GitLab project",
    provider: "gitlab",
    icon: "social/gitlab",
    description:
      "Read from the project's settings: branches, tags, merge requests, members, variables.",
  },
];

/** Controls analyzed independently of the provider, by tool. */
const toolSurfaceByControl: Record<string, IssueSurfaceId> = {
  "mise-en-place": "mise",
};

/** GitLab controls that read the project (settings) rather than `.gitlab-ci.yml`. */
const gitlabProjectControls = new Set<string>([
  "cicdVariablesMustBeProtected",
  "cicdVariablesMustBeMasked",
  "branchMustBeProtected",
  "tagMustBeProtected",
  "mergeRequestApprovalRulesMustRequireMinimumApprovals",
  "mergeRequestApprovalSettingsMustBeCompliant",
  "mergeRequestApprovalRulesMustCoverAllProtectedBranches",
  "mergeRequestSettingsMustBeCompliant",
  "numberOfProjectMembersMustRespectQuota",
  "numberOfGroupMembersMustRespectQuota",
  "projectMustHaveSecurityPolicySource",
]);

/** GitHub controls that read the repository (settings, repository-level files) rather than the workflows. */
const githubRepositoryControls = new Set<string>([
  "branchMustBeProtected",
  "tagMustBeProtected",
  "dockerfilesMustPinBaseImageByDigest",
  "dependabotMustNotAllowInsecureExternalCodeExecution",
  "dependabotEcosystemsMustHaveCooldown",
  "repositoriesMustConfigureDependencyUpdates",
  "repositoriesMustRunSAST",
  "repositoriesMustPublishSecurityPolicy",
]);

/** The surface a control's issues belong to, on the given provider. */
export function issueSurfaceFor(provider: Provider, controlConfigKey: string): IssueSurfaceId {
  const tool = toolSurfaceByControl[controlConfigKey];
  if (tool) return tool;
  if (provider === "gitlab") {
    return gitlabProjectControls.has(controlConfigKey) ? "gitlab-project" : "gitlab-ci";
  }
  return githubRepositoryControls.has(controlConfigKey) ? "github-repository" : "github-workflows";
}

/**
 * Every control with a visible issue, by `controlConfigKey`, with the surfaces
 * it is analyzed on: one for a provider-specific control or a tool, two for a
 * control shared by both providers.
 */
export function controlSurfaces(): Record<string, IssueSurfaceId[]> {
  const out: Record<string, IssueSurfaceId[]> = {};
  for (const doc of Object.values(issues)) {
    for (const provider of ["gitlab", "github"] as const) {
      const content = doc[provider];
      if (!content || !isVisibleProviderContent(content)) continue;
      const surface = issueSurfaceFor(provider, content.controlConfigKey);
      const list = (out[content.controlConfigKey] ??= []);
      if (!list.includes(surface)) list.push(surface);
    }
  }
  return out;
}
