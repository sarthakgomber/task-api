# Bug Report

## Bug #1 — Pagination returns wrong page (off-by-one in offset)

**File:** `src/services/taskService.js` — `getPaginated()`

**Expected:** `GET /tasks?page=1&limit=10` returns the first 10 tasks.

**Actual:** `GET /tasks?page=1&limit=10` skips the first 10 tasks and returns tasks 11–20. `page=0` accidentally returns the first page instead.

**Root cause:**
```js
// Original — wrong
const offset = page * limit;
// page=1, limit=10 → offset=10, skips first 10 items
```
The API treats page=1 as the first page (1-indexed), but the formula was 0-indexed, so page=1 behaved like page=2.

**Fix:**
```js
const offset = (page - 1) * limit;
// page=1, limit=10 → offset=0, returns items 0–9 ✓
```

---

## Bug #2 — Status filter uses partial string match

**File:** `src/services/taskService.js` — `getByStatus()`

**Expected:** `GET /tasks?status=todo` returns only tasks with status `"todo"`.

**Actual:** Any substring match works. `?status=o` returns both `"todo"` and `"in_progress"` tasks. `?status=in` returns `"in_progress"` tasks.

**Root cause:**
```js
// Original — wrong
const getByStatus = (status) => tasks.filter((t) => t.status.includes(status));
// String.includes() checks if status is a substring of t.status
```

**Fix:**
```js
const getByStatus = (status) => tasks.filter((t) => t.status === status);
// Strict equality, exact match only
```

---

## Bug #3 — completeTask silently resets priority to 'medium'

**File:** `src/services/taskService.js` — `completeTask()`

**Expected:** Completing a task only changes `status` to `"done"` and sets `completedAt`. Priority is untouched.

**Actual:** Every completed task has its priority overwritten to `"medium"`, regardless of what it was before. A `"high"` priority task becomes `"medium"` when marked done.

**Root cause:**
```js
// Original — wrong
const updated = {
  ...task,
  priority: 'medium',  // ← this line should not exist
  status: 'done',
  completedAt: new Date().toISOString(),
};
```
Completing a task is a status transition, not a reason to change priority. This looks like a copy-paste or placeholder that was never removed.

**Fix:** Remove the `priority: 'medium'` line entirely. The spread `...task` already preserves the original priority.

---

## Which bug was fixed

All three bugs were fixed in this submission. Bug #3 was the most dangerous in production — it silently corrupts data with no error, making it very hard to notice or debug.
