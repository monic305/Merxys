import { Module } from '@nestjs/common';
import { LocationsModule } from '../locations/locations.module.js';
import { MyBusinessController, PublicBusinessesController } from './businesses.controller.js';
import { BusinessesService } from './businesses.service.js';

@Module({
  imports: [LocationsModule],
  controllers: [PublicBusinessesController, MyBusinessController],
  providers: [BusinessesService],
  exports: [BusinessesService],
})
export class BusinessesModule {}
