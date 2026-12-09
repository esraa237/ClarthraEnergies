import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model, FilterQuery } from 'mongoose';
import { MailService } from '../mail/mail.service';
import { CreateFarmerRegistrationDto, FarmerRegistrationQueryDto, UpdateFarmerRegistrationDto } from './dto/create-farmer-registration.dto';
import { FarmerRegistration } from './farmer-registration.schema';

@Injectable()
export class FarmerRegistrationsService {
  private readonly logger = new Logger(FarmerRegistrationsService.name);

  constructor(
    @InjectModel(FarmerRegistration.name)
    private readonly registrationModel: Model<FarmerRegistration>,
    private readonly mailService: MailService,
  ) {}

  async create(dto: CreateFarmerRegistrationDto) {
    // A filled honeypot is treated like a successful submission but never stored.
    if (dto.website?.trim()) return { message: 'Registration received.' };

    const { website: _website, consent, contact, ...registration } = dto;
    const saved = await this.registrationModel.create({
      ...registration,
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
      'contactName', 'email', 'phone', 'interests', 'jointProjectInterest', 'status', 'adminNotes',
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
