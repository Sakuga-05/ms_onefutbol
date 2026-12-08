import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnableTicketSalesAndEpayco1795590000000 implements MigrationInterface {
  name = 'EnableTicketSalesAndEpayco1795590000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`partidos\`
      ADD \`venta_entradas_abierta\` tinyint NOT NULL DEFAULT 0
    `);
    await queryRunner.query(`
      ALTER TABLE \`boletos\`
      ADD \`epayco_session_id\` varchar(100) NULL,
      ADD \`epayco_reference\` varchar(100) NULL,
      ADD \`epayco_transaction_id\` varchar(100) NULL,
      ADD \`epayco_franchise\` varchar(30) NULL,
      ADD UNIQUE KEY \`UQ_boletos_epayco_session\` (\`epayco_session_id\`),
      ADD UNIQUE KEY \`UQ_boletos_epayco_reference\` (\`epayco_reference\`),
      ADD UNIQUE KEY \`UQ_boletos_epayco_transaction\` (\`epayco_transaction_id\`)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`boletos\`
      DROP INDEX \`UQ_boletos_epayco_transaction\`,
      DROP INDEX \`UQ_boletos_epayco_reference\`,
      DROP INDEX \`UQ_boletos_epayco_session\`,
      DROP COLUMN \`epayco_franchise\`,
      DROP COLUMN \`epayco_transaction_id\`,
      DROP COLUMN \`epayco_reference\`,
      DROP COLUMN \`epayco_session_id\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`partidos\`
      DROP COLUMN \`venta_entradas_abierta\`
    `);
  }
}
