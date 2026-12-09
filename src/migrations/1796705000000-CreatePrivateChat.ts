import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePrivateChat1796705000000 implements MigrationInterface {
  name = 'CreatePrivateChat1796705000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`chat_conversations\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`participant_a_email\` varchar(150) NOT NULL,
        \`participant_b_email\` varchar(150) NOT NULL,
        \`created_at\` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
        \`last_message_at\` datetime NULL,
        PRIMARY KEY (\`id\`),
        UNIQUE KEY \`UQ_chat_conversation_participants\`
          (\`participant_a_email\`, \`participant_b_email\`),
        KEY \`IDX_chat_conversation_participant_a\` (\`participant_a_email\`),
        KEY \`IDX_chat_conversation_participant_b\` (\`participant_b_email\`)
      ) ENGINE=InnoDB
    `);

    await queryRunner.query(`
      CREATE TABLE \`chat_private_messages\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`conversation_id\` int NOT NULL,
        \`sender_email\` varchar(150) NOT NULL,
        \`content\` text NOT NULL,
        \`created_at\` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`IDX_chat_private_message_conversation\` (\`conversation_id\`, \`id\`),
        CONSTRAINT \`FK_chat_private_message_conversation\`
          FOREIGN KEY (\`conversation_id\`) REFERENCES \`chat_conversations\`(\`id\`)
          ON DELETE CASCADE ON UPDATE NO ACTION
      ) ENGINE=InnoDB
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `chat_private_messages`');
    await queryRunner.query('DROP TABLE `chat_conversations`');
  }
}
