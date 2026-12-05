import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  CONTACT_LIMITS,
  sanitizeMessage,
  submitContactForm,
  validateContactField,
  validateContactForm,
} from '../services/contactService';
import {
  ENQUIRY_TYPES,
  type ContactFieldName,
  type ContactFormErrors,
  type ContactFormValues,
} from '../types/contact';

const INITIAL_VALUES: ContactFormValues = {
  name: '',
  email: '',
  subject: '',
  company: '',
  phone: '',
  message: '',
  honeypot: '',
};

const FIELD_ORDER: readonly ContactFieldName[] = [
  'name',
  'email',
  'subject',
  'company',
  'phone',
  'message',
];

interface StatusBanner {
  type: 'success' | 'error';
  message: string;
}

interface FormFieldLabelProps {
  htmlFor: string;
  label: string;
  required?: boolean;
}

const FormFieldLabel: React.FC<FormFieldLabelProps> = ({ htmlFor, label, required = false }) => (
  <label
    htmlFor={htmlFor}
    className="block font-mono text-xs font-medium text-[var(--ink-soft)] group-focus-within:text-[var(--accent)] transition-colors duration-200 mb-1.5"
  >
    <span>{label}</span>
    {required ? (
      <>
        <span className="text-[var(--accent)] ml-1" aria-hidden="true">
          *
        </span>
        <span className="sr-only"> (required)</span>
      </>
    ) : (
      <span className="text-[var(--dim)] text-[11px] font-normal ml-1.5">(optional)</span>
    )}
  </label>
);

interface FieldErrorProps {
  id: string;
  message?: string;
}

const FieldError: React.FC<FieldErrorProps> = ({ id, message }) => {
  if (!message) return null;

  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-[var(--danger)] font-mono">
      {message}
    </p>
  );
};

function getControlClassName(hasError: boolean, extra = ''): string {
  const base =
    'w-full rounded-lg bg-[var(--bg-soft)] border px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--dim)] outline-none transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed';
  const state = hasError
    ? 'border-[var(--danger)] focus:border-[var(--danger)] focus:bg-[var(--bg-card)] focus:ring-2 focus:ring-[var(--danger-soft)]'
    : 'border-[var(--border)] hover:border-[var(--border-hover)] focus:border-[var(--accent)] focus:bg-[var(--bg-card)] focus:ring-2 focus:ring-[var(--accent-soft)]';

  return `${base} ${state} ${extra}`.trim();
}

