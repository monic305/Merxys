import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { searchQuerySchema, type SearchQuery } from './search.schemas.js';
import { SearchService } from './search.service.js';

/** Buscador público: no requiere cuenta. */
@Public()
@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  /** GET /api/search?q=zapatos en duitama&page=1 */
  @Get()
  find(@Query({ schema: searchQuerySchema }) query: SearchQuery) {
    return this.search.search(query);
  }

  /** GET /api/search/places: departamentos y municipios con negocios publicados. */
  @Get('places')
  places() {
    return this.search.places();
  }
}
