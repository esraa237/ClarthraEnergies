import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '../common/role.enum';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  CreateFarmerRegistrationDto,
  FarmerRegistrationQueryDto,
  UpdateFarmerRegistrationDto,
} from './dto/create-farmer-registration.dto';
import { FarmerRegistrationRateLimitGuard } from './farmer-registration-rate-limit.guard';
import { FarmerRegistrationsService } from './farmer-registrations.service';

@ApiTags('Farmer Registrations')
@Controller('farmer-registrations')
export class FarmerRegistrationsController {
  constructor(private readonly service: FarmerRegistrationsService) {}

  @Post()
  @UseGuards(FarmerRegistrationRateLimitGuard)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a non-binding farmer registration' })
  create(@Body() body: CreateFarmerRegistrationDto) {
    return this.service.create(body);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List farmer registrations with filters and pagination' })
  findAll(@Query() query: FarmerRegistrationQueryDto) {
    return this.service.findAll(query);
  }

  @Get('export')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiProduces('text/csv')
  @ApiOperation({ summary: 'Export all matching farmer registrations as CSV' })
  async exportCsv(@Query() query: FarmerRegistrationQueryDto, @Res({ passthrough: true }) response: Response) {
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="farmer-registrations.csv"');
    return this.service.exportCsv(query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get one farmer registration' })
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update status and/or internal notes' })
  update(@Param('id') id: string, @Body() body: UpdateFarmerRegistrationDto) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SUPER_ADMIN, Role.ADMIN)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Delete one farmer registration' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
