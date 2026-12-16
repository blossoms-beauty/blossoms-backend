import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  CmsService,
  formatDurationLabel,
  formatPricePence,
  parseDurationMinutes,
  parsePricePence,
} from './cms.service';

describe('CmsService', () => {
  let service: CmsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CmsService, { provide: PrismaService, useValue: {} }],
    }).compile();
    service = module.get<CmsService>(CmsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('parses and formats durations and prices accurately', () => {
    expect(parseDurationMinutes('1 hr 15 min')).toBe(75);
    expect(parseDurationMinutes('30 min')).toBe(30);
    expect(parseDurationMinutes('3 hours')).toBe(180);
    expect(formatDurationLabel(75)).toBe('1 hr 15 min');
    expect(parsePricePence('£35')).toBe(3500);
    expect(parsePricePence('£12.50')).toBe(1250);
    expect(formatPricePence(3500)).toBe('£35');
    expect(formatPricePence(1250)).toBe('£12.50');
  });

  it('rejects saving empty sliders array', async () => {
    await expect(service.saveSliders([])).rejects.toThrow(BadRequestException);
  });
});
