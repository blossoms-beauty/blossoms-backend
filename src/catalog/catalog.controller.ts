import { Controller, Get, Param } from '@nestjs/common';
import { CatalogService } from './catalog.service';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  getCatalog() { return this.catalog.getCatalog(); }

  @Get('services/:slug')
  getService(@Param('slug') slug: string) { return this.catalog.getService(slug); }
}
