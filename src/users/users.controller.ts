import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  type AuthenticatedUser,
  CurrentUser,
  RequirePermission,
} from '../auth/auth.decorators';
import { CmsAuthGuard } from '../auth/cms-auth.guard';
import {
  CreateCmsUserDto,
  UpdateCmsUserDto,
  UpdatePermissionsDto,
} from './dto/cms-user.dto';
import { UserDto } from './dto/user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private userService: UsersService) {}

  @Get()
  findAll() {
    return this.userService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.userService.findOne(id);
  }

  @Post()
  storeUser(@Body() userDto: UserDto) {
    return this.userService.storeUser(userDto);
  }

  @Put(':id')
  updateUser(@Param('id', ParseIntPipe) id: number, @Body() userDto: UserDto) {
    return this.userService.updateUser(id, userDto);
  }

  @Delete(':id')
  deleteUser(@Param('id', ParseIntPipe) id: number) {
    return this.userService.deleteUser(id);
  }
}

@Controller('admin/users')
@UseGuards(CmsAuthGuard)
export class AdminUsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('meta')
  getMeta() {
    return this.usersService.getCmsMeta();
  }

  @Get()
  @RequirePermission('users', 'view')
  findAll(@Query('includeCustomers') includeCustomers?: string) {
    return this.usersService.findCmsUsers(includeCustomers === 'true');
  }

  @Get(':id')
  @RequirePermission('users', 'view')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findCmsUserById(id);
  }

  @Post()
  @RequirePermission('users', 'create')
  create(@Body() input: CreateCmsUserDto) {
    return this.usersService.createCmsUser(input);
  }

  @Patch(':id')
  @RequirePermission('users', 'edit')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() input: UpdateCmsUserDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.updateCmsUser(id, input, actor);
  }

  @Put(':id/permissions')
  @RequirePermission('users', 'edit')
  updatePermissions(
    @Param('id', ParseIntPipe) id: number,
    @Body() input: UpdatePermissionsDto,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.updateCmsUserPermissions(id, input, actor);
  }

  @Delete(':id')
  @RequirePermission('users', 'delete')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.usersService.deleteCmsUser(id, actor);
  }
}
