import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import { jest } from '@jest/globals';
import axios, { AxiosHeaders, AxiosResponse } from 'axios';
import type { ActiveAficionadoLookup } from '../../aficionados/active-aficionado-lookup.interface';
import { SecurityGuard } from './security.guard';

interface PermissionValidationResponse {
  allowed: boolean;
  email: string | null;
}

describe('SecurityGuard', () => {
  let guard: SecurityGuard;
  const aficionadosRepository = {
    findActiveByEmail: jest.fn<
      (email: string) => Promise<{ id: number } | null>
    >(),
  };

  const createContext = (
    type: string,
    authorization?: string,
    path = '/aficionados',
    method = 'GET',
  ): ExecutionContext => {
    const request = {
      path,
      method,
      headers: { authorization },
    };
    return {
      getType: () => type,
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
  };

  const permissionResponse = (
    allowed: boolean,
    email: string | null = allowed ? 'Aficionado@Example.com' : null,
  ): AxiosResponse<PermissionValidationResponse> => ({
    data: { allowed, email },
    status: 200,
    statusText: 'OK',
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

  beforeEach(() => {
    jest.restoreAllMocks();
    aficionadosRepository.findActiveByEmail.mockClear();
    aficionadosRepository.findActiveByEmail.mockResolvedValue(null);
    guard = new SecurityGuard(
      new ConfigService({ MS_SECURITY: 'http://localhost:8181/' }),
      aficionadosRepository as unknown as ActiveAficionadoLookup,
    );
  });

  it('rejects requests without a Bearer token', async () => {
    await expect(
      guard.canActivate(createContext('http')),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('sends the API path, method, and token for permission validation', async () => {
    const post = jest
      .spyOn(axios, 'post')
      .mockResolvedValue(permissionResponse(true));
    const context = createContext('http', 'Bearer test-token');

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(post).toHaveBeenCalledWith(
      'http://localhost:8181/api/internal/security/permissions-validation',
      { url: '/api/aficionados', method: 'GET' },
      {
        headers: { Authorization: 'Bearer test-token' },
        timeout: 5000,
      },
    );
    expect(context.switchToHttp().getRequest()).toMatchObject({
      authenticatedEmail: 'aficionado@example.com',
    });
  });

  it('rejects a denied permission', async () => {
    jest
      .spyOn(axios, 'post')
      .mockResolvedValue(permissionResponse(false, 'fan@example.com'));

    await expect(
      guard.canActivate(createContext('http', 'Bearer test-token')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a verified fan to use betting self-service routes without a role permission', async () => {
    jest
      .spyOn(axios, 'post')
      .mockResolvedValue(permissionResponse(false, 'Fan@Example.com'));
    aficionadosRepository.findActiveByEmail.mockResolvedValue({
      id: 17,
    });
    const context = createContext(
      'http',
      'Bearer test-token',
      '/apuestas/disponibles',
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(aficionadosRepository.findActiveByEmail).toHaveBeenCalledWith(
      'fan@example.com',
    );
    expect(context.switchToHttp().getRequest()).toMatchObject({
      authenticatedEmail: 'fan@example.com',
    });
  });

  it.each([
    ['GET', '/perfiles/me/status'],
    ['POST', '/perfiles/registro'],
  ])('allows a valid account without a role permission to use onboarding %s %s', async (method, path) => {
    jest
      .spyOn(axios, 'post')
      .mockResolvedValue(permissionResponse(false, 'NewUser@Example.com'));
    const context = createContext(
      'http',
      'Bearer test-token',
      path,
      method,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(aficionadosRepository.findActiveByEmail).not.toHaveBeenCalled();
    expect(context.switchToHttp().getRequest()).toMatchObject({
      authenticatedEmail: 'newuser@example.com',
    });
  });

  it.each([
    ['GET', '/aficionados/me'],
    ['GET', '/aficionados/me/equipos'],
    ['POST', '/aficionados/me/equipos'],
    ['DELETE', '/aficionados/me/equipos/42'],
    ['GET', '/apuestas/disponibles'],
    ['GET', '/apuestas/aficionado/17'],
    ['POST', '/apuestas'],
    ['GET', '/partidos'],
    ['GET', '/equipos'],
    ['GET', '/boletos/partidos-disponibles'],
    ['GET', '/boletos/mis-boletos'],
    ['GET', '/boletos/partidos/42/localidades-disponibles'],
    ['POST', '/boletos/compras'],
  ])('allows active-fan self-service %s %s without a role permission', async (method, path) => {
    jest
      .spyOn(axios, 'post')
      .mockResolvedValue(permissionResponse(false, 'Fan@Example.com'));
    aficionadosRepository.findActiveByEmail.mockResolvedValue({ id: 17 });
    const context = createContext('http', 'Bearer test-token', path, method);

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(context.switchToHttp().getRequest()).toMatchObject({
      authenticatedEmail: 'fan@example.com',
    });
  });

  it('does not allow a fan to access another profile through a self-service route', async () => {
    jest
      .spyOn(axios, 'post')
      .mockResolvedValue(permissionResponse(false, 'fan@example.com'));
    aficionadosRepository.findActiveByEmail.mockResolvedValue({
      id: 17,
    });

    await expect(
      guard.canActivate(
        createContext('http', 'Bearer test-token', '/apuestas/aficionado/18'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('fails closed when the security service does not return an email', async () => {
    jest.spyOn(axios, 'post').mockResolvedValue(permissionResponse(true, null));

    await expect(
      guard.canActivate(createContext('http', 'Bearer test-token')),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('fails closed when the security service is unavailable', async () => {
    jest.spyOn(axios, 'post').mockRejectedValue(new Error('offline'));

    await expect(
      guard.canActivate(createContext('http', 'Bearer test-token')),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('does not apply the HTTP permission contract to Socket.IO events', async () => {
    const post = jest.spyOn(axios, 'post');

    await expect(guard.canActivate(createContext('ws'))).resolves.toBe(true);
    expect(post).not.toHaveBeenCalled();
  });
});
