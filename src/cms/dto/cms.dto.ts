import {
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

export interface SliderInput {
  id?: number;
  heading: string;
  subheading?: string;
  description?: string;
  image: string;
}

export interface WorkInput {
  id?: number;
  path: string;
  title?: string;
  alt?: string;
}

export interface TestimonialInput {
  id?: number;
  name: string;
  words?: string;
  message?: string;
  path?: string;
  image?: string;
  role?: string;
  rating?: number;
}

export interface SiteInfoInput {
  salonName?: string;
  about: {
    eyebrow?: string;
    heading?: string;
    paragraph1?: string;
    paragraph2?: string;
    stats?: { value: string; label: string }[];
  };
  contact: {
    headingPrefix?: string;
    headingHighlight?: string;
    description?: string;
    address?: string;
    phone?: string;
    email?: string;
    hours?: string;
  };
}

export interface ServiceCategoryInput {
  id?: number;
  title: string;
  slug?: string;
  path?: string;
  image?: string;
  description?: string;
}

export interface PricingRowInput {
  id?: number;
  key: string;
  value: string;
  duration?: string;
  description?: string;
}

export interface ServiceDetailInput {
  id?: number;
  parent_id: number;
  title: string;
  description?: string;
  pricingTitle?: string;
  pricings: PricingRowInput[];
}

export interface BookingServiceItemInput {
  name: string;
  price?: string;
  treatmentId?: number;
}

export interface AvailabilityDayInput {
  date: string;
  timezone?: string;
  staffId?: string;
  slots: {
    id?: string;
    start: string;
    end: string;
    status?: string;
  }[];
}

export class SaveSlidersDto {
  @IsArray()
  sliders!: SliderInput[];
}

export class SaveWorksDto {
  @IsArray()
  works!: WorkInput[];
}

export class SaveTestimonialsDto {
  @IsArray()
  testimonials!: TestimonialInput[];
}

export class SaveSiteInfoDto {
  @IsObject()
  siteInfo!: SiteInfoInput;
}

export class SaveServicesDto {
  @IsArray()
  services!: ServiceCategoryInput[];

  @IsArray()
  serviceDetails!: ServiceDetailInput[];
}

export class SaveAllContentDto {
  @IsOptional()
  @IsArray()
  sliders?: SliderInput[];

  @IsOptional()
  @IsArray()
  services?: ServiceCategoryInput[];

  @IsOptional()
  @IsArray()
  serviceDetails?: ServiceDetailInput[];

  @IsOptional()
  @IsArray()
  works?: WorkInput[];

  @IsOptional()
  @IsArray()
  testimonials?: TestimonialInput[];

  @IsOptional()
  @IsObject()
  siteInfo?: SiteInfoInput;
}

export class CreateCmsBookingDto {
  @IsString()
  customerName!: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsString()
  date!: string;

  @IsString()
  time!: string;

  @IsOptional()
  @IsString()
  duration?: string;

  @IsOptional()
  @IsArray()
  services?: BookingServiceItemInput[];

  @IsOptional()
  @IsString()
  total?: string;

  @IsOptional()
  @IsString()
  staff?: string;

  @IsOptional()
  @IsIn(['pending', 'confirmed', 'completed', 'cancelled'])
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateCmsBookingDto {
  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  time?: string;

  @IsOptional()
  @IsString()
  duration?: string;

  @IsOptional()
  @IsArray()
  services?: BookingServiceItemInput[];

  @IsOptional()
  @IsString()
  total?: string;

  @IsOptional()
  @IsString()
  staff?: string;

  @IsOptional()
  @IsIn(['pending', 'confirmed', 'completed', 'cancelled'])
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class SaveAvailabilityDto {
  @IsArray()
  availability!: AvailabilityDayInput[];
}
