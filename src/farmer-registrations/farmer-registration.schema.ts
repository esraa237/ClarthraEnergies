import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import {
  ALTERNATIVE_TO_COGENERATION,
  BIO_CO2_STATUS,
  COGENERATION_CAPACITIES,
  HEAT_UTILIZATION,
  INJECTION_CAPACITIES,
  INJECTION_CONSTRAINTS,
  INTERESTS,
  JOINT_PROJECT_INTERESTS,
  LOCALES,
  NETWORK_OPERATORS,
  PLANT_STATUSES,
  PLANT_TYPES,
  REGISTRATION_STATUSES,
} from './farmer-registration.values';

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

  @Prop({ enum: PLANT_STATUSES })
  plantStatus?: string;
}

export const FarmDetailsSchema = SchemaFactory.createForClass(FarmDetails);

@Schema({ _id: false })
export class CogenerationDetails {
  @Prop({ enum: COGENERATION_CAPACITIES })
  installedElectricalCapacityKwe?: string;

  @Prop({ min: 0 })
  averageBiogasProductionNm3h?: number;

  @Prop({ min: 1900, max: 2200 })
  electricityContractExpiryYear?: number;

  @Prop({ enum: HEAT_UTILIZATION })
  currentHeatUtilization?: string;

  @Prop({ enum: ALTERNATIVE_TO_COGENERATION })
  consideringAlternativeToCogeneration?: string;
}

export const CogenerationDetailsSchema = SchemaFactory.createForClass(CogenerationDetails);

@Schema({ _id: false })
export class InjectionDetails {
  @Prop({ enum: INJECTION_CAPACITIES })
  biomethaneInjectionCapacityNm3h?: string;

  @Prop({ enum: NETWORK_OPERATORS })
  networkOperator?: string;

  @Prop({ enum: INJECTION_CONSTRAINTS })
  injectionConstraints?: string;

  @Prop({ enum: BIO_CO2_STATUS })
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

  @Prop({ type: [String], default: [], enum: [...new Set([...INTERESTS.cogeneration, ...INTERESTS.injection])] })
  interests: string[];

  @Prop({ enum: JOINT_PROJECT_INTERESTS })
  jointProjectInterest?: string;

  @Prop({ type: ContactDetailsSchema, required: true })
  contact: ContactDetails;

  @Prop({ type: ConsentDetailsSchema, required: true })
  consent: ConsentDetails;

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
