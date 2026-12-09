import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'farmerRegistrationRateLimits' })
export class FarmerRegistrationRateLimit extends Document {
  @Prop({ required: true, unique: true })
  key: string;

  @Prop({ required: true })
  resetAt: Date;

  @Prop({ required: true, default: 0 })
  count: number;
}

export const FarmerRegistrationRateLimitSchema = SchemaFactory.createForClass(FarmerRegistrationRateLimit);
FarmerRegistrationRateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });
