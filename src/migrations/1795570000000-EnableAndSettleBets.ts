import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnableAndSettleBets1795570000000 implements MigrationInterface {
  name = 'EnableAndSettleBets1795570000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`partidos\`
      ADD \`apuestas_abiertas\` tinyint NOT NULL DEFAULT 1
    `);
    await queryRunner.query(`
      UPDATE \`partidos\`
      SET \`apuestas_abiertas\` = 0
      WHERE UPPER(TRIM(\`estado\`)) IN (
        'EN PROCESO', 'FINALIZADO', 'TERMINADO', 'CANCELADO', 'CANCELADA'
      ) OR \`fecha_hora\` <= CURRENT_TIMESTAMP
    `);
    await queryRunner.query(`
      ALTER TABLE \`apuestas\`
      MODIFY \`ganancia_potencial\` decimal(13,2) NOT NULL,
      ADD \`valor_liquidado\` decimal(13,2) NULL,
      ADD \`fecha_liquidacion\` datetime NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`apuestas\`
      DROP COLUMN \`fecha_liquidacion\`,
      DROP COLUMN \`valor_liquidado\`,
      MODIFY \`ganancia_potencial\` decimal(10,2) NOT NULL
    `);
    await queryRunner.query(`
      ALTER TABLE \`partidos\`
      DROP COLUMN \`apuestas_abiertas\`
    `);
  }
}
