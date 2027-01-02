export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRoleRow = "club" | "admin" | "super-admin";
export type ApplicationStatusRow =
  | "new"
  | "under-review"
  | "accepted"
  | "waiting-list"
  | "rejected"
  | "cancelled";
export type PaymentStatusRow =
  | "pending"
  | "paid"
  | "not_required"
  | "waived";
export type TournamentStatusRow = "coming-soon" | "active" | "full" | "completed";

/** Matchday lifecycle — mirrors D1 TournamentLifecycleState; separate from marketing status. */
export type TournamentLifecycleStateRow =
  | "setup"
  | "group_stage"
  | "knockout_stage"
  | "completed";
export type InternalCategoryRow = "S" | "A" | "B" | "C";
export type ClubStatusRow = "active" | "inactive";
export type EmailTemplateTypeRow =
  | "application-received"
  | "application-accepted"
  | "application-under-review"
  | "waiting-list"
  | "application-rejected"
  | "cancellation-request-received"
  | "cancellation-request-submitted"
  | "cancellation-confirmed"
  | "cancellation-rejected"
  | "follow-up"
  | "general";

export type ProfileRow = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  display_name: string | null;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  avatar_url: string | null;
  role: UserRoleRow;
  club_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ClubRow = {
  id: string;
  name: string;
  city: string | null;
  website: string | null;
  logo_url: string | null;
  contact_phone: string | null;
  created_by: string | null;
  status: ClubStatusRow;
  created_at: string;
  updated_at: string;
};

export type TeamRow = {
  id: string;
  club_id: string;
  name: string;
  age_group: string | null;
  birth_year: number | null;
  league: string | null;
  division: string | null;
  self_rated_strength: number | null;
  trainer_name: string | null;
  created_at: string;
  updated_at: string;
};

export type TeamDirectorySourceRow = "application" | "manual";

