export interface FocusLampQrPayload {
  type: 'focuslamp';
  deviceId: string;
  model: 'FL-01';
  setupId: string;
  pairingToken: string;
}

export type SmartDeviceQrResult =
  | { ok: true; payload: FocusLampQrPayload }
  | { ok: false; error: 'invalid-format' | 'missing-fields' };

export function parseFocusLampQr(rawValue: string): SmartDeviceQrResult {
  const raw = rawValue.trim();
  if (!raw) return { ok: false, error: 'invalid-format' };

  let parsed: Record<string, unknown> | null = null;

  try {
    const json = JSON.parse(raw) as unknown;
    if (json && typeof json === 'object') parsed = json as Record<string, unknown>;
  } catch {
    try {
      const url = new URL(raw);
      if (url.protocol === 'focuslamp:' && url.hostname === 'pair') {
        parsed = {
          type: 'focuslamp',
          deviceId: url.searchParams.get('deviceId') ?? '',
          model: url.searchParams.get('model') ?? '',
          setupId: url.searchParams.get('setupId') ?? '',
          pairingToken: url.searchParams.get('pairingToken') ?? '',
        };
      }
    } catch {
      return { ok: false, error: 'invalid-format' };
    }
  }

  if (!parsed) return { ok: false, error: 'invalid-format' };

  const normalized = {
    type: parsed.type,
    deviceId: typeof parsed.deviceId === 'string' ? parsed.deviceId.trim() : '',
    model: parsed.model,
    setupId: typeof parsed.setupId === 'string' ? parsed.setupId.trim() : '',
    pairingToken:
      typeof parsed.pairingToken === 'string' ? parsed.pairingToken.trim() : '',
  };

  if (
    normalized.type !== 'focuslamp' ||
    normalized.model !== 'FL-01' ||
    !normalized.deviceId ||
    !normalized.setupId ||
    !normalized.pairingToken
  ) {
    return { ok: false, error: 'missing-fields' };
  }

  return {
    ok: true,
    payload: {
      type: 'focuslamp',
      deviceId: normalized.deviceId,
      model: 'FL-01',
      setupId: normalized.setupId,
      pairingToken: normalized.pairingToken,
    },
  };
}
