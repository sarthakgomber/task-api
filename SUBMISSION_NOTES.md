# Submission Notes

## What I'd test next with more time

- **Concurrent updates:** The in-memory store isn't thread-safe. Two simultaneous PATCHes to the same task could cause a race condition. I'd add tests that simulate this and consider using atomic updates.
- **Stats endpoint with mixed states:** Edge cases like tasks with no dueDate in the overdue count, or tasks that transition from in_progress → done mid-request.
- **Input sanitization:** What if `title` contains script tags or very long strings? No length limits or sanitization exist yet.
- **Invalid query params:** `?page=abc&limit=-1` — the route falls back to defaults silently, which is fine, but it's untested.

## Anything that surprised me

- `completeTask` resetting `priority: 'medium'` — this is the kind of bug that would never show up in manual testing unless you specifically created a high-priority task and then completed it. It's silent data corruption.
- `getByStatus` using `.includes()` instead of `===` — this suggests the original author may have been thinking about substring search (like a search bar), not status filtering. The intent is ambiguous without specs.
- The `stats` endpoint uses hardcoded status keys (`todo`, `in_progress`, `done`) in the `counts` object. If a new status is ever added, stats silently ignores it until someone updates that object manually — fragile.

## Questions I'd ask before shipping to production

1. **Auth:** There's no authentication at all. Who can create, delete, or assign tasks? Should assignees be validated against a user list?
2. **Persistence:** The in-memory store resets on every restart. Is that intentional for this stage, or do we need a database before shipping?
3. **Status transitions:** Should completed tasks be re-openable? Should `done` tasks be assignable? Are there valid status transition rules (e.g., can you go from `done` back to `todo`)?
4. **Assignee field:** The assignment spec says store a "name" string. Should this be a user ID instead, so it can be validated against a real user list?

---

## Design decisions for PATCH /tasks/:id/assign

- **Validation:** `assignee` must be a non-empty, non-whitespace string. An empty assignee would be meaningless and likely a client bug.
- **Whitespace trimming:** `assignee.trim()` is applied before storing — `"  Alice  "` is stored as `"Alice"`. Consistent with how `title` is validated.
- **Reassignment allowed:** No restriction on overwriting an existing assignee. In real teams, reassignment is normal. Blocking it would require a business rule we don't have.
- **Completed tasks can be assigned:** No restriction added. Useful for audit purposes ("who was responsible for this when it was completed?").
- **No new status field:** Assignment doesn't change task status — that's a separate concern.
