import { runExpiryAlertCheck } from './expiryApi.ts';

export interface ScheduledEvent {
  scheduledTime?: number;
  cron?: string;
}

export async function handleScheduledExpiryCron(
  event: ScheduledEvent,
  env?: Record<string, unknown>
): Promise<{ ok: boolean; evaluated: number; alertsTriggered: number }> {
  const enabled = env?.ENABLE_EXPIRY_ALERTS === 'true' || process.env.ENABLE_EXPIRY_ALERTS === 'true';
  if (!enabled) {
    return { ok: true, evaluated: 0, alertsTriggered: 0 };
  }

  // Scaffold scheduled check across monitored domains
  const mockMonitored = [
    { domain: 'example.com', expiryDate: new Date(Date.now() + 7 * 86400000).toISOString() },
  ];

  const alerts = runExpiryAlertCheck(mockMonitored, true);
  return {
    ok: true,
    evaluated: mockMonitored.length,
    alertsTriggered: alerts.length,
  };
}
