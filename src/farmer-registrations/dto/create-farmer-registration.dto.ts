import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsDefined,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Matches,
  Min,
  MinLength,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import {
  ALTERNATIVE_TO_COGENERATION,
  BIO_CO2_STATUS,
  EMAIL_PATTERN,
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
  VALIDATION,
} from '../farmer-registration.values';

const INTEREST_OPTIONS = [...new Set(Object.values(INTERESTS).flat())];

@ValidatorConstraint({ name: 'plantSectionMatchesType', async: false })
class PlantSectionMatchesTypeConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments) {
    const [section] = args.constraints as ['cogeneration' | 'injection'];
    const registration = args.object as CreateFarmerRegistrationDto;
    const plantType = registration.farm?.plantType;
    const isSelected = section === 'cogeneration'
      ? plantType === 'cogeneration' || plantType === 'both'
      : plantType === 'injection' || plantType === 'both';
    return isSelected ? value !== undefined && value !== null : value === undefined;
  }

  defaultMessage(args: ValidationArguments) {
    const [section] = args.constraints as [string];
    return `${section} must be present only when selected by farm.plantType`;
  }
}

@ValidatorConstraint({ name: 'interestMatchesPlantType', async: false })
class InterestMatchesPlantTypeConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments) {
    if (!Array.isArray(value)) return false;
    const registration = args.object as CreateFarmerRegistrationDto;
    const type = registration.farm?.plantType;
    const allowed = type === 'both'
      ? [...new Set([...INTERESTS.cogeneration, ...INTERESTS.injection])]
      : INTERESTS[type] || [];
    return value.every((interest) => allowed.includes(interest));
  }

  defaultMessage() {
    return 'interests must match the selected plant type';
  }
}

export class FarmerFarmDto {
  @IsString()
  @MinLength(VALIDATION.farmName.minLength)
  @MaxLength(VALIDATION.farmName.maxLength)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  farmName: string;

  @IsString()
  @MinLength(VALIDATION.postalCode.minLength)
  @MaxLength(VALIDATION.postalCode.maxLength)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  postalCode: string;

  @IsString()
  @MinLength(VALIDATION.municipality.minLength)
  @MaxLength(VALIDATION.municipality.maxLength)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  municipality: string;

  @IsIn(PLANT_TYPES)
  plantType: string;

  @IsOptional()
  @Transform(({ value }) => value === '' ? undefined : value)
  @IsIn(PLANT_STATUSES)
  plantStatus?: string;
}

export class CogenerationDto {
  @IsOptional()
  @IsIn(COGENERATION_CAPACITIES)
  installedElectricalCapacityKwe?: string;

  @IsOptional()
  @Transform(({ value }) => value === undefined || value === '' || value === null ? undefined : Number(value))
  @IsNumber({ maxDecimalPlaces: VALIDATION.quantityMaxDecimalPlaces })
  @Min(0)
  averageBiogasProductionNm3h?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.contractYear.min)
  @Max(VALIDATION.contractYear.max)
  electricityContractExpiryYear?: number;

  @IsOptional()
  @IsIn(HEAT_UTILIZATION)
  currentHeatUtilization?: string;

  @IsOptional()
  @IsIn(ALTERNATIVE_TO_COGENERATION)
  consideringAlternativeToCogeneration?: string;
}

export class InjectionDto {
  @IsOptional()
  @IsIn(INJECTION_CAPACITIES)
  biomethaneInjectionCapacityNm3h?: string;

  @IsOptional()
  @IsIn(NETWORK_OPERATORS)
  networkOperator?: string;

  @IsOptional()
  @IsIn(INJECTION_CONSTRAINTS)
  injectionConstraints?: string;

  @IsOptional()
  @IsIn(BIO_CO2_STATUS)
  bioCo2Valorization?: string;

  @IsOptional()
  @Transform(({ value }) => value === undefined || value === '' || value === null ? undefined : Number(value))
  @IsNumber({ maxDecimalPlaces: VALIDATION.quantityMaxDecimalPlaces })
  @Min(0)
  bioCo2ProductionTonnesPerYear?: number;
}

export class FarmerContactDto {
  @IsString()
  @MinLength(VALIDATION.contactName.minLength)
  @MaxLength(VALIDATION.contactName.maxLength)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  fullName: string;

  @Matches(EMAIL_PATTERN)
  @MaxLength(VALIDATION.emailMaxLength)
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION.phoneMaxLength)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION.commentsMaxLength)
  comments?: string;
}

export class FarmerConsentDto {
  @Equals(true)
  accepted: boolean;
}

export class CreateFarmerRegistrationDto {
  @IsDefined()
  @ValidateNested()
  @Type(() => FarmerFarmDto)
  farm: FarmerFarmDto;

  @Validate(PlantSectionMatchesTypeConstraint, ['cogeneration'])
  @ValidateNested()
  @Type(() => CogenerationDto)
  cogeneration?: CogenerationDto;

  @Validate(PlantSectionMatchesTypeConstraint, ['injection'])
  @ValidateNested()
  @Type(() => InjectionDto)
  injection?: InjectionDto;

  @IsOptional()
  @IsArray()
  @IsIn(INTEREST_OPTIONS, { each: true })
  @Validate(InterestMatchesPlantTypeConstraint)
  interests?: string[];

  @IsOptional()
  @Transform(({ value }) => value === '' ? undefined : value)
  @IsIn(JOINT_PROJECT_INTERESTS)
  jointProjectInterest?: string;

  @ValidateNested()
  @Type(() => FarmerContactDto)
  @IsDefined()
  contact: FarmerContactDto;

  @ValidateNested()
  @Type(() => FarmerConsentDto)
  @IsDefined()
  consent: FarmerConsentDto;

  @IsIn(LOCALES)
  locale: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  website?: string;
}

export class UpdateFarmerRegistrationDto {
  @IsOptional()
  @IsIn(REGISTRATION_STATUSES)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(VALIDATION.adminNotesMaxLength)
  adminNotes?: string;
}

export class FarmerRegistrationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(PLANT_TYPES)
  plantType?: string;

  @IsOptional()
  @IsIn(PLANT_STATUSES)
  plantStatus?: string;

  @IsOptional()
  @IsString()
  @Length(1, 20)
  postalCodePrefix?: string;

  @IsOptional()
  @IsIn(REGISTRATION_STATUSES)
  status?: string;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;
}
