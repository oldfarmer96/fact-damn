import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { AxiosService } from '../http-client/axios.service';

interface LycetCompanyConfigPayload {
  SOL_USER: string;
  SOL_PASS: string;
  certificate: string;
  FE_URL?: string;
  RE_URL?: string;
  GUIA_URL?: string;
}

@Injectable()
export class LycetService {
  private readonly baseUrl: string;
  private readonly token: string;

  constructor(
    private readonly axiosService: AxiosService,
    private readonly configService: ConfigService,
  ) {
    this.baseUrl = this.configService
      .getOrThrow<string>('LYCET_BASE_URL')
      .replace(/\/$/, '');
    this.token = this.configService.get<string>('LYCET_API_KEY', '');
  }

  async ping() {
    try {
      return await this.axiosService.get(`${this.baseUrl}`);
    } catch (error) {
      this.handleLycetError(error, 'No se pudo conectar con Lycet');
    }
  }

  async upsertCompanyConfiguration(
    ruc: string,
    payload: LycetCompanyConfigPayload,
  ) {
    const url = this.withToken(
      `${this.baseUrl}/api/v1/configuration/company/${ruc}`,
    );
    try {
      return await this.axiosService.put(url, payload);
    } catch (error) {
      this.handleLycetError(
        error,
        'Error sincronizando configuración de empresa en Lycet',
      );
    }
  }

  async uploadCompanyLogo(ruc: string, logoBase64: string) {
    const url = this.withToken(
      `${this.baseUrl}/api/v1/configuration/company/${ruc}/logo`,
    );
    try {
      return await this.axiosService.put(url, {
        logo: logoBase64,
      });
    } catch (error) {
      this.handleLycetError(error, 'Error enviando logo de empresa a Lycet');
    }
  }

  async deleteCompany(ruc: string) {
    const url = this.withToken(
      `${this.baseUrl}/api/v1/configuration/company/${ruc}`,
    );
    try {
      return await this.axiosService.delete(url);
    } catch (error) {
      this.handleLycetError(error, 'Error eliminando empresa en Lycet');
    }
  }

  async deleteCompanyLogo(ruc: string) {
    const url = this.withToken(
      `${this.baseUrl}/api/v1/configuration/company/${ruc}/logo`,
    );
    try {
      return await this.axiosService.delete(url);
    } catch (error) {
      this.handleLycetError(error, 'Error eliminando logo en Lycet');
    }
  }

  private withToken(url: string) {
    if (!this.token) return url;

    const parsed = new URL(url);
    if (!parsed.searchParams.has('token')) {
      parsed.searchParams.set('token', this.token);
    }

    return parsed.toString();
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
      });
    }

    throw new BadGatewayException({
      success: false,
      message,
      detail: 'Error desconocido en integración Lycet',
    });
  }
}
