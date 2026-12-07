import { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowBallOnlySpatialPositions1795560000000
  implements MigrationInterface
{
  name = 'AllowBallOnlySpatialPositions1795560000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`posiciones_espaciales\`
      DROP FOREIGN KEY \`FK_posiciones_espaciales_jugador\`,
      MODIFY COLUMN \`jugador_id\` int NULL,
      ADD CONSTRAINT \`FK_posiciones_espaciales_jugador_nullable\`
        FOREIGN KEY (\`jugador_id\`) REFERENCES \`jugadores\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const [row] = await queryRunner.query(`
      SELECT COUNT(*) AS count
      FROM \`posiciones_espaciales\`
      WHERE \`jugador_id\` IS NULL
    `);
    if (Number(row?.count ?? 0) > 0) {
      throw new Error(
        'Cannot revert while ball-only spatial positions exist.',
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`posiciones_espaciales\`
      DROP FOREIGN KEY \`FK_posiciones_espaciales_jugador_nullable\`,
      MODIFY COLUMN \`jugador_id\` int NOT NULL,
      ADD CONSTRAINT \`FK_posiciones_espaciales_jugador\`
        FOREIGN KEY (\`jugador_id\`) REFERENCES \`jugadores\`(\`id\`)
        ON DELETE NO ACTION ON UPDATE NO ACTION
    `);
  }
}
