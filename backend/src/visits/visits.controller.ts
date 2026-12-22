import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import type { AuthUser } from '../auth/auth-user.js';
import { OWNER_ROLES, RequireRole } from '../auth/roles.guard.js';
import { BusinessesService } from '../businesses/businesses.service.js';
import { visitSchema, type VisitDto } from './visits.schemas.js';
import { VisitsService } from './visits.service.js';

/** POST /api/visits: el buscador avisa cada visita (sin cuenta). 30 por minuto por IP. */
@Controller('visits')
export class VisitsController {
  constructor(private readonly visits: VisitsService) {}

  @Authenticate({ optional: true })
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post()
  @HttpCode(204)
  async record(@Body({ schema: visitSchema }) body: VisitDto, @CurrentUser() viewer: AuthUser | null) {
    await this.visits.record(body, viewer);
  }
}

/** GET /api/my-business/stats: visitas a la ficha del negocio propio. */
@RequireRole(...OWNER_ROLES)
@Controller('my-business/stats')
export class MyBusinessStatsController {
  constructor(private readonly visits: VisitsService, private readonly businesses: BusinessesService) {}

  @Get()
  async stats(@CurrentUser() user: AuthUser) {
    return this.visits.forBusiness(await this.businesses.requireMyBusinessId(user));
  }
}

/** GET /api/admin/visits: visitas al buscador y a las fichas (todo el directorio). */
@RequireRole('ADMIN')
@Controller('admin/visits')
export class AdminVisitsController {
  constructor(private readonly visits: VisitsService) {}

  @Get()
  overview() {
    return this.visits.overview();
  }
}
