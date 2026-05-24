-- =============================================================================
-- filer-cloud v1 initial schema
-- =============================================================================

-- workspaces — one per enterprise customer
CREATE TABLE workspaces (
  id                          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                        TEXT        NOT NULL UNIQUE,
  name                        TEXT        NOT NULL,
  github_org                  TEXT,
  plan                        TEXT        NOT NULL DEFAULT 'trial',
  trial_ends_at               TIMESTAMPTZ,
  stripe_customer_id          TEXT        UNIQUE,
  stripe_subscription_id      TEXT        UNIQUE,
  latest_markdown_path        TEXT,
  latest_markdown_generated_at TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by                  UUID
);

-- users — anyone who signed in via GitHub OAuth
CREATE TABLE users (
  id              UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  github_username TEXT        NOT NULL,
  github_id       BIGINT      NOT NULL UNIQUE,
  email           TEXT        NOT NULL,
  display_name    TEXT,
  avatar_url      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- workspace_members — who belongs to which workspace, with what role
CREATE TABLE workspace_members (
  workspace_id UUID        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role         TEXT        NOT NULL DEFAULT 'member',
  invited_by   UUID        REFERENCES users(id),
  joined_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, user_id)
);

-- repos — one per repo connected to a workspace
CREATE TABLE repos (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id     UUID        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  origin_url       TEXT        NOT NULL,
  display_name     TEXT        NOT NULL,
  default_branch   TEXT        NOT NULL DEFAULT 'main',
  last_ingested_at TIMESTAMPTZ,
  last_commit_sha  TEXT,
  filer_version    TEXT,
  stale_after_days INT         NOT NULL DEFAULT 14,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, origin_url)
);

-- nodes — denormalized typed nodes from all repos in a workspace
CREATE TABLE nodes (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id      UUID        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  repo_id           UUID        NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  node_id           TEXT        NOT NULL,
  type              TEXT        NOT NULL,
  payload           JSONB       NOT NULL,
  severity          TEXT,
  category          TEXT,
  verified          BOOLEAN     NOT NULL,
  scope             TEXT[]      NOT NULL,
  tags              TEXT[]      NOT NULL DEFAULT '{}',
  conflict_group_id UUID,
  origin_created_at TIMESTAMPTZ NOT NULL,
  origin_updated_at TIMESTAMPTZ NOT NULL,
  ingested_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (repo_id, node_id)
);

CREATE INDEX nodes_workspace_type_idx ON nodes (workspace_id, type);
CREATE INDEX nodes_conflict_idx       ON nodes (conflict_group_id) WHERE conflict_group_id IS NOT NULL;
CREATE INDEX nodes_severity_idx       ON nodes (workspace_id, severity, verified) WHERE type = 'security';

-- ingests — append-only audit trail of every push from a customer
CREATE TABLE ingests (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id       UUID        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  repo_id            UUID        NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  commit_sha         TEXT,
  branch             TEXT        NOT NULL,
  nodes_added        INT         NOT NULL DEFAULT 0,
  nodes_updated      INT         NOT NULL DEFAULT 0,
  nodes_removed      INT         NOT NULL DEFAULT 0,
  status             TEXT        NOT NULL,
  error_message      TEXT,
  triggered_by       TEXT        NOT NULL,
  triggered_by_user  UUID        REFERENCES users(id),
  filer_version      TEXT,
  duration_ms        INT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX ingests_workspace_created_idx ON ingests (workspace_id, created_at DESC);

-- access_tokens — workspace tokens for the GitHub Action / CLI to authenticate
CREATE TABLE access_tokens (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID        NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name         TEXT        NOT NULL,
  token_hash   TEXT        NOT NULL UNIQUE,
  token_prefix TEXT        NOT NULL,
  created_by   UUID        NOT NULL REFERENCES users(id),
  last_used_at TIMESTAMPTZ,
  expires_at   TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX access_tokens_workspace_idx ON access_tokens (workspace_id)
  WHERE revoked_at IS NULL;

-- =============================================================================
-- Row Level Security
-- =============================================================================

ALTER TABLE workspaces       ENABLE ROW LEVEL SECURITY;
ALTER TABLE users            ENABLE ROW LEVEL SECURITY;
ALTER TABLE workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE repos            ENABLE ROW LEVEL SECURITY;
ALTER TABLE nodes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingests          ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_tokens    ENABLE ROW LEVEL SECURITY;

-- workspaces: members can read; owners/admins can update
CREATE POLICY workspaces_member_read ON workspaces FOR SELECT TO authenticated
  USING (id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

CREATE POLICY workspaces_admin_write ON workspaces FOR UPDATE TO authenticated
  USING (id IN (
    SELECT workspace_id FROM workspace_members
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
  ));

-- repos, nodes, ingests: any member can read
CREATE POLICY repos_member_read ON repos FOR SELECT TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

CREATE POLICY nodes_member_read ON nodes FOR SELECT TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

CREATE POLICY ingests_member_read ON ingests FOR SELECT TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members WHERE user_id = auth.uid()
  ));

-- access_tokens: owners/admins only
CREATE POLICY tokens_admin_read ON access_tokens FOR SELECT TO authenticated
  USING (workspace_id IN (
    SELECT workspace_id FROM workspace_members
    WHERE user_id = auth.uid() AND role IN ('owner', 'admin')
  ));
