import { BoletoResponseDto } from './boleto-response.dto';

export class CompraBoletoResponseDto {
  boleto!: BoletoResponseDto;
  pago!: {
    proveedor: 'epayco';
    sessionId: string;
    moneda: 'COP';
    modoPrueba: boolean;
  };
}
