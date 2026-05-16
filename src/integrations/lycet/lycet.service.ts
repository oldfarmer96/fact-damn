import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { randomUUID } from 'crypto';
import { AxiosService } from '../http-client/axios.service';

interface LycetCompanyConfigPayload {
  SOL_USER: string;
  SOL_PASS: string;
  certificate: string;
  FE_URL?: string;
  RE_URL?: string;
  GUIA_URL?: string;
}

export interface LycetRequestOptions {
  traceId?: string;
  retries?: number;
  timeoutMs?: number;
}

export interface LycetDocumentStatusQuery {
  tipo: string;
  serie: string;
  numero: string;
  ruc?: string;
}

export interface LycetSummaryStatusQuery {
  ticket: string;
  ruc?: string;
}

@Injectable()
export class LycetService {
  private readonly baseUrl: string;
  private readonly apiV1Url: string;
  private readonly token: string;

  constructor(
    private readonly axiosService: AxiosService,
    private readonly configService: ConfigService,
  ) {
    this.baseUrl = this.configService
      .getOrThrow<string>('LYCET_BASE_URL')
      .replace(/\/$/, '');
    this.apiV1Url = `${this.baseUrl}/api/v1`;
    this.token = this.configService.get<string>('LYCET_API_KEY', '');
  }

  async ping(options?: LycetRequestOptions) {
    try {
      return await this.axiosService.get(`${this.baseUrl}`, undefined, {
        traceId: options?.traceId,
        retries: options?.retries,
        timeoutMs: options?.timeoutMs,
        operation: 'lycet.ping',
      });
    } catch (error) {
      this.handleLycetError(error, 'No se pudo conectar con Lycet');
    }
  }

  async upsertCompanyConfiguration(
    ruc: string,
    payload: LycetCompanyConfigPayload,
    options?: LycetRequestOptions,
  ) {
    const url = this.withToken(`${this.apiV1Url}/configuration/company/${ruc}`);
    try {
      return await this.axiosService.put(url, payload, this.contractHeaders(), {
        traceId: options?.traceId,
        retries: options?.retries,
        timeoutMs: options?.timeoutMs,
        operation: 'lycet.configuration.company.upsert',
      });
    } catch (error) {
      this.handleLycetError(
        error,
        'Error sincronizando configuración de empresa en Lycet',
      );
    }
  }

  async uploadCompanyLogo(
    ruc: string,
    logoBase64: string,
    options?: LycetRequestOptions,
  ) {
    const url = this.withToken(
      `${this.apiV1Url}/configuration/company/${ruc}/logo`,
    );
    try {
      return await this.axiosService.put(
        url,
        {
          logo: logoBase64,
        },
        this.contractHeaders(),
        {
          traceId: options?.traceId,
          retries: options?.retries,
          timeoutMs: options?.timeoutMs,
          operation: 'lycet.configuration.company.logo.upload',
        },
      );
    } catch (error) {
      this.handleLycetError(error, 'Error enviando logo de empresa a Lycet');
    }
  }

  async deleteCompany(ruc: string, options?: LycetRequestOptions) {
    const url = this.withToken(`${this.apiV1Url}/configuration/company/${ruc}`);
    try {
      return await this.axiosService.delete(url, this.contractHeaders(), {
        traceId: options?.traceId,
        retries: options?.retries,
        timeoutMs: options?.timeoutMs,
        operation: 'lycet.configuration.company.delete',
      });
    } catch (error) {
      this.handleLycetError(error, 'Error eliminando empresa en Lycet');
    }
  }

  async deleteCompanyLogo(ruc: string, options?: LycetRequestOptions) {
    const url = this.withToken(
      `${this.apiV1Url}/configuration/company/${ruc}/logo`,
    );
    try {
      return await this.axiosService.delete(url, this.contractHeaders(), {
        traceId: options?.traceId,
        retries: options?.retries,
        timeoutMs: options?.timeoutMs,
        operation: 'lycet.configuration.company.logo.delete',
      });
    } catch (error) {
      this.handleLycetError(error, 'Error eliminando logo en Lycet');
    }
  }

  async sendInvoice(
    payload: Record<string, unknown>,
    options?: LycetRequestOptions,
  ) {
    return this.postJson(
      'invoice/send',
      payload,
      'lycet.invoice.send',
      options,
    );
  }

  async getInvoiceStatus(
    query: LycetDocumentStatusQuery,
    options?: LycetRequestOptions,
  ) {
    return this.getJson(
      'invoice/status',
      { ...query },
      'lycet.invoice.status',
      options,
    );
  }

  async generateInvoiceXml(
    payload: Record<string, unknown>,
    options?: LycetRequestOptions,
  ) {
    return this.postBinary(
      'invoice/xml',
      payload,
      'lycet.invoice.xml',
      options,
    );
  }

  async generateInvoicePdf(
    payload: Record<string, unknown>,
    options?: LycetRequestOptions,
  ) {
    return this.postBinary(
      'invoice/pdf',
      payload,
      'lycet.invoice.pdf',
      options,
    );
  }

