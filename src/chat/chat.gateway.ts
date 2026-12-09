import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { Server, Socket } from 'socket.io';
import {
  ChatConversationSummary,
  ChatHistoryPage,
  ChatResult,
  ChatService,
} from './chat.service';
import { ChatMessage } from './entities/chat-message.entity';

interface SecurityIdentityResponse {
  email: string | null;
}

interface ChatSocketPayload {
  email?: unknown;
  conversationId?: unknown;
  beforeMessageId?: unknown;
  content?: unknown;
}

interface AuthenticatedChatSocket extends Socket {
  data: { authenticatedEmail?: string };
}

type ChatEventResult<T> = ChatResult<T>;

@WebSocketGateway({
  namespace: '/chat',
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
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
  private server!: Server;

  constructor(
    private readonly configService: ConfigService,
    private readonly chatService: ChatService,
  ) {}

  async handleConnection(client: AuthenticatedChatSocket): Promise<void> {
    const token = client.handshake.auth?.token;
    const securityBaseUrl = this.configService
      .get<string>('MS_SECURITY')
      ?.replace(/\/+$/, '');

    if (typeof token !== 'string' || !token || !securityBaseUrl) {
      client.disconnect(true);
      return;
    }

    try {
      const response = await axios.post<SecurityIdentityResponse>(
        `${securityBaseUrl}/api/internal/security/permissions-validation`,
        { url: '/api/chat', method: 'GET' },
        {
          headers: { Authorization: `Bearer ${token}` },
          timeout: 5000,
        },
      );
      const email = response.data?.email?.trim().toLowerCase();
      if (!email || !(await this.chatService.isActiveUser(email))) {
        client.disconnect(true);
        return;
      }

      client.data.authenticatedEmail = email;
      await client.join(this.roomForUser(email));
      client.emit('chat:ready', { email });
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.warn(
          `No se pudo validar la conexión del chat: ${error.response?.status ?? error.code ?? 'sin respuesta'}`,
        );
      } else {
        this.logger.error(
          'Error inesperado al validar la conexión del chat',
          error instanceof Error ? error.stack : undefined,
        );
      }
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedChatSocket): void {
    this.logger.log(`Cliente desconectado del chat: ${client.id}`);
  }

  @SubscribeMessage('chat:conversations')
  async listConversations(
    @ConnectedSocket() client: AuthenticatedChatSocket,
  ): Promise<ChatEventResult<ChatConversationSummary[]>> {
    const email = client.data.authenticatedEmail;
    if (!email) return this.unauthenticated();
    return this.chatService.listConversations(email);
  }

  @SubscribeMessage('chat:open')
  async openConversation(
    @MessageBody() payload: ChatSocketPayload,
    @ConnectedSocket() client: AuthenticatedChatSocket,
  ): Promise<ChatEventResult<ChatConversationSummary>> {
    const email = client.data.authenticatedEmail;
    if (!email) return this.unauthenticated();
    return this.chatService.openConversation(email, payload?.email);
  }

  @SubscribeMessage('chat:history')
  async getHistory(
    @MessageBody() payload: ChatSocketPayload,
    @ConnectedSocket() client: AuthenticatedChatSocket,
  ): Promise<ChatEventResult<ChatHistoryPage>> {
    const email = client.data.authenticatedEmail;
    if (!email) return this.unauthenticated();
    return this.chatService.getHistory(
      email,
      payload?.conversationId,
      payload?.beforeMessageId,
    );
  }

  @SubscribeMessage('chat:send')
  async sendMessage(
    @MessageBody() payload: ChatSocketPayload,
    @ConnectedSocket() client: AuthenticatedChatSocket,
  ): Promise<ChatEventResult<ChatMessage>> {
    const email = client.data.authenticatedEmail;
    if (!email) return this.unauthenticated();

    const result = await this.chatService.sendMessage(
      email,
      payload?.conversationId,
      payload?.content,
    );
    if (result.ok) {
      const conversation = await this.chatService.getConversationParticipants(
        email,
        result.data.conversationId,
      );
      if (conversation.ok) {
        this.server
          .to(this.roomForUser(conversation.data.participantAEmail))
          .to(this.roomForUser(conversation.data.participantBEmail))
          .emit('chat:message', result.data);
      }
    }
    return result;
  }

  private unauthenticated(): ChatEventResult<never> {
    return { ok: false, error: 'La sesión del chat no está autenticada.' };
  }

  private roomForUser(email: string): string {
    return `chat:user:${email}`;
  }
}
