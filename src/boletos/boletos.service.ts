import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, MoreThan, Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { Aficionado } from '../aficionados/entities/aficionado.entity';
import { Localidad } from '../localidades/entities/localidad.entity';
import { Partido } from '../partidos/entities/partido.entity';
import { isTicketSaleOpen } from '../partidos/partido.rules';
import {
  BOLETO_ESTADO_ANULADO,
  BOLETO_ESTADO_COMPRADO,
  BOLETO_ESTADO_PAGO_EXPIRADO,
  BOLETO_ESTADO_PAGO_FALLIDO,
  BOLETO_ESTADO_PENDIENTE_PAGO,
  BOLETO_PENDING_PAYMENT_TTL_MINUTES,
  boletoStatusFromEpaycoResponse,
  moneyToMinorUnits,
} from './boleto.rules';
import { CompraBoletoDto } from './dto/compra-boleto.dto';
import { CompraBoletoResponseDto } from './dto/compra-boleto-response.dto';
import { CreateBoletoDto } from './dto/create-boleto.dto';
import { BoletoResponseDto } from './dto/boleto-response.dto';
import { LocalidadDisponibleDto } from './dto/localidad-disponible.dto';
import { UpdateBoletoDto } from './dto/update-boleto.dto';
import { Boleto } from './entities/boleto.entity';
import { BoletoMapper } from './mappers/boleto.mapper';
import { BoletosRepository } from './repositories/boletos.repository';
import { EpaycoService } from './epayco.service';
import { PartidoMapper } from '../partidos/mappers/partido.mapper';

@Injectable()
export class BoletosService {
  private readonly logger = new Logger(BoletosService.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(Boleto)
    private readonly boletosRepository: Repository<Boleto>,
    @InjectRepository(Aficionado)
    private readonly aficionadosRepository: Repository<Aficionado>,
    @InjectRepository(Partido)
    private readonly partidosRepository: Repository<Partido>,
    private readonly customBoletosRepository: BoletosRepository,
    private readonly epaycoService: EpaycoService,
  ) {}

  async create(dto: CreateBoletoDto): Promise<BoletoResponseDto> {
    await this.validateUniqueCodigo(dto.codigo);
    await this.customBoletosRepository.expireStalePendingPayments();
    const saved = await this.dataSource.transaction(async (manager) => {
      const { aficionado, partido, localidad } = await this.getSaleContext(
        manager,
        dto.aficionadoId,
        dto.partidoId,
        dto.localidadId,
      );
      return manager.save(
        Boleto,
        Object.assign(
          BoletoMapper.toEntity(dto, aficionado, partido, localidad),
          {
            fechaCompra: new Date(),
            precio: localidad.precioBase,
            estado: BOLETO_ESTADO_COMPRADO,
          },
        ),
      );
    });
    return BoletoMapper.toResponseDto(saved);
  }

  async findTicketSaleMatches() {
    await this.customBoletosRepository.expireStalePendingPayments();
    const matches = await this.partidosRepository.find({
      where: {
        ventaEntradasAbierta: true,
        estado: 'PROGRAMADO',
        fechaHora: MoreThan(new Date()),
        escenario: { activo: true },
      },
      relations: {
        escenario: true,
        equipoLocal: true,
        equipoVisitante: true,
      },
      order: { fechaHora: 'ASC' },
    });

    const matchesWithAvailability = await Promise.all(
      matches.map(async (match) => {
        const localities =
          await this.customBoletosRepository.findAvailableLocalidades(match.id);
        if (!isTicketSaleOpen(match) || !localities.length) return null;

        return Object.assign({}, PartidoMapper.toResponseDto(match), {
          equipoLocalNombre: match.equipoLocal?.nombre ?? null,
          equipoVisitanteNombre: match.equipoVisitante?.nombre ?? null,
          localidadesDisponibles: localities.length,
        });
      }),
    );
    return matchesWithAvailability.filter((match) => match !== null);
  }