  async sendNote(
    payload: Record<string, unknown>,
    options?: LycetRequestOptions,
  ) {
    return this.postJson('note/send', payload, 'lycet.note.send', options);
  }

  async generateNotePdf(
    payload: Record<string, unknown>,
    options?: LycetRequestOptions,
  ) {
    return this.postBinary('note/pdf', payload, 'lycet.note.pdf', options);
  }

  async generateNoteXml(
    payload: Record<string, unknown>,
    options?: LycetRequestOptions,
  ) {
    return this.postBinary('note/xml', payload, 'lycet.note.xml', options);
  }

  async getSummaryStatus(
    query: LycetSummaryStatusQuery,
    options?: LycetRequestOptions,
  ) {
    return this.getJson(
      'summary/status',
      { ...query },
      'lycet.summary.status',
      options,
    );
  }

  private withToken(url: string) {
    if (!this.token) return url;

    const parsed = new URL(url);
    if (!parsed.searchParams.has('token')) {
      parsed.searchParams.set('token', this.token);
    }

    return parsed.toString();
  }

  private contractHeaders() {
    return {
      headers: {
        'x-contract-version': '1',
      },
    };
  }

  private withQuery(
    url: string,
    params?: Record<string, string | number | boolean | undefined>,
  ) {
    if (!params) return url;

    const parsed = new URL(url);
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue;
      parsed.searchParams.set(key, String(value));
    }
    return parsed.toString();
  }

  private async postJson(
    path: string,
    payload: Record<string, unknown>,
    operation: string,
    options?: LycetRequestOptions,
  ) {
    const traceId = options?.traceId ?? randomUUID();
    const url = this.withToken(`${this.apiV1Url}/${path}`);

    try {
      console.log('URL -> ', url);
      console.log('payload -> ', payload);

      const data = await this.axiosService.post<Record<string, unknown>>(
        url,
        payload,
        this.contractHeaders(),
        {
          traceId,
          retries: options?.retries,
          timeoutMs: options?.timeoutMs,
          operation,
        },
      );

      return { trace_id: traceId, success: true, data };
    } catch (error) {
      this.handleLycetError(error, 'Error consumiendo Lycet');
    }
  }

  private async getJson(
    path: string,
    query: Record<string, string | number | boolean | undefined>,
    operation: string,
    options?: LycetRequestOptions,
  ) {
    const traceId = options?.traceId ?? randomUUID();
    const url = this.withQuery(
      this.withToken(`${this.apiV1Url}/${path}`),
      query,
    );

    try {
      const data = await this.axiosService.get<Record<string, unknown>>(
        url,
        this.contractHeaders(),
        {
          traceId,
          retries: options?.retries,
          timeoutMs: options?.timeoutMs,
          operation,
        },
      );

      return { trace_id: traceId, success: true, data };
    } catch (error) {
      this.handleLycetError(error, 'Error consultando estado en Lycet');
    }
  }

  private async postBinary(
    path: string,
    payload: Record<string, unknown>,
    operation: string,
    options?: LycetRequestOptions,
  ) {
    const traceId = options?.traceId ?? randomUUID();
    const url = this.withToken(`${this.apiV1Url}/${path}`);

    try {
      const data = await this.axiosService.post<ArrayBuffer>(
        url,
        payload,
        {
          ...this.contractHeaders(),
          responseType: 'arraybuffer',
        },
        {
          traceId,
          retries: options?.retries,
          timeoutMs: options?.timeoutMs,
          operation,
        },
      );

      const buffer = Buffer.from(data);

      return {
        trace_id: traceId,
        success: true,
        data_base64: buffer.toString('base64'),
      };
    } catch (error) {
      this.handleLycetError(error, 'Error generando artefacto en Lycet');
    }
  }

  private handleLycetError(error: unknown, message: string): never {
    if (error instanceof AxiosError) {
      const code = error.code || '';
      const status = error.response?.status;

      if (status && status >= 500) {
        throw new BadGatewayException({
          success: false,
          message,
          detail: `Lycet respondió ${status}`,
          upstream: this.safeUpstream(error.response?.data),
        });
      }

      if (
        code === 'ECONNREFUSED' ||
        code === 'ETIMEDOUT' ||
        code === 'HPE_CR_EXPECTED'
      ) {
        throw new ServiceUnavailableException({
          success: false,
          message,
          detail: `Lycet no disponible (${code})`,
        });
      }

      throw new BadGatewayException({
        success: false,
        message,
        detail: error.message,
        upstream: this.safeUpstream(error.response?.data),
      });
    }

    throw new BadGatewayException({
      success: false,
      message,
      detail: 'Error desconocido en integración Lycet',
    });
  }

  private safeUpstream(data: unknown): unknown {
    if (data === null || data === undefined) return null;
    if (typeof data === 'string') return data;
    if (typeof data === 'number' || typeof data === 'boolean') return data;

    try {
      const serialized = JSON.stringify(data);
      if (!serialized) return null;
      return JSON.parse(serialized) as unknown;
    } catch {
      return '[upstream-unserializable]';
    }
  }
}
