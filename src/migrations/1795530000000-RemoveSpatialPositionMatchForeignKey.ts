import { MigrationInterface, QueryRunner, TableForeignKey } from 'typeorm';

export class RemoveSpatialPositionMatchForeignKey1795530000000
  implements MigrationInterface
{
  name = 'RemoveSpatialPositionMatchForeignKey1795530000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('posiciones_espaciales');
    const foreignKey = table?.foreignKeys.find(
      (key) => key.name === 'FK_posiciones_espaciales_partido',
    );
    if (foreignKey) {
      await queryRunner.dropForeignKey('posiciones_espaciales', foreignKey);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('posiciones_espaciales');
    const alreadyExists = table?.foreignKeys.some(
      (key) => key.name === 'FK_posiciones_espaciales_partido',
    );
    if (table && !alreadyExists) {
      await queryRunner.createForeignKey(
        'posiciones_espaciales',
        new TableForeignKey({
          name: 'FK_posiciones_espaciales_partido',
          columnNames: ['partido_id'],
          referencedTableName: 'partidos',
          referencedColumnNames: ['id'],
          onDelete: 'NO ACTION',
          onUpdate: 'NO ACTION',
        }),
      );
    }
  }
}
