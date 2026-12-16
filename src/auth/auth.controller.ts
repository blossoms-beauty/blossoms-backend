import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Patch,
  Post,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import {
  ChangePasswordDto,
  UpdateProfileDto,
} from './dto/update-profile.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('providers')
  providers() {
    return this.auth.getAuthProviders();
  }

  @Post('register')
  register(@Body() input: RegisterDto) {
    return this.auth.register(input);
  }

  @Post('login')
  login(@Body() input: LoginDto) {
    return this.auth.login(input);
  }

  @Post('google')
  googleLogin(@Body() input: GoogleAuthDto) {
    return this.auth.googleLogin(input);
  }

  @Get('me')
  me(@Headers('authorization') header?: string) {
    return this.auth.me(header);
  }

  @Patch('me')
  updateProfile(
    @Headers('authorization') header: string | undefined,
    @Body() input: UpdateProfileDto,
  ) {
    return this.auth.updateProfile(header, input);
  }

  @Post('change-password')
  changePassword(
    @Headers('authorization') header: string | undefined,
    @Body() input: ChangePasswordDto,
  ) {
    return this.auth.changePassword(header, input);
  }

  @Delete('session')
  logout(@Headers('authorization') header?: string) {
    return this.auth.logout(header);
  }
}

@Controller('admin')
export class AdminAuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  login(@Body() input: LoginDto) {
    return this.auth.adminLogin(input);
  }

  @Get('me')
  me(@Headers('authorization') header?: string) {
    return this.auth.adminMe(header);
  }

  @Post('logout')
  logout(@Headers('authorization') header?: string) {
    return this.auth.logout(header);
  }
}
