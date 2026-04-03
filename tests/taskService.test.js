const taskService = require('../src/services/taskService');

beforeEach(() => {
  taskService._reset();
});

// ─── create ───────────────────────────────────────────────────────────────────

describe('taskService.create', () => {
  test('creates a task with required fields and sensible defaults', () => {
    const task = taskService.create({ title: 'Buy milk' });
    expect(task.id).toBeDefined();
    expect(task.title).toBe('Buy milk');
    expect(task.description).toBe('');
    expect(task.status).toBe('todo');
    expect(task.priority).toBe('medium');
    expect(task.dueDate).toBeNull();
    expect(task.completedAt).toBeNull();
    expect(task.createdAt).toBeDefined();
  });

  test('stores and returns all provided optional fields', () => {
    const task = taskService.create({
      title: 'Write tests',
      description: 'Cover all edge cases',
      status: 'in_progress',
      priority: 'high',
      dueDate: '2025-12-31T00:00:00.000Z',
    });
    expect(task.description).toBe('Cover all edge cases');
    expect(task.status).toBe('in_progress');
    expect(task.priority).toBe('high');
    expect(task.dueDate).toBe('2025-12-31T00:00:00.000Z');
  });

  test('each task gets a unique id', () => {
    const a = taskService.create({ title: 'A' });
    const b = taskService.create({ title: 'B' });
    expect(a.id).not.toBe(b.id);
  });
});

// ─── getAll ───────────────────────────────────────────────────────────────────

describe('taskService.getAll', () => {
  test('returns empty array when no tasks', () => {
    expect(taskService.getAll()).toEqual([]);
  });

  test('returns all created tasks', () => {
    taskService.create({ title: 'A' });
    taskService.create({ title: 'B' });
    expect(taskService.getAll()).toHaveLength(2);
  });
});

// ─── findById ─────────────────────────────────────────────────────────────────

describe('taskService.findById', () => {
  test('finds an existing task', () => {
    const created = taskService.create({ title: 'Find me' });
    const found = taskService.findById(created.id);
    expect(found.title).toBe('Find me');
  });

  test('returns undefined for unknown id', () => {
    expect(taskService.findById('nonexistent-id')).toBeUndefined();
  });
});

// ─── getByStatus ──────────────────────────────────────────────────────────────

describe('taskService.getByStatus', () => {
  test('returns only tasks matching exact status', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'in_progress' });
    taskService.create({ title: 'C', status: 'done' });

    expect(taskService.getByStatus('todo')).toHaveLength(1);
    expect(taskService.getByStatus('in_progress')).toHaveLength(1);
    expect(taskService.getByStatus('done')).toHaveLength(1);
  });

  // BUG #2 regression: partial string 'o' must NOT match 'todo' or 'in_progress'
  test('does not partially match status strings', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'in_progress' });
    const results = taskService.getByStatus('o');
    expect(results).toHaveLength(0);
  });

  test('returns empty array when no tasks match', () => {
    taskService.create({ title: 'A', status: 'todo' });
    expect(taskService.getByStatus('done')).toHaveLength(0);
  });
});

// ─── getPaginated ─────────────────────────────────────────────────────────────

describe('taskService.getPaginated', () => {
  beforeEach(() => {
    for (let i = 1; i <= 5; i++) {
      taskService.create({ title: `Task ${i}` });
    }
  });

  // BUG #1 regression: page=1 must return the FIRST page, not skip it
  test('page=1 returns the first items', () => {
    const page1 = taskService.getPaginated(1, 2);
    expect(page1).toHaveLength(2);
  });

  test('page=2 returns the next set of items', () => {
    const page1 = taskService.getPaginated(1, 2);
    const page2 = taskService.getPaginated(2, 2);
    expect(page2).toHaveLength(2);
    expect(page2[0].id).not.toBe(page1[0].id);
  });

  test('last page may have fewer items than limit', () => {
    const page3 = taskService.getPaginated(3, 2); // 5 tasks, 2 per page → page 3 has 1
    expect(page3).toHaveLength(1);
  });
});

