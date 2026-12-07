import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowUnassignedMatchBalls1795550000000
  implements MigrationInterface
{
  name = 'AllowUnassignedMatchBalls1795550000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`pelotas\`
      DROP FOREIGN KEY \`FK_pelotas_partido\`,
      MODIFY COLUMN \`partido_id\` int NULL,
      ADD CONSTRAINT \`FK_pelotas_partido_nullable\`
        FOREIGN KEY (\`partido_id\`) REFERENCES \`partidos\`(\`id\`)
        ON DELETE SET NULL ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const [row] = await queryRunner.query(`
      SELECT COUNT(*) AS count
      FROM \`pelotas\`
      WHERE \`partido_id\` IS NULL
    `);
    if (Number(row?.count ?? 0) > 0) {
      throw new Error(
        'Cannot revert while unassigned balls exist; assign or remove them first.',
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`pelotas\`
      DROP FOREIGN KEY \`FK_pelotas_partido_nullable\`,
      MODIFY COLUMN \`partido_id\` int NOT NULL,
      ADD CONSTRAINT \`FK_pelotas_partido\`
        FOREIGN KEY (\`partido_id\`) REFERENCES \`partidos\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    `);
  }
}
