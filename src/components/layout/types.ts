import type { SupportedLanguage } from '../../types/database';

export type PatientRoute =
  | 'dashboard'
  | 'doctors'
  | 'services'
  | 'book'
  | 'appointments'
  | 'records'
  | 'assistant'
  | 'settings'
  | 'help';

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: 'booking_confirmed' | 'reminder' | 'cancellation' | 'handoff_reply' | 'info';
  is_read: boolean;
  created_at: string;
}

export interface LayoutUserSummary {
  id: string;
  fullName: string;
  email: string | null;
  avatarUrl: string | null;
  language: SupportedLanguage;
}
