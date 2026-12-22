import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module.js';
import { AdminVisitsController, MyBusinessStatsController, VisitsController } from './visits.controller.js';
import { VisitsService } from './visits.service.js';

@Module({
  imports: [BusinessesModule],
  controllers: [VisitsController, MyBusinessStatsController, AdminVisitsController],
  providers: [VisitsService],
})
export class VisitsModule {}
