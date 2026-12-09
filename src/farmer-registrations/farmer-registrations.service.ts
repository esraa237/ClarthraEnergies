import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, FilterQuery } from 'mongoose';
import { MailService } from '../mail/mail.service';
import { CreateFarmerRegistrationDto, FarmerRegistrationQueryDto, UpdateFarmerRegistrationDto } from './dto/create-farmer-registration.dto';
import { FarmerRegistration } from './farmer-registration.schema';
import { PagesService } from '../pages/pages.service';
import {
  ALTERNATIVE_TO_COGENERATION,
  BIO_CO2_STATUS,
  COGENERATION_CAPACITIES,
  HEAT_UTILIZATION,
  INJECTION_CAPACITIES,
  INJECTION_CONSTRAINTS,
  INTERESTS,
  JOINT_PROJECT_INTERESTS,
  NETWORK_OPERATORS,
  PLANT_STATUSES,
  PLANT_TYPES,
} from './farmer-registration.values';

@Injectable()
export class FarmerRegistrationsService {
  private readonly logger = new Logger(FarmerRegistrationsService.name);

  constructor(
    @InjectModel(FarmerRegistration.name)
    private readonly registrationModel: Model<FarmerRegistration>,
    private readonly mailService: MailService,
    private readonly pagesService: PagesService,
  ) {}

  async create(dto: CreateFarmerRegistrationDto) {
    // A filled honeypot is treated like a successful submission but never stored.
    if (dto.website?.trim()) return { message: 'Registration received.' };

    const formConfig = await this.getRegistrationFormConfig();
    const answerLabels = this.validateCoreChoices(dto, formConfig);
    const customAnswers = this.validateAndNormalizeCustomAnswers(dto, formConfig.questions || []);

    const { website: _website, consent, contact, customAnswers: _submittedCustomAnswers, ...registration } = dto;
    const saved = await this.registrationModel.create({
      ...registration,
      customAnswers,
      answerLabels,
      contact: { ...contact, email: contact.email.trim().toLowerCase() },
      consent: { accepted: true, acceptedAt: new Date() },
      status: 'new',
      adminNotes: '',
    });

    try {
      await this.sendAcknowledgement(saved);
    } catch (error) {
      this.logger.warn(`Acknowledgement email failed for registration ${saved.id}: ${error instanceof Error ? error.message : 'Unknown mail error'}`);
    }

    return { message: 'Registration received.' };
  }

  private async getRegistrationFormConfig() {
    try {
      const page = await this.pagesService.getPage('agriculteurs');
      return page?.pageObj?.registration_form || {};
    } catch {
      // Older installations may not have a saved agricultural page yet.
      return {};
    }
  }

  private getChoiceOptions(formConfig: any, path: string, fallback: string[]) {
    const configured = path.split('.').reduce((current, key) => current?.[key], formConfig?.choices);
    const source = Array.isArray(configured) ? configured : fallback.map((value) => ({ value }));
    return source
      .map((choice: any) => typeof choice === 'string' ? { value: choice } : choice)
      .filter((choice: any) => choice && typeof choice.value === 'string' && choice.value.length > 0);
  }

