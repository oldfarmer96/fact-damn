import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { CurrentUserI } from '../../common/interfaces/current-user.interface';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { CreateUserDto } from './dto/create-user.dto';
import bcryptjs from 'bcryptjs';
import { ConfigService } from '@nestjs/config';
import { UpdateUserDto } from './dto/update-user.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import type { Prisma } from '../../generated/prisma/client';

@Injectable()
export class UsersService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async findAll(currentUser: CurrentUserI, query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const perPage = query.per_page ?? 15;
    const skip = (page - 1) * perPage;
    const activeFilter =
      query.active === undefined ? undefined : query.active === 'true';

    const where: Prisma.UserWhereInput = {
      tenantId: currentUser.tenantId,
      ...(activeFilter !== undefined
        ? { status: activeFilter ? 'ACTIVE' : 'INACTIVE' }
        : {}),
      ...(query.search
        ? {
            OR: [
              {
                fullName: {
                  contains: query.search,
                  mode: 'insensitive' as const,
                },
              },
              {
                email: { contains: query.search, mode: 'insensitive' as const },
              },
            ],
          }
        : {}),
      ...(query.role_id
        ? {
            userRoles: {
              some: {
                roleId: query.role_id,
              },
            },
          }
        : {}),
    };

    const [total, users] = await Promise.all([
      this.prismaService.user.count({ where }),
      this.prismaService.user.findMany({
        where,
        skip,
        take: perPage,
        orderBy: {
          [query.sort_by ?? 'createdAt']: query.sort_order ?? 'desc',
        },
        include: {
          userRoles: {
            include: {
              role: true,
            },
          },
        },
      }),
    ]);

    return {
      success: true,
      data: users.map((user) => this.mapUser(user)),
      meta: {
        total,
        page,
        per_page: perPage,
        last_page: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  }

  async findOne(currentUser: CurrentUserI, id: string) {
    const user = await this.prismaService.user.findFirst({
      where: {
        id,
        tenantId: currentUser.tenantId,
      },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return {
      success: true,
      data: this.mapUser(user),
    };
  }

  async create(currentUser: CurrentUserI, dto: CreateUserDto) {
    if (dto.password !== dto.password_confirmation) {
      throw new BadRequestException('Las contraseñas no coinciden');
    }

    const role = await this.prismaService.role.findFirst({
      where: {
        tenantId: currentUser.tenantId,
        name: dto.role_name,
      },
    });

    if (!role) {
      throw new BadRequestException('Rol no encontrado en el tenant');
    }

    const existingUser = await this.prismaService.user.findFirst({
      where: {
        tenantId: currentUser.tenantId,
        email: dto.email.toLowerCase(),
      },
    });

    if (existingUser) {
      throw new ConflictException('El email ya está registrado');
    }

    const rounds = this.configService.getOrThrow<number>('BCRYPT_ROUNDS');
    const passwordHash = await bcryptjs.hash(dto.password, rounds);

    const user = await this.prismaService.user.create({
      data: {
        tenantId: currentUser.tenantId,
        fullName: dto.name,
        email: dto.email.toLowerCase(),
        passwordHash,
        status: dto.active === false ? 'INACTIVE' : 'ACTIVE',
        userRoles: {
          create: {
            roleId: role.id,
          },
        },
      },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    return {
      success: true,
      message: 'Usuario creado correctamente',
      data: this.mapUser(user),
    };
  }

  async update(currentUser: CurrentUserI, id: string, dto: UpdateUserDto) {
    const existing = await this.prismaService.user.findFirst({
      where: { id, tenantId: currentUser.tenantId },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (dto.password && dto.password !== dto.password_confirmation) {
      throw new BadRequestException('Las contraseñas no coinciden');
    }

    if (dto.email && dto.email.toLowerCase() !== existing.email) {
      const emailInUse = await this.prismaService.user.findFirst({
        where: {
          tenantId: currentUser.tenantId,
          email: dto.email.toLowerCase(),
          NOT: { id },
        },
      });

      if (emailInUse) {
        throw new ConflictException('El email ya está registrado');
      }
    }

    let roleIdToAssign: string | undefined;
    if (dto.role_name) {
      const role = await this.prismaService.role.findFirst({
        where: {
          tenantId: currentUser.tenantId,
          name: dto.role_name,
        },
      });
      if (!role) {
        throw new BadRequestException('Rol no encontrado en el tenant');
      }
      roleIdToAssign = role.id;
    }

    const rounds = this.configService.getOrThrow<number>('BCRYPT_ROUNDS');
    const passwordHash = dto.password
      ? await bcryptjs.hash(dto.password, rounds)
      : undefined;

    const user = await this.prismaService.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id },
        data: {
          fullName: dto.name,
          email: dto.email?.toLowerCase(),
          passwordHash,
          status:
            dto.active === undefined
              ? undefined
              : dto.active
                ? 'ACTIVE'
                : 'INACTIVE',
        },
      });

      if (roleIdToAssign) {
        await tx.userRole.deleteMany({
          where: { userId: id },
        });
        await tx.userRole.create({
          data: {
            userId: id,
            roleId: roleIdToAssign,
          },
        });
      }

      return tx.user.findUnique({
        where: { id: updatedUser.id },
        include: {
          userRoles: {
            include: {
              role: true,
            },
          },
        },
      });
    });

    return {
      success: true,
      message: 'Usuario actualizado correctamente',
      data: this.mapUser(user),
    };
  }

  async remove(currentUser: CurrentUserI, id: string) {
    const existing = await this.prismaService.user.findFirst({
      where: {
        id,
        tenantId: currentUser.tenantId,
      },
    });

    if (!existing) {
      throw new NotFoundException('Usuario no encontrado');
    }

    if (existing.id === currentUser.id) {
      throw new BadRequestException('No puedes eliminar tu propio usuario');
    }

    await this.prismaService.user.delete({
      where: { id: existing.id },
    });

    return {
      success: true,
      message: 'Usuario eliminado correctamente',
    };
  }

  async toggleActive(currentUser: CurrentUserI, id: string) {
    const existing = await this.prismaService.user.findFirst({
      where: { id, tenantId: currentUser.tenantId },
      include: {
        userRoles: {
          include: { role: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const user = await this.prismaService.user.update({
      where: { id },
      data: {
        status: existing.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
      },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    return {
      success: true,
      message: 'Estado de usuario actualizado correctamente',
      data: this.mapUser(user),
    };
  }

  async unlock(currentUser: CurrentUserI, id: string) {
    const existing = await this.prismaService.user.findFirst({
      where: { id, tenantId: currentUser.tenantId },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const user = await this.prismaService.user.update({
      where: { id },
      data: {
        status: 'ACTIVE',
      },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    return {
      success: true,
      message: 'Usuario desbloqueado correctamente',
      data: this.mapUser(user),
    };
  }

  async resetPassword(
    currentUser: CurrentUserI,
    id: string,
    dto: ResetPasswordDto,
  ) {
    if (dto.password !== dto.password_confirmation) {
      throw new BadRequestException('Las contraseñas no coinciden');
    }

    const existing = await this.prismaService.user.findFirst({
      where: { id, tenantId: currentUser.tenantId },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const rounds = this.configService.getOrThrow<number>('BCRYPT_ROUNDS');
    const passwordHash = await bcryptjs.hash(dto.password, rounds);

    const user = await this.prismaService.user.update({
      where: { id },
      data: {
        passwordHash,
        status: 'ACTIVE',
      },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });

    return {
      success: true,
      message: 'Contraseña reseteada correctamente',
      data: this.mapUser(user),
    };
  }

  private mapUser(
    user: {
      id: string;
      fullName: string;
      email: string;
      tenantId: string;
      status: string;
      createdAt: Date;
      updatedAt: Date;
      userRoles?: Array<{ role: { id: string; name: string } }>;
    } | null,
  ) {
    if (!user) {
      return null;
    }

    return {
      id: user.id,
      name: user.fullName,
      email: user.email,
      tenant_id: user.tenantId,
      active: user.status === 'ACTIVE',
      status: user.status,
      roles: user.userRoles?.map((ur) => ur.role.name) || [],
      role_ids: user.userRoles?.map((ur) => ur.role.id) || [],
      created_at: user.createdAt,
      updated_at: user.updatedAt,
    };
  }
}
