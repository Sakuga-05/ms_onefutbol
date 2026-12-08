import { Body, Controller, Post, Req } from '@nestjs/common';
import type { AuthenticatedRequest } from '../common/interfaces/authenticated-request.interface';
import { RegistroPerfilDto } from './dto/registro-perfil.dto';
import { RegistroPerfilesService } from './registro-perfiles.service';

@Controller('perfiles')
export class RegistroPerfilesController {
  constructor(private readonly service: RegistroPerfilesService) {}

  @Post('registro')
  register(
    @Req() request: AuthenticatedRequest,
    @Body() dto: RegistroPerfilDto,
  ) {
    return this.service.register(dto, request.authenticatedEmail);
  }
}