  private validateCoreChoices(dto: CreateFarmerRegistrationDto, formConfig: any) {
    const choices = {
      plantTypes: this.getChoiceOptions(formConfig, 'plantTypes', PLANT_TYPES),
      plantStatuses: this.getChoiceOptions(formConfig, 'plantStatuses', PLANT_STATUSES),
      cogenerationCapacities: this.getChoiceOptions(formConfig, 'cogenerationCapacities', COGENERATION_CAPACITIES),
      heatUtilization: this.getChoiceOptions(formConfig, 'heatUtilization', HEAT_UTILIZATION),
      alternativeToCogeneration: this.getChoiceOptions(formConfig, 'alternativeToCogeneration', ALTERNATIVE_TO_COGENERATION),
      injectionCapacities: this.getChoiceOptions(formConfig, 'injectionCapacities', INJECTION_CAPACITIES),
      networkOperators: this.getChoiceOptions(formConfig, 'networkOperators', NETWORK_OPERATORS),
      injectionConstraints: this.getChoiceOptions(formConfig, 'injectionConstraints', INJECTION_CONSTRAINTS),
      bioCo2Status: this.getChoiceOptions(formConfig, 'bioCo2Status', BIO_CO2_STATUS),
      jointProjectInterests: this.getChoiceOptions(formConfig, 'jointProjectInterests', JOINT_PROJECT_INTERESTS),
      interests: {
        cogeneration: this.getChoiceOptions(formConfig, 'interests.cogeneration', INTERESTS.cogeneration),
        injection: this.getChoiceOptions(formConfig, 'interests.injection', INTERESTS.injection),
      },
    };
    const answerLabels: Record<string, any> = {};
    const configuredQuestionLabels = formConfig.questionLabels || {};
    answerLabels.questionLabels = Object.fromEntries(
      Object.entries(configuredQuestionLabels)
        .map(([key, value]) => [key, this.localizedQuestionText(value, dto.locale)])
        .filter(([, value]) => Boolean(value)),
    );
    const assertChoice = (value: string | undefined, options: any[], field: string) => {
      if (value !== undefined && value !== '' && !options.some((option) => option.value === value)) {
        throw new BadRequestException(`Invalid choice for ${field}.`);
      }
      if (value) {
        const option = options.find((item) => item.value === value);
        return this.localizedQuestionText(option?.label, dto.locale) || value;
      }
      return undefined;
    };

    answerLabels.plantType = assertChoice(dto.farm.plantType, choices.plantTypes, 'farm.plantType');
    answerLabels.plantStatus = assertChoice(dto.farm.plantStatus, choices.plantStatuses, 'farm.plantStatus');
    if (dto.cogeneration) {
      answerLabels.cogeneration = {
        installedElectricalCapacityKwe: assertChoice(dto.cogeneration.installedElectricalCapacityKwe, choices.cogenerationCapacities, 'cogeneration.installedElectricalCapacityKwe'),
        currentHeatUtilization: assertChoice(dto.cogeneration.currentHeatUtilization, choices.heatUtilization, 'cogeneration.currentHeatUtilization'),
        consideringAlternativeToCogeneration: assertChoice(dto.cogeneration.consideringAlternativeToCogeneration, choices.alternativeToCogeneration, 'cogeneration.consideringAlternativeToCogeneration'),
      };
    }
    if (dto.injection) {
      answerLabels.injection = {
        biomethaneInjectionCapacityNm3h: assertChoice(dto.injection.biomethaneInjectionCapacityNm3h, choices.injectionCapacities, 'injection.biomethaneInjectionCapacityNm3h'),
        networkOperator: assertChoice(dto.injection.networkOperator, choices.networkOperators, 'injection.networkOperator'),
        injectionConstraints: assertChoice(dto.injection.injectionConstraints, choices.injectionConstraints, 'injection.injectionConstraints'),
        bioCo2Valorization: assertChoice(dto.injection.bioCo2Valorization, choices.bioCo2Status, 'injection.bioCo2Valorization'),
      };
    }

    const allowedInterests = dto.farm.plantType === 'both'
      ? [...new Set([...choices.interests.cogeneration, ...choices.interests.injection].map((option) => option.value))]
      : choices.interests[dto.farm.plantType].map((option) => option.value);
    if ((dto.interests || []).some((interest) => !allowedInterests.includes(interest))) {
      throw new BadRequestException('Interests must match the selected plant type and its configured choices.');
    }
    answerLabels.interests = (dto.interests || []).map((interest) => {
      const options = dto.farm.plantType === 'injection'
        ? choices.interests.injection
        : dto.farm.plantType === 'cogeneration'
          ? choices.interests.cogeneration
          : [...choices.interests.cogeneration, ...choices.interests.injection];
      const option = options.find((item) => item.value === interest);
      return this.localizedQuestionText(option?.label, dto.locale) || interest;
    });
    answerLabels.jointProjectInterest = assertChoice(dto.jointProjectInterest, choices.jointProjectInterests, 'jointProjectInterest');
    return answerLabels;
  }

