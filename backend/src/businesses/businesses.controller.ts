import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { Authenticate, CurrentUser } from '@nestjs/authentication';
import type { AuthUser } from '../auth/auth-user.js';
import { OWNER_ROLES, RequireRole } from '../auth/roles.guard.js';
import { uuidSchema } from '../common/schemas.js';
import { updateBusinessSchema, type UpdateBusinessDto } from './businesses.schemas.js';
import { BusinessesService } from './businesses.service.js';

/** GET /api/businesses/:id: ficha pública (sin cuenta). Con token, el dueño ve el suyo aunque esté en revisión. */
@Controller('businesses')
export class PublicBusinessesController {
  constructor(private readonly businesses: BusinessesService) {}

  @Authenticate({ optional: true })
  @Get(':id')
  findOne(@Param('id', { schema: uuidSchema }) id: string, @CurrentUser() viewer: AuthUser | null) {
    return this.businesses.findPublic(id, viewer);
  }
}

/** Panel del empresario: su propio negocio (datos privados incluidos). */
@RequireRole(...OWNER_ROLES)
@Controller('my-business')
export class MyBusinessController {
  constructor(private readonly businesses: BusinessesService) {}

  @Get()
  findMine(@CurrentUser() user: AuthUser) {
    return this.businesses.findMine(user);
  }

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body({ schema: updateBusinessSchema }) body: UpdateBusinessDto) {
    return this.businesses.updateMine(user, body);
  }
}
