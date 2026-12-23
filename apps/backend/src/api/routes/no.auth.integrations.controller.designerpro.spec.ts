// DesignerPRO addition — not upstream Postiz code.
//
// Targeted unit test for the one DesignerPRO addition to this controller:
// once a connect attempt resolves to an integration, the result is stashed
// in Redis under `connect-result:${state}` so a Public API caller can look
// it up via `GET /public/v1/social/state/:state`
// (public.integrations.controller.ts) instead of diffing `GET /integrations`
// snapshots. Does not attempt to cover this file's pre-existing, untested
// upstream connect flow beyond what's needed to reach that point.
//
// Uses the real `ioRedis` export (resolves to the in-memory MockRedis
// fallback with no REDIS_URL set, see redis.service.ts) so this exercises
// the same read/write path the controller and public.integrations.controller.ts
// both use.
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';
import { createHmac } from 'crypto';

// This controller imports IntegrationManager directly (not just via
// IntegrationService), and IntegrationManager's own module pulls in the full
// social provider registry — including nostr.provider.ts, which depends on
// the ESM-only `nostr-tools` package. None of these are exercised below
// (hand-built mock objects are passed into the controller's constructor
// instead), so stub their modules out to keep the real files from loading.
jest.mock(
  '@gitroom/nestjs-libraries/database/prisma/integrations/integration.service',
  () => ({ IntegrationService: jest.fn() })
);
jest.mock('@gitroom/nestjs-libraries/integrations/integration.manager', () => ({
  IntegrationManager: jest.fn(),
  socialIntegrationList: [],
}));
jest.mock(
  '@gitroom/nestjs-libraries/integrations/refresh.integration.service',
  () => ({
    RefreshIntegrationService: jest.fn(),
  })
);
jest.mock(
  '@gitroom/nestjs-libraries/database/prisma/organizations/organization.service',
  () => ({ OrganizationService: jest.fn() })
);

import { NoAuthIntegrationsController } from './no.auth.integrations.controller';

function buildController(overrides?: {
  createOrUpdateIntegration?: jest.Mock;
  getOrgById?: jest.Mock;
  deleteMetaUserData?: jest.Mock;
  saveProviderPage?: jest.Mock;
  isBetweenSteps?: boolean;
}) {
  const integrationProvider = {
    customFields: false,
    externalUrl: false,
    oneTimeToken: false,
    isBetweenSteps: overrides?.isBetweenSteps ?? false,
    isChromeExtension: false,
    authenticate: jest.fn().mockResolvedValue({
      accessToken: 'access-token',
      expiresIn: 3600,
      refreshToken: 'refresh-token',
      id: 'acct_1',
      name: 'My Handle',
      picture: 'https://pic.example.com/a.png',
      username: 'myhandle',
      additionalSettings: [],
    }),
  };

  const integrationManager = {
    getAllowedSocialsIntegrations: () => ['x', 'facebook', 'instagram', 'instagram-standalone', 'threads'],
    getSocialIntegration: () => integrationProvider,
  } as any;

  const integrationService = {
    createOrUpdateIntegration:
      overrides?.createOrUpdateIntegration ??
      jest.fn().mockResolvedValue({
        id: 'int_new_1',
        name: 'My Handle',
        providerIdentifier: 'x',
        picture: 'https://pic.example.com/a.png',
        profile: 'myhandle',
        internalId: 'acct_1',
        token: 'secret-token-must-not-leak',
        refreshToken: 'secret-refresh-must-not-leak',
        customInstanceDetails: null,
      }),
    deleteMetaUserData:
      overrides?.deleteMetaUserData ??
      jest.fn().mockResolvedValue({ deleted: 1 }),
    saveProviderPage: overrides?.saveProviderPage ?? jest.fn(),
    // upstream v2.26 connect flow: channel migration and plan-limit checks
    checkPreviousConnections: jest.fn().mockResolvedValue(false),
    migrateIntegration: jest.fn().mockResolvedValue(undefined),
    migrateIntegrationOnConnect: jest.fn().mockResolvedValue(undefined),
    getIntegrationByInternalId: jest.fn().mockResolvedValue(null),
    saveScopes: jest.fn().mockResolvedValue(undefined),
  } as any;

  const permissionsService = {
    check: jest.fn().mockResolvedValue({ can: () => true }),
  } as any;

  const refreshIntegrationService = {
    startRefreshWorkflow: jest.fn().mockResolvedValue(undefined),
  } as any;

  const organizationService = {
    getOrgById:
      overrides?.getOrgById ??
      jest.fn().mockResolvedValue({ id: 'org_1', isTrailing: false }),
  } as any;

  const controller = new NoAuthIntegrationsController(
    integrationManager,
    integrationService,
    refreshIntegrationService,
    organizationService,
    permissionsService
  );

  return { controller, integrationService, integrationProvider };
}

