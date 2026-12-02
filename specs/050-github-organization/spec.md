# Feature Specification: A GitHub site in an organization

**Feature Branch**: `050-github-organization`
**Created**: 2026-11-25
**Status**: Done

## Context

The wizard's "Keep the site on GitHub" makes the repository in the signed-in person's own
account. A company or a project keeps its sites in a GitHub organization: the SeedPage
website itself belongs in `concriz-group` (`docs/design/website.md`, iteration 2).

## User Scenarios & Testing

### User Story 1: Make the site's repository in an organization (P1)

A person who is a member of an organization types its name in the wizard's optional
"GitHub organization" field; the repository is made there and the site is published from it.

**Acceptance Scenarios**:

1. **Given** GitHub storage and the field empty, **When** the site is created, **Then** the
   repository is in the person's own account, as before.
2. **Given** an organization the person can create repositories in, **When** the site is
   created, **Then** the repository is `<organization>/<free name>`, and the steps, the site
   list and publishing use that owner.
3. **Given** the person's own login typed in the field (any case), **Then** it is their account.
4. **Given** an organization GitHub refuses (not a member, or one that restricts the app),
   **Then** the wizard says so in the person's language, and nothing is created.
5. **Given** a name GitHub could not accept, **Then** the wizard refuses it before signing in.

### Edge Cases

- The field shows only when GitHub is chosen; Drive sites ignore it.

## Requirements

- **FR-001**: The wizard offers an optional organization for GitHub storage.
- **FR-002**: The repository is made in that organization when it differs from the account.
- **FR-003**: A refusal by GitHub (403/404) is the `github_owner` wizard error; a malformed name is `invalid_owner`.
- **FR-004**: Texts in every locale.

## Success Criteria

- **SC-001**: The SeedPage website's repository is made in `concriz-group` by the wizard.
- **SC-002**: Sites made without the field behave exactly as before.

## Assumptions

- No list of organizations: the `public_repo` scope does not reveal private memberships, so
  the person types the name.