  async findAvailableLocalities(
    partidoId: number,
  ): Promise<LocalidadDisponibleDto[]> {
    await this.customBoletosRepository.expireStalePendingPayments();
    const partido = await this.findPartido(partidoId);
    this.validateTicketSaleOpen(partido);
    if (!partido.escenario.activo) {
      throw new ConflictException(
        'El escenario del partido no está disponible para venta de entradas',
      );
    }
    return this.customBoletosRepository.findAvailableLocalidades(partidoId);
  }

  async purchase(
    dto: CompraBoletoDto,
    authenticatedEmail: string,
  ): Promise<CompraBoletoResponseDto> {
    const aficionado =
      await this.findActiveAficionadoByEmail(authenticatedEmail);
    await this.customBoletosRepository.expireStalePendingPayments();
    const boleto = await this.dataSource.transaction(async (manager) => {
      const context = await this.getSaleContext(
        manager,
        aficionado.id,
        dto.partidoId,
        dto.localidadId,
      );
      const ticketPrice = moneyToMinorUnits(context.localidad.precioBase);
      if (ticketPrice === null || ticketPrice <= 0) {
        throw new BadRequestException(
          'La localidad debe tener un precio mayor que cero para iniciar el pago electrónico',
        );
      }
      const entity = manager.create(Boleto, {
        codigo: randomUUID().replace(/-/g, '').toUpperCase(),
        fechaCompra: new Date(),
        precio: context.localidad.precioBase,
        estado: BOLETO_ESTADO_PENDIENTE_PAGO,
        asiento: null,
        aficionado: context.aficionado,
        partido: context.partido,
        localidad: context.localidad,
      });
      return manager.save(Boleto, entity);
    });

    let checkout: { sessionId: string; testMode: boolean };
    try {
      checkout = await this.epaycoService.createCheckoutSession({
        invoice: boleto.codigo,
        amount: Number(boleto.precio),
        description: `Entrada partido ${dto.partidoId}, localidad ${dto.localidadId}`,
        email: aficionado.correoElectronico,
        customerName: `${aficionado.nombres} ${aficionado.apellidos}`,
      });
    } catch (error) {
      await this.boletosRepository.update(boleto.id, {
        estado: BOLETO_ESTADO_PAGO_FALLIDO,
      });
      throw error;
    }

    const saved = await this.boletosRepository.save(
      Object.assign(boleto, {
        epaycoSessionId: checkout.sessionId,
      }),
    );
    return {
      boleto: BoletoMapper.toResponseDto(saved),
      pago: {
        proveedor: 'epayco',
        sessionId: checkout.sessionId,
        moneda: 'COP',
        modoPrueba: checkout.testMode,
      },
    };
  }

  async findMyTickets(
    authenticatedEmail: string,
  ): Promise<BoletoResponseDto[]> {
    const aficionado =
      await this.findActiveAficionadoByEmail(authenticatedEmail);
    await this.customBoletosRepository.expireStalePendingPayments();
    const boletos = await this.customBoletosRepository.findByAficionado(
      aficionado.id,
    );
    return BoletoMapper.toResponseDtoList(boletos);
  }

