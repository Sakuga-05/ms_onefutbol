import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

export interface LiveNotification {
  type:
    | 'ANOTACION'
    | 'PARTIDO_FINALIZADO'
    | 'APUESTA_REGISTRADA'
    | 'APUESTA_LIQUIDADA';
  partidoId: number;
  message: string;
  data: Record<string, unknown>;
}

export type MatchLiveEvent =
  | 'anotacion_creada'
  | 'marcador_actualizado'
  | 'posicion_espacial_creada'
  | 'posicion_espacial_actualizada'
  | 'posicion_espacial_eliminada';

export interface SocketPositionSubmission {
  x: number;
  y: number;
  pelota?: { x: number; y: number };
  partidoId?: number;
  jugadorId?: number;
  pelotaId?: number;
}

export interface SocketPositionResult {
  partidoId: number;
  posiciones: object[];
}

type PositionSubmissionHandler = (
  payload: SocketPositionSubmission,
) => Promise<SocketPositionResult>;

@WebSocketGateway({
  cors: {
    origin: (origin, callback) => {
      const allowedOrigins = (process.env.FRONTEND_ORIGINS ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);

      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error('Origen no permitido'), false);
    },
  },
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  private server!: Server;
  private positionSubmissionHandler?: PositionSubmissionHandler;

  registerPositionSubmissionHandler(
    handler: PositionSubmissionHandler,
  ): void {
    this.positionSubmissionHandler = handler;
  }

  handleConnection(client: Socket): void {
    this.logger.log(`Cliente conectado: ${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Cliente desconectado: ${client.id}`);
  }

  @SubscribeMessage('subscribe_aficionado')
  async subscribeAficionado(
    @MessageBody() payload: { aficionadoId?: unknown },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const aficionadoId = payload?.aficionadoId;
    if (
      typeof aficionadoId !== 'number' ||
      !Number.isSafeInteger(aficionadoId) ||
      aficionadoId <= 0
    ) {
      throw new WsException('aficionadoId debe ser un entero positivo');
    }

    await client.join(this.roomForAficionado(aficionadoId));
    client.emit('subscribed', { aficionadoId });
  }

  @SubscribeMessage('subscribe_partido')
  async subscribePartido(
    @MessageBody() payload: { partidoId?: unknown },
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    const partidoId = payload?.partidoId;
    if (
      typeof partidoId !== 'number' ||
      !Number.isSafeInteger(partidoId) ||
      partidoId <= 0
    ) {
      throw new WsException('partidoId debe ser un entero positivo');
    }

    await client.join(this.roomForPartido(partidoId));
    client.emit('partido_subscribed', { partidoId });
  }

  @SubscribeMessage('crear_posicion_espacial')
  async createSpatialPosition(
    @MessageBody() payload: unknown,
  ): Promise<{
    ok: boolean;
    partidoId?: number;
    posiciones?: object[];
    error?: string;
  }> {
    try {
      if (!this.positionSubmissionHandler) {
        throw new Error('El servicio de posiciones no está disponible.');
      }
      const submission = this.validatePositionSubmission(payload);
      const result = await this.positionSubmissionHandler(submission);
      return { ok: true, ...result };
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : 'No se pudo registrar la posición espacial.',
      };
    }
  }

  notifyAficionados(
    aficionadoIds: number[],
    notification: LiveNotification,
  ): void {
    for (const aficionadoId of new Set(aficionadoIds)) {
      this.server
        .to(this.roomForAficionado(aficionadoId))
        .emit('new_notification', notification);
    }
  }

  notifyMatchClients(
    partidoId: number,
    event: MatchLiveEvent,
    payload: object,
  ): void {
    this.server.to(this.roomForPartido(partidoId)).emit(event, payload);
  }

  private roomForAficionado(aficionadoId: number): string {
    return `aficionado:${aficionadoId}`;
  }

  private roomForPartido(partidoId: number): string {
    return `partido:${partidoId}`;
  }

  private validatePositionSubmission(
    payload: unknown,
  ): SocketPositionSubmission {
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      throw new Error('El payload de posición debe ser un objeto.');
    }

    const data = payload as Record<string, unknown>;
    const partidoId = data.partidoId;
    if (
      typeof data.x !== 'number' ||
      !Number.isFinite(data.x) ||
      data.x < 0 ||
      data.x > 105
    ) {
      throw new Error('x debe ser un número entre 0 y 105.');
    }
    if (
      typeof data.y !== 'number' ||
      !Number.isFinite(data.y) ||
      data.y < 0 ||
      data.y > 68
    ) {
      throw new Error('y debe ser un número entre 0 y 68.');
    }

    const submission: SocketPositionSubmission = {
      x: data.x,
      y: data.y,
    };
    if (data.pelota !== undefined) {
      if (
        typeof data.pelota !== 'object' ||
        data.pelota === null ||
        Array.isArray(data.pelota)
      ) {
        throw new Error('pelota debe ser un objeto con coordenadas x e y.');
      }
      const pelota = data.pelota as Record<string, unknown>;
      if (
        typeof pelota.x !== 'number' ||
        !Number.isFinite(pelota.x) ||
        pelota.x < 0 ||
        pelota.x > 105
      ) {
        throw new Error('pelota.x debe ser un número entre 0 y 105.');
      }
      if (
        typeof pelota.y !== 'number' ||
        !Number.isFinite(pelota.y) ||
        pelota.y < 0 ||
        pelota.y > 68
      ) {
        throw new Error('pelota.y debe ser un número entre 0 y 68.');
      }
      submission.pelota = { x: pelota.x, y: pelota.y };
    }
    if (partidoId !== undefined) {
      if (
        typeof partidoId !== 'number' ||
        !Number.isSafeInteger(partidoId) ||
        partidoId <= 0
      ) {
        throw new Error('partidoId debe ser un entero positivo.');
      }
      submission.partidoId = partidoId;
    }
    for (const field of ['jugadorId', 'pelotaId'] as const) {
      const value = data[field];
      if (value !== undefined) {
        if (
          typeof value !== 'number' ||
          !Number.isSafeInteger(value) ||
          value <= 0
        ) {
          throw new Error(`${field} debe ser un entero positivo.`);
        }
        submission[field] = value;
      }
    }
    return submission;
  }
}