// ─── getStats ─────────────────────────────────────────────────────────────────

describe('taskService.getStats', () => {
  test('counts tasks by status correctly', () => {
    taskService.create({ title: 'A', status: 'todo' });
    taskService.create({ title: 'B', status: 'todo' });
    taskService.create({ title: 'C', status: 'in_progress' });
    taskService.create({ title: 'D', status: 'done' });

    const stats = taskService.getStats();
    expect(stats.todo).toBe(2);
    expect(stats.in_progress).toBe(1);
    expect(stats.done).toBe(1);
  });

  test('counts overdue tasks (past dueDate, not done)', () => {
    taskService.create({ title: 'Overdue', status: 'todo', dueDate: '2000-01-01T00:00:00.000Z' });
    taskService.create({ title: 'Future', status: 'todo', dueDate: '2099-01-01T00:00:00.000Z' });
    taskService.create({ title: 'Done overdue', status: 'done', dueDate: '2000-01-01T00:00:00.000Z' });

    const stats = taskService.getStats();
    expect(stats.overdue).toBe(1); // only the non-done past-due task
  });

  test('returns zero counts when no tasks', () => {
    const stats = taskService.getStats();
    expect(stats).toEqual({ todo: 0, in_progress: 0, done: 0, overdue: 0 });
  });
});

// ─── update ───────────────────────────────────────────────────────────────────

describe('taskService.update', () => {
  test('updates fields on an existing task', () => {
    const task = taskService.create({ title: 'Old title' });
    const updated = taskService.update(task.id, { title: 'New title' });
    expect(updated.title).toBe('New title');
  });

  test('preserves fields not included in the update', () => {
    const task = taskService.create({ title: 'Keep me', priority: 'high' });
    const updated = taskService.update(task.id, { title: 'Updated' });
    expect(updated.priority).toBe('high');
  });

  test('returns null for unknown id', () => {
    expect(taskService.update('bad-id', { title: 'X' })).toBeNull();
  });
});

// ─── remove ───────────────────────────────────────────────────────────────────

describe('taskService.remove', () => {
  test('removes an existing task and returns true', () => {
    const task = taskService.create({ title: 'Delete me' });
    expect(taskService.remove(task.id)).toBe(true);
    expect(taskService.findById(task.id)).toBeUndefined();
  });

  test('returns false for unknown id', () => {
    expect(taskService.remove('bad-id')).toBe(false);
  });
});

// ─── completeTask ─────────────────────────────────────────────────────────────

describe('taskService.completeTask', () => {
  test('sets status to done and records completedAt', () => {
    const task = taskService.create({ title: 'Finish me' });
    const completed = taskService.completeTask(task.id);
    expect(completed.status).toBe('done');
    expect(completed.completedAt).not.toBeNull();
  });

  // BUG #3 regression: priority must be preserved, not reset to 'medium'
  test('preserves original priority when completing a task', () => {
    const task = taskService.create({ title: 'High priority task', priority: 'high' });
    const completed = taskService.completeTask(task.id);
    expect(completed.priority).toBe('high');
  });

  test('returns null for unknown id', () => {
    expect(taskService.completeTask('bad-id')).toBeNull();
  });
});

// ─── assignTask ───────────────────────────────────────────────────────────────

describe('taskService.assignTask', () => {
  test('assigns a user to a task', () => {
    const task = taskService.create({ title: 'Assign me' });
    const assigned = taskService.assignTask(task.id, 'Alice');
    expect(assigned.assignee).toBe('Alice');
  });

  test('overwrites a previous assignee', () => {
    const task = taskService.create({ title: 'Reassign me' });
    taskService.assignTask(task.id, 'Alice');
    const reassigned = taskService.assignTask(task.id, 'Bob');
    expect(reassigned.assignee).toBe('Bob');
  });

  test('returns null for unknown id', () => {
    expect(taskService.assignTask('bad-id', 'Alice')).toBeNull();
  });
});
