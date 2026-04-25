const CHANNEL_READ_SCOPES = ["channels:read", "groups:read"] as const;
const USER_READ_SCOPES = ["users:read"] as const;
const USER_EMAIL_SCOPES = ["users:read.email"] as const;

export const THREADWATCH_REQUIRED_BOT_SCOPES = [
  "channels:history",
  "channels:read",
  "chat:write",
  "groups:read",
  "im:write",
  "reactions:read",
  "users:read",
  "users:read.email"
] as const;

export type WorkspaceScopeStatus = {
  installedScopes: string[];
  missingScopes: string[];
  hasChannelMetadataScopes: boolean;
  hasUserMetadataScopes: boolean;
  hasUserEmailScopes: boolean;
};

export const parseSlackScopes = (value: string | null | undefined): string[] => {
  if (!value) {
    return [];
  }

  return value
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
};

export const mergeSlackScopes = (
  providedScopes: string[],
  requiredScopes: readonly string[]
): string[] => {
  return Array.from(new Set([...providedScopes, ...requiredScopes])).sort((a, b) =>
    a.localeCompare(b)
  );
};

export const getWorkspaceScopeStatus = (
  installedScopesValue: string | null | undefined,
  requiredScopes: string[]
): WorkspaceScopeStatus => {
  const installedScopes = parseSlackScopes(installedScopesValue);
  const installedScopeSet = new Set(installedScopes);

  return {
    installedScopes,
    missingScopes: requiredScopes.filter((scope) => !installedScopeSet.has(scope)),
    hasChannelMetadataScopes: CHANNEL_READ_SCOPES.some((scope) => installedScopeSet.has(scope)),
    hasUserMetadataScopes: USER_READ_SCOPES.every((scope) => installedScopeSet.has(scope)),
    hasUserEmailScopes: USER_EMAIL_SCOPES.every((scope) => installedScopeSet.has(scope))
  };
};
