import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('chat_conversations')
export class ChatConversation {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'participant_a_email', length: 150 })
  participantAEmail!: string;

  @Column({ name: 'participant_b_email', length: 150 })
  participantBEmail!: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt!: Date;

  @Column({ name: 'last_message_at', type: 'datetime', nullable: true })
  lastMessageAt!: Date | null;
}
