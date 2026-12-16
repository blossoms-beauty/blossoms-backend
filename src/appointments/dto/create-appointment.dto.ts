import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsISO8601, IsOptional, IsString, MaxLength, Min, IsInt } from 'class-validator';

export class CreateAppointmentDto {
  @IsISO8601() startsAt!: string;
  @IsArray() @ArrayMinSize(1) @Type(() => Number) @IsInt({ each: true }) @Min(1, { each: true }) treatmentIds!: number[];
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}