  async confirmEpaycoPayment(
    payload: Record<string, unknown>,
  ): Promise<{ received: true }> {
    const payment = await this.epaycoService.verifyConfirmation(payload);
    const nextStatus = boletoStatusFromEpaycoResponse(payment.response);
    const receivedAmount = moneyToMinorUnits(payment.amount);
    if (!nextStatus || receivedAmount === null || payment.currency !== 'COP') {
      throw new BadRequestException(
        'La confirmación de ePayco contiene un estado, monto o moneda inválidos',
      );
    }
    await this.customBoletosRepository.expireStalePendingPayments();

    await this.dataSource.transaction(async (manager) => {
      const boleto = await manager.findOne(Boleto, {
        where: { codigo: payment.invoice },
        lock: { mode: 'pessimistic_write' },
      });
      if (!boleto) {
        throw new NotFoundException(
          'No se encontró el boleto asociado a la transacción de ePayco',
        );
      }

      const expectedAmount = moneyToMinorUnits(boleto.precio);
      if (expectedAmount === null || expectedAmount !== receivedAmount) {
        throw new BadRequestException(
          'El monto de la transacción no coincide con el precio del boleto',
        );
      }
      if (
        boleto.epaycoTransactionId &&
        boleto.epaycoTransactionId !== payment.transactionId
      ) {
        throw new ConflictException(
          'El boleto ya está asociado a otra transacción de ePayco',
        );
      }

      if (boleto.estado === BOLETO_ESTADO_PAGO_EXPIRADO) {
        boleto.epaycoReference = payment.reference;
        boleto.epaycoTransactionId = payment.transactionId;
        boleto.epaycoFranchise = payment.franchise;
        await manager.save(Boleto, boleto);
        if (nextStatus === BOLETO_ESTADO_COMPRADO) {
          this.logger.error(
            `Pago ePayco confirmado después de expirar la reserva del boleto ${boleto.id}; requiere conciliación`,
          );
        }
        return;
      }

      if (boleto.estado !== BOLETO_ESTADO_PENDIENTE_PAGO) {
        const sameTransaction =
          boleto.epaycoTransactionId === payment.transactionId;
        const duplicateOrReversal =
          (boleto.estado === BOLETO_ESTADO_COMPRADO &&
            [BOLETO_ESTADO_COMPRADO, BOLETO_ESTADO_ANULADO].includes(
              nextStatus,
            )) ||
          (boleto.estado === BOLETO_ESTADO_ANULADO &&
            nextStatus === BOLETO_ESTADO_ANULADO) ||
          (boleto.estado === BOLETO_ESTADO_PAGO_FALLIDO &&
            nextStatus === BOLETO_ESTADO_PAGO_FALLIDO);
        if (sameTransaction && duplicateOrReversal) {
          if (nextStatus === BOLETO_ESTADO_ANULADO) {
            boleto.estado = BOLETO_ESTADO_ANULADO;
            boleto.epaycoFranchise = payment.franchise;
            await manager.save(Boleto, boleto);
          }
          return;
        }
        throw new ConflictException('El boleto ya no está pendiente de pago');
      }

      boleto.estado = nextStatus;
      boleto.epaycoReference = payment.reference;
      boleto.epaycoTransactionId = payment.transactionId;
      boleto.epaycoFranchise = payment.franchise;
      await manager.save(Boleto, boleto);
    });

    return { received: true };
  }

  async findAll(): Promise<BoletoResponseDto[]> {
    await this.customBoletosRepository.expireStalePendingPayments();
    const boletos = await this.boletosRepository.find({
      relations: {
        aficionado: true,
        partido: true,
        localidad: true,
      },
      order: { id: 'ASC' },
    });
    return BoletoMapper.toResponseDtoList(boletos);
  }

  async findOne(id: number): Promise<BoletoResponseDto> {
    return BoletoMapper.toResponseDto(await this.findBoleto(id));
  }

  async update(id: number, dto: UpdateBoletoDto): Promise<BoletoResponseDto> {
    const boleto = await this.findBoleto(id);
    if (
      dto.codigo !== undefined ||
      dto.fechaCompra !== undefined ||
      dto.precio !== undefined ||
      dto.estado !== undefined ||
      dto.aficionadoId !== undefined ||
      dto.partidoId !== undefined ||
      dto.localidadId !== undefined
    ) {
      throw new BadRequestException(
        'El código, comprador, partido, localidad, precio y estado del boleto no se pueden modificar',
      );
    }

    const saved = await this.boletosRepository.save(
      BoletoMapper.mergeEntity(boleto, dto),
    );
    return BoletoMapper.toResponseDto(saved);
  }

  async remove(id: number): Promise<{ message: string }> {
    const boleto = await this.findBoleto(id);
    await this.boletosRepository.remove(boleto);
    return { message: `Boleto #${id} eliminado correctamente` };
  }

