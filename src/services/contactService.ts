import {
  ENQUIRY_TYPES,
  type ContactFieldName,
  type ContactFormErrors,
  type ContactFormValues,
  type ContactSubmissionResult,
  type ContactWebhookFields,
  type EnquiryType,
} from '../types/contact';

export const CONTACT_LIMITS = {
  NAME_MIN_LENGTH: 2,
  NAME_MAX_LENGTH: 120,
  EMAIL_MAX_LENGTH: 254,
  COMPANY_MAX_LENGTH: 120,
  PHONE_MIN_DIGITS: 7,
  PHONE_MAX_DIGITS: 15,
  PHONE_MAX_LENGTH: 25,
  MESSAGE_MIN_LENGTH: 20,
  MESSAGE_MAX_LENGTH: 2000,
} as const;

export const PRODUCTION_N8N_WEBHOOK_URL =
  'https://5678-agreklwb5gtx52vz7wbxqjqd4y.instabox.tech/webhook/portfolio-contact' as const;

export const DEFAULT_SUCCESS_MESSAGE =
  "Your message has been sent successfully. I'll get back to you soon!";

export const DEFAULT_ERROR_MESSAGE =
  'Unable to send your message right now. Please try again later.';

const REQUEST_TIMEOUT_MS = 20000;

const EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const PHONE_CHARS_PATTERN = /^[+]?[\d\s\-().]+$/;

/**
 * Normalizes single-line user input by stripping CR/LF characters and trimming whitespace.
 */
