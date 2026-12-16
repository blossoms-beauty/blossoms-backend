import { IsObject, IsOptional, IsString } from 'class-validator';
import { type CreateClientAppointmentDto } from '../../appointments/dto/create-client-appointment.dto';

export class CreateCheckoutSessionDto {
  @IsOptional()
  @IsString()
  appointmentId?: string;

  @IsOptional()
  @IsObject()
  booking?: CreateClientAppointmentDto;

  @IsOptional()
  @IsString()
  returnOrigin?: string;
}

export class VerifyCheckoutSessionDto {
  @IsString()
  sessionId!: string;
}
