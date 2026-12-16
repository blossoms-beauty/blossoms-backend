import {
  ArrayMinSize,
  IsArray,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export interface ClientBookingServiceInput {
  name: string;
  price?: string;
  duration?: string;
  category?: string;
}

export class CreateClientAppointmentDto {
  @IsISO8601()
  startsAt!: string;

  @IsOptional()
  @IsISO8601()
  endsAt?: string;

  @IsOptional()
  @IsString()
  slotId?: string;

  @IsOptional()
  @IsString()
  duration?: string;

  @IsOptional()
  @IsString()
  total?: string;

  @IsArray()
  @ArrayMinSize(1)
  services!: ClientBookingServiceInput[];

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
