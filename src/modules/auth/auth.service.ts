import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { InitializeUserDto } from './dto/initialize-user.dto';
import bcryptjs from 'bcryptjs';
import { LoginDto } from './dto/login.dto';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { RedisService } from '../../integrations/redis/redis.service';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { CurrentUserI } from '../../common/interfaces/current-user.interface';

interface TokenPayload {
  sub: string;
  email: string;
  tenantId: string;
  roles: string[];
  jti: string;
  type: 'access' | 'refresh';
}

interface VerifiedRefreshPayload extends TokenPayload {
  exp?: number;
  iat?: number;
  nbf?: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {}

  async initialize(dto: InitializeUserDto) {
    if (dto.password !== dto.password_confirmation) {
      throw new BadRequestException('Las contraseñas no coinciden');
    }

    const usersCount = await this.prismaService.user.count();
    if (usersCount > 0) {
      throw new BadRequestException(
        'La inicialización solo funciona si no existen usuarios',
      );
    }

    const tenant = await this.prismaService.tenant.upsert({
      where: { code: 'default' },
      update: { name: 'Tenant Principal' },
      create: {
        code: 'default',
        name: 'Tenant Principal',
      },
    });

    const adminRole = await this.prismaService.role.upsert({
      where: {
        tenantId_name: {
          tenantId: tenant.id,
          name: 'super_admin',
        },
      },
      update: { description: 'Administrador total del tenant' },
      create: {
        tenantId: tenant.id,
        name: 'super_admin',
        description: 'Administrador total del tenant',
      },
    });

    const rounds = this.configService.getOrThrow<number>('BCRYPT_ROUNDS');
    const passwordHash = await bcryptjs.hash(dto.password, rounds);

    const user = await this.prismaService.user.create({
      data: {
        tenantId: tenant.id,
        email: dto.email.toLowerCase(),
        fullName: dto.name,
        passwordHash,
        status: 'ACTIVE',
      },
    });

    await this.prismaService.userRole.create({
      data: {
        userId: user.id,
        roleId: adminRole.id,
      },
    });

    return {
      success: true,
      message: 'Usuario administrador inicial creado exitosamente',
      data: {
        id: user.id,
        email: user.email,
        name: user.fullName,
      },
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prismaService.user.findFirst({
      where: { email: dto.email.toLowerCase() },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const isPasswordValid = await bcryptjs.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Usuario inactivo o bloqueado');
    }

    const roles = user.userRoles.map((ur) => ur.role.name);
    const jti = randomUUID();
    const tokens = await this.signTokens({
      sub: user.id,
      email: user.email,
      tenantId: user.tenantId,
      roles,
      jti,
      type: 'access',
    });

    await this.persistRefreshToken(user.id, jti, tokens.refresh_token);

    return {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      token_type: 'Bearer',
      expires_in: this.configService.getOrThrow<string>(
        'JWT_ACCESS_EXPIRES_IN',
      ),
      user: {
        id: user.id,
        name: user.fullName,
        email: user.email,
        tenant_id: user.tenantId,
        roles,
      },
    };
  }

  async refresh(dto: RefreshTokenDto) {
    let payload: VerifiedRefreshPayload;
    try {
      payload = await this.jwtService.verifyAsync<VerifiedRefreshPayload>(
        dto.refresh_token,
        {
          secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        },
      );
    } catch {
      throw new UnauthorizedException('Refresh token inválido');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Tipo de token inválido');
    }

    const refreshKey = this.getRefreshKey(payload.sub, payload.jti);
    const hashedToken = await this.redisService.get(refreshKey);
    if (!hashedToken) {
      throw new UnauthorizedException('Refresh token revocado o expirado');
    }

    const isValid = await bcryptjs.compare(dto.refresh_token, hashedToken);
    if (!isValid) {
      throw new UnauthorizedException('Refresh token inválido');
    }

    const newJti = randomUUID();
    const cleanPayload: TokenPayload = {
      sub: payload.sub,
      email: payload.email,
      tenantId: payload.tenantId,
      roles: payload.roles,
      jti: newJti,
      type: 'access',
    };

    const tokens = await this.signTokens({
      ...cleanPayload,
    });

    await this.redisService.del(refreshKey);
    await this.redisService.sRem(
      this.getSessionSetKey(payload.sub),
      payload.jti,
    );
    await this.persistRefreshToken(payload.sub, newJti, tokens.refresh_token);

    return {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      token_type: 'Bearer',
      expires_in: this.configService.getOrThrow<string>(
        'JWT_ACCESS_EXPIRES_IN',
      ),
    };
  }

  me(currentUser: CurrentUserI) {
    return {
      id: currentUser.id,
      email: currentUser.email,
      tenant_id: currentUser.tenantId,
      roles: currentUser.roles,
    };
  }

  async logout(currentUser: CurrentUserI) {
    const ttlSeconds = this.getAccessTokenTtlSeconds(currentUser.exp);
    await this.redisService.set(
      this.getAccessBlacklistKey(currentUser.jti),
      '1',
      ttlSeconds,
    );

    await this.redisService.del(
      this.getRefreshKey(currentUser.id, currentUser.jti),
    );
    await this.redisService.sRem(
      this.getSessionSetKey(currentUser.id),
      currentUser.jti,
    );

    return { success: true, message: 'Sesión cerrada correctamente' };
  }

  async logoutAll(currentUser: CurrentUserI) {
    const sessionSetKey = this.getSessionSetKey(currentUser.id);
    const sessionIds = await this.redisService.sMembers(sessionSetKey);
    const accessTtlSeconds = this.parseDurationToSeconds(
      this.configService.getOrThrow<string>('JWT_ACCESS_EXPIRES_IN'),
    );

    await Promise.all(
      sessionIds.map(async (jti) => {
        await this.redisService.del(this.getRefreshKey(currentUser.id, jti));
        await this.redisService.set(
          this.getAccessBlacklistKey(jti),
          '1',
          accessTtlSeconds,
        );
      }),
    );

    await this.redisService.set(
      this.getAccessBlacklistKey(currentUser.jti),
      '1',
      this.getAccessTokenTtlSeconds(currentUser.exp),
    );

    await this.redisService.del(sessionSetKey);

    return { success: true, message: 'Todas las sesiones fueron cerradas' };
  }

  private async signTokens(payload: TokenPayload) {
    const accessTokenPayload: TokenPayload = { ...payload, type: 'access' };
    const refreshTokenPayload: TokenPayload = { ...payload, type: 'refresh' };

    const [access_token, refresh_token] = await Promise.all([
      this.jwtService.signAsync(accessTokenPayload, {
        secret:
          this.configService.get<string>('JWT_ACCESS_SECRET') ||
          this.configService.getOrThrow<string>('JWT_SECRET'),
        expiresIn: this.configService.getOrThrow<string>(
          'JWT_ACCESS_EXPIRES_IN',
        ) as never,
      }),
      this.jwtService.signAsync(refreshTokenPayload, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.configService.getOrThrow<string>(
          'JWT_REFRESH_EXPIRES_IN',
        ) as never,
      }),
    ]);

    return { access_token, refresh_token };
  }

  private async persistRefreshToken(
    userId: string,
    jti: string,
    refreshToken: string,
  ) {
    const rounds = this.configService.getOrThrow<number>('BCRYPT_ROUNDS');
    const refreshTokenHash = await bcryptjs.hash(refreshToken, rounds);
    const ttlSeconds = this.parseDurationToSeconds(
      this.configService.getOrThrow<string>('JWT_REFRESH_EXPIRES_IN'),
    );

    await this.redisService.set(
      this.getRefreshKey(userId, jti),
      refreshTokenHash,
      ttlSeconds,
    );
    await this.redisService.sAdd(this.getSessionSetKey(userId), jti);
  }

  private getRefreshKey(userId: string, jti: string) {
    return `auth:refresh:${userId}:${jti}`;
  }

  private getSessionSetKey(userId: string) {
    return `auth:sessions:${userId}`;
  }

  private getAccessBlacklistKey(jti: string) {
    return `auth:access:blacklist:${jti}`;
  }

  private getAccessTokenTtlSeconds(exp?: number) {
    if (!exp) {
      return this.parseDurationToSeconds(
        this.configService.getOrThrow<string>('JWT_ACCESS_EXPIRES_IN'),
      );
    }

    const remaining = exp - Math.floor(Date.now() / 1000);
    return remaining > 0 ? remaining : 1;
  }

  private parseDurationToSeconds(duration: string) {
    const match = duration.match(/^(\d+)([smhd])$/);
    if (!match) return 60 * 60 * 24 * 30;

    const value = Number(match[1]);
    const unit = match[2];

    switch (unit) {
      case 's':
        return value;
      case 'm':
        return value * 60;
      case 'h':
        return value * 60 * 60;
      case 'd':
        return value * 60 * 60 * 24;
      default:
        return 60 * 60 * 24 * 30;
    }
  }
}
