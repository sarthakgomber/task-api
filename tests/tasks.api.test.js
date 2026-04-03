const request = require('supertest');
const app = require('../src/app');
const taskService = require('../src/services/taskService');

beforeEach(() => {
  taskService._reset();
});

// ─── GET /tasks ───────────────────────────────────────────────────────────────

describe('GET /tasks', () => {
  test('returns empty array when no tasks', async () => {
    const res = await request(app).get('/tasks');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns all tasks', async () => {
    await request(app).post('/tasks').send({ title: 'A' });
    await request(app).post('/tasks').send({ title: 'B' });
    const res = await request(app).get('/tasks');
    expect(res.body).toHaveLength(2);
  });

  test('filters by status', async () => {
    await request(app).post('/tasks').send({ title: 'A', status: 'todo' });
    await request(app).post('/tasks').send({ title: 'B', status: 'done' });
    const res = await request(app).get('/tasks?status=todo');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].title).toBe('A');
  });

  test('status filter does not partially match', async () => {
    await request(app).post('/tasks').send({ title: 'A', status: 'todo' });
    await request(app).post('/tasks').send({ title: 'B', status: 'in_progress' });
    const res = await request(app).get('/tasks?status=o');
    expect(res.body).toHaveLength(0);
  });

  test('returns first page with page=1', async () => {
    for (let i = 1; i <= 5; i++) {
      await request(app).post('/tasks').send({ title: `Task ${i}` });
    }
    const res = await request(app).get('/tasks?page=1&limit=2');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  test('page=2 returns different tasks than page=1', async () => {
    for (let i = 1; i <= 5; i++) {
      await request(app).post('/tasks').send({ title: `Task ${i}` });
    }
    const page1 = await request(app).get('/tasks?page=1&limit=2');
    const page2 = await request(app).get('/tasks?page=2&limit=2');
    expect(page2.body[0].id).not.toBe(page1.body[0].id);
  });
});

// ─── GET /tasks/stats ─────────────────────────────────────────────────────────

describe('GET /tasks/stats', () => {
  test('returns zero counts with no tasks', async () => {
    const res = await request(app).get('/tasks/stats');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ todo: 0, in_progress: 0, done: 0, overdue: 0 });
  });

  test('counts statuses and overdue correctly', async () => {
    await request(app).post('/tasks').send({ title: 'A', status: 'todo', dueDate: '2000-01-01T00:00:00.000Z' });
    await request(app).post('/tasks').send({ title: 'B', status: 'in_progress' });
    await request(app).post('/tasks').send({ title: 'C', status: 'done' });

    const res = await request(app).get('/tasks/stats');
    expect(res.body.todo).toBe(1);
    expect(res.body.in_progress).toBe(1);
    expect(res.body.done).toBe(1);
    expect(res.body.overdue).toBe(1);
  });
});

// ─── POST /tasks ──────────────────────────────────────────────────────────────

