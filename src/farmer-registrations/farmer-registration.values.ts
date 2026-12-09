// Keep this repo-local contract aligned with the public form's contract copy.
export const PLANT_TYPES = ['cogeneration', 'injection', 'both'];
export const PLANT_STATUSES = ['operational', 'under_construction', 'planned'];
export const REGISTRATION_STATUSES = ['new', 'contacted', 'qualified', 'archived'];
export const COGENERATION_CAPACITIES = ['below_100', '100_to_200', '201_to_300', '301_to_500', 'above_500'];
export const HEAT_UTILIZATION = ['full_or_nearly_full', 'partial', 'little_or_none'];
export const ALTERNATIVE_TO_COGENERATION = ['yes', 'open_to_exploring', 'no'];
export const INJECTION_CAPACITIES = ['below_50', '50_to_100', '101_to_200', '201_to_300', 'above_300'];
export const NETWORK_OPERATORS = ['grdf', 'natran', 'terega', 'other', 'not_yet_defined'];
export const INJECTION_CONSTRAINTS = ['regularly', 'occasionally', 'never', 'not_specified'];
export const BIO_CO2_STATUS = ['yes', 'planned', 'no'];
export const INTERESTS = {
  cogeneration: [
    'alternative_biogas_valorization',
    'conversion_to_biomethane',
    'bio_co2_valorization',
    'shared_biogas_collection',
    'participation_in_regional_project',
  ],
  injection: [
    'biomethane_storage',
    'management_of_injection_constraints',
    'bio_co2_valorization',
    'off_grid_sales',
    'participation_in_regional_project',
  ],
};
export const JOINT_PROJECT_INTERESTS = [
  'yes_interested',
  'yes_depending_on_economics',
  'possibly_medium_term',
  'no',
];
export const LOCALES = ['en', 'fr', 'zh'];
export const VALIDATION = {
  farmName: { minLength: 1, maxLength: 160 },
  postalCode: { minLength: 3, maxLength: 20 },
  municipality: { minLength: 1, maxLength: 100 },
  contactName: { minLength: 2, maxLength: 160 },
  emailMaxLength: 254,
  emailPattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
  phoneMaxLength: 40,
  commentsMaxLength: 2000,
  adminNotesMaxLength: 10000,
  quantityMaxDecimalPlaces: 2,
  contractYear: { min: 1900, max: 2200 },
};

export const EMAIL_PATTERN = new RegExp(VALIDATION.emailPattern);
