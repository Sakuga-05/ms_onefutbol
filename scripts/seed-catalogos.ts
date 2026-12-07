import { DataSource, Like } from 'typeorm';
import { Escenario } from '../src/escenarios/entities/escenario.entity';
import { Localidad } from '../src/localidades/entities/localidad.entity';
import { Pelota } from '../src/pelotas/entities/pelota.entity';
import dataSource from '../typeorm.config';

async function seedCatalogos(
  source: DataSource,
): Promise<{ pelotas: number; escenarios: number; localidades: number }> {
  await source.transaction(async (manager) => {
    const pelotas = manager.getRepository(Pelota);
    const escenarios = manager.getRepository(Escenario);
    const localidades = manager.getRepository(Localidad);

    for (let index = 1; index <= 10; index += 1) {
      const suffix = String(index).padStart(2, '0');
      const tipo = `OneFutbol Demo ${suffix}`;
      const existingBall = await pelotas.findOneBy({ tipo });
      if (!existingBall) {
        await pelotas.save(
          pelotas.create({ tipo, estado: 'DISPONIBLE', partido: null }),
        );
      }

      const nombreEscenario = `OneFutbol Demo - Escenario ${suffix}`;
      let escenario = await escenarios.findOneBy({ nombre: nombreEscenario });
      if (!escenario) {
        escenario = await escenarios.save(
          escenarios.create({
            nombre: nombreEscenario,
            descripcion: `Escenario de prueba ${suffix}`,
            ubicacion: `Zona deportiva ${suffix}`,
            capacidad: 5000 + index * 500,
            activo: true,
            escenarioPadre: null,
          }),
        );
      }

      const nombreLocalidad = `Localidad Demo ${suffix}`;
      const existingLocalidad = await localidades.findOne({
        where: { nombre: nombreLocalidad, escenario: { id: escenario.id } },
      });
      if (!existingLocalidad) {
        await localidades.save(
          localidades.create({
            nombre: nombreLocalidad,
            descripcion: `Localidad de prueba ${suffix}`,
            capacidad: 500 + index * 50,
            precioBase: 20 + index * 5,
            activa: true,
            escenario,
          }),
        );
      }
    }
  });

  const [pelotas, escenarios, localidades] = await Promise.all([
    source.getRepository(Pelota).count({
      where: { tipo: Like('OneFutbol Demo %') },
    }),
    source.getRepository(Escenario).count({
      where: { nombre: Like('OneFutbol Demo - Escenario %') },
    }),
    source.getRepository(Localidad).count({
      where: { nombre: Like('Localidad Demo %') },
    }),
  ]);
  return { pelotas, escenarios, localidades };
}

async function main(): Promise<void> {
  try {
    await dataSource.initialize();
    const counts = await seedCatalogos(dataSource);
    console.log(
      `Catálogos demo: ${counts.pelotas} pelotas, ${counts.escenarios} escenarios y ${counts.localidades} localidades.`,
    );
  } catch (error) {
    console.error('No se pudieron cargar los catálogos:', error);
    process.exitCode = 1;
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
}

void main();