  // Validaciones
  private async findBoleto(id: number): Promise<Boleto> {
    await this.customBoletosRepository.expireStalePendingPayments();
    const boleto = await this.boletosRepository.findOne({
      where: { id },
      relations: {
        aficionado: true,
        partido: true,
        localidad: true,
      },
    });
    if (!boleto) {
      throw new NotFoundException(`No se encontró el boleto con id ${id}`);
    }
    return boleto;
  }

  private async findActiveAficionadoByEmail(
    email: string,
  ): Promise<Aficionado> {
    const aficionado = await this.aficionadosRepository
      .createQueryBuilder('aficionado')
      .where('LOWER(TRIM(aficionado.correoElectronico)) = :email', {
        email: email.trim().toLowerCase(),
      })
      .andWhere('aficionado.activo = :active', { active: true })
      .getOne();
    if (!aficionado) {
      throw new ForbiddenException(
        'La cuenta autenticada no tiene un perfil de aficionado activo asociado',
      );
    }
    return aficionado;
  }

  private async findPartido(id: number): Promise<Partido> {
    const partido = await this.partidosRepository.findOne({
      where: { id },
      relations: { escenario: true },
    });
    if (!partido) {
      throw new NotFoundException(`No se encontró el partido con id ${id}`);
    }
    return partido;
  }

  private async validateUniqueCodigo(
    codigo: string,
    excludeId?: number,
  ): Promise<void> {
    if (await this.customBoletosRepository.existsByCodigo(codigo, excludeId)) {
      throw new ConflictException(
        `Ya existe un boleto con el código "${codigo}"`,
      );
    }
  }

  private async getSaleContext(
    manager: EntityManager,
    aficionadoId: number,
    partidoId: number,
    localidadId: number,
  ): Promise<{
    aficionado: Aficionado;
    partido: Partido;
    localidad: Localidad;
  }> {
    const aficionado = await manager.findOne(Aficionado, {
      where: { id: aficionadoId },
    });
    if (!aficionado) {
      throw new NotFoundException(
        `No se encontró el aficionado con id ${aficionadoId}`,
      );
    }
    if (!aficionado.activo) {
      throw new ConflictException('El aficionado no está activo');
    }

    const partido = await manager.findOne(Partido, {
      where: { id: partidoId },
      relations: { escenario: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!partido) {
      throw new NotFoundException(
        `No se encontró el partido con id ${partidoId}`,
      );
    }
    this.validateTicketSaleOpen(partido);
    if (!partido.escenario.activo) {
      throw new ConflictException(
        'El escenario del partido no está disponible para venta de entradas',
      );
    }

    const localidad = await manager.findOne(Localidad, {
      where: { id: localidadId },
      relations: { escenario: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!localidad) {
      throw new NotFoundException(
        `No se encontró la localidad con id ${localidadId}`,
      );
    }
    if (!localidad.activa) {
      throw new ConflictException('La localidad no está activa');
    }
    if (localidad.escenario.id !== partido.escenario.id) {
      throw new BadRequestException(
        'La localidad no pertenece al mismo escenario donde se desarrolla el partido',
      );
    }

    const reservedTickets = await manager
      .createQueryBuilder(Boleto, 'boleto')
      .where('boleto.partido_id = :partidoId', { partidoId })
      .andWhere('boleto.localidad_id = :localidadId', { localidadId })
      .andWhere(
        `(boleto.estado = :purchased OR
          (boleto.estado = :pending AND
           boleto.fechaCompra > DATE_SUB(NOW(), INTERVAL ${BOLETO_PENDING_PAYMENT_TTL_MINUTES} MINUTE)))`,
        {
          purchased: BOLETO_ESTADO_COMPRADO,
          pending: BOLETO_ESTADO_PENDIENTE_PAGO,
        },
      )
      .getCount();
    if (reservedTickets >= localidad.capacidad) {
      throw new ConflictException(
        'La localidad seleccionada ya no tiene entradas disponibles',
      );
    }

    return { aficionado, partido, localidad };
  }

  private validateTicketSaleOpen(partido: Partido): void {
    if (!isTicketSaleOpen(partido)) {
      throw new ConflictException(
        'La venta de entradas para este partido no está habilitada',
      );
    }
  }
}
