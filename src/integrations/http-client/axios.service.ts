import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import { randomUUID } from 'crypto';

interface RequestMeta {
  traceId?: string;
  retries?: number;
  timeoutMs?: number;
  operation?: string;
}

interface RequestConfigWithMeta extends AxiosRequestConfig {
  metadata?: {
    startedAt: number;
    traceId: string;
    operation?: string;
  };
}

@Injectable()
export class AxiosService {
  private readonly logger = new Logger(AxiosService.name);
  private readonly client: AxiosInstance;
  private readonly defaultTimeoutMs: number;
  private readonly defaultRetries: number;
  private readonly retryDelayMs: number;

  constructor(private readonly configService: ConfigService) {
    this.defaultTimeoutMs =
      this.configService.getOrThrow<number>('LYCET_TIMEOUT_MS');
    this.defaultRetries = this.configService.get<number>('LYCET_RETRY_MAX', 2);
    this.retryDelayMs = this.configService.get<number>(
      'LYCET_RETRY_DELAY_MS',
      300,
    );

    this.client = axios.create({
      timeout: this.defaultTimeoutMs,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.registerInterceptors();
  }

  async get<T>(url: string, config?: AxiosRequestConfig, meta?: RequestMeta) {
    const response = await this.requestWithRetry<T>(
      {
        ...(config ?? {}),
        method: 'GET',
        url,
      },
      meta,
    );
    return response.data;
  }

  async post<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
    meta?: RequestMeta,
  ) {
    const response = await this.requestWithRetry<T>(
      {
        ...(config ?? {}),
        method: 'POST',
        url,
        data,
      },
      meta,
    );
    return response.data;
  }

  async put<T>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
    meta?: RequestMeta,
  ) {
    const response = await this.requestWithRetry<T>(
      {
        ...(config ?? {}),
        method: 'PUT',
        url,
        data,
      },
      meta,
    );
    return response.data;
  }

  async delete<T>(
    url: string,
    config?: AxiosRequestConfig,
    meta?: RequestMeta,
  ) {
    const response = await this.requestWithRetry<T>(
      {
        ...(config ?? {}),
        method: 'DELETE',
        url,
      },
      meta,
    );
    return response.data;
  }

  private async requestWithRetry<T>(
    config: AxiosRequestConfig,
    meta?: RequestMeta,
  ): Promise<AxiosResponse<T>> {
    const retries = meta?.retries ?? this.defaultRetries;
    const timeoutMs = meta?.timeoutMs ?? this.defaultTimeoutMs;
    const traceId = meta?.traceId ?? randomUUID();
    const operation = meta?.operation;

    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const response = await this.client.request<T>({
          ...config,
          timeout: timeoutMs,
          headers: {
            ...(config.headers ?? {}),
            'x-trace-id': traceId,
          },
          metadata: {
            startedAt: Date.now(),
            traceId,
            operation,
          },
        } as RequestConfigWithMeta);

        return response;
      } catch (error) {
        lastError = error;
        const shouldRetry = this.shouldRetry(error) && attempt < retries;

        if (!shouldRetry) {
          throw error;
        }

        await this.sleep(this.retryDelayMs * (attempt + 1));
      }
    }

    throw lastError;
  }

  private registerInterceptors() {
    this.client.interceptors.request.use((config) => {
      const requestConfig = config as RequestConfigWithMeta;
      if (!requestConfig.metadata) {
        requestConfig.metadata = {
          startedAt: Date.now(),
          traceId: String(config.headers['x-trace-id'] || randomUUID()),
        };
      }

      return requestConfig as InternalAxiosRequestConfig;
    });

    this.client.interceptors.response.use(
      (response) => {
        this.logResponse(
          response.config as RequestConfigWithMeta,
          response.status,
        );
        return response;
      },
      (error: AxiosError) => {
        const requestConfig = error.config as RequestConfigWithMeta | undefined;
        this.logResponse(requestConfig, error.response?.status, error);
        return Promise.reject(error);
      },
    );
  }

  private logResponse(
    config?: RequestConfigWithMeta,
    status?: number,
    error?: AxiosError,
  ) {
    const startedAt = config?.metadata?.startedAt ?? Date.now();
    const elapsedMs = Date.now() - startedAt;
    const method = config?.method?.toUpperCase() || 'UNKNOWN';
    const url = config?.url || 'unknown';
    const traceId = config?.metadata?.traceId || 'n/a';

    const payload = {
      trace_id: traceId,
      operation: config?.metadata?.operation,
      method,
      url,
      status,
      elapsed_ms: elapsedMs,
      error: error
        ? {
            message: error.message,
            code: error.code,
            response_data: this.sanitize(error.response?.data),
          }
        : undefined,
    };

    if (error) {
      this.logger.warn(JSON.stringify(payload));
      return;
    }

    this.logger.debug(JSON.stringify(payload));
  }

  private sanitize(value: unknown): unknown {
    if (value === null || value === undefined) return value;
    if (typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map((item) => this.sanitize(item));

    const obj = value as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};

    for (const [key, val] of Object.entries(obj)) {
      const normalizedKey = key.toLowerCase();
      const isSensitive =
        normalizedKey.includes('token') ||
        normalizedKey.includes('pass') ||
        normalizedKey.includes('secret') ||
        normalizedKey.includes('certificate') ||
        normalizedKey.includes('logo');

      sanitized[key] = isSensitive ? '[redacted]' : this.sanitize(val);
    }

    return sanitized;
  }

  private shouldRetry(error: unknown) {
    if (!(error instanceof AxiosError)) return false;

    const code = error.code || '';
    const status = error.response?.status;
    if (
      ['ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'HPE_CR_EXPECTED'].includes(
        code,
      )
    ) {
      return true;
    }

    return status !== undefined && [502, 503, 504].includes(status);
  }

  private sleep(ms: number) {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}