describe('NoAuthIntegrationsController — DesignerPRO connect-result stash', () => {
  const STATE = 'state_1';

  beforeEach(async () => {
    await ioRedis.set(`login:${STATE}`, 'code-verifier');
    await ioRedis.set(`organization:${STATE}`, 'org_1');
  });

  afterEach(async () => {
    await ioRedis.del(`login:${STATE}`);
    await ioRedis.del(`organization:${STATE}`);
    await ioRedis.del(`connect-result:${STATE}`);
  });

  it('stashes the resulting integration id/name/identifier/picture under connect-result:<state>', async () => {
    const { controller } = buildController();

    await controller.connectSocialMedia('x', {
      state: STATE,
      code: 'auth-code',
      timezone: '0',
      // a Public API connection always comes back to a browser without the
      // connect cookie, so the page resends it once the customer confirms
      confirmed: true,
    } as any);

    const raw = await ioRedis.get(`connect-result:${STATE}`);
    expect(JSON.parse(raw as string)).toEqual({
      integrations: [
        {
          id: 'int_new_1',
          name: 'My Handle',
          identifier: 'x',
          picture: 'https://pic.example.com/a.png',
          profile: 'myhandle',
          externalId: 'acct_1',
        },
      ],
    });
  });

  it('asks a Public API connection to confirm before connecting or stashing anything', async () => {
    const { controller, integrationService } = buildController();

    await expect(
      controller.connectSocialMedia(
        'x',
        { state: STATE, code: 'auth-code', timezone: '0' } as any,
        { cookies: {} } as any
      )
    ).rejects.toMatchObject({ status: 428 });

    expect(integrationService.createOrUpdateIntegration).not.toHaveBeenCalled();
    await expect(
      ioRedis.get(`connect-result:${STATE}`)
    ).resolves.toBeUndefined();
    // the state is not used up: the confirmed retry still connects
    await expect(ioRedis.get(`login:${STATE}`)).resolves.toBe('code-verifier');
  });

  it.each(['facebook', 'instagram', 'instagram-standalone', 'threads'])(
    'keeps the %s connect flow under Meta App Review without the confirmation',
    async (provider) => {
      const { controller, integrationService } = buildController();

      await controller.connectSocialMedia(
        provider,
        { state: STATE, code: 'auth-code', timezone: '0' } as any,
        { cookies: {} } as any
      );

      expect(integrationService.createOrUpdateIntegration).toHaveBeenCalled();
    }
  );

  it('never leaks the token/refreshToken it strips from the response into the stashed result', async () => {
    const { controller } = buildController();

    await controller.connectSocialMedia('x', {
      state: STATE,
      code: 'auth-code',
      timezone: '0',
      // a Public API connection always comes back to a browser without the
      // connect cookie, so the page resends it once the customer confirms
      confirmed: true,
    } as any);

    const raw = await ioRedis.get(`connect-result:${STATE}`);
    expect(raw).not.toContain('secret-token-must-not-leak');
    expect(raw).not.toContain('secret-refresh-must-not-leak');
  });

  it('waits for explicit selection and then stashes both linked Meta assets', async () => {
    const saveProviderPage = jest.fn().mockResolvedValue({
      metaPageId: 'page_123',
      integrations: [
        {
          id: 'int_fb',
          name: 'Acme Page',
          providerIdentifier: 'facebook',
          picture: 'https://pic.example.com/fb.png',
          profile: 'acme.page',
          internalId: 'page_123',
        },
        {
          id: 'int_ig',
          name: 'Acme',
          providerIdentifier: 'instagram',
          picture: 'https://pic.example.com/ig.png',
          profile: 'acme',
          internalId: 'ig_123',
        },
      ],
    });
    const { controller } = buildController({
      isBetweenSteps: true,
      saveProviderPage,
    });

    await controller.connectSocialMedia('x', {
      state: STATE,
      code: 'auth-code',
      timezone: '0',
      // a Public API connection always comes back to a browser without the
      // connect cookie, so the page resends it once the customer confirms
      confirmed: true,
    } as any);
    await expect(
      ioRedis.get(`connect-result:${STATE}`)
    ).resolves.toBeUndefined();

    const result = await controller.saveProviderPage('int_new_1', {
      state: STATE,
      page: 'page_123',
    });

    expect(saveProviderPage).toHaveBeenCalledWith('org_1', 'int_new_1', {
      state: STATE,
      page: 'page_123',
    });
    expect(result.integrations).toEqual([
      expect.objectContaining({
        id: 'int_fb',
        identifier: 'facebook',
        externalId: 'page_123',
        metaPageId: 'page_123',
      }),
      expect.objectContaining({
        id: 'int_ig',
        identifier: 'instagram',
        externalId: 'ig_123',
        metaPageId: 'page_123',
      }),
    ]);
    const raw = await ioRedis.get(`connect-result:${STATE}`);
    expect(raw).not.toContain('secret-token-must-not-leak');
    expect(JSON.parse(raw as string).integrations).toHaveLength(2);
  });
});

