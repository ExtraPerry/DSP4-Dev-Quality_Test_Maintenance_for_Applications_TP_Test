import { describe, it, expect } from 'vitest';
import { PactV3, MatchersV3 } from '@pact-foundation/pact';
import path from 'path';

const { like, eachLike } = MatchersV3;

const provider = new PactV3({
  consumer: 'splitto-frontend',
  provider: 'splitto-api',
  dir: path.resolve(process.cwd(), 'pacts'),
});

describe('Consumer: GET /api/groups/:id/balances', () => {
  it('returns 200 with balances when the group has expenses', async () => {
    provider
      .given('group-1 a 3 membres et 2 dépenses')
      .uponReceiving('a request for balances of an existing group')
      .withRequest({
        method: 'GET',
        path: '/api/groups/group-1/balances',
      })
      .willRespondWith({
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: {
          groupId: like('group-1'),
          balances: like({ 'member-1': like(60.0) }),
          settlements: eachLike({
            from: like('member-2'),
            to: like('member-1'),
            amount: like(30.0),
          }),
        },
      });

    await provider.executeTest(async (mockServer) => {
      const response = await fetch(
        `${mockServer.url}/api/groups/group-1/balances`,
      );

      expect(response.status).toBe(200);

      const body = await response.json();
      expect(body.groupId).toBeDefined();
      expect(body.balances).toBeDefined();
      expect(body.settlements).toBeInstanceOf(Array);
      expect(body.settlements.length).toBeGreaterThan(0);
      expect(body.settlements[0]).toHaveProperty('from');
      expect(body.settlements[0]).toHaveProperty('to');
      expect(body.settlements[0]).toHaveProperty('amount');
    });
  });

  it('returns 404 when the group does not exist', async () => {
    provider
      .given('aucun groupe inexistant')
      .uponReceiving('a request for balances of a non-existent group')
      .withRequest({
        method: 'GET',
        path: '/api/groups/inexistant/balances',
      })
      .willRespondWith({
        status: 404,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: {
          error: like('Group not found'),
        },
      });

    await provider.executeTest(async (mockServer) => {
      const response = await fetch(
        `${mockServer.url}/api/groups/inexistant/balances`,
      );

      expect(response.status).toBe(404);

      const body = await response.json();
      expect(body.error).toBeDefined();
    });
  });
});
