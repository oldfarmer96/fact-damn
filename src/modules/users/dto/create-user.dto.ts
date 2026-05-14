import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @MinLength(8)
  password_confirmation!: string;

  @IsString()
  @IsNotEmpty()
  role_name!: string;

  @IsOptional()
  @IsUUID()
  company_id?: string;

  @IsOptional()
  @IsIn(['api_client', 'user'])
  user_type?: 'api_client' | 'user';

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