export type TeamDirectoryEntryRow = {
  id: string;
  club_name: string;
  team_name: string;
  age_group: string | null;
  contact_first_name: string | null;
  contact_last_name: string | null;
  contact_role: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  website: string | null;
  league: string | null;
  birth_year: number | null;
  division: string | null;
  self_rated_strength: number | null;
  internal_category: string | null;
  internal_strength: number | null;
  internal_notes: string | null;
  source: TeamDirectorySourceRow;
  source_application_id: string | null;
  club_id: string | null;
  team_id: string | null;
  logo_url: string | null;
  norm_club_name: string;
  norm_team_name: string;
  norm_age_group: string;
  norm_contact_email: string | null;
  archived_at: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type TournamentRow = {
  id: string;
  slug: string;
  name: string;
  age_group: string;
  date: string;
  location: string | null;
  image_url: string | null;
  max_teams: number | null;
  status: TournamentStatusRow;
  /** Matchday lifecycle; optional on reads until migration applied; Insert may omit (DB default setup). */
  lifecycle_state?: TournamentLifecycleStateRow;
  application_start: string | null;
  application_deadline: string | null;
  description: string | null;
  start_time: string | null;
  end_time: string | null;
  address: string | null;
  short_description: string | null;
  birth_year: number | null;
  waitlist_enabled: boolean;
  allow_multiple_teams: boolean;
  applications_open: boolean;
  archived_at: string | null;
  live_published_at?: string | null;
  match_duration_minutes?: number | null;
  /** NULL/0 = off. 1–30 = formal KO extra-time minutes (migration 20261208200000). */
  extra_time_minutes?: number | null;
  break_minutes?: number | null;
  minimum_rest_minutes?: number | null;
  lunch_break_start?: string | null;
  lunch_break_end?: string | null;
  play_format?: string | null;
  /**
   * Absent until 20261121121000 is applied. Optional so a missing column
   * fails the save instead of being treated as a stored mode.
   */
  competition_format?: string | null;
  league_matches_per_team?: number | null;
  knockout_cutoff?: number | null;
  /** Absent until 20261121121000 is applied. Champions League league phase only. */
  restrict_same_club?: boolean | null;
  playing_time?: string | null;
  pitch_format?: string | null;
  entry_fee?: string | null;
  travel_info?: string | null;
  changing_rooms?: string | null;
  catering?: string | null;
  team_info?: string | null;
  mein_turnierplan_url?: string | null;
  mein_turnierplan_enabled?: boolean;
  mein_turnierplan_label?: string | null;
  mein_turnierplan_embed_url?: string | null;
  live_data_source?: string | null;
  mein_turnierplan_tournament_id?: string | null;
  mein_turnierplan_matches_widget_url?: string | null;
  mein_turnierplan_table_widget_url?: string | null;
  public_schedule_note?: string | null;
  public_live_note?: string | null;
  mein_turnierplan_last_synced_at?: string | null;
  mein_turnierplan_sync_meta?: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type MatchStatusRow = "scheduled" | "live" | "completed" | "cancelled";
export type MatchPhaseRow = "group" | "knockout";
export type KnockoutRoundRow =
  | "round-of-16"
  | "quarterfinal"
  | "semifinal"
  | "third-place"
  | "final"
  | "placement-5"
  | "placement-7";
export type KnockoutSlotRow = "home" | "away";
export type DecidedByRow = "regular" | "penalties";

export type TournamentGroupRow = {
  id: string;
  tournament_id: string;
  name: string;
  sort_order: number;
  external_source?: string | null;
  external_id?: string | null;
  manual_override?: boolean;
  external_active?: boolean;
  last_synced_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type TournamentExternalTeamRow = {
  id: string;
  tournament_id: string;
  external_source: string;
  external_id: string;
  name: string;
  club_name?: string | null;
  team_name?: string | null;
  age_group?: string | null;
  birth_year?: number | null;
  logo_url?: string | null;
  club_id?: string | null;
  logo_manual_override?: boolean;
  display_name?: string | null;
  display_name_manual_override?: boolean;
  application_id: string | null;
  manual_override: boolean;
  participation_status?: "detected" | "confirmed" | "rejected";
  external_active?: boolean;
  external_updated_at?: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TournamentGroupMemberRow = {
  id: string;
  group_id: string;
  application_id: string | null;
  external_team_id?: string | null;
  created_at: string;
};

export type TournamentFieldRow = {
  id: string;
  tournament_id: string;
  name: string;
  sort_order: number;
  external_source?: string | null;
  external_id?: string | null;
  manual_override?: boolean;
  external_active?: boolean;
  last_synced_at?: string | null;
  created_at: string;
};

export type TournamentMatchRow = {
  id: string;
  tournament_id: string;
  group_id: string | null;
  field_id: string | null;
  home_application_id: string | null;
  away_application_id: string | null;
  home_external_team_id?: string | null;
  away_external_team_id?: string | null;
  scheduled_at: string | null;
  duration_minutes: number;
  home_score: number | null;
  away_score: number | null;
  status: MatchStatusRow;
  phase: MatchPhaseRow;
  sort_order: number;
  round: KnockoutRoundRow | null;
  home_seed?: number | null;
  away_seed?: number | null;
  next_match_id: string | null;
  next_match_slot: KnockoutSlotRow | null;
  loser_next_match_id: string | null;
  loser_next_match_slot: KnockoutSlotRow | null;
  decided_by: DecidedByRow;
  home_penalties: number | null;
  away_penalties: number | null;
  external_source?: string | null;
  external_id?: string | null;
  manual_override?: boolean;
  external_active?: boolean;
  last_synced_at?: string | null;
  /** Release 7.1B live-control columns (optional until migration applied). */
  live_home_score?: number | null;
  live_away_score?: number | null;
  live_home_penalties?: number | null;
  live_away_penalties?: number | null;
  actual_started_at?: string | null;
  actual_ended_at?: string | null;
  paused_at?: string | null;
  pause_total_seconds?: number | null;
  predicted_kickoff_at?: string | null;
  row_version?: number | null;
  /** Release 7.1.1 extra time (PREPARED SQL only; absent until applied). */
  extra_time_started_at?: string | null;
  extra_time_minutes?: number | null;
  extra_time_pause_base_seconds?: number | null;
  created_at: string;
  updated_at: string;
};

/** Release 7.1B — hash-only helper token (never contains plaintext). */
export type TournamentHelperTokenRow = {
  id: string;
  tournament_id: string;
  field_id: string;
  label: string;
  token_hash: string;
  expires_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

/** Release 7.1.1 P1 — fields granted to a helper token (multi-field access). */
export type TournamentHelperTokenFieldRow = {
  token_id: string;
  field_id: string;
};

/** Release 7.1E — live message (audience isolation enforced by RLS + server). */
export type TournamentLiveMessageRow = {
  id: string;
  tournament_id: string;
  category: "delay" | "info" | "emergency" | "helper" | "system";
  audience: "public" | "helpers" | "fields";
  field_id: string | null;
  title: string;
  body: string;
  status: "draft" | "published" | "withdrawn";
  pinned: boolean;
  publish_at: string | null;
  expires_at: string | null;
  withdrawn_at: string | null;
  surface_live: boolean;
  surface_arena: boolean;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type ActiveEmailTemplateRow = {
  id: string;
  subject: string;
  body: string;
};

export type TournamentPublicRosterRow = {
  application_id: string;
  club_name: string | null;
  team_name: string | null;
  age_group: string | null;
  birth_year: number | null;
  group_id: string | null;
  group_name: string | null;
  group_sort_order: number | null;
  club_id?: string | null;
  logo_url?: string | null;
  display_name?: string | null;
  display_name_manual_override?: boolean;
};

export type ApplicationRow = {
  id: string;
  tournament_id: string;
  club_id: string | null;
  team_id: string | null;
  submitted_by: string | null;
  club_name: string | null;
  club_city: string | null;
  team_name: string | null;
  age_group: string | null;
  birth_year: number | null;
  league: string | null;
  division: string | null;
  self_rated_strength: number | null;
  team_description: string | null;
  contact_first_name: string | null;
  contact_last_name: string | null;
  contact_role: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  alternative_phone: string | null;
  website: string | null;
  club_type: string | null;
  staff_count: number | null;
  notes: string | null;
  status: ApplicationStatusRow;
  payment_status: PaymentStatusRow;
  participation_fee: number | null;
  paid_at: string | null;
  archived_at: string | null;
  logo_url: string | null;
  logo_manual_override: boolean;
  display_name?: string | null;
  display_name_manual_override?: boolean;
  created_at: string;
  updated_at: string;
};

export type ApplicationPaymentAdminNoteRow = {
  application_id: string;
  payment_note: string | null;
  updated_at: string;
};

export type ApplicationReviewRow = {
  id: string;
  application_id: string;
  internal_category: InternalCategoryRow | null;
  internal_strength: number | null;
  internal_note: string | null;
  reviewed_by: string | null;
  created_at: string;
  updated_at: string;
};

export type EmailTemplateRow = {
  id: string;
  name: string;
  subject: string;
  body: string;
  type: EmailTemplateTypeRow;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type NewsPostRow = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  image_url: string | null;
  published_at: string | null;
  featured: boolean;
  tournament_id: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

export type PartnerRow = {
  id: string;
  name: string;
  logo_url: string | null;
  website_url: string | null;
  description?: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type TournamentPartnerRow = {
  id: string;
  tournament_id: string;
  partner_id: string;
  role?: "main" | "partner";
  sort_order?: number;
  show_live?: boolean;
  show_public?: boolean;
  show_pdf?: boolean;
  show_poster?: boolean;
  created_at: string;
};

export type AppSettingRow = {
  id: string;
  key: string;
  value: Json;
  description: string | null;
  updated_at: string;
  updated_by: string | null;
};

export type AdminNavSeenStateRow = {
  user_id: string;
  nav_key: "applications" | "cancellations";
  seen_until: string;
  seen_id: string;
  updated_at: string;
};

export type InboxProcessingStatusRow = "open" | "in_progress" | "done";

export type InboxMailboxRow = {
  id: string;
  label: string;
  folder: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type InboxSyncStateRow = {
  mailbox_id: string;
  folder: string;
  uidvalidity: number | null;
  cursor_uid: number;
  backfill_cutoff_at: string | null;
  backfill_complete: boolean;
  last_synced_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  lock_token: string | null;
  lock_acquired_at: string | null;
  lock_expires_at: string | null;
  updated_at: string;
};

export type InboxMessageRow = {
  id: string;
  mailbox_id: string;
  folder: string;
  uidvalidity: number;
  imap_uid: number;
  message_id_header: string | null;
  in_reply_to: string | null;
  references_header: string | null;
  thread_key: string;
  from_address: string;
  from_name: string;
  to_addresses: Json;
  cc_addresses: Json;
  subject: string;
  sent_at: string | null;
  received_at: string;
  snippet: string;
  body_text: string | null;
  body_html_sanitized: string | null;
  has_attachments: boolean;
  size_bytes: number | null;
  imap_flags: Json;
  is_unread_local: boolean;
  processing_status: InboxProcessingStatusRow;
  processed_at: string | null;
  processed_by: string | null;
  synced_at: string;
  created_at: string;
  updated_at: string;
};

export type InboxAttachmentRow = {
  id: string;
  message_id: string;
  part_index: number;
  filename: string;
  content_type: string | null;
  size_bytes: number;
  content_id: string | null;
  storage_path: string | null;
  checksum_sha256: string | null;
  stored: boolean;
  skip_reason: string | null;
  retry_count: number;
  last_repair_at: string | null;
  last_repair_error: string | null;
  created_at: string;
  updated_at: string;
};

export type InboxStorageLeaseRow = {
  storage_path: string;
  mailbox_id: string;
  message_id: string | null;
  attachment_id: string | null;
  lock_token: string | null;
  committed: boolean;
  created_at: string;
};

export type EmailLogStatusRow = "sent" | "failed" | "skipped";

export type EmailLogRow = {
  id: string;
  application_id: string | null;
  template_id: string | null;
  template_type: EmailTemplateTypeRow | null;
  to_email: string;
  subject: string | null;
  body: string | null;
  status: EmailLogStatusRow;
  error: string | null;
  provider: string | null;
  provider_message_id: string | null;
  communication_recipient_id: string | null;
  created_by: string | null;
  created_at: string;
};

export type TournamentCommunicationRow = {
  id: string;
  tournament_id: string;
  recipient_source: string;
  type: string;
  subject: string;
  body: string;
  important: boolean;
  require_confirmation: boolean;
  recipient_filter: string;
  status: string;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  idempotency_key: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  sent_at: string | null;
  archived_at: string | null;
};

export type CommunicationRecipientRow = {
  id: string;
  communication_id: string;
  application_id: string | null;
  team_directory_entry_id: string | null;
  recipient_email: string;
  recipient_team_name: string;
  recipient_club_name: string | null;
  recipient_contact_first_name: string | null;
  send_status: string;
  sent_at: string | null;
  confirmed_at: string | null;
  email_log_id: string | null;
  error_message: string | null;
  created_at: string;
};

export type CommunicationConfirmationTokenRow = {
  id: string;
  communication_recipient_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
};

export type SecureAccessTokenRow = {
  id: string;
  application_id: string;
  purpose: "cancellation" | "communication_confirm";
  token_hash: string;
  expires_at: string;
  used_at: string | null;
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

export type CancellationRequestRow = {
  id: string;
  application_id: string;
  requested_by_type: "club" | "external";
  reason: string | null;
  is_late_request: boolean;
  status: "pending" | "confirmed" | "rejected";
  requested_at: string;
  decided_at: string | null;
  decided_by: string | null;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
};

export type CancellationEmailSendKeyRow = {
  cancellation_request_id: string;
  template_type: EmailTemplateTypeRow;
  created_at: string;
};

export type TournamentOccupancyRow = {
  slug: string;
  max_teams: number | null;
  confirmed_teams: number;
  waiting_list_count: number;
  under_review_count: number;
  new_count: number;
};

export type RbacRoleRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  is_platform_role: boolean;
  is_system: boolean;
  created_at: string;
};

export type RbacPermissionRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: string;
  created_at: string;
};

export type RbacUserRoleRow = {
  id: string;
  user_id: string;
  role_id: string;
  club_id: string | null;
  assigned_by: string | null;
  assigned_at: string;
};

export type RbacUserTeamAssignmentRow = {
  id: string;
  user_id: string;
  team_id: string;
  assigned_by: string | null;
  assigned_at: string;
};

export type RbacUserPermissionOverrideRow = {
  user_id: string;
  permission_id: string;
  granted: boolean;
  assigned_by: string | null;
  assigned_at: string;
};

export type UserInvitationRow = {
  id: string;
  email: string;
  invited_by: string | null;
  invited_at: string;
  accepted_at: string | null;
  expires_at: string;
  status: "pending" | "accepted" | "expired" | "cancelled";
  auth_user_id: string | null;
  profile_id: string | null;
  last_sent_at: string;
  metadata: Json;
  created_at: string;
  updated_at: string;
};

export type AdminAuditLogRow = {
  id: string;
  actor_user_id: string | null;
  target_user_id: string | null;
  action: string;
  metadata: Json;
  created_at: string;
};

type ForeignKey = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

type Table<Row, Insert, Update, Relations extends ForeignKey[] = []> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: Relations;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        Partial<ProfileRow> & { id: string },
        Partial<ProfileRow>,
        [
          {
            foreignKeyName: "profiles_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ]
      >;
      clubs: Table<ClubRow, Partial<ClubRow> & { name: string }, Partial<ClubRow>>;
      teams: Table<
        TeamRow,
        Partial<TeamRow> & { club_id: string; name: string },
        Partial<TeamRow>,
        [
          {
            foreignKeyName: "teams_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournaments: Table<
        TournamentRow,
        Partial<TournamentRow> & {
          slug: string;
          name: string;
          age_group: string;
          date: string;
        },
        Partial<TournamentRow>
      >;
      applications: Table<
        ApplicationRow,
        Partial<ApplicationRow> & {
          tournament_id: string;
        },
        Partial<ApplicationRow>,
        [
          {
            foreignKeyName: "applications_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "applications_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
        ]
      >;
      application_payment_admin_notes: Table<
        ApplicationPaymentAdminNoteRow,
        Partial<ApplicationPaymentAdminNoteRow> & {
          application_id: string;
        },
        Partial<ApplicationPaymentAdminNoteRow>,
        [
          {
            foreignKeyName: "application_payment_admin_notes_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: true;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ]
      >;
      rbac_roles: Table<RbacRoleRow, Partial<RbacRoleRow> & { key: string; name: string }, Partial<RbacRoleRow>>;
      rbac_permissions: Table<
        RbacPermissionRow,
        Partial<RbacPermissionRow> & { key: string; name: string; category: string },
        Partial<RbacPermissionRow>
      >;
      rbac_role_permissions: Table<
        { role_id: string; permission_id: string },
        { role_id: string; permission_id: string },
        { role_id?: string; permission_id?: string }
      >;
      rbac_user_roles: Table<
        RbacUserRoleRow,
        Partial<RbacUserRoleRow> & { user_id: string; role_id: string },
        Partial<RbacUserRoleRow>
      >;
      rbac_user_team_assignments: Table<
        RbacUserTeamAssignmentRow,
        Partial<RbacUserTeamAssignmentRow> & { user_id: string; team_id: string },
        Partial<RbacUserTeamAssignmentRow>
      >;
      rbac_user_permission_overrides: Table<
        RbacUserPermissionOverrideRow,
        Partial<RbacUserPermissionOverrideRow> & {
          user_id: string;
          permission_id: string;
          granted: boolean;
        },
        Partial<RbacUserPermissionOverrideRow>
      >;
      user_invitations: Table<
        UserInvitationRow,
        Partial<UserInvitationRow> & { email: string; status: UserInvitationRow["status"] },
        Partial<UserInvitationRow>
      >;
      admin_audit_log: Table<
        AdminAuditLogRow,
        Partial<AdminAuditLogRow> & { action: string },
        Partial<AdminAuditLogRow>
      >;
      application_reviews: Table<
        ApplicationReviewRow,
        Partial<ApplicationReviewRow> & { application_id: string },
        Partial<ApplicationReviewRow>,
        [
          {
            foreignKeyName: "application_reviews_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: true;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ]
      >;
      email_templates: Table<
        EmailTemplateRow,
        Partial<EmailTemplateRow> & {
          name: string;
          subject: string;
          body: string;
          type: EmailTemplateTypeRow;
        },
        Partial<EmailTemplateRow>
      >;
      news_posts: Table<
        NewsPostRow,
        Partial<NewsPostRow> & {
          title: string;
          slug: string;
          excerpt: string;
          content: string;
        },
        Partial<NewsPostRow>,
        [
          {
            foreignKeyName: "news_posts_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
        ]
      >;
      partners: Table<
        PartnerRow,
        Partial<PartnerRow> & { name: string },
        Partial<PartnerRow>
      >;
      tournament_partners: Table<
        TournamentPartnerRow,
        Partial<TournamentPartnerRow> & {
          tournament_id: string;
          partner_id: string;
        },
        Partial<TournamentPartnerRow>,
        [
          {
            foreignKeyName: "tournament_partners_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_partners_partner_id_fkey";
            columns: ["partner_id"];
            isOneToOne: false;
            referencedRelation: "partners";
            referencedColumns: ["id"];
          },
        ]
      >;
      team_directory_entries: Table<
        TeamDirectoryEntryRow,
        Partial<TeamDirectoryEntryRow> & {
          club_name: string;
          team_name: string;
          norm_club_name: string;
          norm_team_name: string;
          norm_age_group: string;
        },
        Partial<TeamDirectoryEntryRow>,
        [
          {
            foreignKeyName: "team_directory_entries_source_application_id_fkey";
            columns: ["source_application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "team_directory_entries_club_id_fkey";
            columns: ["club_id"];
            isOneToOne: false;
            referencedRelation: "clubs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "team_directory_entries_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ]
      >;
      app_settings: Table<
        AppSettingRow,
        Partial<AppSettingRow> & { key: string },
        Partial<AppSettingRow>
      >;
      admin_nav_seen_state: Table<
        AdminNavSeenStateRow,
        Partial<AdminNavSeenStateRow> & {
          user_id: string;
          nav_key: AdminNavSeenStateRow["nav_key"];
          seen_until: string;
          seen_id: string;
        },
        Partial<AdminNavSeenStateRow>
      >;
      inbox_mailboxes: Table<
        InboxMailboxRow,
        Partial<InboxMailboxRow> & { label?: string; folder?: string },
        Partial<InboxMailboxRow>
      >;
      inbox_sync_state: Table<
        InboxSyncStateRow,
        Partial<InboxSyncStateRow> & { mailbox_id: string },
        Partial<InboxSyncStateRow>,
        [
          {
            foreignKeyName: "inbox_sync_state_mailbox_id_fkey";
            columns: ["mailbox_id"];
            isOneToOne: true;
            referencedRelation: "inbox_mailboxes";
            referencedColumns: ["id"];
          },
        ]
      >;
      inbox_messages: Table<
        InboxMessageRow,
        Partial<InboxMessageRow> & {
          mailbox_id: string;
          folder: string;
          uidvalidity: number;
          imap_uid: number;
          thread_key: string;
          received_at: string;
        },
        Partial<InboxMessageRow>,
        [
          {
            foreignKeyName: "inbox_messages_mailbox_id_fkey";
            columns: ["mailbox_id"];
            isOneToOne: false;
            referencedRelation: "inbox_mailboxes";
            referencedColumns: ["id"];
          },
        ]
      >;
      inbox_attachments: Table<
        InboxAttachmentRow,
        Partial<InboxAttachmentRow> & {
          message_id: string;
          filename: string;
        },
        Partial<InboxAttachmentRow>,
        [
          {
            foreignKeyName: "inbox_attachments_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "inbox_messages";
            referencedColumns: ["id"];
          },
        ]
      >;
      inbox_storage_leases: Table<
        InboxStorageLeaseRow,
        Partial<InboxStorageLeaseRow> & {
          storage_path: string;
          mailbox_id: string;
        },
        Partial<InboxStorageLeaseRow>
      >;
      email_logs: Table<
        EmailLogRow,
        Partial<EmailLogRow> & { to_email: string; status: EmailLogStatusRow },
        Partial<EmailLogRow>,
        [
          {
            foreignKeyName: "email_logs_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_logs_template_id_fkey";
            columns: ["template_id"];
            isOneToOne: false;
            referencedRelation: "email_templates";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "email_logs_communication_recipient_id_fkey";
            columns: ["communication_recipient_id"];
            isOneToOne: false;
            referencedRelation: "communication_recipients";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_communications: Table<
        TournamentCommunicationRow,
        Partial<TournamentCommunicationRow> & {
          tournament_id: string;
          type: string;
          subject: string;
          body: string;
          recipient_filter: string;
        },
        Partial<TournamentCommunicationRow>,
        [
          {
            foreignKeyName: "tournament_communications_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
        ]
      >;
      communication_recipients: Table<
        CommunicationRecipientRow,
        Partial<CommunicationRecipientRow> & {
          communication_id: string;
          recipient_email: string;
          recipient_team_name: string;
        },
        Partial<CommunicationRecipientRow>,
        [
          {
            foreignKeyName: "communication_recipients_communication_id_fkey";
            columns: ["communication_id"];
            isOneToOne: false;
            referencedRelation: "tournament_communications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "communication_recipients_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "communication_recipients_team_directory_entry_id_fkey";
            columns: ["team_directory_entry_id"];
            isOneToOne: false;
            referencedRelation: "team_directory_entries";
            referencedColumns: ["id"];
          },
        ]
      >;
      communication_confirmation_tokens: Table<
        CommunicationConfirmationTokenRow,
        Partial<CommunicationConfirmationTokenRow> & {
          communication_recipient_id: string;
          token_hash: string;
          expires_at: string;
        },
        Partial<CommunicationConfirmationTokenRow>,
        [
          {
            foreignKeyName: "communication_confirmation_tokens_communication_recipient_id_fkey";
            columns: ["communication_recipient_id"];
            isOneToOne: true;
            referencedRelation: "communication_recipients";
            referencedColumns: ["id"];
          },
        ]
      >;
      secure_access_tokens: Table<
        SecureAccessTokenRow,
        Partial<SecureAccessTokenRow> & {
          application_id: string;
          purpose: SecureAccessTokenRow["purpose"];
          token_hash: string;
          expires_at: string;
        },
        Partial<SecureAccessTokenRow>,
        [
          {
            foreignKeyName: "secure_access_tokens_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ]
      >;
      cancellation_requests: Table<
        CancellationRequestRow,
        Partial<CancellationRequestRow> & {
          application_id: string;
          requested_by_type: CancellationRequestRow["requested_by_type"];
        },
        Partial<CancellationRequestRow>,
        [
          {
            foreignKeyName: "cancellation_requests_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ]
      >;
      cancellation_email_send_keys: Table<
        CancellationEmailSendKeyRow,
        Partial<CancellationEmailSendKeyRow> & {
          cancellation_request_id: string;
          template_type: EmailTemplateTypeRow;
        },
        Partial<CancellationEmailSendKeyRow>,
        [
          {
            foreignKeyName: "cancellation_email_send_keys_cancellation_request_id_fkey";
            columns: ["cancellation_request_id"];
            isOneToOne: false;
            referencedRelation: "cancellation_requests";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_groups: Table<
        TournamentGroupRow,
        Partial<TournamentGroupRow> & { tournament_id: string; name: string },
        Partial<TournamentGroupRow>,
        [
          {
            foreignKeyName: "tournament_groups_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_group_members: Table<
        TournamentGroupMemberRow,
        Partial<TournamentGroupMemberRow> & {
          group_id: string;
          application_id?: string | null;
          external_team_id?: string | null;
        },
        Partial<TournamentGroupMemberRow>,
        [
          {
            foreignKeyName: "tournament_group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "tournament_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_group_members_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: true;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_group_members_external_team_id_fkey";
            columns: ["external_team_id"];
            isOneToOne: true;
            referencedRelation: "tournament_external_teams";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_external_teams: Table<
        TournamentExternalTeamRow,
        Partial<TournamentExternalTeamRow> & {
          tournament_id: string;
          external_id: string;
          name: string;
        },
        Partial<TournamentExternalTeamRow>,
        [
          {
            foreignKeyName: "tournament_external_teams_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_external_teams_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_fields: Table<
        TournamentFieldRow,
        Partial<TournamentFieldRow> & { tournament_id: string; name: string },
        Partial<TournamentFieldRow>,
        [
          {
            foreignKeyName: "tournament_fields_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_goal_ticker_settings: Table<{ tournament_id: string; animation: boolean; history: boolean; sponsor_mode: "main" | "fixed" | "rotate" | "none"; sponsor_ids: string[] }, { tournament_id: string; animation: boolean; history: boolean; sponsor_mode: "main" | "fixed" | "rotate" | "none"; sponsor_ids: string[] }, { animation?: boolean; history?: boolean; sponsor_mode?: "main" | "fixed" | "rotate" | "none"; sponsor_ids?: string[] }>;
      tournament_goal_ticker_fields: Table<{ field_id: string; enabled: boolean; sponsor_mode: "main" | "fixed" | "rotate" | "none" | null; sponsor_ids: string[] }, never, never>;
      tournament_matches: Table<
        TournamentMatchRow,
        Partial<TournamentMatchRow> & {
          tournament_id: string;
          home_application_id?: string | null;
          away_application_id?: string | null;
        },
        Partial<TournamentMatchRow>,
        [
          {
            foreignKeyName: "tournament_matches_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_matches_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "tournament_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_matches_field_id_fkey";
            columns: ["field_id"];
            isOneToOne: false;
            referencedRelation: "tournament_fields";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_helper_tokens: Table<
        TournamentHelperTokenRow,
        never,
        never,
        [
          {
            foreignKeyName: "tournament_helper_tokens_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_helper_tokens_field_id_fkey";
            columns: ["field_id"];
            isOneToOne: false;
            referencedRelation: "tournament_fields";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_helper_token_fields: Table<
        TournamentHelperTokenFieldRow,
        never,
        never,
        [
          {
            foreignKeyName: "tournament_helper_token_fields_token_id_fkey";
            columns: ["token_id"];
            isOneToOne: false;
            referencedRelation: "tournament_helper_tokens";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_helper_token_fields_field_id_fkey";
            columns: ["field_id"];
            isOneToOne: false;
            referencedRelation: "tournament_fields";
            referencedColumns: ["id"];
          },
        ]
      >;
      tournament_live_messages: Table<
        TournamentLiveMessageRow,
        Partial<TournamentLiveMessageRow> &
          Pick<
            TournamentLiveMessageRow,
            "tournament_id" | "category" | "audience" | "title" | "body"
          >,
        Partial<TournamentLiveMessageRow>,
        [
          {
            foreignKeyName: "tournament_live_messages_tournament_id_fkey";
            columns: ["tournament_id"];
            isOneToOne: false;
            referencedRelation: "tournaments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tournament_live_messages_field_id_fkey";
            columns: ["field_id"];
            isOneToOne: false;
            referencedRelation: "tournament_fields";
            referencedColumns: ["id"];
          },
        ]
      >;
    };
    Views: Record<string, never>;
    Functions: {
      issue_tournament_helper_token: {
        Args: {
          p_tournament_id: string;
          p_field_id: string;
          p_label: string;
          p_token_hash: string;
          p_expires_at: string;
        };
        Returns: Json;
      };
      /** Release 7.1.1 P1 (multi-field) — missing until the migration is applied. */
      issue_tournament_helper_token_multi: {
        Args: {
          p_tournament_id: string;
          p_field_ids: string[];
          p_label: string;
          p_token_hash: string;
          p_expires_at: string;
        };
        Returns: Json;
      };
      revoke_tournament_helper_token: {
        Args: { p_token_id: string };
        Returns: Json;
      };
      revoke_all_tournament_helper_tokens: {
        Args: { p_tournament_id: string };
        Returns: Json;
      };
      renew_tournament_helper_token: {
        Args: {
          p_token_id: string;
          p_new_token_hash: string;
          p_expires_at: string;
        };
        Returns: Json;
      };
      exchange_tournament_helper_token: {
        Args: {
          p_token_hash: string;
          p_session_hash: string;
          p_session_ttl_seconds?: number;
        };
        Returns: Json;
      };
      resolve_helper_session: {
        Args: { p_session_hash: string };
        Returns: Json;
      };
      get_group_auto_finish: { Args: { p_tournament_id: string }; Returns: Json };
      set_group_auto_finish: { Args: { p_tournament_id: string; p_enabled: boolean }; Returns: Json };
      spectator_try_lease: { Args: { p_session_id: string; p_limit: number }; Returns: Json };
      helper_start_matches_together: {
        Args: {
          p_session_hash: string;
          p_match_ids: string[];
          p_expected_row_versions: number[];
        };
        Returns: Json;
      };
      helper_start_match: {
        Args: {
          p_session_hash: string;
          p_match_id: string;
          p_expected_row_version: number;
        };
        Returns: Json;
      };
      get_public_bambini_sponsor_snapshot: { Args: { p_tournament_id: string }; Returns: Json };
      helper_get_bambini_sponsor: { Args: { p_session_hash: string; p_field_id: string }; Returns: Json };
      helper_save_bambini_sponsor: { Args: { p_session_hash: string; p_field_id: string; p_enabled: boolean; p_auto_start: boolean; p_auto_half: boolean; p_auto_break: boolean; p_sponsor_id: string | null }; Returns: boolean };
      helper_present_bambini_sponsor: { Args: { p_session_hash: string; p_field_id: string }; Returns: Json };
      match_center_public_snapshot: { Args: { p_tournament_id: string }; Returns: Json };
      match_center_helper_snapshot: { Args: { p_session_hash: string; p_field_id: string }; Returns: Json };
      match_center_helper_action: { Args: { p_session_hash: string; p_field_id: string; p_match_id: string | null; p_expected_started_at: string | null; p_operation: string; p_event_id: string | null; p_kind: string | null; p_side: string | null }; Returns: Json };
      get_public_goal_ticker_snapshot: { Args: { p_tournament_id: string }; Returns: Json };
      helper_set_goal_ticker_field: { Args: { p_session_hash: string; p_field_id: string; p_enabled: boolean; p_sponsor_mode: "main" | "fixed" | "rotate" | "none" | null; p_sponsor_ids: string[] }; Returns: boolean };
      helper_set_live_score_with_goal: { Args: { p_session_hash: string; p_match_id: string; p_expected_row_version: number; p_live_home_score: number; p_live_away_score: number; p_goal_side: "home" | "away" }; Returns: Json };
      helper_set_live_score: {
        Args: {
          p_session_hash: string;
          p_match_id: string;
          p_expected_row_version: number;
          p_live_home_score: number;
          p_live_away_score: number;
          p_live_home_penalties?: number | null;
          p_live_away_penalties?: number | null;
        };
        Returns: Json;
      };
      helper_pause_resume_match: {
        Args: {
          p_session_hash: string;
          p_match_id: string;
          p_expected_row_version: number;
          p_pause: boolean;
        };
        Returns: Json;
      };
      helper_finish_match: {
        Args: {
          p_session_hash: string;
          p_match_id: string;
          p_expected_row_version: number;
          p_home_score?: number | null;
          p_away_score?: number | null;
          p_decided_by?: string;
          p_home_penalties?: number | null;
          p_away_penalties?: number | null;
        };
        Returns: Json;
      };
      helper_assign_knockout_participants: {
        Args: {
          p_session_hash: string;
          p_match_id: string;
          p_expected_row_version: number;
          p_home_application_id: string | null;
          p_home_external_team_id: string | null;
          p_away_application_id: string | null;
          p_away_external_team_id: string | null;
        };
        Returns: Json;
      };
      helper_reset_live_match_to_unplayed: {
        Args: {
          p_session_hash: string;
          p_match_id: string;
          p_expected_row_version: number;
        };
        Returns: Json;
      };
      /** Release 7.1.1 PREPARED SQL only — missing until Owner-Freigabe apply. */
      helper_start_extra_time: {
        Args: {
          p_session_hash: string;
          p_match_id: string;
          p_expected_row_version: number;
        };
        Returns: Json;
      };
      admin_start_match: {
        Args: {
          p_match_id: string;
          p_expected_row_version: number;
        };
        Returns: Json;
      };
      admin_pause_resume_match: {
        Args: {
          p_match_id: string;
          p_expected_row_version: number;
          p_pause: boolean;
        };
        Returns: Json;
      };
      admin_set_live_score: {
        Args: {
          p_match_id: string;
          p_expected_row_version: number;
          p_live_home_score: number;
          p_live_away_score: number;
          p_live_home_penalties?: number | null;
          p_live_away_penalties?: number | null;
        };
        Returns: Json;
      };
      finish_live_match_result: {
        Args: {
          p_match_id: string;
          p_expected_row_version: number;
          p_home_score?: number | null;
          p_away_score?: number | null;
          p_decided_by?: string;
          p_home_penalties?: number | null;
          p_away_penalties?: number | null;
        };
        Returns: Json;
      };
      apply_knockout_control_writes: {
        Args: {
          p_tournament_id: string;
          p_writes: Json;
        };
        Returns: Json;
      };
      apply_emergency_schedule_patches: {
        Args: {
          p_tournament_id: string;
          p_patches: Json;
          p_membership?: Json | null;
        };
        Returns: Json;
      };
      assert_field_has_no_other_live_match: {
        Args: {
          p_tournament_id: string;
          p_field_id: string;
          p_except_match_id: string;
        };
        Returns: undefined;
      };
      reset_match_result_to_unplayed: {
        Args: {
          p_match_id: string;
          p_expected_row_version: number;
          p_clear_knockout_participants?: boolean;
        };
        Returns: Json;
      };
      reset_tournament_results_to_unplayed: {
        Args: {
          p_tournament_id: string;
          p_confirmed: boolean;
        };
        Returns: Json;
      };
      current_club_id: { Args: Record<string, never>; Returns: string | null };
      current_profile_role: { Args: Record<string, never>; Returns: UserRoleRow };
      is_admin: { Args: Record<string, never>; Returns: boolean };
      is_super_admin: { Args: Record<string, never>; Returns: boolean };
      is_profile_active: { Args: Record<string, never>; Returns: boolean };
      has_rbac_permission: {
        Args: { p_permission: string; p_club_id?: string | null; p_team_id?: string | null };
        Returns: boolean;
      };
      apply_champions_league_league_phase: {
        Args: {
          p_tournament_id: string;
          p_expected_updated_at: string;
          p_league_matches_per_team: number;
          p_knockout_cutoff: number;
          p_restrict_same_club: boolean;
          p_confirm_replace: boolean;
          p_matches: Json;
        };
        Returns: Json;
      };
      apply_champions_league_knockout_plan: {
        Args: {
          p_tournament_id: string;
          p_expected_updated_at: string | null;
          p_matches: Json;
        };
        Returns: Json;
      };
      get_application_hard_delete_dependency_counts: {
        Args: { p_application_id: string };
        Returns: Json;
      };
      hard_delete_archived_communication: {
        Args: { p_communication_id: string };
        Returns: string;
      };
      set_tournament_partner_assignments: {
        Args: { p_tournament_id: string; p_partner_ids: string[] | null };
        Returns: string[];
      };
      set_tournament_sponsor_assignments: {
        Args: { p_tournament_id: string; p_assignments: Json };
        Returns: Json;
      };
      count_active_super_admins: {
        Args: { p_exclude_user_id?: string | null };
        Returns: number;
      };
      rbac_set_user_active: {
        Args: { p_user_id: string; p_is_active: boolean };
        Returns: undefined;
      };
      rbac_assign_user_role: {
        Args: { p_user_id: string; p_role_key: string; p_club_id?: string | null };
        Returns: undefined;
      };
      rbac_accept_pending_invitation: {
        Args: Record<string, never>;
        Returns: Array<{ invitation_id: string | null; outcome: string }>;
      };
      rbac_revoke_user_role: {
        Args: { p_user_id: string; p_role_key: string; p_club_id?: string | null };
        Returns: undefined;
      };
      rbac_assign_team: {
        Args: { p_user_id: string; p_team_id: string };
        Returns: undefined;
      };
      rbac_revoke_team: {
        Args: { p_user_id: string; p_team_id: string };
        Returns: undefined;
      };
      ensure_own_club: {
        Args: { p_name: string; p_city?: string | null; p_website?: string | null };
        Returns: string;
      };
      tournament_occupancy: {
        Args: Record<string, never>;
        Returns: TournamentOccupancyRow[];
      };
      tournament_public_roster: {
        Args: { p_slug: string };
        Returns: TournamentPublicRosterRow[];
      };
      club_logo_urls: {
        Args: { p_club_ids: string[] };
        Returns: Array<{ id: string; logo_url: string | null }>;
      };
      club_public_identity: {
        Args: { p_club_ids: string[] };
        Returns: Array<{ id: string; name: string | null; logo_url: string | null }>;
      };
      guest_application_allowed: {
        Args: { p_tournament_id: string };
        Returns: boolean;
      };
      create_guest_application: {
        Args: { p_payload: Json };
        Returns: string;
      };
      create_guest_applications: {
        Args: { p_payload: Json; p_team_names: string[] };
        Returns: string[];
      };
      create_club_applications: {
        Args: {
          p_tournament_id: string;
          p_team_ids: string[];
          p_payload: Json;
        };
        Returns: string[];
      };
      active_email_template: {
        Args: { p_type: EmailTemplateTypeRow };
        Returns: ActiveEmailTemplateRow[];
      };
      log_application_received_email: {
        Args: {
          p_application_id: string;
          p_to_email: string;
          p_template_id: string | null;
          p_subject: string | null;
          p_body: string | null;
          p_status: string;
          p_error: string | null;
          p_provider: string | null;
          p_provider_message_id: string | null;
        };
        Returns: undefined;
      };
      reserve_application_status_email_send: {
        Args: {
          p_application_id: string;
          p_template_type: EmailTemplateTypeRow;
        };
        Returns: string;
      };
      reserve_application_status_email_send_v2: {
        Args: {
          p_application_id: string;
          p_template_type: EmailTemplateTypeRow;
        };
        Returns: {
          decision: string;
          reservation_id: string | null;
        }[];
      };
      release_application_status_email_send: {
        Args: {
          p_application_id: string;
          p_template_type: EmailTemplateTypeRow;
        };
        Returns: undefined;
      };
      release_application_status_email_send_v2: {
        Args: {
          p_application_id: string;
          p_template_type: EmailTemplateTypeRow;
          p_reservation_id: string;
        };
        Returns: undefined;
      };
      claim_application_status_email_send_v2: {
        Args: {
          p_application_id: string;
          p_template_type: EmailTemplateTypeRow;
          p_reservation_id: string;
          p_provider_message_id: string;
        };
        Returns: boolean;
      };
      rotate_participation_cancellation_token: {
        Args: {
          p_application_id: string;
          p_token_hash: string;
          p_expires_at: string;
        };
        Returns: string;
      };
      store_secure_access_token: {
        Args: {
          p_application_id: string;
          p_purpose: "cancellation" | "communication_confirm";
          p_token_hash: string;
          p_expires_at: string;
        };
        Returns: string;
      };
      issue_guest_cancellation_recovery_token: {
        Args: {
          p_tournament_id: string;
          p_contact_email: string;
          p_club_name: string;
          p_team_name: string;
          p_token_hash: string;
          p_email_identifier_hash: string;
          p_tournament_email_identifier_hash: string;
          p_ip_identifier_hash?: string | null;
        };
        Returns: Array<{
          should_send: boolean;
          contact_email: string | null;
          contact_first_name: string | null;
          tournament_name: string | null;
          tournament_date: string | null;
          team_name: string | null;
          club_name: string | null;
        }>;
      };
      list_guest_cancellation_recovery_tournaments: {
        Args: Record<string, never>;
        Returns: Array<{
          id: string;
          name: string;
          date: string;
        }>;
      };
      revoke_secure_access_token_by_hash: {
        Args: {
          p_token_hash: string;
          p_purpose?: "cancellation" | "communication_confirm";
        };
        Returns: boolean;
      };
      validate_secure_access_token: {
        Args: {
          p_token_hash: string;
          p_purpose: "cancellation" | "communication_confirm";
        };
        Returns: Array<{
          token_id: string;
          application_id: string;
          tournament_name: string;
          team_name: string;
          tournament_date: string;
        }>;
      };
      get_external_participation_payment_by_token: {
        Args: {
          p_token_hash: string;
          p_purpose: "cancellation" | "communication_confirm";
        };
        Returns: Array<{
          payment_status: PaymentStatusRow;
          participation_fee: number | null;
          paid_at: string | null;
        }>;
      };
      submit_cancellation_request_external: {
        Args: {
          p_token_hash: string;
          p_reason: string;
        };
        Returns: string;
      };
      decide_cancellation_request: {
        Args: {
          p_request_id: string;
          p_decision: string;
          p_admin_note?: string | null;
        };
        Returns: undefined;
      };
      get_admin_nav_badge_counts: {
        Args: Record<string, never>;
        Returns: Array<{ nav_key: string; unread_count: number }>;
      };
      advance_admin_nav_seen_state: {
        Args: {
          p_nav_key: string;
          p_seen_until: string;
          p_seen_id: string;
        };
        Returns: boolean;
      };
      acquire_inbox_sync_lock: {
        Args: {
          p_mailbox_id: string;
          p_lock_token: string;
          p_ttl_seconds?: number;
        };
        Returns: boolean;
      };
      release_inbox_sync_lock: {
        Args: { p_mailbox_id: string; p_lock_token: string };
        Returns: boolean;
      };
      assert_inbox_sync_lock: {
        Args: { p_mailbox_id: string; p_lock_token: string };
        Returns: boolean;
      };
      advance_inbox_sync_cursor: {
        Args: {
          p_mailbox_id: string;
          p_lock_token: string;
          p_uidvalidity: number;
          p_cursor_uid: number;
          p_backfill_complete?: boolean | null;
          p_last_error?: string | null;
          p_success?: boolean;
        };
        Returns: boolean;
      };
      upsert_inbox_message_from_sync: {
        Args: {
          p_mailbox_id: string;
          p_lock_token: string;
          p_folder: string;
          p_uidvalidity: number;
          p_imap_uid: number;
          p_message_id_header: string | null;
          p_in_reply_to: string | null;
          p_references_header: string | null;
          p_thread_key: string;
          p_from_address: string;
          p_from_name: string;
          p_to_addresses: Json;
          p_cc_addresses: Json;
          p_subject: string;
          p_sent_at: string | null;
          p_received_at: string;
          p_snippet: string;
          p_body_text: string | null;
          p_body_html_sanitized: string | null;
          p_has_attachments: boolean;
          p_size_bytes: number | null;
          p_imap_flags: Json;
        };
        Returns: string;
      };
      set_inbox_message_local_state: {
        Args: {
          p_message_id: string;
          p_is_unread_local?: boolean | null;
          p_processing_status?: string | null;
        };
        Returns: boolean;
      };
      get_inbox_unread_count: {
        Args: Record<string, never>;
        Returns: number;
      };
      get_inbox_sync_status: {
        Args: Record<string, never>;
        Returns: Array<{
          mailbox_id: string;
          folder: string;
          uidvalidity: number | null;
          cursor_uid: number;
          backfill_complete: boolean;
          backfill_cutoff_at: string | null;
          last_synced_at: string | null;
          last_success_at: string | null;
          last_error: string | null;
        }>;
      };
      claim_inbox_sync_lock_for_mutation: {
        Args: { p_mailbox_id: string; p_lock_token: string };
        Returns: boolean;
      };
      upsert_inbox_attachment_from_sync: {
        Args: {
          p_mailbox_id: string;
          p_lock_token: string;
          p_message_id: string;
          p_part_index: number;
          p_filename: string;
          p_content_type: string | null;
          p_size_bytes: number;
          p_content_id: string | null;
          p_storage_path: string | null;
          p_checksum_sha256: string | null;
          p_stored: boolean;
          p_skip_reason: string | null;
        };
        Returns: Array<{
          attachment_id: string;
          previous_storage_path: string | null;
          kept_existing: boolean;
        }>;
      };
      register_inbox_storage_lease: {
        Args: {
          p_mailbox_id: string;
          p_lock_token: string;
          p_storage_path: string;
          p_message_id?: string | null;
          p_attachment_id?: string | null;
        };
        Returns: boolean;
      };
      commit_inbox_storage_lease: {
        Args: {
          p_mailbox_id: string;
          p_lock_token: string;
          p_storage_path: string;
        };
        Returns: boolean;
      };
      list_expired_inbox_storage_leases: {
        Args: { p_max_age_seconds?: number; p_limit?: number };
        Returns: Array<{ storage_path: string; mailbox_id: string }>;
      };
      delete_inbox_storage_lease: {
        Args: { p_storage_path: string };
        Returns: boolean;
      };
      mark_inbox_attachment_repair_attempt: {
        Args: {
          p_mailbox_id: string;
          p_lock_token: string;
          p_attachment_id: string;
          p_error_code?: string | null;
        };
        Returns: boolean;
      };
      reserve_cancellation_email_send: {
        Args: {
          p_cancellation_request_id: string;
          p_template_type: EmailTemplateTypeRow;
        };
        Returns: string;
      };
      reserve_external_cancellation_email_send: {
        Args: {
          p_token_hash: string;
          p_cancellation_request_id: string;
          p_template_type: EmailTemplateTypeRow;
        };
        Returns: string;
      };
      preview_communication_recipients: {
        Args: {
          p_tournament_id: string;
          p_communication_type: string;
          p_recipient_filter: string;
          p_application_ids?: string[] | null;
          p_recipient_source?: string;
          p_team_directory_entry_ids?: string[] | null;
        };
        Returns: Array<{
          application_id: string | null;
          team_directory_entry_id: string | null;
          recipient_email: string;
          recipient_team_name: string;
          recipient_club_name: string | null;
          recipient_contact_first_name: string | null;
        }>;
      };
      initiate_communication_send: {
        Args: {
          p_tournament_id: string;
          p_type: string;
          p_subject: string;
          p_body: string;
          p_important: boolean;
          p_recipient_filter: string;
          p_application_ids?: string[] | null;
          p_idempotency_key?: string | null;
          p_require_confirmation?: boolean;
          p_recipient_source?: string;
          p_team_directory_entry_ids?: string[] | null;
        };
        Returns: string;
      };
      issue_communication_confirmation_token: {
        Args: {
          p_communication_recipient_id: string;
          p_token_hash: string;
          p_expires_at: string;
        };
        Returns: string;
      };
      get_communication_receipt_context: {
        Args: {
          p_token_hash: string;
        };
        Returns: Array<{
          subject: string;
          body: string;
          tournament_name: string;
          team_name: string;
          confirmation_required: boolean;
          confirmed_at: string | null;
        }>;
      };
      confirm_communication_receipt: {
        Args: {
          p_token_hash: string;
        };
        Returns: Array<{
          confirmed_at: string;
          already_confirmed: boolean;
        }>;
      };
      reserve_communication_email_send: {
        Args: {
          p_communication_recipient_id: string;
        };
        Returns: string;
      };
      complete_communication_recipient: {
        Args: {
          p_recipient_id: string;
          p_send_status: string;
          p_email_log_id?: string | null;
          p_error_message?: string | null;
        };
        Returns: undefined;
      };
      finalize_communication: {
        Args: {
          p_communication_id: string;
        };
        Returns: undefined;
      };
      list_pending_communication_recipients: {
        Args: {
          p_communication_id: string;
        };
        Returns: Array<{
          id: string;
          application_id: string | null;
          team_directory_entry_id: string | null;
          recipient_email: string;
          recipient_team_name: string;
          recipient_club_name: string | null;
          recipient_contact_first_name: string | null;
        }>;
      };
      sync_mein_turnierplan_tournament: {
        Args: {
          p_tournament_id: string;
          p_payload: Json;
          p_overwrite_manual?: boolean;
        };
        Returns: Json;
      };
    };
    Enums: {
      user_role: UserRoleRow;
      application_status: ApplicationStatusRow;
      payment_status: PaymentStatusRow;
      tournament_status: TournamentStatusRow;
      internal_category: InternalCategoryRow;
      club_status: ClubStatusRow;
      email_template_type: EmailTemplateTypeRow;
    };
    CompositeTypes: Record<string, never>;
  };
};

export type ApplicationWithRelations = ApplicationRow & {
  clubs?: Pick<ClubRow, "id" | "name" | "city" | "website" | "contact_phone"> | null;
  teams?: Pick<
    TeamRow,
    | "id"
    | "name"
    | "age_group"
    | "birth_year"
    | "league"
    | "division"
    | "self_rated_strength"
    | "trainer_name"
  > | null;
  tournaments?: Pick<
    TournamentRow,
    "id" | "slug" | "name" | "age_group" | "date" | "location" | "status" | "max_teams"
  > | null;
  application_reviews?:
    | Pick<
        ApplicationReviewRow,
        "internal_category" | "internal_strength" | "internal_note" | "reviewed_by"
      >
    | Pick<
        ApplicationReviewRow,
        "internal_category" | "internal_strength" | "internal_note" | "reviewed_by"
      >[]
    | null;
};