export const ContactForm: React.FC = () => {
  const [values, setValues] = useState<ContactFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [touched, setTouched] = useState<Partial<Record<ContactFieldName, boolean>>>({});
  const [hasSubmittedOnce, setHasSubmittedOnce] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<StatusBanner | null>(null);

  const isSubmittingRef = useRef(false);
  const fieldRefs = useRef<
    Partial<Record<ContactFieldName, HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null>>
  >({});

  const setFieldRef =
    (field: ContactFieldName) =>
    (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null) => {
      fieldRefs.current[field] = el;
    };

  const syncFieldError = (field: ContactFieldName, targetValues: ContactFormValues) => {
    const fieldError = validateContactField(field, targetValues);
    setErrors((prev) => {
      const next = { ...prev };
      if (fieldError) {
        next[field] = fieldError;
      } else {
        delete next[field];
      }
      return next;
    });
  };

  const handleFieldChange = (field: ContactFieldName, nextValue: string) => {
    const updatedValues: ContactFormValues = {
      ...values,
      [field]: nextValue,
    };
    setValues(updatedValues);

    if (statusBanner) {
      setStatusBanner(null);
    }

    if (touched[field] || hasSubmittedOnce) {
      syncFieldError(field, updatedValues);
    }
  };

  const handleFieldBlur = (field: ContactFieldName) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    syncFieldError(field, values);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmittingRef.current || isSubmitting) {
      return;
    }

    setHasSubmittedOnce(true);
    setStatusBanner(null);
    setTouched({
      name: true,
      email: true,
      subject: true,
      company: true,
      phone: true,
      message: true,
    });

    const validationErrors = validateContactForm(values);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      const firstInvalid = FIELD_ORDER.find((field) => Boolean(validationErrors[field]));
      if (firstInvalid) {
        fieldRefs.current[firstInvalid]?.focus();
      }
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await submitContactForm(values);

      if (result.ok) {
        setValues(INITIAL_VALUES);
        setErrors({});
        setTouched({});
        setHasSubmittedOnce(false);
        setStatusBanner({
          type: 'success',
          message: result.message,
        });
      } else {
        setStatusBanner({
          type: 'error',
          message: result.message,
        });
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const trimmedMessageLength = sanitizeMessage(values.message).length;
  const rawMessageLength = values.message.length;
  const messageMinMet = trimmedMessageLength >= CONTACT_LIMITS.MESSAGE_MIN_LENGTH;
  const messageNearLimit = rawMessageLength >= CONTACT_LIMITS.MESSAGE_MAX_LENGTH - 150;

  return (
    <div className="editorial-card p-5 sm:p-7">
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-busy={isSubmitting}
        className="relative space-y-5"
      >
        {/* Hidden Honeypot Field for Basic Bot Detection */}
        <div
          aria-hidden="true"
          className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
        >
          <label htmlFor="contact-honey">Do not fill this field if you are human</label>
          <input
            id="contact-honey"
            name="contact_honey"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={values.honeypot}
            onChange={(e) => setValues((prev) => ({ ...prev, honeypot: e.target.value }))}
          />
        </div>

        {/* Status Feedback Banner */}
        {statusBanner && (
          <div
            role={statusBanner.type === 'error' ? 'alert' : 'status'}
            aria-live={statusBanner.type === 'error' ? 'assertive' : 'polite'}
            className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-xs sm:text-sm animate-content-fade ${
              statusBanner.type === 'success'
                ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--ink)]'
                : 'bg-[var(--danger-soft)] border-[var(--danger)]/40 text-[var(--ink)]'
            }`}
          >
            {statusBanner.type === 'success' ? (
              <CheckCircle2 size={17} className="text-[var(--accent)] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle size={17} className="text-[var(--danger)] shrink-0 mt-0.5" />
            )}
            <p className="leading-relaxed m-0 text-[var(--ink)]">{statusBanner.message}</p>
          </div>
        )}

        {/* Row 1: Full Name & Email Address */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="group">
            <FormFieldLabel htmlFor="contact-name" label="Full Name" required />
            <input
              ref={setFieldRef('name')}
              id="contact-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              aria-required="true"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'contact-name-error' : undefined}
              disabled={isSubmitting}
              maxLength={CONTACT_LIMITS.NAME_MAX_LENGTH}
              placeholder="Your full name"
              value={values.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              onBlur={() => handleFieldBlur('name')}
              className={getControlClassName(Boolean(errors.name))}
            />
            <FieldError id="contact-name-error" message={errors.name} />
          </div>

          <div className="group">
            <FormFieldLabel htmlFor="contact-email" label="Email Address" required />
            <input
              ref={setFieldRef('email')}
              id="contact-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              aria-required="true"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'contact-email-error' : undefined}
              disabled={isSubmitting}
              maxLength={CONTACT_LIMITS.EMAIL_MAX_LENGTH}
              placeholder="you@example.com"
              value={values.email}
              onChange={(e) => handleFieldChange('email', e.target.value)}
              onBlur={() => handleFieldBlur('email')}
              className={getControlClassName(Boolean(errors.email))}
            />
            <FieldError id="contact-email-error" message={errors.email} />
          </div>
        </div>

        {/* Row 2: Subject / Enquiry Type & Company / Organization */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="group">
            <FormFieldLabel htmlFor="contact-subject" label="Subject / Enquiry Type" required />
            <div className="relative">
              <select
                ref={setFieldRef('subject')}
                id="contact-subject"
                name="subject"
                required
                aria-required="true"
                aria-invalid={Boolean(errors.subject)}
                aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
                disabled={isSubmitting}
                value={values.subject}
                onChange={(e) => handleFieldChange('subject', e.target.value)}
                onBlur={() => handleFieldBlur('subject')}
                className={getControlClassName(
                  Boolean(errors.subject),
                  `appearance-none pr-9 cursor-pointer ${
                    values.subject ? 'text-[var(--ink)]' : 'text-[var(--dim)]'
                  }`
                )}
              >
                <option value="" disabled className="bg-[var(--bg-card)] text-[var(--dim)]">
                  Select an enquiry type...
                </option>
                {ENQUIRY_TYPES.map((option) => (
                  <option
                    key={option}
                    value={option}
                    className="bg-[var(--bg-card)] text-[var(--ink)]"
                  >
                    {option}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--dim)] group-focus-within:text-[var(--accent)] transition-colors duration-200"
              />
            </div>
            <FieldError id="contact-subject-error" message={errors.subject} />
          </div>

          <div className="group">
            <FormFieldLabel htmlFor="contact-company" label="Company / Organization" />
            <input
              ref={setFieldRef('company')}
              id="contact-company"
              name="company"
              type="text"
              autoComplete="organization"
              aria-invalid={Boolean(errors.company)}
              aria-describedby={errors.company ? 'contact-company-error' : undefined}
              disabled={isSubmitting}
              maxLength={CONTACT_LIMITS.COMPANY_MAX_LENGTH}
              placeholder="Example Company"
              value={values.company}
              onChange={(e) => handleFieldChange('company', e.target.value)}
              onBlur={() => handleFieldBlur('company')}
              className={getControlClassName(Boolean(errors.company))}
            />
            <FieldError id="contact-company-error" message={errors.company} />
          </div>
        </div>

        {/* Row 3: Phone Number */}
        <div className="group">
          <FormFieldLabel htmlFor="contact-phone" label="Phone Number" />
          <input
            ref={setFieldRef('phone')}
            id="contact-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'contact-phone-error' : 'contact-phone-hint'}
            disabled={isSubmitting}
            maxLength={CONTACT_LIMITS.PHONE_MAX_LENGTH}
            placeholder="+91 98765 43210"
            value={values.phone}
            onChange={(e) => handleFieldChange('phone', e.target.value)}
            onBlur={() => handleFieldBlur('phone')}
            className={getControlClassName(Boolean(errors.phone))}
          />
          {errors.phone ? (
            <FieldError id="contact-phone-error" message={errors.phone} />
          ) : (
            <p id="contact-phone-hint" className="mt-1.5 text-[11px] text-[var(--dim)] font-mono">
              International formats supported (e.g., +91, +1, +44).
            </p>
          )}
        </div>

        {/* Row 4: Message */}
        <div className="group">
          <FormFieldLabel htmlFor="contact-message" label="Message" required />
          <textarea
            ref={setFieldRef('message')}
            id="contact-message"
            name="message"
            rows={5}
            required
            aria-required="true"
            aria-invalid={Boolean(errors.message)}
            aria-describedby={
              errors.message
                ? 'contact-message-error contact-message-counter'
                : 'contact-message-counter'
            }
            disabled={isSubmitting}
            maxLength={CONTACT_LIMITS.MESSAGE_MAX_LENGTH}
            placeholder="Share details about your role, project scope, timeline, or how we can collaborate..."
            value={values.message}
            onChange={(e) => handleFieldChange('message', e.target.value)}
            onBlur={() => handleFieldBlur('message')}
            className={getControlClassName(
              Boolean(errors.message),
              'resize-y min-h-[120px] leading-relaxed'
            )}
          />

          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="min-h-[1rem]">
              {errors.message ? (
                <p id="contact-message-error" role="alert" className="text-[var(--danger)] m-0">
                  {errors.message}
                </p>
              ) : (
                <span className="text-[var(--dim)]">
                  Minimum {CONTACT_LIMITS.MESSAGE_MIN_LENGTH} characters
                </span>
              )}
            </div>

            <span
              id="contact-message-counter"
              aria-live="polite"
              className={`tabular-nums ml-auto transition-colors ${
                messageNearLimit
                  ? 'text-[var(--warning)]'
                  : messageMinMet
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--dim)]'
              }`}
            >
              {rawMessageLength} / {CONTACT_LIMITS.MESSAGE_MAX_LENGTH}
              {!messageMinMet && trimmedMessageLength > 0
                ? ` · ${CONTACT_LIMITS.MESSAGE_MIN_LENGTH - trimmedMessageLength} more needed`
                : ''}
            </span>
          </div>
        </div>

        {/* Form Actions Row */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--dim)]">
            <ShieldCheck size={13} className="text-[var(--accent)] shrink-0" />
            <span>Validated form submission</span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="group/btn inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent)] text-black text-xs sm:text-[13px] font-mono font-semibold shadow-sm hover:opacity-95 hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 w-full sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={15} className="animate-spin shrink-0" />
                <span>Sending Message...</span>
              </>
            ) : (
              <>
                <span>Send Message</span>
                <Send
                  size={14}
                  className="shrink-0 transition-transform duration-200 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5"
                />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
