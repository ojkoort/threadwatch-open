# Linear To monday.com Migration Design

## Goal

Run a one-time migration from Linear into monday.com board `5094111151` without modifying Linear. Migrate all Linear issues with their available metadata, map them into monday groups based on Linear workflow state, and keep a local audit trail for verification and recovery.

## Scope

- Source system: Linear
- Destination system: monday.com board `5094111151`
- Migration style: one-time direct sync
- Safety mode: dry run before write, plus local audit log during live run
- Linear write operations: none

## Approved Rules

- `Done` issues go to the existing monday done group.
- All other Linear workflow states map to relevant monday groups such as `Backlog`, `In Progress`, or other matching state names.
- If a required monday group does not exist, create it.
- Migrate all available issue metadata.
- If monday lacks a field or entity needed for faithful mapping, create it when supported.
- Preserve source provenance by storing the original Linear issue id and URL with each migrated item.

## Migration Flow

The migration runs as a one-off script with three phases:

1. `discover`
   - Read Linear issues and related entities needed for joins and enrichment.
   - Collect issue fields, state, labels, assignee data, comments, attachments, timestamps, and source URLs.
2. `dry-run`
   - Inspect the monday destination board.
   - Resolve existing groups and columns.
   - Decide which groups and columns must be created.
   - Produce totals by Linear state and a summary of planned monday mutations.
3. `migrate`
   - Process issues in batches.
   - Create or find the monday group for each issue.
   - Create the monday item and write mapped fields.
   - Add comments as monday updates.
   - Upload attachments when supported, otherwise preserve them as clearly labeled links or metadata.
   - Write a per-issue audit record immediately after each issue is handled.

## Data Mapping

Each Linear issue becomes one monday item.

Preferred mapped fields:

- Title
- Description
- State
- Assignee
- Labels
- Priority
- Due date
- Created timestamp
- Completed timestamp
- Linear issue id
- Linear issue URL

Comments are migrated as monday item updates.

Attachments are migrated in this order of preference:

1. Native monday file attachment
2. Link or metadata stored in the item body or an update

No source information should be silently discarded.

## Group Strategy

- Use the existing monday done group for Linear issues in `Done`.
- For every non-done Linear state, map to a monday group with the same name or closest relevant name.
- If no matching group exists, create it before migrating issues in that state.

## Idempotency

The migration must be safe to resume after interruption.

Rules:

- Store the original Linear issue id and URL in monday.
- Before creating an item, check whether the issue has already been migrated.
- Prefer audit-log-based resume behavior first.
- When possible, confirm against monday using the stored monday item id or source marker.

This prevents duplicates on reruns or partial retries.

## Audit Log

Write a timestamped JSON log inside the repo for each run.

The log contains:

- Run-level summary
- Per-state totals discovered in Linear
- monday groups and columns used or created
- Per-issue migration records

Each per-issue record contains:

- Linear issue identifier
- Linear workflow state
- Target monday group
- Created monday item id, if successful
- Migrated field summary
- Comment count
- Attachment count
- Warning details
- Error details

This log is the source of truth for verification, cleanup, and safe resume behavior.

## Fallback Rules

- Missing monday column: create it when supported; otherwise preserve the data in a labeled fallback block or update.
- Missing assignee mapping: preserve assignee as text if identity mapping is ambiguous.
- Missing labels: create monday labels when supported; otherwise preserve label names as text.
- Unsupported attachment upload: preserve attachment name and source URL in a visible fallback location.

## Validation Plan

Pre-run validation:

- Confirm total Linear issue counts by state.
- Confirm target monday groups and planned new groups.
- Confirm which monday columns exist and which must be created.

Post-run validation:

- Compare per-state Linear totals to monday group totals.
- Spot-check several migrated items with comments and attachments.
- Review the audit log for warnings and failures.
- Confirm each eligible Linear issue is represented once in monday.

## Success Criteria

The migration is successful when:

- Every eligible Linear issue is migrated exactly once.
- Each issue lands in the correct monday group.
- Linear remains unchanged.
- No field loss happens silently.
- The audit log fully describes successes, fallbacks, warnings, and failures.

## Assumptions

- monday access is available through the user's monday MCP or equivalent API path during implementation.
- monday board `5094111151` is the correct target.
- Creating new monday groups and fields is allowed for this board.
