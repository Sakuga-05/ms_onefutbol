import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { RegistroPerfilDto } from './dto/registro-perfil.dto';
import { RegistroPerfilesService } from './registro-perfiles.service';

@Controller('perfiles')
export class RegistroPerfilesController {
  constructor(private readonly service: RegistroPerfilesService) {}

  @Get('me/status')
  getStatus(@Req() request: AuthenticatedRequest) {
    return this.service.getStatus(request.authenticatedEmail);
  }

  @Post('registro')
  register(
    @Req() request: AuthenticatedRequest,
    @Body() dto: RegistroPerfilDto,
  ) {
    return this.service.register(dto, request.authenticatedEmail);
  }
}
