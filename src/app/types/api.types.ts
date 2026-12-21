// Definisikan tipe data yang akan diterima & dikirim ke API Laravel v1

export type UserRole = 'owner' | 'admin' | 'ko' | 'kasir' | 'driver' | 'sales' | string;

export interface Role {
  id: number;
  name: string;
  slug: UserRole;
}

export interface Branch {
  id: number;
  name: string;
  address?: string | null;
  phone?: string | null;
}

export interface DutyRoleOption {
  key: string;
  roles: string[];
  label: string;
  description: string;
  is_double_job: boolean;
}

export interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  secondary_roles?: string[];
  all_roles?: string[];
  role_label?: string;
  is_kasir?: boolean;
  is_double_job_kasir?: boolean;
  can_access_ko_management?: boolean;
  has_multiple_roles?: boolean;
  active_duty_roles?: string[];
  active_role_label?: string;
  duty_role_locked?: boolean;
  needs_duty_role_selection?: boolean;
  available_duty_modes?: DutyRoleOption[];
  branch_id?: number | null;
  branch_name?: string | null;
  phone?: string;
  role_id?: number;
  is_active?: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ApiResponse<T, M = any> {
  success: boolean;
  data: T;
  message: string;
  meta?: M;
}

// ==========================================
// PRESENSI & GATEKEEPER CHECK-OUT DRIVER
// ==========================================

export interface CheckoutRequirement {
  key: 'vehicle_fuel_inspection' | 'daily_delivery_report' | 'kasir_opname_checkin' | 'kasir_opname_checkout' | 'kasir_kasbon_followup_checkout' | 'kasir_cash_handover_checkout' | string;
  title: string;
  completed: boolean;
  status: string;
  action_slug?: string | null;
  form_schedule_id?: number | null;
  unfollowed_count?: number;
  handover_amount?: number;
  message?: string | null;
}

export interface CheckinEligibility {
  date?: string;
  can_checkin: boolean;
  required_phase?: string | null;
  requirements: CheckoutRequirement[];
}

export interface CheckoutEligibility {
  can_checkout: boolean;
  bypass_applied: boolean;
  bypass_reason: string | null;
  requirements: CheckoutRequirement[];
}

export interface AttendanceStatusMeta {
  shift_name?: string;
  shift_start?: string;
  shift_end?: string;
  is_day_off?: boolean;
  current_day?: string;
  severe_warning?: boolean;
  warning_message?: string;
  checkin_eligibility?: CheckinEligibility | null;
  checkout_eligibility?: CheckoutEligibility | null;
  duty_branch_id?: number | null;
  duty_branch_name?: string | null;
  duty_shift_id?: number | null;
  duty_shift_name?: string | null;
  has_multiple_roles?: boolean;
  active_duty_roles?: string[];
  active_role_label?: string;
  duty_role_locked?: boolean;
  needs_duty_role_selection?: boolean;
  available_duty_modes?: DutyRoleOption[];
  previous_sessions?: any[];
  current_session_number?: number;
  can_check_in_next_session?: boolean;
}

export interface OperationalShift {
  id: number;
  name: string;
  display_name?: string;
  start_time: string;
  end_time: string;
  daily_wage?: number;
  is_helper?: boolean;
  is_rangkap?: boolean;
}

export interface ShiftsResponseData {
  shifts: OperationalShift[];
  today_scheduled_shift_id: number | null;
  today_scheduled_shift: {
    id: number;
    name: string;
    start_time: string;
    end_time: string;
  } | null;
  is_day_off: boolean;
  selected_duty_shift_id?: number | null;
  selected_duty_note?: string | null;
}

export interface Attendance {
  id: number;
  user_id: number;
  branch_id?: number | null;
  session_number?: number;
  date: string;
  check_in_time: string;
  check_in_photo: string;
  check_in_location: { latitude: number; longitude: number };
  check_out_time: string | null;
  check_out_photo: string | null;
  check_out_location: { latitude: number; longitude: number } | null;
  status: 'present' | 'late' | 'pending' | string;
  duty_roles?: string[] | null;
  auto_checksheet?: any;
}

// ==========================================
// UNIFIED ACS — CHECKSHEET 3 FASE & INSIDENTAL
// ==========================================

export type ChecksheetSlotStatus =
  | 'upcoming'
  | 'open'
  | 'done'
  | 'late'
  | 'missed'
  | 'needs_owner_review'
  | 'exempt'
  | string;