  private validateAndNormalizeCustomAnswers(dto: CreateFarmerRegistrationDto, questions: any[]) {

    const selectedPlantType = dto.farm.plantType;
    const visibleQuestions = questions.filter((question) => {
      if (!question?.key || question.enabled === false) return false;
      const plantTypes = Array.isArray(question.plantTypes) ? question.plantTypes : [];
      if (!plantTypes.length) return true;
      if (selectedPlantType === 'both') return plantTypes.includes('both') || plantTypes.some((type) => type === 'cogeneration' || type === 'injection');
      return plantTypes.includes(selectedPlantType);
    });
    const submitted = dto.customAnswers || {};
    const visibleByKey = new Map(visibleQuestions.map((question) => [question.key, question]));

    for (const key of Object.keys(submitted)) {
      if (!visibleByKey.has(key)) throw new BadRequestException(`Custom question ${key} is not available for this registration.`);
    }

    const normalized: Record<string, { label: string; type?: string; value: unknown; displayValue?: string }> = {};
    for (const question of visibleQuestions) {
      const answer = submitted[question.key];
      const hasAnswer = answer !== undefined && answer !== null
        && (question.type === 'checkbox' || (typeof answer.value === 'string' ? answer.value.trim() !== '' : Array.isArray(answer.value) ? answer.value.length > 0 : answer.value !== ''));
      if (question.required && !hasAnswer) {
        throw new BadRequestException(`${this.localizedQuestionText(question.label, dto.locale) || question.key} is required.`);
      }
      if (!hasAnswer) continue;

      const value = answer.value;
      const allowedOptions = Array.isArray(question.options) ? question.options : [];
      let displayValue: string;

      if (question.type === 'text' || question.type === 'textarea') {
        if (typeof value !== 'string' || value.length > 2000) throw new BadRequestException(`Invalid answer for ${question.key}.`);
        displayValue = value;
      } else if (question.type === 'number') {
        if (typeof value !== 'number' || !Number.isFinite(value)) throw new BadRequestException(`Invalid answer for ${question.key}.`);
        displayValue = String(value);
      } else if (question.type === 'checkbox') {
        if (typeof value !== 'boolean') throw new BadRequestException(`Invalid answer for ${question.key}.`);
        displayValue = value ? (dto.locale === 'fr' ? 'Oui' : 'Yes') : (dto.locale === 'fr' ? 'Non' : 'No');
      } else if (question.type === 'select') {
        if (typeof value !== 'string') throw new BadRequestException(`Invalid answer for ${question.key}.`);
        const option = allowedOptions.find((item) => item?.value === value);
        if (!option) throw new BadRequestException(`Invalid option for ${question.key}.`);
        displayValue = this.localizedQuestionText(option.label, dto.locale) || value;
      } else if (question.type === 'multiselect') {
        if (!Array.isArray(value) || value.length > 50) throw new BadRequestException(`Invalid answer for ${question.key}.`);
        const selectedOptions = value.map((item) => allowedOptions.find((option) => option?.value === item));
        if (selectedOptions.some((option) => !option)) throw new BadRequestException(`Invalid option for ${question.key}.`);
        displayValue = selectedOptions.map((option, index) => this.localizedQuestionText(option.label, dto.locale) || value[index]).join(', ');
      } else {
        throw new BadRequestException(`Unsupported answer type for ${question.key}.`);
      }

      normalized[question.key] = {
        label: (this.localizedQuestionText(question.label, dto.locale) || question.key).slice(0, 200),
        type: question.type,
        value,
        displayValue: displayValue.slice(0, 2000),
      };
    }

    return normalized;
  }

  private localizedQuestionText(value: unknown, locale: string) {
    if (typeof value === 'string') return value;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
    const localized = value as Record<string, unknown>;
    const text = localized[locale] || localized.en || Object.values(localized).find(Boolean);
    return typeof text === 'string' ? text : '';
  }

  async findAll(query: FarmerRegistrationQueryDto, includePagination = true) {
    const filter = this.buildFilter(query);
    const page = query.page || 1;
    const limit = query.limit || 20;
    const [data, totalItems] = await Promise.all([
      this.registrationModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(includePagination ? (page - 1) * limit : 0)
        .limit(includePagination ? limit : 0)
        .lean()
        .exec(),
      this.registrationModel.countDocuments(filter),
    ]);

    return {
      data,
      totalItems,
      currentPage: includePagination ? page : 1,
      limit: includePagination ? limit : totalItems,
      totalPages: includePagination ? Math.ceil(totalItems / limit) : 1,
    };
  }

  async findOne(id: string) {
    const registration = await this.registrationModel.findById(this.assertObjectId(id)).lean().exec();
    if (!registration) throw new NotFoundException('Farmer registration not found.');
    return registration;
  }

  async update(id: string, dto: UpdateFarmerRegistrationDto) {
    if (!dto.status && dto.adminNotes === undefined) {
      throw new BadRequestException('Provide a status or adminNotes value.');
    }

    const registration = await this.registrationModel.findByIdAndUpdate(
      this.assertObjectId(id),
      { $set: dto },
      { new: true, runValidators: true },
    ).lean().exec();

    if (!registration) throw new NotFoundException('Farmer registration not found.');
    return registration;
  }

