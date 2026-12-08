import { MigrationInterface, QueryRunner } from 'typeorm';

export class LinkPlayerProfilesToAccounts1796702000000
  implements MigrationInterface
{
  name = 'LinkPlayerProfilesToAccounts1796702000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`jugadores\`
      ADD \`correo_electronico\` varchar(150) NULL,
      ADD UNIQUE KEY \`UQ_jugadores_correo_electronico\` (\`correo_electronico\`)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`jugadores\`
      DROP INDEX \`UQ_jugadores_correo_electronico\`,
      DROP COLUMN \`correo_electronico\`
    `);
  }
}
