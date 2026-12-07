import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnablePlayerOnlySpatialPositions1795520000000
  implements MigrationInterface
{
  name = 'EnablePlayerOnlySpatialPositions1795520000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`posiciones_espaciales\`
      MODIFY COLUMN \`pelota_id\` int NULL,
      ADD COLUMN \`partido_id\` int NULL,
      ADD CONSTRAINT \`FK_posiciones_espaciales_partido\`
        FOREIGN KEY (\`partido_id\`) REFERENCES \`partidos\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const [row] = await queryRunner.query(`
      SELECT COUNT(*) AS count
      FROM \`posiciones_espaciales\`
      WHERE \`pelota_id\` IS NULL
    `);
    if (Number(row?.count ?? 0) > 0) {
      throw new Error(
        'Cannot revert spatial positions while rows have a NULL pelota_id',
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`posiciones_espaciales\`
      DROP FOREIGN KEY \`FK_posiciones_espaciales_partido\`,
      DROP COLUMN \`partido_id\`,
      MODIFY COLUMN \`pelota_id\` int NOT NULL
    `);
  }
}
