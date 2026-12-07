import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class RemoveMatchIdFromSpatialPositions1795540000000
  implements MigrationInterface
{
  name = 'RemoveMatchIdFromSpatialPositions1795540000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('posiciones_espaciales');
    if (table?.findColumnByName('partido_id')) {
      await queryRunner.dropColumn('posiciones_espaciales', 'partido_id');
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('posiciones_espaciales');
    if (table && !table.findColumnByName('partido_id')) {
      await queryRunner.addColumn(
        'posiciones_espaciales',
        new TableColumn({
          name: 'partido_id',
          type: 'int',
          isNullable: true,
        }),
      );
    }
  }
}
