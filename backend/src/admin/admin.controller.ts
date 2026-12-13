import { Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { RequireRole } from '../auth/roles.guard.js';
import { uuidSchema } from '../common/schemas.js';
import { adminBusinessesQuerySchema, type AdminBusinessesQuery } from './admin.schemas.js';
import { AdminService } from './admin.service.js';

/** Panel del administrador. Todo el controlador exige rol ADMIN (403 para empresarios, 401 sin token). */
@RequireRole('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('businesses')
  businesses(@Query({ schema: adminBusinessesQuerySchema }) query: AdminBusinessesQuery) {
    return this.admin.businesses(query);
  }

  @Get('businesses/:id')
  business(@Param('id', { schema: uuidSchema }) id: string) {
    return this.admin.business(id);
  }

  @Post('businesses/:id/approve')
  @HttpCode(200)
  approve(@Param('id', { schema: uuidSchema }) id: string) {
    return this.admin.verify(id, 'approve');
  }

  @Post('businesses/:id/reject')
  @HttpCode(200)
  reject(@Param('id', { schema: uuidSchema }) id: string) {
    return this.admin.verify(id, 'reject');
  }

  @Post('businesses/:id/unblock')
  @HttpCode(200)
  unblock(@Param('id', { schema: uuidSchema }) id: string) {
    return this.admin.verify(id, 'unblock');
  }
}
