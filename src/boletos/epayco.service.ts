import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { createHash, timingSafeEqual } from 'node:crypto';
import { moneyToMinorUnits } from './boleto.rules';

interface EpaycoConfig {
  publicKey: string;
  privateKey: string;
  customerId: string;
  pKey: string;
  merchantName: string;
  apiBaseUrl: string;
  validationBaseUrl: string;
  responseUrl: string;
  confirmationUrl: string;
  testMode: boolean;
}

interface EpaycoSessionResponse {
  success: boolean;
  data?: {
    sessionId?: string;
  };
}

export interface VerifiedEpaycoConfirmation {
  invoice: string;
  reference: string;
  transactionId: string;
  amount: string;
  currency: string;
  response: string;
  franchise: string | null;
}

@Injectable()
export class EpaycoService {
  private readonly logger = new Logger(EpaycoService.name);

  constructor(private readonly configService: ConfigService) {}

  async createCheckoutSession(input: {
    invoice: string;
    amount: number;
    description: string;
    email: string;
    customerName: string;
  }): Promise<{ sessionId: string; testMode: boolean }> {
    const config = this.getConfig();
    let failedStep = 'autenticación';

    try {
      const login = await axios.post<{ token?: string }>(
        `${config.apiBaseUrl}/login`,
        {},
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Basic ${Buffer.from(
              `${config.publicKey}:${config.privateKey}`,
            ).toString('base64')}`,
          },
          timeout: 10000,
        },
      );
      const token = login.data?.token;
      if (!token) {
        this.logger.error('ePayco no devolvió un token de autenticación');
        throw new ServiceUnavailableException(
          'No fue posible iniciar el pago con ePayco',
        );
      }

      failedStep = 'creación de sesión';
      const session = await axios.post<EpaycoSessionResponse>(
        `${config.apiBaseUrl}/payment/session/create`,
        {
          checkout_version: '2',
          name: config.merchantName,
          description: input.description,
          currency: 'COP',
          amount: input.amount,
          invoice: input.invoice,
          lang: 'ES',
          country: 'CO',
          method: 'POST',
          response: config.responseUrl,
          confirmation: config.confirmationUrl,
          billing: {
            email: input.email,
            name: input.customerName,
          },
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          timeout: 10000,
        },
      );

      const sessionId = session.data?.data?.sessionId;
      if (
        !session.data?.success ||
        typeof sessionId !== 'string' ||
        !sessionId
      ) {
        this.logger.error('ePayco rechazó la creación de la sesión de pago');
        throw new ServiceUnavailableException(
          'No fue posible crear la sesión de pago con ePayco',
        );
      }

      return { sessionId, testMode: config.testMode };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      if (axios.isAxiosError(error)) {
        const providerDetails = this.getProviderErrorDetails(
          error.response?.data,
        );
        const contentType = String(
          error.response?.headers?.['content-type'] ?? 'desconocido',
        )
          .replace(/[\r\n]/g, '')
          .slice(0, 100);
        this.logger.warn(
          `ePayco no disponible durante ${failedStep}: ${error.response?.status ?? error.code ?? 'sin respuesta'}; content-type=${contentType}; ${providerDetails}`,
        );
        throw new ServiceUnavailableException(
          'No fue posible iniciar el pago con ePayco',
        );
      }
      throw error;
    }
  }

  private getProviderErrorDetails(data: unknown): string {
    if (typeof data === 'string') {
      const text = data
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(
          /\b(authorization|access[_ -]?token|token|private[_ -]?key|public[_ -]?key|p[_ -]?key)\b(\s*[:=]\s*)["']?[^,\s"'<>]+/gi,
          '$1$2[redacted]',
        )
        .replace(/\b(Bearer|Basic)\s+[^\s,]+/gi, '$1 [redacted]')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 300);
      return text || 'ePayco devolvió una respuesta de texto vacía';
    }

    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return data == null
        ? 'ePayco devolvió el cuerpo vacío'
        : 'ePayco devolvió un cuerpo no estructurado';
    }

    const response = data as Record<string, unknown>;
    const details = [
      'titleResponse',
      'textResponse',
      'message',
      'error_description',
      'description',
      'error',
      'code',
    ]
      .map((key) => response[key])
      .filter(
        (value): value is string | number =>
          typeof value === 'string' || typeof value === 'number',
      )
      .map((value) => String(value).replace(/\s+/g, ' ').slice(0, 200))
      .filter(Boolean);

    return details.length
      ? details.join(' | ')
      : 'ePayco no entregó un mensaje de error';
  }

  async verifyConfirmation(
    payload: Record<string, unknown>,
  ): Promise<VerifiedEpaycoConfirmation> {
    const config = this.getWebhookConfig();
    const customerId = this.requiredField(payload, 'x_cust_id_cliente');
    const reference = this.requiredField(payload, 'x_ref_payco');
    const transactionId = this.requiredField(payload, 'x_transaction_id');
    const amount = this.requiredField(payload, 'x_amount');
    const currency = this.requiredField(payload, 'x_currency_code');
    const signature = this.requiredField(payload, 'x_signature');

    if (customerId !== config.customerId) {
      throw new BadRequestException('La confirmación no pertenece al comercio');
    }

    const expectedSignature = createHash('sha256')
      .update(
        [
          config.customerId,
          config.pKey,
          reference,
          transactionId,
          amount,
          currency,
        ].join('^'),
      )
      .digest('hex');
    if (!this.matchesSignature(expectedSignature, signature)) {
      throw new BadRequestException(
        'La firma de confirmación de ePayco no es válida',
      );
    }

    let validationData: unknown;
    try {
      const validation = await axios.get<unknown>(
        `${config.validationBaseUrl}/validation/v1/reference/${encodeURIComponent(reference)}`,
        { timeout: 10000 },
      );
      validationData = validation.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        this.logger.warn(
          `ePayco no disponible al verificar transacción: ${error.response?.status ?? error.code ?? 'sin respuesta'}`,
        );
        throw new ServiceUnavailableException(
          'No fue posible verificar la transacción con ePayco',
        );
      }
      throw error;
    }

    const transaction = this.unwrapValidationData(validationData);
    const invoice = this.requiredField(transaction, 'x_id_invoice');
    const verifiedReference = this.requiredField(transaction, 'x_ref_payco');
    const verifiedTransactionId = this.requiredField(
      transaction,
      'x_transaction_id',
    );
    const verifiedAmount = this.requiredNumericAmount(transaction, 'x_amount');
    const verifiedCurrency = this.requiredField(transaction, 'x_currency_code');
    const response = this.requiredField(transaction, 'x_response');

    if (
      verifiedReference !== reference ||
      verifiedTransactionId !== transactionId ||
      verifiedAmount !== moneyToMinorUnits(amount) ||
      verifiedCurrency !== currency
    ) {
      throw new BadRequestException(
        'Los datos de la confirmación no coinciden con la transacción de ePayco',
      );
    }

    return {
      invoice,
      reference,
      transactionId,
      amount,
      currency,
      response,
      franchise:
        typeof transaction.x_franchise === 'string'
          ? transaction.x_franchise
          : null,
    };
  }

  private getConfig(): EpaycoConfig {
    const required = (key: string): string => {
      const value = this.configService.get<string>(key)?.trim();
      if (!value) {
        throw new ServiceUnavailableException(
          `Falta configurar ${key} para procesar pagos con ePayco`,
        );
      }
      return value;
    };

    const apiBaseUrl =
      this.configService
        .get<string>('EPAYCO_API_BASE_URL')
        ?.trim()
        .replace(/\/+$/, '') || 'https://apify.epayco.co';
    const validationBaseUrl =
      this.configService
        .get<string>('EPAYCO_VALIDATION_BASE_URL')
        ?.trim()
        .replace(/\/+$/, '') || 'https://secure.epayco.co';
    const responseUrl = required('EPAYCO_RESPONSE_URL');
    const confirmationUrl = required('EPAYCO_CONFIRMATION_URL');

    try {
      const responseProtocol = new URL(responseUrl).protocol;
      if (!['http:', 'https:'].includes(responseProtocol)) {
        throw new Error('Unsupported response URL protocol');
      }
      if (
        new URL(confirmationUrl).protocol !== 'https:' ||
        new URL(apiBaseUrl).protocol !== 'https:' ||
        new URL(validationBaseUrl).protocol !== 'https:'
      ) {
        throw new Error('HTTPS required');
      }
    } catch {
      throw new ServiceUnavailableException(
        'EPAYCO_RESPONSE_URL y EPAYCO_CONFIRMATION_URL deben ser URL válidas; la URL de confirmación debe usar HTTPS',
      );
    }

    return {
      publicKey: required('EPAYCO_PUBLIC_KEY'),
      privateKey: required('EPAYCO_PRIVATE_KEY'),
      customerId: required('EPAYCO_CUSTOMER_ID'),
      pKey: required('EPAYCO_P_KEY'),
      merchantName: required('EPAYCO_MERCHANT_NAME'),
      apiBaseUrl,
      validationBaseUrl,
      responseUrl,
      confirmationUrl,
      testMode:
        (this.configService.get<string>('EPAYCO_TEST_MODE') ?? 'true')
          .trim()
          .toLowerCase() === 'true',
    };
  }

  private getWebhookConfig(): {
    customerId: string;
    pKey: string;
    validationBaseUrl: string;
  } {
    const required = (key: string): string => {
      const value = this.configService.get<string>(key)?.trim();
      if (!value) {
        throw new ServiceUnavailableException(
          `Falta configurar ${key} para verificar pagos de ePayco`,
        );
      }
      return value;
    };

    return {
      customerId: required('EPAYCO_CUSTOMER_ID'),
      pKey: required('EPAYCO_P_KEY'),
      validationBaseUrl: this.getValidationBaseUrl(),
    };
  }

  private getValidationBaseUrl(): string {
    const baseUrl =
      this.configService
        .get<string>('EPAYCO_VALIDATION_BASE_URL')
        ?.trim()
        .replace(/\/+$/, '') || 'https://secure.epayco.co';
    try {
      if (new URL(baseUrl).protocol !== 'https:') {
        throw new Error('HTTPS required');
      }
    } catch {
      throw new ServiceUnavailableException(
        'EPAYCO_VALIDATION_BASE_URL debe ser una URL HTTPS válida',
      );
    }
    return baseUrl;
  }

  private requiredField(
    source: Record<string, unknown>,
    field: string,
  ): string {
    const value = source[field];
    if (typeof value !== 'string' || !value.trim()) {
      throw new BadRequestException(
        `La confirmación de ePayco no contiene ${field}`,
      );
    }
    return value.trim();
  }

  private unwrapValidationData(value: unknown): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new BadRequestException(
        'ePayco devolvió una respuesta de validación inválida',
      );
    }
    const response = value as Record<string, unknown>;
    const data = response.data;
    if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
      return data as Record<string, unknown>;
    }
    return response;
  }

  private requiredNumericAmount(
    source: Record<string, unknown>,
    field: string,
  ): number {
    const value = source[field];
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new BadRequestException(
        `La respuesta de ePayco no contiene ${field} válido`,
      );
    }
    const amount = moneyToMinorUnits(value);
    if (amount === null) {
      throw new BadRequestException(
        `La respuesta de ePayco no contiene ${field} válido`,
      );
    }
    return amount;
  }

  private matchesSignature(expected: string, actual: string): boolean {
    if (!/^[\da-f]{64}$/i.test(actual)) return false;
    const expectedBytes = Buffer.from(expected, 'hex');
    const actualBytes = Buffer.from(actual, 'hex');
    return (
      expectedBytes.length === actualBytes.length &&
      timingSafeEqual(expectedBytes, actualBytes)
    );
  }
}