  async remove(id: string) {
    const deleted = await this.registrationModel.findByIdAndDelete(this.assertObjectId(id)).lean().exec();
    if (!deleted) throw new NotFoundException('Farmer registration not found.');
    return { message: 'Farmer registration deleted.' };
  }

  async exportCsv(query: FarmerRegistrationQueryDto) {
    const { data } = await this.findAll(query, false);
    const headers = [
      'createdAt', 'farmName', 'municipality', 'postalCode', 'plantType', 'plantStatus',
      'contactName', 'email', 'phone', 'interests', 'jointProjectInterest', 'answerLabels', 'customAnswers', 'status', 'adminNotes',
    ];
    const rows = data.map((entry) => [
      entry.createdAt,
      entry.farm?.farmName,
      entry.farm?.municipality,
      entry.farm?.postalCode,
      entry.farm?.plantType,
      entry.farm?.plantStatus,
      entry.contact?.fullName,
      entry.contact?.email,
      entry.contact?.phone,
      entry.interests?.join('|'),
      entry.jointProjectInterest,
      JSON.stringify(entry.answerLabels || {}),
      JSON.stringify(entry.customAnswers || {}),
      entry.status,
      entry.adminNotes,
    ]);

    const csv = [headers, ...rows].map((row) => row.map(this.csvCell).join(',')).join('\r\n');
    return `\uFEFF${csv}`;
  }

  private buildFilter(query: FarmerRegistrationQueryDto): FilterQuery<FarmerRegistration> {
    const filter: any = {};
    if (query.plantType) filter['farm.plantType'] = query.plantType;
    if (query.plantStatus) filter['farm.plantStatus'] = query.plantStatus;
    if (query.status) filter.status = query.status;
    if (query.postalCodePrefix) {
      filter['farm.postalCode'] = { $regex: `^${this.escapeRegex(query.postalCodePrefix)}`, $options: 'i' };
    }
    if (query.search?.trim()) {
      const pattern = { $regex: this.escapeRegex(query.search.trim()), $options: 'i' };
      filter.$or = [
        { 'farm.farmName': pattern },
        { 'farm.municipality': pattern },
        { 'farm.postalCode': pattern },
        { 'contact.fullName': pattern },
        { 'contact.email': pattern },
      ];
    }
    if (query.dateFrom || query.dateTo) {
      const from = query.dateFrom ? new Date(query.dateFrom) : undefined;
      const through = query.dateTo ? new Date(query.dateTo) : undefined;
      if (from && through && from > through) throw new BadRequestException('dateFrom must be before or equal to dateTo.');
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = from;
      if (through) {
        const endOfDay = new Date(through);
        endOfDay.setUTCHours(23, 59, 59, 999);
        filter.createdAt.$lte = endOfDay;
      }
    }
    return filter;
  }

  private assertObjectId(id: string) {
    if (!isValidObjectId(id)) throw new BadRequestException('Invalid farmer registration ID.');
    return id;
  }

  private escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private csvCell(value: unknown) {
    if (value === undefined || value === null) return '""';
    let text = value instanceof Date ? value.toISOString() : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  private async sendAcknowledgement(registration: FarmerRegistration) {
    const name = registration.contact.fullName;
    const safeName = this.escapeHtml(name);
    const french = registration.locale === 'fr';
    const subject = french
      ? 'Nous avons bien reçu votre préinscription agricole'
      : 'We received your farmer pre-registration';
    const text = french
      ? `Bonjour ${name},\n\nNous avons bien reçu votre manifestation d’intérêt. Notre équipe vous recontactera si votre projet correspond à une opportunité régionale. Cette préinscription est gratuite et sans engagement.`
      : `Hello ${name},\n\nWe have received your expression of interest. Our team will contact you if your project matches a regional opportunity. This pre-registration is free and non-binding.`;
    const html = french
      ? `<p>Bonjour ${safeName},</p><p>Nous avons bien reçu votre manifestation d’intérêt. Notre équipe vous recontactera si votre projet correspond à une opportunité régionale.</p><p>Cette préinscription est gratuite et sans engagement.</p>`
      : `<p>Hello ${safeName},</p><p>We have received your expression of interest. Our team will contact you if your project matches a regional opportunity.</p><p>This pre-registration is free and non-binding.</p>`;

    await this.mailService.sendEmail({ to: registration.contact.email, subject, text, html });
  }

  private escapeHtml(value: string) {
    const replacements: Record<string, string> = {
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    };
    return value.replace(/[&<>"']/g, (character) => replacements[character] ?? character);
  }
}
