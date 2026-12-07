import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowDeletingBetPaymentMethods1795580000000
  implements MigrationInterface
{
  name = 'AllowDeletingBetPaymentMethods1795580000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`apuestas\`
      DROP FOREIGN KEY \`FK_apuestas_metodo_pago_aficionado\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`apuestas\`
      MODIFY \`metodo_pago_aficionado_id\` int NULL,
      ADD CONSTRAINT \`FK_apuestas_metodo_pago_aficionado\`
        FOREIGN KEY (\`metodo_pago_aficionado_id\`)
        REFERENCES \`metodos_pago_aficionados\`(\`id\`)
        ON DELETE SET NULL ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const [{ count }] = await queryRunner.query(`
      SELECT COUNT(*) AS count
      FROM \`apuestas\`
      WHERE \`metodo_pago_aficionado_id\` IS NULL
    `);

    if (Number(count) > 0) {
      throw new Error(
        'Cannot revert payment method deletion support while bets have no associated payment method',
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`apuestas\`
      DROP FOREIGN KEY \`FK_apuestas_metodo_pago_aficionado\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`apuestas\`
      MODIFY \`metodo_pago_aficionado_id\` int NOT NULL,
      ADD CONSTRAINT \`FK_apuestas_metodo_pago_aficionado\`
        FOREIGN KEY (\`metodo_pago_aficionado_id\`)
        REFERENCES \`metodos_pago_aficionados\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    `);
  }
}
