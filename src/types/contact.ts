export const ENQUIRY_TYPES = [
  'Job Opportunity',
  'Internship Opportunity',
  'Freelance Project',
  'Website Development',
  'App Development',
  'Technical Collaboration',
  'General Enquiry',
  'Other',
] as const;

export type EnquiryType = (typeof ENQUIRY_TYPES)[number];

export interface ContactFormValues {
  name: string;
  email: string;
  subject: EnquiryType | '';
  company: string;
  phone: string;
  message: string;
  honeypot: string;
}

export type ContactFieldName = keyof Omit<ContactFormValues, 'honeypot'>;

export type ContactFormErrors = Partial<Record<ContactFieldName, string>>;

export interface ContactWebhookFields {
  name: string;
  email: string;
  subject: EnquiryType;
  message: string;
  company?: string;
  phone?: string;
}

export interface ContactSubmissionResult {
  ok: boolean;
  message: string;
}
