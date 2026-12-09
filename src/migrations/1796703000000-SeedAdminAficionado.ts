import { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedAdminAficionado1796703000000
  implements MigrationInterface
{
  name = 'SeedAdminAficionado1796703000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO \`aficionados\`
        (\`nombres\`, \`apellidos\`, \`tipo_documento\`, \`numero_documento\`,
         \`correo_electronico\`, \`telefono\`, \`activo\`)
      VALUES
        ('Administrador', 'UC', 'ADMIN', 'ADMIN-UC',
         'admin@uc.edu.co', '0000000000', 1)
      ON DUPLICATE KEY UPDATE
        \`nombres\` = 'Administrador',
        \`apellidos\` = 'UC',
        \`tipo_documento\` = 'ADMIN',
        \`numero_documento\` = 'ADMIN-UC',
        \`telefono\` = '0000000000',
        \`activo\` = 1
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DELETE FROM `aficionados` WHERE `correo_electronico` = ?',
      ['admin@uc.edu.co'],
    );
  }
}