export interface ChecksheetVehicleStatus {
  id?: number;
  vehicle_id?: number;
  branch_id?: number | null;
  branch_name?: string | null;
  name?: string;
  vehicle_name?: string;
  plate_number?: string | null;
  completed: boolean;
  submitted_by?: string | null;
  submitted_by_role?: string | null;
  submitted_at?: string | null;
  submission_id?: number | null;
  is_verified?: boolean;
  verified_by?: string | null;
  verified_at?: string | null;
  verification_status?: string;
  review_notes?: string | null;
  answers?: Record<string, { value_text?: string; value_numeric?: number; file_path?: string | null }> | null;
}

export interface ChecksheetSlot {
  id?: number;
  form_schedule_id?: number;
  slug: string;
  title: string;
  description?: string | null;
  phase?: 'pagi' | 'siang' | 'sore' | 'malam' | string;
  slot_name?: string;
  window_start?: string;
  window_end?: string;
  time_window?: string;
  status: ChecksheetSlotStatus;
  window_status?: ChecksheetSlotStatus;
  source?: 'auto' | 'manual' | 'pos_web_sync' | string;
  requires_vehicle?: boolean;
  is_gatekeeper?: boolean;
  is_checkout_gatekeeper?: boolean;
  is_exempt?: boolean;
  exempt_reason?: string | null;
  allow_reopen?: boolean;
  pos_synced?: boolean;
  synced_operator?: string | null;
  pos_sync_info?: any;
  submitted_at?: string | null;
  submitted_by?: string | null;
  vehicles?: ChecksheetVehicleStatus[];
}

export interface KasirTransactionBlock {
  block_number: number;
  label: string;
  start: string;
  end: string;
  new_count: number;
  cumulative_count: number;
  status: 'done' | 'in_progress' | 'missed' | 'upcoming' | string;
  passed: boolean;
}

export interface KasirTransactionTracker {
  date: string;
  has_checked_in: boolean;
  work_start?: string;
  work_end?: string;
  passed: boolean;
  total_transactions: number;
  required_blocks: number;
  completed_blocks: number;
  failed_blocks: number;
  blocks: KasirTransactionBlock[];
  summary_text: string;
}

export interface ChecksheetTodayData {
  date?: string;
  branch_id?: number | string;
  branch_name?: string;
  active_shift?: 'pagi' | 'siang';
  active_phases?: string[];
  completed_slots: number;
  total_slots: number;
  progress_percent: number;
  is_kasir_job_only?: boolean;
  kasir_transaction_tracker?: KasirTransactionTracker | null;
  kasbon_alert?: {
    overdue_3d_unfollowed_count: number;
    overdue_3d_unfollowed_amount: number;
    overdue_3d_total_customers: number;
  } | null;
  phases: {
    pagi: ChecksheetSlot[];
    siang: ChecksheetSlot[];
    sore: ChecksheetSlot[];
    malam?: ChecksheetSlot[];
  };
}

export interface ChecksheetIncidentalForm {
  id?: number;
  slug: string;
  title: string;
  description?: string | null;
  requires_vehicle?: boolean;
}

export interface ChecksheetSubmissionSummary {
  id: number;
  slug?: string;
  form_title?: string;
  title?: string;
  status?: ChecksheetSlotStatus;
  submitted_at?: string;
  submitted_by?: string;
  vehicle_name?: string | null;
  driver_name?: string | null;
  notes?: string | null;
  answers?: Record<string, any>;
}

export interface ChecksheetIncidentalData {
  forms: ChecksheetIncidentalForm[];
  today_submissions: ChecksheetSubmissionSummary[];
}

export type ChecksheetFieldType =
  | 'checklist'
  | 'boolean'
  | 'number'
  | 'currency'
  | 'text'
  | 'textarea'
  | 'select'
  | 'photo';

export interface ChecksheetFieldOption {
  label: string;
  value: string;
}

export interface ChecksheetFormField {
  key?: string;
  field_key?: string;
  label: string;
  field_type: ChecksheetFieldType;
  photo_category?: string | null;
  required?: boolean;
  is_required?: boolean;
  placeholder?: string | null;
  help_text?: string | null;
  options?: Array<string | ChecksheetFieldOption> | null;
  default_value?: any;
  sort_order?: number;
}

