import { runExpiryAlertCheck } from './expiryApi.ts';

export interface WebhookConfig {
  url: string;
  label?: string;
  events: {
    stageChanged: boolean;
    expiryThreshold: boolean;
    transferLockChanged: boolean;
    weeklyDigest: boolean;
  };
  enabled: boolean;
}

export interface StageAlertRule {
  stage: 'registered' | 'grace_period' | 'redemption' | 'pending_delete' | 'final_countdown' | 'available';
  daysThreshold: number;
  alertEnabled: boolean;
}

export async function dispatchWebhookPayload(
  webhook: WebhookConfig,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const enabled = webhook.enabled && (process.env.ENABLE_EXPIRY_ALERTS === 'true' || webhook.url.startsWith('https://'));
  if (!enabled || !webhook.url) {
    return { ok: false, error: 'Webhook dispatch is Local/Paused or URL is invalid.' };
  }

  try {
    const res = await fetch(webhook.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(webhook.label ? { 'X-Webhook-Label': webhook.label } : {}),
      },
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        source: 'TLDCheap-ExpiryRadar',
        ...payload,
      }),
    });

    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
  }
}

export function evaluateStageAlerts(
  domain: string,
  expiryDate: string,
  stage: 'registered' | 'grace_period' | 'redemption' | 'pending_delete' | 'final_countdown' | 'available',
  rules: StageAlertRule[]
): boolean {
  const rule = rules.find((r) => r.stage === stage);
  if (!rule || !rule.alertEnabled) return false;

  const alerts = runExpiryAlertCheck([{ domain, expiryDate }], true);
  return alerts.some((a) => a.thresholdHit === rule.daysThreshold || (rule.stage === 'registered' && rule.daysThreshold > 0));
}
