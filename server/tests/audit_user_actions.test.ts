import request from 'supertest';
import { app } from '../src/app';
import { auditRepo } from '../src/repo/auditRepo';

describe('audit logs for user actions', () => {
  it('records create_user and update_roles actions', async () => {
    const loginAdmin = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'admin123' });
    expect(loginAdmin.status).toBe(200);
    const adminToken = loginAdmin.body.accessToken as string;

    const uname = `au_${Date.now()}`;

    const created = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ username: uname, password: 'p123456', roles: ['operator'] });
    expect(created.status).toBe(201);

    const updated = await request(app)
      .patch(`/api/users/${uname}/roles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['admin'] });
    expect(updated.status).toBe(200);

    const logs = await auditRepo.list({ targetType: 'user', targetId: uname });
    const actions = logs.map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['create_user', 'update_roles']));
  });
});