export interface ChecksheetFormSchema {
  id?: number;
  slug: string;
  title: string;
  description?: string | null;
  requires_vehicle?: boolean;
  requires_pos_reconciliation?: boolean;
  fields: ChecksheetFormField[];
  active_schedules?: any[];
  activeSchedules?: any[];
}

export interface VehicleOption {
  id: number;
  name: string;
  plate_number?: string | null;
  type?: string | null;
  is_active?: boolean;
}

export interface DriverOption {
  id: number;
  name: string;
  username?: string;
}

export interface OpnameProductItem {
  product_id: number;
  product_name: string;
  unit: string;
  inventory_id: number;
  system_stock: number;
  actual_stock?: number;
  kulkas_1?: number;
  kulkas_2?: number;
  kulkas_3?: number;
  notes?: string;
}

export interface KasbonReceiptItem {
  id: string;
  date: string;
  branch: string;
  cashier: string;
  amount: number;
  notes?: string | null;
  products: string[];
}

export interface KasbonCustomerItem {
  group_key: string;
  customer_id?: number | null;
  name: string;
  phone?: string | null;
  branches: string[];
  struk_count: number;
  oldest_order_date: string;
  days_overdue: number;
  total_amount: number;
  receipts: KasbonReceiptItem[];
  followed_up?: boolean;
  last_followed_up_at?: string | null;
  last_followed_up_by_name?: string | null;
  days_since_last_followup?: number | null;
  followed_up_within_3_days?: boolean;
  followed_up_today?: boolean;
  is_overdue_critical?: boolean;
  needs_urgent_followup?: boolean;
}

export interface KasbonOverview {
  total_customers: number;
  total_struk: number;
  total_amount: number;
  customers: KasbonCustomerItem[];
  overdue_threshold_days?: number;
  followup_sync_window_days?: number;
  overdue_3d_total_customers?: number;
  overdue_3d_unfollowed_count?: number;
  overdue_3d_unfollowed_amount?: number;
  followed_up_recently_count?: number;
  qris_url?: string;
  qris_image_url?: string;
}

export interface ChecksheetFormMeta {
  is_blind_count?: boolean;
  vehicles?: VehicleOption[];
  drivers?: DriverOption[];
  opname_products?: OpnameProductItem[];
  kasbon_data?: KasbonOverview;
  active_schedule_id?: number | null;
}

export interface ChecksheetFormDetailResponse {
  form: ChecksheetFormSchema;
  meta?: ChecksheetFormMeta;
}

export interface ChecksheetSubmitPayload {
  form_schedule_id?: number | null;
  vehicle_id?: number | null;
  driver_id?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  answers: Record<string, any>;
  items?: any[];
  actual_cash_drawer?: number | null;
  cash_handover_amount?: number | null;
}

export interface BlindCountReconciliation {
  pos_expected_cash: number;
  actual_cash_drawer: number;
  cash_variance: number;
  shortage_amount: number;
  status?: ChecksheetSlotStatus;
  cash_handover_amount?: number;
  ending_cash_for_next_shift?: number | null;
  pos_breakdown?: {
    opening_cash?: number;
    cash_sales?: number;
    pelunasan_cash?: number;
    operational_and_stock_expenses?: number;
    mid_shift_handovers?: number;
    cash_refunds?: number;
    drawer_expenses?: number;
    expected_cash?: number;
    cash_handover_amount?: number;
    ending_cash_for_next_shift?: number;
    [key: string]: any;
  } | null;
}

export interface ChecksheetSubmitResult {
  submission_id?: number;
  status?: ChecksheetSlotStatus;
  reconciliation?: BlindCountReconciliation;
  pos_expected_cash?: number;
  actual_cash_drawer?: number;
  cash_variance?: number;
  shortage_amount?: number;
  checkout_eligibility?: CheckoutEligibility | null;
}

// ==========================================
// KO — DELIVERY APPROVAL, POS CROSS-CHECK & KPI
// ==========================================

export interface PosCrossCheckDriver {
  driver_id: number;
  driver_name: string;
  attendance_id?: number | null;
  total_balls_driver: number;
  total_balls_pos: number;
  total_cash_driver: number;
  total_cash_expected_from_driver: number;
  unsettled_hold_count: number;
  is_anomaly: boolean;
  anomaly_reasons: string[];
  bypass_applied?: boolean;
  bypass_reason?: string | null;
}

