import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { LOCALES, PLANT_TYPES, REGISTRATION_STATUSES } from './farmer-registration.values';

@Schema({ _id: false })
export class FarmDetails {
  @Prop({ required: true, trim: true })
  farmName: string;

  @Prop({ required: true, trim: true })
  postalCode: string;

  @Prop({ required: true, trim: true })
  municipality: string;

  @Prop({ required: true, enum: PLANT_TYPES })
  plantType: string;

  @Prop({ trim: true })
  plantStatus?: string;
}

export const FarmDetailsSchema = SchemaFactory.createForClass(FarmDetails);

@Schema({ _id: false })
export class CogenerationDetails {
  @Prop({ trim: true })
  installedElectricalCapacityKwe?: string;

  @Prop({ min: 0 })
  averageBiogasProductionNm3h?: number;

  @Prop({ min: 1900, max: 2200 })
  electricityContractExpiryYear?: number;

  @Prop({ trim: true })
  currentHeatUtilization?: string;

  @Prop({ trim: true })
  consideringAlternativeToCogeneration?: string;
}

export const CogenerationDetailsSchema = SchemaFactory.createForClass(CogenerationDetails);

@Schema({ _id: false })
export class InjectionDetails {
  @Prop({ trim: true })
  biomethaneInjectionCapacityNm3h?: string;

  @Prop({ trim: true })
  networkOperator?: string;

  @Prop({ trim: true })
  injectionConstraints?: string;

  @Prop({ trim: true })
  bioCo2Valorization?: string;

  @Prop({ min: 0 })
  bioCo2ProductionTonnesPerYear?: number;
}

export const InjectionDetailsSchema = SchemaFactory.createForClass(InjectionDetails);

@Schema({ _id: false })
export class ContactDetails {
  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ trim: true })
  comments?: string;
}

export const ContactDetailsSchema = SchemaFactory.createForClass(ContactDetails);

@Schema({ _id: false })
export class ConsentDetails {
  @Prop({ required: true, default: true })
  accepted: boolean;

  @Prop({ required: true })
  acceptedAt: Date;
}

export const ConsentDetailsSchema = SchemaFactory.createForClass(ConsentDetails);

@Schema({ timestamps: true, collection: 'farmerregistrations' })
export class FarmerRegistration extends Document {
  @Prop({ type: FarmDetailsSchema, required: true })
  farm: FarmDetails;

  @Prop({ type: CogenerationDetailsSchema })
  cogeneration?: CogenerationDetails;

  @Prop({ type: InjectionDetailsSchema })
  injection?: InjectionDetails;

  @Prop({ type: [String], default: [] })
  interests: string[];

  @Prop({ trim: true })
  jointProjectInterest?: string;

  @Prop({ type: ContactDetailsSchema, required: true })
  contact: ContactDetails;

  @Prop({ type: ConsentDetailsSchema, required: true })
  consent: ConsentDetails;

  @Prop({ type: Object, default: {} })
  customAnswers: Record<string, { label: string; type?: string; value: unknown; displayValue?: string }>;

  @Prop({ type: Object, default: {} })
  answerLabels: Record<string, unknown>;

  @Prop({ required: true, enum: LOCALES, default: 'en' })
  locale: string;

  @Prop({ required: true, enum: REGISTRATION_STATUSES, default: 'new', index: true })
  status: string;

  @Prop({ default: '', trim: true })
  adminNotes: string;

  createdAt: Date;
  updatedAt: Date;
}

export const FarmerRegistrationSchema = SchemaFactory.createForClass(FarmerRegistration);
FarmerRegistrationSchema.index({ createdAt: -1 });
FarmerRegistrationSchema.index({ 'farm.plantType': 1 });
FarmerRegistrationSchema.index({ 'farm.postalCode': 1 });
