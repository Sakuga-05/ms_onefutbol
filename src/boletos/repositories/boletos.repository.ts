import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Boleto } from '../entities/boleto.entity';
import {
  BOLETO_ESTADO_COMPRADO,
  BOLETO_ESTADO_PAGO_EXPIRADO,
  BOLETO_ESTADO_PENDIENTE_PAGO,
  BOLETO_PENDING_PAYMENT_TTL_MINUTES,
} from '../boleto.rules';
import { LocalidadDisponibleDto } from '../dto/localidad-disponible.dto';

@Injectable()
export class BoletosRepository {
  private readonly repository: Repository<Boleto>;

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    this.repository = this.dataSource.getRepository(Boleto);
  }

  async save(entity: Partial<Boleto>): Promise<Boleto> {
    return this.repository.save(entity);
  }

  async findById(id: number): Promise<Boleto | null> {
    return this.repository.findOne({
      where: { id },
      relations: {
        aficionado: true,
        partido: true,
        localidad: true,
      },
    });
  }

  async findAll(): Promise<Boleto[]> {
    return this.repository.find({
      order: { id: 'ASC' },
    });
  }

  async update(id: number, partial: Partial<Boleto>): Promise<Boleto | null> {
    await this.repository.update(id, partial);
    return this.findById(id);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  // Consulta requerida: Los boletos con sus respectivos aficionados, partidos y localidades
  async findAllWithDetails(): Promise<Boleto[]> {
    return this.repository.find({
      relations: {
        aficionado: true,
        partido: true,
        localidad: true,
      },
      order: { id: 'ASC' },
    });
  }

  // Consulta requerida: Buscar por ID con sus relaciones completas
  async findByIdWithDetails(id: number): Promise<Boleto | null> {
    return this.repository.findOne({
      where: { id },
      relations: {
        aficionado: true,
        partido: true,
        localidad: true,
      },
    });
  }

  // Boletos por aficionado
  async findByAficionado(aficionadoId: number): Promise<Boleto[]> {
    return this.repository.find({
      where: { aficionado: { id: aficionadoId } },
      relations: {
        aficionado: true,
        partido: true,
        localidad: true,
      },
      order: { fechaCompra: 'DESC' },
    });
  }

  async expireStalePendingPayments(): Promise<void> {
    await this.dataSource.query(
      `UPDATE boletos
       SET estado = ?
       WHERE estado = ?
         AND fecha_compra <= DATE_SUB(NOW(), INTERVAL ${BOLETO_PENDING_PAYMENT_TTL_MINUTES} MINUTE)`,
      [BOLETO_ESTADO_PAGO_EXPIRADO, BOLETO_ESTADO_PENDIENTE_PAGO],
    );
  }

  // Boletos por partido
  async findByPartido(partidoId: number): Promise<Boleto[]> {
    return this.repository.find({
      where: { partido: { id: partidoId } },
      relations: {
        aficionado: true,
        localidad: true,
      },
      order: { id: 'ASC' },
    });
  }

  // Boletos por localidad
  async findByLocalidad(localidadId: number): Promise<Boleto[]> {
    return this.repository.find({
      where: { localidad: { id: localidadId } },
      relations: {
        aficionado: true,
        partido: true,
      },
      order: { id: 'ASC' },
    });
  }

  async findAvailableLocalidades(
    partidoId: number,
  ): Promise<LocalidadDisponibleDto[]> {
    const rows = await this.dataSource.query(
      `SELECT
         l.id,
         l.nombre,
         l.descripcion,
         l.capacidad,
         l.precio_base AS precioBase,
         l.capacidad - COUNT(b.id) AS disponibles
       FROM localidades l
       INNER JOIN partidos p
         ON p.escenario_id = l.escenario_id AND p.id = ?
       LEFT JOIN boletos b
         ON b.partido_id = p.id
        AND b.localidad_id = l.id
        AND (
          b.estado = ?
          OR (
            b.estado = ?
            AND b.fecha_compra > DATE_SUB(NOW(), INTERVAL ${BOLETO_PENDING_PAYMENT_TTL_MINUTES} MINUTE)
          )
        )
       WHERE l.activa = 1
       GROUP BY l.id, l.nombre, l.descripcion, l.capacidad, l.precio_base
       HAVING COUNT(b.id) < l.capacidad
       ORDER BY l.id ASC`,
      [partidoId, BOLETO_ESTADO_COMPRADO, BOLETO_ESTADO_PENDIENTE_PAGO],
    );

    return rows.map((row: Record<string, unknown>) => ({
      id: Number(row.id),
      nombre: String(row.nombre),
      descripcion: typeof row.descripcion === 'string' ? row.descripcion : null,
      capacidad: Number(row.capacidad),
      disponibles: Number(row.disponibles),
      precioBase: Number(row.precioBase),
    }));
  }

  // Comprobar si ya existe un código de boleto
  async existsByCodigo(codigo: string, excludeId?: number): Promise<boolean> {
    const [row] = await this.dataSource.query(
      `SELECT 1
       FROM boletos
       WHERE codigo = ?
         AND NOT (id <=> ?)
       LIMIT 1`,
      [codigo, excludeId ?? null],
    );
    return Boolean(row);
  }

  // Regla de negocio: Validar que la localidad pertenezca al mismo escenario donde se juega el partido
  async isLocalidadInPartidoEscenario(
    localidadId: number,
    partidoId: number,
  ): Promise<boolean> {
    const [row] = await this.dataSource.query(
      `SELECT 1
       FROM localidades l
       INNER JOIN partidos p ON p.escenario_id = l.escenario_id
       WHERE l.id = ? AND p.id = ?
       LIMIT 1`,
      [localidadId, partidoId],
    );
    return Boolean(row);
  }
}
