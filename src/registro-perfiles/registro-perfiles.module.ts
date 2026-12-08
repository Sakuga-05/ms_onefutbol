import { Module } from '@nestjs/common';
import { RegistroPerfilesController } from './registro-perfiles.controller';
import { RegistroPerfilesService } from './registro-perfiles.service';

@Module({
  controllers: [RegistroPerfilesController],
  providers: [RegistroPerfilesService],
})
export class RegistroPerfilesModule {}
