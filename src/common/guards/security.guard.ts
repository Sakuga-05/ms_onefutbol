import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { type AxiosResponse } from 'axios';
import type { Request } from 'express';
import {
  ACTIVE_AFICIONADO_LOOKUP,
  type ActiveAficionadoLookup,
} from '../../aficionados/active-aficionado-lookup.interface';
import type { AuthenticatedRequest } from '../interfaces/authenticated-request.interface';

interface PermissionValidationResponse {
  allowed: boolean;
  email: string | null;
}

@Injectable()
export class SecurityGuard implements CanActivate {
  private readonly logger = new Logger(SecurityGuard.name);

  constructor(
    private readonly configService: ConfigService,
    @Inject(ACTIVE_AFICIONADO_LOOKUP)
    private readonly aficionadosRepository: ActiveAficionadoLookup,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    if (
      request.method.toUpperCase() === 'POST' &&
      this.getPermissionUrl(request.path) ===
        '/api/boletos/epayco/confirmacion'
    ) {
      return true;
    }

    const token = this.extractBearerToken(request.headers.authorization);
    const securityBaseUrl = this.configService
      .get<string>('MS_SECURITY')
      ?.replace(/\/+$/, '');

    if (!securityBaseUrl) {
      this.logger.error('MS_SECURITY no está configurada');
      throw new ServiceUnavailableException(
        'Servicio de seguridad no configurado',
      );
    }

    let response: AxiosResponse<PermissionValidationResponse>;
    try {
      response = await axios.post<PermissionValidationResponse>(
        `${securityBaseUrl}/api/internal/security/permissions-validation`,
        {
          url: this.getPermissionUrl(request.path),
          method: request.method,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        },
      );
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        this.logger.warn(
          `Validación de permisos rechazada: ${status ?? error.code ?? 'sin respuesta'}`,
        );

        if (status === 401) {
          throw new UnauthorizedException('Token inválido o expirado');
        }
        if (status === 403) {
          throw new ForbiddenException(
            'No tiene permiso para acceder a este recurso',
          );
        }
      } else {
        this.logger.error(
          'Error inesperado al consultar el servicio de seguridad',
          error instanceof Error ? error.stack : undefined,
        );
      }

      throw new ServiceUnavailableException(
        'Servicio de seguridad no disponible',
      );
    }

    if (typeof response.data?.allowed !== 'boolean') {
      this.logger.error('Respuesta inválida del servicio de seguridad');
      throw new ServiceUnavailableException(
        'Respuesta inválida del servicio de seguridad',
      );
    }

    const authenticatedEmail =
      typeof response.data.email === 'string'
        ? response.data.email.trim().toLowerCase()
        : '';
    if (!response.data.allowed && authenticatedEmail) {
      if (this.isProfileOnboardingRoute(request)) {
        (request as AuthenticatedRequest).authenticatedEmail =
          authenticatedEmail;
        return true;
      }

      const aficionado =
        await this.aficionadosRepository.findActiveByEmail(authenticatedEmail);
      if (aficionado && this.canUseAficionadoRoutes(request, aficionado.id)) {
        (request as AuthenticatedRequest).authenticatedEmail =
          authenticatedEmail;
        return true;
      }
    }

    if (!response.data.allowed) {
      throw new ForbiddenException(
        'No tiene permiso para acceder a este recurso',
      );
    }

    if (!authenticatedEmail) {
      this.logger.error(
        'El servicio de seguridad no devolvió el correo autenticado',
      );
      throw new ServiceUnavailableException(
        'Identidad inválida del servicio de seguridad',
      );
    }

    (request as AuthenticatedRequest).authenticatedEmail = authenticatedEmail;

    return true;
  }

  private isProfileOnboardingRoute(request: Request): boolean {
    const path = this.getPermissionUrl(request.path);
    const method = request.method.toUpperCase();
    return (
      (method === 'GET' && path === '/api/perfiles/me/status') ||
      (method === 'POST' && path === '/api/perfiles/registro')
    );
  }

  private extractBearerToken(authorization?: string): string {
    const match = /^Bearer\s+(\S+)$/i.exec(authorization ?? '');
    if (!match) {
      throw new UnauthorizedException(
        authorization
          ? 'Formato de Authorization inválido'
          : 'Token de autorización faltante',
      );
    }

    return match[1];
  }

  private getPermissionUrl(requestPath: string): string {
    const path = requestPath.startsWith('/') ? requestPath : `/${requestPath}`;
    return path === '/api' || path.startsWith('/api/') ? path : `/api${path}`;
  }

  private canUseAficionadoRoutes(
    request: Request,
    aficionadoId: number,
  ): boolean {
    const method = request.method.toUpperCase();
    const path = this.getPermissionUrl(request.path);
    if (
      method === 'GET' &&
      [
        '/api/aficionados/me',
        '/api/aficionados/me/equipos',
        '/api/apuestas/disponibles',
        '/api/partidos',
        '/api/equipos',
        '/api/boletos/partidos-disponibles',
        '/api/boletos/mis-boletos',
      ].includes(path)
    ) {
      return true;
    }
    if (method === 'POST' && path === '/api/apuestas') {
      return true;
    }
    if (method === 'POST' && path === '/api/aficionados/me/equipos') {
      return true;
    }
    if (method === 'POST' && path === '/api/boletos/compras') {
      return true;
    }
    if (
      method === 'GET' &&
      /^\/api\/boletos\/partidos\/\d+\/localidades-disponibles$/.test(path)
    ) {
      return true;
    }
    if (
      method === 'DELETE' &&
      /^\/api\/aficionados\/me\/equipos\/\d+$/.test(path)
    ) {
      return true;
    }

    const ownAficionadoMethods =
      /^\/api\/aficionados\/(\d+)\/metodos-pago$/.exec(path);
    if (
      method === 'GET' &&
      ownAficionadoMethods &&
      Number(ownAficionadoMethods[1]) === aficionadoId
    ) {
      return true;
    }

    const ownBets = /^\/api\/apuestas\/aficionado\/(\d+)$/.exec(path);
    if (method === 'GET' && ownBets && Number(ownBets[1]) === aficionadoId) {
      return true;
    }

    return (
      ['GET', 'PATCH', 'DELETE'].includes(method) &&
      /^\/api\/apuestas\/\d+$/.test(path)
    );
  }
}
