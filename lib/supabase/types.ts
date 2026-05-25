export type Plan = 'trial' | 'starter' | 'enterprise';
export type Role = 'owner' | 'admin' | 'member';
export type IngestStatus = 'success' | 'failed' | 'partial';
export type TriggeredBy = 'github-action' | 'developer-cli' | 'manual';

export interface Workspace {
  id: string;
  slug: string;
  name: string;
  github_org: string | null;
  plan: Plan;
  trial_ends_at: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  latest_markdown_path: string | null;
  latest_markdown_generated_at: string | null;
  created_at: string;
  created_by: string | null;
}

export interface User {
  id: string;
  github_username: string;
  github_id: number;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

export interface WorkspaceMember {
  workspace_id: string;
  user_id: string;
  role: Role;
  invited_by: string | null;
  joined_at: string;
}

export interface Repo {
  id: string;
  workspace_id: string;
  origin_url: string;
  display_name: string;
  default_branch: string;
  last_ingested_at: string | null;
  last_commit_sha: string | null;
  filer_version: string | null;
  stale_after_days: number;
  created_at: string;
}

export interface Node {
  id: string;
  workspace_id: string;
  repo_id: string;
  node_id: string;
  type: string;
  payload: Record<string, unknown>;
  severity: string | null;
  category: string | null;
  verified: boolean;
  scope: string[];
  tags: string[];
  conflict_group_id: string | null;
  origin_created_at: string;
  origin_updated_at: string;
  ingested_at: string;
}

export interface Ingest {
  id: string;
  workspace_id: string;
  repo_id: string;
  commit_sha: string | null;
  branch: string;
  nodes_added: number;
  nodes_updated: number;
  nodes_removed: number;
  status: IngestStatus;
  error_message: string | null;
  triggered_by: TriggeredBy;
  triggered_by_user: string | null;
  filer_version: string | null;
  duration_ms: number | null;
  created_at: string;
}

export interface AccessToken {
  id: string;
  workspace_id: string;
  name: string;
  token_hash: string;
  token_prefix: string;
  created_by: string;
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}