export interface KoDeliveryItem {
  id: number;
  branch_id?: number | null;
  branch_name?: string | null;
  driver_id?: number;
  driver_name: string;
  driver?: { id: number; name: string } | null;
  customer_name: string;
  delivery_address?: string | null;
  delivery_date?: string;
  qty_20kg: number;
  qty_15kg: number;
  qty_10kg: number;
  qty_5kg: number;
  total_balls: number;
  total_weight_kg: number;
  payment_method: 'cash' | 'transfer' | 'qris' | 'kasbon' | string;
  cash_collected: number;
  status: 'pending' | 'approved' | 'rejected' | string;
  rejection_reason?: string | null;
  input_mode?: 'magic_paste' | 'manual' | string;
  is_manual?: boolean;
  notes?: string | null;
  raw_wa_text?: string | null;
  proof_photo?: string | null;
  proof_photo_path?: string | null;
  proof_photo_url?: string | null;
  photo_proof_url?: string | null;
  vehicle_name?: string | null;
  vehicle?: { id: number; name: string; plate_number?: string } | null;
  created_at?: string;
}

export interface KoDeliveriesData {
  date?: string;
  pos_cross_check: PosCrossCheckDriver[];
  deliveries: KoDeliveryItem[];
}

export interface KoKpiSummary {
  month: string;
  branch_name?: string;
  total_kpi_bonus: number;
  max_kpi_bonus?: number;
  discipline_ratio: number;
  on_time_slots: number;
  total_required_slots: number;
  working_days: number;
  component_a_bonus: number;
  max_component_a?: number;
  total_shortage_amount: number;
  closing_count: number;
  component_b_bonus: number;
  max_component_b?: number;
  gross_kpi_bonus?: number;
  kasbon_neglected_count?: number;
  kasbon_neglected_amount?: number;
  kasbon_penalty_per_customer?: number;
  kasbon_penalty_amount?: number;
}

// ==========================================
// DRIVER — BULK DELIVERY & KPI PENGIRIMAN
// ==========================================

export type PaymentMethodType = 'cash' | 'transfer' | 'qris' | 'kasbon';

export interface PosOrderDeliveryItem {
  pos_transaction_id: number;
  invoice_number: string;
  customer_name: string;
  customer_address?: string | null;
  qty_20kg: number;
  qty_15kg: number;
  qty_10kg: number;
  qty_5kg: number;
  total_balls: number;
  total_weight_kg: number;
  payment_method: PaymentMethodType | string;
  total_amount: number;
  cash_collected: number;
  transaction_time: string;
}

export interface DriverPosOrdersResponse {
  pos_available: boolean;
  pos_error?: string;
  date: string;
  is_confirmed: boolean;
  confirmed_balls: number;
  total_orders: number;
  total_balls: number;
  qty_20kg: number;
  qty_15kg: number;
  qty_10kg: number;
  qty_5kg: number;
  total_weight_kg: number;
  total_cash_expected: number;
  orders: PosOrderDeliveryItem[];
  daily_ball_target: number;
  shift_type: string;
  target_achievement_pct: number;
  checkout_eligibility?: CheckoutEligibility | null;
}

export interface DriverDeliveryItemInput {
  customer_name: string;
  qty_20kg: number;
  qty_15kg: number;
  qty_10kg: number;
  qty_5kg: number;
  payment_method: PaymentMethodType;
  cash_collected: number;
}

export interface DriverDeliveryPayload {
  input_mode: 'magic_paste' | 'manual';
  vehicle_id?: number | null;
  delivery_date?: string;
  raw_wa_text?: string | null;
  proof_photo?: string | null;
  items: DriverDeliveryItemInput[];
}

export interface DriverDeliveryTodayData {
  date?: string;
  shift_type?: 'full_shift' | 'helper' | string;
  daily_ball_target: number;
  approved_balls_today: number;
  pending_balls_today: number;
  target_achievement_pct: number;
  deliveries: KoDeliveryItem[];
}

export interface DriverDeliveryHistoryData {
  month?: string;
  summary?: {
    total_trips?: number;
    total_balls?: number;
    total_weight_kg?: number;
    total_cash?: number;
    approved_count?: number;
    pending_count?: number;
    rejected_count?: number;
    target_balls?: number;
    achievement_pct?: number;
  };
  deliveries: KoDeliveryItem[] | { data: KoDeliveryItem[] } | any;
}