describe('NoAuthIntegrationsController — Meta data deletion callback', () => {
  const previousEnv = { ...process.env };

  beforeEach(() => {
    process.env.FACEBOOK_APP_ID = '123456';
    process.env.FACEBOOK_APP_SECRET = 'meta-test-secret';
    process.env.NEXT_PUBLIC_BACKEND_URL = 'https://postiz.example.com/api';
    delete process.env.INSTAGRAM_APP_ID;
    delete process.env.INSTAGRAM_APP_SECRET;
    delete process.env.THREADS_APP_ID;
    delete process.env.THREADS_APP_SECRET;
  });

  afterAll(() => {
    process.env = previousEnv;
  });

  function signedRequest(payload: object, secret = 'meta-test-secret') {
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
      'base64url'
    );
    const signature = createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');
    return `${signature}.${encodedPayload}`;
  }

  it('verifies the signature, deletes matching Meta data and returns a status URL', async () => {
    const { controller, integrationService } = buildController();

    const result = await controller.deleteMetaData(
      signedRequest({
        algorithm: 'HMAC-SHA256',
        app_id: '123456',
        user_id: 'meta-user-1',
      })
    );

    expect(integrationService.deleteMetaUserData).toHaveBeenCalledWith(
      'meta-user-1',
      ['facebook', 'instagram']
    );
    expect(result.confirmation_code).toMatch(/^[0-9a-f-]{36}$/i);
    expect(result.url).toBe(
      `https://postiz.example.com/api/integrations/meta/data-deletion/status/${result.confirmation_code}`
    );
    expect(controller.metaDataDeletionStatus(result.confirmation_code)).toEqual(
      {
        status: 'completed',
        confirmation_code: result.confirmation_code,
      }
    );
  });

  it('rejects a forged signed_request without touching stored data', async () => {
    const { controller, integrationService } = buildController();

    await expect(
      controller.deleteMetaData(
        signedRequest(
          {
            algorithm: 'HMAC-SHA256',
            app_id: '123456',
            user_id: 'meta-user-1',
          },
          'wrong-secret'
        )
      )
    ).rejects.toMatchObject({ status: 400 });
    expect(integrationService.deleteMetaUserData).not.toHaveBeenCalled();
  });

  it('routes a Threads deletion request when products share an app secret', async () => {
    process.env.THREADS_APP_ID = 'threads-789';
    process.env.THREADS_APP_SECRET = 'meta-test-secret';
    const { controller, integrationService } = buildController();

    await controller.deleteMetaData(
      signedRequest({
        algorithm: 'HMAC-SHA256',
        app_id: 'threads-789',
        user_id: 'threads-user-1',
      })
    );

    expect(integrationService.deleteMetaUserData).toHaveBeenCalledWith(
      'threads-user-1',
      ['threads']
    );
  });

  it('deletes every provider when multiple products use the same Meta app', async () => {
    process.env.THREADS_APP_ID = '123456';
    process.env.THREADS_APP_SECRET = 'meta-test-secret';
    process.env.INSTAGRAM_APP_ID = '123456';
    process.env.INSTAGRAM_APP_SECRET = 'meta-test-secret';
    const { controller, integrationService } = buildController();

    await controller.deleteMetaData(
      signedRequest({
        algorithm: 'HMAC-SHA256',
        app_id: '123456',
        user_id: 'all-meta-user',
      })
    );

    expect(integrationService.deleteMetaUserData).toHaveBeenCalledWith(
      'all-meta-user',
      ['facebook', 'instagram', 'instagram-standalone', 'threads']
    );
  });
});
