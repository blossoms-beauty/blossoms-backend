import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import {
  type AuthenticatedUser,
  CurrentUser,
  RequirePermission,
  RequireRoles,
} from '../auth/auth.decorators';
import { CmsAuthGuard } from '../auth/cms-auth.guard';
import { CmsService } from './cms.service';
import {
  CreateCmsBookingDto,
  SaveAllContentDto,
  SaveAvailabilityDto,
  SaveServicesDto,
  SaveSiteInfoDto,
  SaveSlidersDto,
  SaveTestimonialsDto,
  SaveWorksDto,
  UpdateCmsBookingDto,
} from './dto/cms.dto';

@Controller('cms')
export class CmsController {
  constructor(private readonly cmsService: CmsService) {}

  // --- Public Website Read Endpoints ---
  @Get('content')
  getAllContent() {
    return this.cmsService.getAllContent();
  }

  @Get('sliders')
  getSliders() {
    return this.cmsService.getSliders();
  }

  @Get('works')
  getWorks() {
    return this.cmsService.getWorks();
  }

  @Get('testimonials')
  getTestimonials() {
    return this.cmsService.getTestimonials();
  }

  @Get('site-info')
  getSiteInfo() {
    return this.cmsService.getSiteInfo();
  }

  @Get('services')
  getServices() {
    return this.cmsService.getServicesPayload();
  }

  @Get('availability')
  getAvailability() {
    return this.cmsService.getAvailabilitySlots();
  }

  // --- Protected CMS Write Endpoints ---
  @Put('content/sliders')
  @UseGuards(CmsAuthGuard)
  @RequirePermission('sliders', 'edit')
  saveSliders(@Body() body: SaveSlidersDto) {
    return this.cmsService.saveSliders(body.sliders);
  }

  @Put('content/works')
  @UseGuards(CmsAuthGuard)
  @RequirePermission('works', 'edit')
  saveWorks(@Body() body: SaveWorksDto) {
    return this.cmsService.saveWorks(body.works);
  }

  @Put('content/testimonials')
  @UseGuards(CmsAuthGuard)
  @RequirePermission('testimonials', 'edit')
  saveTestimonials(@Body() body: SaveTestimonialsDto) {
    return this.cmsService.saveTestimonials(body.testimonials);
  }

  @Put('content/siteInfo')
  @UseGuards(CmsAuthGuard)
  @RequirePermission('siteInfo', 'edit')
  saveSiteInfo(@Body() body: SaveSiteInfoDto) {
    return this.cmsService.saveSiteInfo(body.siteInfo);
  }

  @Put('content/services')
  @UseGuards(CmsAuthGuard)
  @RequirePermission('services', 'edit')
  saveServices(@Body() body: SaveServicesDto) {
    return this.cmsService.saveServicesAndDetails(
      body.services,
      body.serviceDetails,
    );
  }

  @Put('content')
  @UseGuards(CmsAuthGuard)
  saveAllContent(
    @Body() body: SaveAllContentDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.cmsService.saveAllContent(body, actor);
  }

  @Post('content/reset')
  @UseGuards(CmsAuthGuard)
  @RequireRoles('super_admin')
  resetContent() {
    return this.cmsService.resetContentToDefaults();
  }
}

@Controller('admin')
@UseGuards(CmsAuthGuard)
export class AdminOperationsController {
  constructor(private readonly cmsService: CmsService) {}

  @Get('bookings')
  @RequirePermission('bookings', 'view')
  listBookings() {
    return this.cmsService.listBookings();
  }

  @Post('bookings')
  @RequirePermission('bookings', 'create')
  createBooking(@Body() body: CreateCmsBookingDto) {
    return this.cmsService.createBooking(body);
  }

  @Patch('bookings/:id')
  @RequirePermission('bookings', 'edit')
  updateBooking(@Param('id') id: string, @Body() body: UpdateCmsBookingDto) {
    return this.cmsService.updateBooking(id, body);
  }

  @Delete('bookings/:id')
  @RequirePermission('bookings', 'delete')
  deleteBooking(@Param('id') id: string) {
    return this.cmsService.deleteBooking(id);
  }

  @Put('availability')
  @RequirePermission('availability', 'edit')
  saveAvailability(@Body() body: SaveAvailabilityDto) {
    return this.cmsService.saveAvailabilitySlots(body.availability);
  }
}