describe('POST /tasks', () => {
  test('creates a task and returns 201', async () => {
    const res = await request(app).post('/tasks').send({ title: 'New task' });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('New task');
    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('todo');
    expect(res.body.priority).toBe('medium');
  });

  test('returns 400 when title is missing', async () => {
    const res = await request(app).post('/tasks').send({ priority: 'high' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/title/);
  });

  test('returns 400 when title is empty string', async () => {
    const res = await request(app).post('/tasks').send({ title: '   ' });
    expect(res.status).toBe(400);
  });

  test('returns 400 for invalid status', async () => {
    const res = await request(app).post('/tasks').send({ title: 'X', status: 'invalid' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/status/);
  });

  test('returns 400 for invalid priority', async () => {
    const res = await request(app).post('/tasks').send({ title: 'X', priority: 'urgent' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/priority/);
  });

  test('returns 400 for invalid dueDate', async () => {
    const res = await request(app).post('/tasks').send({ title: 'X', dueDate: 'not-a-date' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/dueDate/);
  });

  test('accepts all valid optional fields', async () => {
    const res = await request(app).post('/tasks').send({
      title: 'Full task',
      description: 'Desc',
      status: 'in_progress',
      priority: 'low',
      dueDate: '2099-01-01T00:00:00.000Z',
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('in_progress');
    expect(res.body.priority).toBe('low');
  });
});

// ─── PUT /tasks/:id ───────────────────────────────────────────────────────────

describe('PUT /tasks/:id', () => {
  test('updates a task and returns updated data', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Original' });
    const id = created.body.id;

    const res = await request(app).put(`/tasks/${id}`).send({ title: 'Updated', priority: 'high' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Updated');
    expect(res.body.priority).toBe('high');
  });

  test('returns 404 for unknown task', async () => {
    const res = await request(app).put('/tasks/nonexistent').send({ title: 'X' });
    expect(res.status).toBe(404);
  });

  test('returns 400 for invalid update fields', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Task' });
    const id = created.body.id;

    const res = await request(app).put(`/tasks/${id}`).send({ status: 'flying' });
    expect(res.status).toBe(400);
  });
});

// ─── DELETE /tasks/:id ────────────────────────────────────────────────────────

describe('DELETE /tasks/:id', () => {
  test('deletes a task and returns 204', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Delete me' });
    const id = created.body.id;

    const res = await request(app).delete(`/tasks/${id}`);
    expect(res.status).toBe(204);

    const check = await request(app).get('/tasks');
    expect(check.body).toHaveLength(0);
  });

  test('returns 404 for unknown task', async () => {
    const res = await request(app).delete('/tasks/nonexistent');
    expect(res.status).toBe(404);
  });
});

// ─── PATCH /tasks/:id/complete ────────────────────────────────────────────────

describe('PATCH /tasks/:id/complete', () => {
  test('marks task as done and sets completedAt', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Finish me' });
    const id = created.body.id;

    const res = await request(app).patch(`/tasks/${id}/complete`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('done');
    expect(res.body.completedAt).not.toBeNull();
  });

  // BUG #3 regression: priority must be unchanged after completing
  test('does not change priority when completing a high-priority task', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Urgent', priority: 'high' });
    const id = created.body.id;

    const res = await request(app).patch(`/tasks/${id}/complete`);
    expect(res.body.priority).toBe('high'); // was being reset to 'medium' before fix
  });

  test('returns 404 for unknown task', async () => {
    const res = await request(app).patch('/tasks/nonexistent/complete');
    expect(res.status).toBe(404);
  });
});

// ─── PATCH /tasks/:id/assign ──────────────────────────────────────────────────

describe('PATCH /tasks/:id/assign', () => {
  test('assigns a task to a user and returns updated task', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Assign me' });
    const id = created.body.id;

    const res = await request(app).patch(`/tasks/${id}/assign`).send({ assignee: 'Alice' });
    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Alice');
    expect(res.body.title).toBe('Assign me'); // other fields unchanged
  });

  test('allows reassigning to a different person', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Task' });
    const id = created.body.id;

    await request(app).patch(`/tasks/${id}/assign`).send({ assignee: 'Alice' });
    const res = await request(app).patch(`/tasks/${id}/assign`).send({ assignee: 'Bob' });
    expect(res.status).toBe(200);
    expect(res.body.assignee).toBe('Bob');
  });

  test('returns 400 when assignee is missing', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Task' });
    const id = created.body.id;

    const res = await request(app).patch(`/tasks/${id}/assign`).send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/assignee/);
  });

  test('returns 400 when assignee is empty string', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Task' });
    const id = created.body.id;

    const res = await request(app).patch(`/tasks/${id}/assign`).send({ assignee: '   ' });
    expect(res.status).toBe(400);
  });

  test('returns 400 when assignee is not a string', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Task' });
    const id = created.body.id;

    const res = await request(app).patch(`/tasks/${id}/assign`).send({ assignee: 123 });
    expect(res.status).toBe(400);
  });

  test('returns 404 for unknown task', async () => {
    const res = await request(app).patch('/tasks/nonexistent/assign').send({ assignee: 'Alice' });
    expect(res.status).toBe(404);
  });

  test('trims whitespace from assignee name', async () => {
    const created = await request(app).post('/tasks').send({ title: 'Task' });
    const id = created.body.id;

    const res = await request(app).patch(`/tasks/${id}/assign`).send({ assignee: '  Alice  ' });
    expect(res.body.assignee).toBe('Alice');
  });
});
