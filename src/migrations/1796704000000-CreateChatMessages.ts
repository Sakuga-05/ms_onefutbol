import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateChatMessages1796704000000 implements MigrationInterface {
  name = 'CreateChatMessages1796704000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`chat_messages\` (
        \`id\` int NOT NULL AUTO_INCREMENT,
        \`sender_email\` varchar(150) NOT NULL,
        \`content\` text NOT NULL,
        \`created_at\` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`id\`),
        KEY \`IDX_chat_messages_created_at\` (\`created_at\`)
      ) ENGINE=InnoDB
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `chat_messages`');
  }
}
