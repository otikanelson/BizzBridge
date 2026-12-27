// "Try as a customer" must work whatever state the database is in.
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { startTestApp, stopTestApp } from './helpers.js';
import User from '../src/models/user.js';

let api;
const login = () => api.post('/api/auth/demo-login');
beforeAll(async () => { api = await startTestApp(); await User.init(); });
afterAll(stopTestApp);
beforeEach(async () => { delete process.env.DEMO_CUSTOMER_EMAIL; await User.deleteMany({}); });

describe('demo login', () => {
  it('keeps the same account when DEMO_CUSTOMER_EMAIL changes', async () => {
    const before = (await login()).body.user;
    process.env.DEMO_CUSTOMER_EMAIL = 'new.demo@bizzbridge.local';
    const res = await login();
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ _id: before._id, email: 'new.demo@bizzbridge.local' });
  });

  it("works when someone else has the username, and doesn't touch their account", async () => {
    const other = await User.create({ email: 'real@test.dev', username: 'demo_customer', password: 'secret123', role: 'customer', fullName: 'Real Person', customerLocation: { city: 'Lagos', state: 'Lagos', lga: 'Ikeja' } });
    const res = await login();
    expect(res.status).toBe(200);
    expect(res.body.user._id).not.toBe(other._id.toString());
    expect((await login()).body.user._id).toBe(res.body.user._id);
    expect(await User.findById(other._id)).toMatchObject({ isDemo: false, email: 'real@test.dev' });
  });

  it('survives several first logins at once', async () => {
    const all = await Promise.all([login(), login(), login()]);
    expect(all.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(new Set(all.map((r) => r.body.user._id)).size).toBe(1);
  });
});
