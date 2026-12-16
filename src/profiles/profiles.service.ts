import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProfileDto } from './dto/create-profile.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class ProfilesService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.profile.findMany();
  }

  findOne(id: number) {
    return this.prisma.profile.findUnique({
      where: { id },
    });
  }

  store(createProfileDto: CreateProfileDto) {
    const result = this.prisma.profile.create({
      data: createProfileDto,
    });
    return result;
  }

  update(id: number, updatedProfile: UpdateProfileDto) {
    return this.prisma.profile.update({
      where: {
        id,
      },
      data: updatedProfile,
    });
  }

  delete(id: number) {
    return this.prisma.profile.delete({
      where: {
        id,
      },
    });
  }
}
