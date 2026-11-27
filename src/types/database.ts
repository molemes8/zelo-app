export type UserRole = 'elder' | 'publisher';

export interface Profile {
  id: string;
  display_name: string;
  role: UserRole;
  is_pioneer: boolean;
  annual_goal_minutes: number;
  created_at: string;
}

export interface ActiveTimer {
  user_id: string;
  started_at: string | null;
  accumulated_ms: number;
  updated_at: string;
}

export type TimeEntrySource = 'timer' | 'manual';

export type TimeEntryCategory =
  | 'convencional'
  | 'cartas'
  | 'testemunho_publico'
  | 'ldc';

export interface TimeEntry {
  id: string;
  user_id: string;
  entry_date: string;
  duration_minutes: number;
  source: TimeEntrySource;
  category: TimeEntryCategory;
  notes: string;
  created_at: string;
}

export interface CoupleProgressRow {
  user_id: string;
  display_name: string;
  is_me: boolean;
  is_pioneer: boolean;
  annual_goal_minutes: number;
  month_total_minutes: number;
  month_ldc_minutes: number;
  service_year_minutes: number;
}

export interface MonthlySchedule {
  id: string;
  user_id: string;
  year_month: string;
  goal_minutes: number;
  planned_dates: string[];
  updated_at: string;
}

export type StudentStatus = 'active' | 'paused' | 'archived';

export interface Student {
  id: string;
  user_id: string;
  name: string;
  phone: string;
  address: string;
  publication: string;
  current_lesson: string;
  next_visit_date: string | null;
  last_visit_date: string | null;
  status: StudentStatus;
  notes: string;
  created_at: string;
}

export interface StudentVisit {
  id: string;
  student_id: string;
  user_id: string;
  visit_date: string;
  summary: string;
  created_at: string;
}

export type ShepherdPriority = 'normal' | 'attention' | 'urgent';

export interface ShepherdFamily {
  id: string;
  owner_id: string;
  family_name: string;
  members_names: string;
  phone: string;
  address: string;
  priority: ShepherdPriority;
  last_visit_date: string | null;
  next_visit_date: string | null;
  notes: string;
  created_at: string;
}

export interface ShepherdVisit {
  id: string;
  family_id: string;
  owner_id: string;
  visit_date: string;
  companion: string;
  summary: string;
  created_at: string;
}

export interface GroupReportCheck {
  id: string;
  owner_id: string;
  year_month: string;
  member_key: string;
  member_name: string;
  submitted: boolean;
  updated_at: string;
}

export type TalkType = 'publico' | 'meio_semana' | 'parte' | 'outro';

export interface Talk {
  id: string;
  owner_id: string;
  title: string;
  theme: string;
  talk_type: TalkType;
  duration_minutes: number;
  scheduled_date: string | null;
  content_html: string;
  created_at: string;
  updated_at: string;
}
