import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MailModule } from '../mail/mail.module';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { PagesModule } from '../pages/pages.module';
import { FarmerRegistration, FarmerRegistrationSchema } from './farmer-registration.schema';
import { FarmerRegistrationRateLimit, FarmerRegistrationRateLimitSchema } from './farmer-registration-rate-limit.schema';
import { FarmerRegistrationRateLimitGuard } from './farmer-registration-rate-limit.guard';
import { FarmerRegistrationsController } from './farmer-registrations.controller';
import { FarmerRegistrationsService } from './farmer-registrations.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: FarmerRegistration.name, schema: FarmerRegistrationSchema },
      { name: FarmerRegistrationRateLimit.name, schema: FarmerRegistrationRateLimitSchema },
    ]),
    MailModule,
    AuthModule,
    UsersModule,
    PagesModule,
  ],
  controllers: [FarmerRegistrationsController],
  providers: [FarmerRegistrationsService, FarmerRegistrationRateLimitGuard],
})
export class FarmerRegistrationsModule {}
