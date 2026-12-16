import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import {
  ChangePasswordDto,
  UpdateProfileDto,
} from './dto/update-profile.dto';
import { verifyGoogleIdToken } from './google-token.util';
import { hashPassword, hashToken, verifyPassword } from './password.util';
import {
  buildEffectivePermissions,
  CMS_ROLES,
  UserRole,
} from './permissions.constants';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  private async issue(userId: number) {
    const accessToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.prisma.session.create({
      data: { userId, tokenHash: hashToken(accessToken), expiresAt },
    });
    return { accessToken, tokenType: 'Bearer', expiresAt };
  }

  private sanitizeUser<
    T extends {
      passwordHash?: string | null;
      role: string;
      permissions?: {
        resource: string;
        canView: boolean;
        canCreate: boolean;
        canEdit: boolean;
        canDelete: boolean;
      }[];
    },
  >(user: T) {
    const { passwordHash, permissions, ...rest } = user;
    return {
      ...rest,
      hasPassword: Boolean(passwordHash),
      permissions: buildEffectivePermissions(rest.role, permissions ?? []),
    };
  }

  private getGoogleClientIds(): string[] {
    return (process.env.GOOGLE_CLIENT_ID ?? '')
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);
  }

  getAuthProviders() {
    const ids = this.getGoogleClientIds();
    return {
      google: {
        enabled: ids.length > 0,
        clientId: ids[0] ?? null,
      },
    };
  }

  async googleLogin(input: GoogleAuthDto) {
    const clientIds = this.getGoogleClientIds();
    if (!clientIds.length) {
      throw new ServiceUnavailableException(
        'Google Sign-In is not configured on the server yet. Set GOOGLE_CLIENT_ID in blossoms-backend/.env.',
      );
    }

    const payload = await verifyGoogleIdToken(input.credential, clientIds);
    const normalizedEmail = payload.email.trim().toLowerCase();
    const displayName =
      payload.name?.trim() ||
      [payload.given_name, payload.family_name].filter(Boolean).join(' ').trim() ||
      normalizedEmail.split('@')[0];

    let user = await this.prisma.user.findFirst({
      where: {
        OR: [{ googleId: payload.sub }, { email: normalizedEmail }],
      },
      include: { address: true, permissions: true },
    });

    if (user) {
      if (!user.status) {
        throw new ForbiddenException('This account has been deactivated');
      }
      if (!user.googleId || (!user.avatar && payload.picture)) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: {
            googleId: user.googleId ?? payload.sub,
            avatar: user.avatar ?? payload.picture ?? null,
          },
          include: { address: true, permissions: true },
        });
      }
    } else {
      user = await this.prisma.user.create({
        data: {
          name: displayName,
          email: normalizedEmail,
          googleId: payload.sub,
          avatar: payload.picture ?? null,
          role: 'customer',
          status: true,
        },
        include: { address: true, permissions: true },
      });
    }

    const session = await this.issue(user.id);
    return { ...session, user: this.sanitizeUser(user) };
  }

  private resolveIdentifier(input: LoginDto): string {
    const raw = (input.identifier ?? input.username ?? input.email ?? '').trim();
    if (!raw) {
      throw new BadRequestException('Username or email is required');
    }
    return raw.toLowerCase();
  }

  private async findByIdentifier(identifier: string) {
    return this.prisma.user.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier }],
      },
      include: { address: true, permissions: true },
    });
  }

  async register(input: RegisterDto) {
    if (
      [input.line1, input.town, input.postcode].some(Boolean) &&
      !(input.line1 && input.town && input.postcode)
    ) {
      throw new BadRequestException(
        'Address line 1, town, and postcode are required when adding an address',
      );
    }
    const email = input.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('Email is already registered');
    }
    const user = await this.prisma.user.create({
      data: {
        name: `${input.firstName.trim()} ${input.lastName.trim()}`,
        email,
        phone: input.phone.trim(),
        role: 'customer',
        passwordHash: await hashPassword(input.password),
        marketingOptIn: input.marketingOptIn ?? false,
        ...(input.line1 && input.town && input.postcode
          ? {
              address: {
                create: {
                  line1: input.line1,
                  line2: input.line2 || null,
                  town: input.town,
                  county: input.county || null,
                  postcode: input.postcode.toUpperCase(),
                  country: input.country || 'United Kingdom',
                },
              },
            }
          : {}),
      },
      include: { address: true, permissions: true },
    });
    const session = await this.issue(user.id);
    return { ...session, user: this.sanitizeUser(user) };
  }

  async login(input: LoginDto) {
    const identifier = this.resolveIdentifier(input);
    const user = await this.findByIdentifier(identifier);
    if (
      !user?.passwordHash ||
      !user.status ||
      !(await verifyPassword(input.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Username/email or password is incorrect');
    }
    const session = await this.issue(user.id);
    return { ...session, user: this.sanitizeUser(user) };
  }

  async adminLogin(input: LoginDto) {
    const identifier = this.resolveIdentifier(input);
    const user = await this.findByIdentifier(identifier);
    if (
      !user?.passwordHash ||
      !(await verifyPassword(input.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('Invalid username or password');
    }
    if (!user.status) {
      throw new ForbiddenException('This account has been deactivated');
    }
    if (!CMS_ROLES.includes(user.role as UserRole)) {
      throw new ForbiddenException('This account does not have CMS access');
    }
    const session = await this.issue(user.id);
    return { ...session, user: this.sanitizeUser(user) };
  }

  private bearer(header?: string) {
    const match = header?.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      throw new UnauthorizedException('A bearer access token is required');
    }
    return match[1];
  }

  async me(header?: string) {
    const token = this.bearer(header);
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: { include: { address: true, permissions: true } } },
    });
    if (!session || session.expiresAt <= new Date() || !session.user.status) {
      throw new UnauthorizedException('Session is invalid or expired');
    }
    return this.sanitizeUser(session.user);
  }

  async adminMe(header?: string) {
    const user = await this.me(header);
    if (!CMS_ROLES.includes(user.role as UserRole)) {
      throw new ForbiddenException('CMS access is restricted to staff accounts');
    }
    return user;
  }

  async logout(header?: string) {
    const token = this.bearer(header);
    await this.prisma.session.deleteMany({
      where: { tokenHash: hashToken(token) },
    });
    return { success: true };
  }

  async updateProfile(header: string | undefined, input: UpdateProfileDto) {
    const current = await this.me(header);

    const hasAnyAddress = [
      input.line1,
      input.line2,
      input.town,
      input.county,
      input.postcode,
    ].some((v) => Boolean(v?.trim()));

    if (
      hasAnyAddress &&
      !(input.line1?.trim() && input.town?.trim() && input.postcode?.trim())
    ) {
      throw new BadRequestException(
        'Address line 1, town, and postcode are required when saving an address',
      );
    }

    const updated = await this.prisma.user.update({
      where: { id: current.id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.phone !== undefined ? { phone: input.phone.trim() || null } : {}),
        ...(input.dob !== undefined ? { dob: input.dob.trim() || null } : {}),
        ...(input.marketingOptIn !== undefined
          ? { marketingOptIn: input.marketingOptIn }
          : {}),
        ...(hasAnyAddress
          ? {
              address: {
                upsert: {
                  create: {
                    line1: input.line1!.trim(),
                    line2: input.line2?.trim() || null,
                    town: input.town!.trim(),
                    county: input.county?.trim() || null,
                    postcode: input.postcode!.trim().toUpperCase(),
                    country: input.country?.trim() || 'United Kingdom',
                  },
                  update: {
                    line1: input.line1!.trim(),
                    line2: input.line2?.trim() || null,
                    town: input.town!.trim(),
                    county: input.county?.trim() || null,
                    postcode: input.postcode!.trim().toUpperCase(),
                    country: input.country?.trim() || 'United Kingdom',
                  },
                },
              },
            }
          : {}),
      },
      include: { address: true, permissions: true },
    });

    return this.sanitizeUser(updated);
  }

  async changePassword(header: string | undefined, input: ChangePasswordDto) {
    const current = await this.me(header);
    const user = await this.prisma.user.findUnique({
      where: { id: current.id },
    });
    if (!user) {
      throw new UnauthorizedException('User account not found');
    }

    if (user.passwordHash) {
      if (
        !input.currentPassword ||
        !(await verifyPassword(input.currentPassword, user.passwordHash))
      ) {
        throw new UnauthorizedException('Current password is incorrect');
      }
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(input.newPassword) },
    });

    return { success: true };
  }
}
