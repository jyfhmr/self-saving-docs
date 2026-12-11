export type Role = 'admin' | 'usuario';
export type FileKind = 'image' | 'video' | 'pdf' | 'document';
export type SortOrder = 'recent' | 'oldest';
export type UploadStatus = 'queued' | 'presigning' | 'uploading' | 'confirming' | 'done' | 'error' | 'cancelled';

export interface Usage {
  used_bytes: number;
  pending_bytes: number;
  quota_bytes: number;
  percent: number;
}

export interface User {
  id: number;
  email: string;
  role: Role;
  quota_gb: number;
  created_at: string | null;
  usage: Usage;
}

export interface LoginResponse {
  token: string;
  expires_at: string;
  user: User;
}

export interface Folder {
  id: number;
  name: string;
  parent_id: number | null;
  file_count: number;
  size_bytes: number;
  created_at: string | null;
}

export interface FileItem {
  id: number;
  title: string | null;
  display_name: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  folder_id: number | null;
  kind: FileKind;
  status: 'pending' | 'ready';
  preview_url: string | null;
  preview_expires_at: string | null;
  created_at: string | null;
  uploaded_at: string | null;
}

export interface FilePage {
  items: FileItem[];
  page: number;
  per_page: number;
  total: number;
  has_more: boolean;
}

export interface PresignResponse {
  file_id: number;
  upload_url: string;
  method: 'PUT';
  headers: Record<string, string>;
  expires_at: string;
  original_name: string;
}

export interface DownloadResponse {
  url: string;
  expires_at: string;
  filename: string;
}

export interface AdminUser {
  id: number;
  email: string;
  role: Role;
  quota_gb: number;
  quota_bytes: number;
  used_bytes: number;
  percent: number;
  file_count: number;
  pending_count: number;
  created_at: string | null;
}

export interface AdminStats {
  usage: {
    used_bytes: number;
    ready_bytes: number;
    pending_bytes: number;
    quota_bytes: number;
    percent: number;
  };
  counts: {
    files: number;
    folders: number;
    users: number;
    admins: number;
  };
  r2: R2Estimate;
}

export interface R2Estimate {
  month: string;
  storage_gb: number;
  class_a_ops: number;
  class_b_ops: number;
  billable: {
    storage_gb: number;
    class_a_ops: number;
    class_b_ops: number;
  };
  costs: {
    storage_usd: number;
    class_a_usd: number;
    class_b_usd: number;
    egress_usd: number;
    gross_usd: number;
    net_usd: number;
    total_usd: number;
    free_tier_savings_usd: number;
  };
  pricing: {
    bytes_per_gb: number;
    storage_per_gb_month: number;
    class_a_per_million: number;
    class_b_per_million: number;
    free_storage_gb: number;
    free_class_a: number;
    free_class_b: number;
    egress: number;
  };
  formulas: string[];
  notes: string[];
}

export interface ApiErrorBody {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}
