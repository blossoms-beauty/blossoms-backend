import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  getCatalog() {
    return this.prisma.serviceCategory.findMany({
      where: { isActive: true }, orderBy: { sortOrder: 'asc' },
      include: { services: { where: { isActive: true }, orderBy: { sortOrder: 'asc' }, include: {
        treatments: { where: { isActive: true }, orderBy: { sortOrder: 'asc' },
      } } } },
    });
  }

  async getService(slug: string) {
    const service = await this.prisma.service.findFirst({
      where: { slug, isActive: true, category: { isActive: true } },
      include: { category: true, treatments: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } } },
    });
    if (!service) throw new NotFoundException('Service not found');
    return service;
  }
}
