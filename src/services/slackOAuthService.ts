import { URLSearchParams } from "node:url";

type SlackOauthSuccess = {
  ok: true;
  access_token: string;
  token_type: string;
  scope?: string;
  bot_user_id?: string;
  app_id?: string;
  team: { id: string; name: string };
  enterprise?: { id: string; name: string } | null;
  authed_user?: { id: string } | null;
};

type SlackOauthFailure = {
  ok: false;
  error: string;
};

type SlackOauthResponse = SlackOauthSuccess | SlackOauthFailure;

export class SlackOAuthService {
  constructor(
    private readonly clientId: string,
    private readonly clientSecret: string,
    private readonly redirectUri: string
  ) {}

  buildInstallUrl(state: string, botScopes: string[], userScopes: string[]): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      state
    });

    if (botScopes.length > 0) {
      params.set("scope", botScopes.join(","));
    }

    if (userScopes.length > 0) {
      params.set("user_scope", userScopes.join(","));
    }

    return `https://slack.com/oauth/v2/authorize?${params.toString()}`;
  }

  async exchangeCode(code: string): Promise<SlackOauthSuccess> {
    const body = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      code,
      redirect_uri: this.redirectUri
    });

    const response = await fetch("https://slack.com/api/oauth.v2.access", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });

    if (!response.ok) {
      throw new Error(`Slack OAuth HTTP error: ${response.status}`);
    }

    const data = (await response.json()) as SlackOauthResponse;
    if (!data.ok) {
      throw new Error(`Slack OAuth failed: ${data.error}`);
    }

    return data;
  }
}
