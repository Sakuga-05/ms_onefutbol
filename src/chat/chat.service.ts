import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Aficionado } from '../aficionados/entities/aficionado.entity';
import { Jugador } from '../jugadores/entities/jugador.entity';
import { ChatConversation } from './entities/chat-conversation.entity';
import { ChatMessage } from './entities/chat-message.entity';
import { Repository } from 'typeorm';
import { LessThan, QueryFailedError } from 'typeorm';

export interface ChatConversationSummary extends ChatConversation {
  recipientEmail: string;
  lastMessage: ChatMessage | null;
}

export type ChatResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

const HISTORY_LIMIT = 100;
const MAX_MESSAGE_LENGTH = 1000;

export interface ChatHistoryPage {
  messages: ChatMessage[];
  hasMore: boolean;
}

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatConversation)
    private readonly conversations: Repository<ChatConversation>,
    @InjectRepository(ChatMessage)
    private readonly messages: Repository<ChatMessage>,
    @InjectRepository(Aficionado)
    private readonly aficionados: Repository<Aficionado>,
    @InjectRepository(Jugador)
    private readonly jugadores: Repository<Jugador>,
  ) {}

  async isActiveUser(email: string): Promise<boolean> {
    const normalizedEmail = this.normalizeEmail(email);
    const [aficionado, jugador] = await Promise.all([
      this.aficionados
        .createQueryBuilder('aficionado')
        .where('LOWER(TRIM(aficionado.correoElectronico)) = :email', {
          email: normalizedEmail,
        })
        .andWhere('aficionado.activo = :active', { active: true })
        .getOne(),
      this.jugadores
        .createQueryBuilder('jugador')
        .where('LOWER(TRIM(jugador.correoElectronico)) = :email', {
          email: normalizedEmail,
        })
        .andWhere('jugador.activo = :active', { active: true })
        .getOne(),
    ]);
    return Boolean(aficionado || jugador);
  }

  async listConversations(email: string): Promise<ChatResult<ChatConversationSummary[]>> {
    const userEmail = this.normalizeEmail(email);
    if (!(await this.isActiveUser(userEmail))) {
      return { ok: false, error: 'Se requiere un perfil activo de hincha o jugador.' };
    }

    const conversations = await this.conversations
      .createQueryBuilder('conversation')
      .where('conversation.participantAEmail = :email', { email: userEmail })
      .orWhere('conversation.participantBEmail = :email', { email: userEmail })
      .orderBy('COALESCE(conversation.lastMessageAt, conversation.createdAt)', 'DESC')
      .getMany();

    const summaries = await Promise.all(
      conversations.map(async (conversation) => {
        const lastMessage = await this.messages.findOne({
          where: { conversationId: conversation.id },
          order: { id: 'DESC' },
        });
        return {
          id: conversation.id,
          participantAEmail: conversation.participantAEmail,
          participantBEmail: conversation.participantBEmail,
          createdAt: conversation.createdAt,
          lastMessageAt: conversation.lastMessageAt,
          recipientEmail:
            conversation.participantAEmail === userEmail
              ? conversation.participantBEmail
              : conversation.participantAEmail,
          lastMessage: lastMessage ?? null,
        };
      }),
    );
    return { ok: true, data: summaries };
  }

  async openConversation(
    senderEmail: string,
    recipientEmail: unknown,
  ): Promise<ChatResult<ChatConversationSummary>> {
    const sender = this.normalizeEmail(senderEmail);
    if (!(await this.isActiveUser(sender))) {
      return { ok: false, error: 'Se requiere un perfil activo de hincha o jugador.' };
    }
    if (typeof recipientEmail !== 'string') {
      return { ok: false, error: 'Ingresa un correo electrónico válido.' };
    }

    const recipient = this.normalizeEmail(recipientEmail);
    if (
      recipient.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)
    ) {
      return { ok: false, error: 'Ingresa un correo electrónico válido.' };
    }
    if (recipient === sender) {
      return { ok: false, error: 'Ingresa el correo de otra persona.' };
    }
    if (!(await this.isActiveUser(recipient))) {
      return {
        ok: false,
        error: 'No hay un hincha o jugador activo registrado con ese correo.',
      };
    }

    const [participantAEmail, participantBEmail] =
      sender < recipient ? [sender, recipient] : [recipient, sender];
    let conversation = await this.conversations.findOneBy({
      participantAEmail,
      participantBEmail,
    });

    if (!conversation) {
      try {
        conversation = await this.conversations.save(
          this.conversations.create({
            participantAEmail,
            participantBEmail,
            lastMessageAt: null,
          }),
        );
      } catch (error) {
        if (
          !(error instanceof QueryFailedError) ||
          (error.driverError as { code?: string }).code !== 'ER_DUP_ENTRY'
        ) {
          throw error;
        }
        conversation = await this.conversations.findOneBy({
          participantAEmail,
          participantBEmail,
        });
        if (!conversation) throw error;
      }
    }

    const lastMessage = await this.messages.findOne({
      where: { conversationId: conversation.id },
      order: { id: 'DESC' },
    });
    return {
      ok: true,
      data: {
        id: conversation.id,
        participantAEmail: conversation.participantAEmail,
        participantBEmail: conversation.participantBEmail,
        createdAt: conversation.createdAt,
        lastMessageAt: conversation.lastMessageAt,
        recipientEmail: recipient,
        lastMessage: lastMessage ?? null,
      },
    };
  }

  async getHistory(
    email: string,
    conversationId: unknown,
    beforeMessageId?: unknown,
  ): Promise<ChatResult<ChatHistoryPage>> {
    const userEmail = this.normalizeEmail(email);
    if (!(await this.isActiveUser(userEmail))) {
      return { ok: false, error: 'Se requiere un perfil activo de hincha o jugador.' };
    }
    if (
      typeof conversationId !== 'number' ||
      !Number.isSafeInteger(conversationId) ||
      conversationId <= 0
    ) {
      return { ok: false, error: 'El identificador de conversación no es válido.' };
    }

    const conversation = await this.conversations.findOneBy({ id: conversationId });
    if (!conversation) {
      return { ok: false, error: 'No se encontró la conversación.' };
    }
    if (!this.isParticipant(conversation, userEmail)) {
      return { ok: false, error: 'No tienes acceso a esta conversación.' };
    }
    if (
      beforeMessageId !== undefined &&
      (typeof beforeMessageId !== 'number' ||
        !Number.isSafeInteger(beforeMessageId) ||
        beforeMessageId <= 0)
    ) {
      return { ok: false, error: 'El cursor del historial no es válido.' };
    }

    const messages = await this.messages.find({
      where: {
        conversationId,
        ...(beforeMessageId !== undefined
          ? { id: LessThan(beforeMessageId as number) }
          : {}),
      },
      order: { id: 'DESC' },
      take: HISTORY_LIMIT + 1,
    });
    const hasMore = messages.length > HISTORY_LIMIT;
    if (hasMore) messages.pop();
    return { ok: true, data: { messages: messages.reverse(), hasMore } };
  }

  async getConversationParticipants(
    email: string,
    conversationId: number,
  ): Promise<ChatResult<ChatConversation>> {
    const userEmail = this.normalizeEmail(email);
    const conversation = await this.conversations.findOneBy({
      id: conversationId,
    });
    if (!conversation) {
      return { ok: false, error: 'No se encontró la conversación.' };
    }
    if (!this.isParticipant(conversation, userEmail)) {
      return { ok: false, error: 'No tienes acceso a esta conversación.' };
    }
    return { ok: true, data: conversation };
  }

  async sendMessage(
    email: string,
    conversationId: unknown,
    messageContent: unknown,
  ): Promise<ChatResult<ChatMessage>> {
    const senderEmail = this.normalizeEmail(email);
    if (!(await this.isActiveUser(senderEmail))) {
      return { ok: false, error: 'Se requiere un perfil activo de hincha o jugador.' };
    }
    if (
      typeof conversationId !== 'number' ||
      !Number.isSafeInteger(conversationId) ||
      conversationId <= 0
    ) {
      return { ok: false, error: 'El identificador de conversación no es válido.' };
    }
    if (typeof messageContent !== 'string') {
      return { ok: false, error: 'El mensaje debe ser texto.' };
    }
    const content = messageContent.trim();
    if (!content) {
      return { ok: false, error: 'No se permiten mensajes vacíos.' };
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return {
        ok: false,
        error: `El mensaje no puede superar ${MAX_MESSAGE_LENGTH} caracteres.`,
      };
    }

    const conversation = await this.conversations.findOneBy({
      id: conversationId,
    });
    if (!conversation) {
      return { ok: false, error: 'No se encontró la conversación.' };
    }
    if (!this.isParticipant(conversation, senderEmail)) {
      return { ok: false, error: 'No tienes acceso a esta conversación.' };
    }

    const message = await this.messages.save(
      this.messages.create({ conversationId, senderEmail, content }),
    );
    await this.conversations.update(conversationId, {
      lastMessageAt: message.createdAt,
    });
    return { ok: true, data: message };
  }

  private isParticipant(
    conversation: ChatConversation,
    email: string,
  ): boolean {
    return (
      conversation.participantAEmail === email ||
      conversation.participantBEmail === email
    );
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