export function sanitizeSingleLine(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Normalizes multiline message text while preserving intentional line breaks.
 */
export function sanitizeMessage(value: string): string {
  return value.replace(/\r\n/g, '\n').trim();
}

export function isValidEmail(rawEmail: string): boolean {
  const email = sanitizeSingleLine(rawEmail);
  if (!email || email.length > CONTACT_LIMITS.EMAIL_MAX_LENGTH) {
    return false;
  }
  if (email.includes('..')) {
    return false;
  }
  return EMAIL_PATTERN.test(email);
}

export function isValidEnquiryType(value: string): value is EnquiryType {
  return (ENQUIRY_TYPES as readonly string[]).includes(value);
}

export function isValidInternationalPhone(rawPhone: string): boolean {
  const phone = sanitizeSingleLine(rawPhone);
  if (!phone) {
    return true;
  }
  if (phone.length > CONTACT_LIMITS.PHONE_MAX_LENGTH || !PHONE_CHARS_PATTERN.test(phone)) {
    return false;
  }
  const digitsOnly = phone.replace(/\D/g, '');
  return (
    digitsOnly.length >= CONTACT_LIMITS.PHONE_MIN_DIGITS &&
    digitsOnly.length <= CONTACT_LIMITS.PHONE_MAX_DIGITS
  );
}

/**
 * Validates a single contact form field for inline feedback.
 */
export function validateContactField(
  field: ContactFieldName,
  values: ContactFormValues
): string | undefined {
  switch (field) {
    case 'name': {
      const name = sanitizeSingleLine(values.name);
      if (!name) {
        return 'Please enter your full name.';
      }
      if (name.length < CONTACT_LIMITS.NAME_MIN_LENGTH) {
        return `Full name must be at least ${CONTACT_LIMITS.NAME_MIN_LENGTH} characters.`;
      }
      if (name.length > CONTACT_LIMITS.NAME_MAX_LENGTH) {
        return `Full name cannot exceed ${CONTACT_LIMITS.NAME_MAX_LENGTH} characters.`;
      }
      return undefined;
    }

    case 'email': {
      const email = sanitizeSingleLine(values.email);
      if (!email) {
        return 'Please enter your email address.';
      }
      if (!isValidEmail(email)) {
        return 'Please enter a valid email address (e.g., name@example.com).';
      }
      return undefined;
    }

    case 'subject': {
      const subject = sanitizeSingleLine(values.subject);
      if (!subject) {
        return 'Please select an enquiry type.';
      }
      if (!isValidEnquiryType(subject)) {
        return 'Please select a valid enquiry type from the list.';
      }
      return undefined;
    }

    case 'company': {
      const company = sanitizeSingleLine(values.company);
      if (company.length > CONTACT_LIMITS.COMPANY_MAX_LENGTH) {
        return `Company / Organization cannot exceed ${CONTACT_LIMITS.COMPANY_MAX_LENGTH} characters.`;
      }
      return undefined;
    }

    case 'phone': {
      const phone = sanitizeSingleLine(values.phone);
      if (phone && !isValidInternationalPhone(phone)) {
        return 'Please enter a valid phone number (7–15 digits; international formats supported).';
      }
      return undefined;
    }

    case 'message': {
      const message = sanitizeMessage(values.message);
      if (!message) {
        return 'Please enter a message.';
      }
      if (message.length < CONTACT_LIMITS.MESSAGE_MIN_LENGTH) {
        const remaining = CONTACT_LIMITS.MESSAGE_MIN_LENGTH - message.length;
        return `Message must be at least ${CONTACT_LIMITS.MESSAGE_MIN_LENGTH} characters (${remaining} more needed).`;
      }
      if (message.length > CONTACT_LIMITS.MESSAGE_MAX_LENGTH) {
        return `Message cannot exceed ${CONTACT_LIMITS.MESSAGE_MAX_LENGTH} characters.`;
      }
      return undefined;
    }
  }
}

const VALIDATED_FIELDS: readonly ContactFieldName[] = [
  'name',
  'email',
  'subject',
  'company',
  'phone',
  'message',
];

/**
 * Validates all user-facing contact form fields and returns a field-error map.
 */
export function validateContactForm(values: ContactFormValues): ContactFormErrors {
  const errors: ContactFormErrors = {};

  for (const field of VALIDATED_FIELDS) {
    const error = validateContactField(field, values);
    if (error) {
      errors[field] = error;
    }
  }

  return errors;
}

/**
 * Builds the sanitized field object mapped for the n8n webhook.
 * Note: Always validate incoming data inside n8n as well.
 */
export function buildContactFields(values: ContactFormValues): ContactWebhookFields {
  const subject = sanitizeSingleLine(values.subject);
  if (!isValidEnquiryType(subject)) {
    throw new Error('Invalid enquiry type.');
  }

  const fields: ContactWebhookFields = {
    name: sanitizeSingleLine(values.name),
    email: sanitizeSingleLine(values.email),
    subject,
    message: sanitizeMessage(values.message),
  };

  const company = sanitizeSingleLine(values.company);
  if (company) {
    fields.company = company;
  }

  const phone = sanitizeSingleLine(values.phone);
  if (phone) {
    fields.phone = phone;
  }

  return fields;
}

/**
 * Serializes contact fields as application/x-www-form-urlencoded form data.
 */
export function buildUrlEncodedBody(values: ContactFormValues): URLSearchParams {
  const fields = buildContactFields(values);
  const params = new URLSearchParams();

  params.set('name', fields.name);
  params.set('email', fields.email);
  params.set('subject', fields.subject);
  params.set('message', fields.message);

  if (fields.company) {
    params.set('company', fields.company);
  }
  if (fields.phone) {
    params.set('phone', fields.phone);
  }

  return params;
}

export function resolveWebhookUrl(overrideUrl?: string): string | null {
  const envUrl = (import.meta.env.VITE_N8N_WEBHOOK_URL ?? '').trim();
  const raw = (overrideUrl ?? (envUrl || PRODUCTION_N8N_WEBHOOK_URL)).trim();
  if (!raw) {
    return null;
  }

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export interface SubmitContactOptions {
  webhookUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Submits validated contact form data to the n8n webhook via HTTP POST
 * using URL-encoded form data (application/x-www-form-urlencoded).
 */
export async function submitContactForm(
  values: ContactFormValues,
  options: SubmitContactOptions = {}
): Promise<ContactSubmissionResult> {
  // Basic bot detection: silently succeed without calling the webhook when honeypot is populated
  if (values.honeypot.trim().length > 0) {
    return {
      ok: true,
      message: DEFAULT_SUCCESS_MESSAGE,
    };
  }

  const errors = validateContactForm(values);
  if (Object.keys(errors).length > 0) {
    return {
      ok: false,
      message: 'Please fix the highlighted fields before submitting.',
    };
  }

  const webhookUrl = resolveWebhookUrl(options.webhookUrl);
  if (!webhookUrl) {
    return {
      ok: false,
      message: DEFAULT_ERROR_MESSAGE,
    };
  }

  const formBody = buildUrlEncodedBody(values);
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: formBody.toString(),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        message: DEFAULT_ERROR_MESSAGE,
      };
    }

    return {
      ok: true,
      message: DEFAULT_SUCCESS_MESSAGE,
    };
  } catch {
    return {
      ok: false,
      message: DEFAULT_ERROR_MESSAGE,
    };
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}
