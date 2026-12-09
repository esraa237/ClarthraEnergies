import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash } from 'crypto';
import { Model } from 'mongoose';
import { FarmerRegistrationRateLimit } from './farmer-registration-rate-limit.schema';

@Injectable()
export class FarmerRegistrationRateLimitGuard implements CanActivate {
  private readonly windowMs = 15 * 60 * 1000;
  private readonly limit = 5;

  constructor(
    @InjectModel(FarmerRegistrationRateLimit.name)
    private readonly rateLimitModel: Model<FarmerRegistrationRateLimit>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ ip?: string; socket?: { remoteAddress?: string } }>();
    const now = Date.now();
    const windowStart = Math.floor(now / this.windowMs) * this.windowMs;
    const identity = request.ip || request.socket?.remoteAddress || 'unknown';
    const clientHash = createHash('sha256').update(identity).digest('hex');
    const key = `${clientHash}:${windowStart}`;
    const update = {
      $inc: { count: 1 },
      $setOnInsert: { key, resetAt: new Date(windowStart + this.windowMs) },
    };

    let entry;
    try {
      entry = await this.rateLimitModel.findOneAndUpdate(
        { key },
        update,
        { upsert: true, new: true, setDefaultsOnInsert: false },
      ).lean().exec();
    } catch (error) {
      // A concurrent first request can win the unique-key upsert. Increment that record instead.
      if (error?.code !== 11000) throw error;
      entry = await this.rateLimitModel.findOneAndUpdate(
        { key },
        { $inc: { count: 1 } },
        { new: true },
      ).lean().exec();
    }

    if (!entry) {
      throw new HttpException('Registration rate limit is temporarily unavailable.', HttpStatus.SERVICE_UNAVAILABLE);
    }

    if (entry.count > this.limit) {
      throw new HttpException('Too many registration attempts. Please try again later.', HttpStatus.TOO_MANY_REQUESTS);
    }

    return true;
  }
}
