import { Body, Controller, Delete, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { CreateClientAppointmentDto } from './dto/create-client-appointment.dto';

@Controller()
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get('availability')
  availability(@Query('from') from: string, @Query('to') to: string, @Query('durationMin') durationMin = '30') {
    return this.appointments.availability(from, to, Number(durationMin));
  }

  @Post('appointments')
  create(@Body() body: CreateAppointmentDto, @Headers('authorization') authorization?: string) {
    return this.appointments.create(body, authorization);
  }

  @Post('appointments/client')
  createClientBooking(@Body() body: CreateClientAppointmentDto, @Headers('authorization') authorization?: string) {
    return this.appointments.createClientBooking(body, authorization);
  }

  @Get('appointments')
  mine(@Headers('authorization') authorization?: string) {
    return this.appointments.findMine(authorization);
  }

  @Delete('appointments/:id')
  cancel(@Param('id') id: string, @Headers('authorization') authorization?: string) {
    return this.appointments.cancel(id, authorization);
  }
}
