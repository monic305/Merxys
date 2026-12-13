import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { departmentCodeSchema, municipalityCodeSchema } from '../common/schemas.js';
import { LocationsService } from './locations.service.js';

/** Datos geográficos propios (DIVIPOLA cargada en PostgreSQL): no se consulta ninguna API externa. */
@Public()
@Controller()
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Get('departments')
  departments() {
    return this.locations.departments();
  }

  @Get('departments/:code/municipalities')
  municipalities(@Param('code', { schema: departmentCodeSchema }) code: string) {
    return this.locations.municipalities(code);
  }

  @Get('municipalities/:code')
  municipality(@Param('code', { schema: municipalityCodeSchema }) code: string) {
    return this.locations.municipality(code);
  }
}
