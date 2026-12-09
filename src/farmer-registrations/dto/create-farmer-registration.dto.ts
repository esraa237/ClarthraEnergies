import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsDefined,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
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
import { EMAIL_PATTERN, LOCALES, PLANT_TYPES, REGISTRATION_STATUSES, VALIDATION } from '../farmer-registration.values';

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
  @IsString()
  @MaxLength(120)
  plantStatus?: string;
}

export class CogenerationDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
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
  @IsString()
  @MaxLength(120)
  currentHeatUtilization?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  consideringAlternativeToCogeneration?: string;
}

export class InjectionDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  biomethaneInjectionCapacityNm3h?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  networkOperator?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  injectionConstraints?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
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

@ValidatorConstraint({ name: 'customRegistrationAnswersShape', async: false })
class CustomRegistrationAnswersConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    const entries = Object.entries(value);
    if (entries.length > 40) return false;

    return entries.every(([key, answer]) => {
      if (!/^question_[a-z0-9_]{1,60}$/.test(key) || !answer || typeof answer !== 'object' || Array.isArray(answer)) return false;
      const item = answer as Record<string, unknown>;
      const answerValue = item.value;
      const validValue = typeof answerValue === 'string'
        ? answerValue.length <= 2000
        : typeof answerValue === 'boolean'
          ? true
          : typeof answerValue === 'number'
            ? Number.isFinite(answerValue)
            : Array.isArray(answerValue)
              && answerValue.length <= 50
              && answerValue.every((entry) => typeof entry === 'string' && entry.length <= 200);

      return typeof item.label === 'string'
        && item.label.length <= 200
        && (item.type === undefined || ['text', 'textarea', 'number', 'select', 'multiselect', 'checkbox'].includes(String(item.type)))
        && (item.displayValue === undefined || (typeof item.displayValue === 'string' && item.displayValue.length <= 2000))
        && validValue;
    });
  }

  defaultMessage() {
    return 'customAnswers must contain at most 40 valid question answers.';
  }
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
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  interests?: string[];

  @IsOptional()
  @Transform(({ value }) => value === '' ? undefined : value)
  @IsString()
  @MaxLength(120)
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

  @IsOptional()
  @IsObject()
  @Validate(CustomRegistrationAnswersConstraint)
  customAnswers?: Record<string, { label: string; type?: string; value: unknown; displayValue?: string }>;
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
  @IsString()
  @MaxLength(120)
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
