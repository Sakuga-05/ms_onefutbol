import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import { Aficionado } from '../aficionados/entities/aficionado.entity';
import { Jugador } from '../jugadores/entities/jugador.entity';
import { ChatConversation } from './entities/chat-conversation.entity';
import { ChatMessage } from './entities/chat-message.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ChatConversation,
      ChatMessage,
      Aficionado,
      Jugador,
    ]),
  ],
  providers: [ChatGateway, ChatService],
})
export class ChatModule {}