export interface DeliveryKpiSummary {
  total_trips: number;
  total_balls: number;
  target_balls_period: number;
  target_achievement_percent: number;
  days_hit_target: number;
}

// ==========================================
// BUSINESS CARD LEADS & KPI MINGGUAN DRIVER
// ==========================================

export interface BusinessCardPayload {
  customer_name: string;
  customer_phone: string;
  address?: string;
  notes?: string;
  photo: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
}

export interface BusinessCardKpiData {
  week_target: number;
  week_achieved: number;
  week_progress_percent: number;
  month_target: number;
  month_achieved: number;
  month_progress_percent: number;
  is_weekly_target_reached: boolean;
  is_monthly_target_reached: boolean;
  current_week_count?: number;
  monthly_count?: number;
}

export interface BusinessCardSubmission {
  id: number;
  user_id: number;
  branch_id?: number;
  customer_name: string;
  customer_phone: string;
  address?: string | null;
  notes?: string | null;
  photo_path?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  submission_date: string;
  created_at: string;
  status?: 'valid' | 'flagged_duplicate' | 'rejected' | string;
}

// ==========================================
// DRIVER — KONFIRMASI BERANGKAT & TERPAL TRIP POS
// ==========================================

export interface DriverTripOrderPreview {
  pos_transaction_id: number;
  invoice_number: string;
  customer_name: string;
  customer_address?: string | null;
  total_balls: number;
  qty_20kg: number;
  qty_15kg: number;
  qty_10kg: number;
  qty_5kg: number;
  payment_method: string;
  payment_status: string;
  total_amount: number;
  transaction_time: string;
}

export type AiPredictionLabel = 'pakai_terpal' | 'tanpa_terpal' | 'foto_invalid';
export type AiValidationStatus = 'verified' | 'flagged' | 'approved' | 'rejected' | 'unverified';

export interface DriverTripConfirmationRecord {
  id: number;
  delivery_trip_code: string;
  confirmed_at: string | null;
  confirmed_at_wib?: string | null;
  prep_duration_minutes: number;
  sla_status: 'on_time' | 'late';
  is_tarpaulin_required: boolean;
  tarpaulin_checked: boolean;
  photo_url: string | null;
  ai_prediction?: AiPredictionLabel | null;
  ai_confidence?: number | null;
  ai_status?: AiValidationStatus;
  ai_retry_count?: number;
  ai_reason?: string | null;
  reviewed_at?: string | null;
  reviewed_at_wib?: string | null;
  review_notes?: string | null;
  notes?: string | null;
}

export interface DriverDepartureTrip {
  delivery_trip_code: string;
  is_batch: boolean;
  business_id?: number | null;
  branch_id?: number | null;
  driver_id: number;
  driver_name?: string;
  branch_name?: string;
  trip_date: string;
  pos_created_at: string;
  pos_created_at_wib: string;
  elapsed_minutes: number;
  sla_max_minutes: number;
  is_tarpaulin_required: boolean;
  tarpaulin_rule_note: string;
  order_count: number;
  total_balls: number;
  qty_20kg: number;
  qty_15kg: number;
  qty_10kg: number;
  qty_5kg: number;
  total_weight_kg: number;
  total_amount: number;
  orders: DriverTripOrderPreview[];
  is_confirmed: boolean;
  status: 'pending' | 'on_time' | 'late';
  confirmation?: DriverTripConfirmationRecord | null;
}

export interface DriverPendingTripsResponse {
  date: string;
  server_time_wib: string;
  tarpaulin_optional_after_hour: number;
  sla_max_minutes: number;
  pos_available: boolean;
  total_trips: number;
  pending_count: number;
  confirmed_count: number;
  pending_trips: DriverDepartureTrip[];
  trips?: DriverDepartureTrip[];
}

export interface KoTripConfirmationsResponse {
  date: string;
  branch_id: number | 'all';
  branch_name: string;
  pos_available: boolean;
  summary: {
    total_trips: number;
    confirmed_count: number;
    on_time_count: number;
    late_count: number;
    pending_count: number;
    flagged_count?: number;
    verified_count?: number;
    rejected_count?: number;
    avg_prep_minutes: number;
  };
  trips: DriverDepartureTrip[];
}
