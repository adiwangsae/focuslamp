import { getApiConfig } from './apiClient';

export interface RemoteDevice {
  id: string;
  user_id: string;
  hardware_id: string;
  device_name: string;
  firmware_version: string;
  connected: boolean;
  connection_status: string;
  lamp_on: boolean;
  lamp_brightness: number;
  lamp_color_temp_k: number;
  phone_docked: boolean;
  user_present: boolean;
  ambient_light_lux: number;
  signal_strength_dbm: number;
  dnd_active: boolean;
  wifi_connected: boolean;
  last_sync_at: string | null;
  is_simulated: boolean;
}

export interface DevicePairPayload {
  hardware_id: string;
  device_name: string;
  firmware_version?: string;
  setup_id?: string;
  pairing_token?: string;
}

async function deviceRequest<T>(
  accessToken: string,
  path: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; data?: T; error?: string }> {
  const { baseUrl } = getApiConfig();
  if (!baseUrl) return { ok: false, error: 'Remote API not configured.' };

  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        ...(options.headers ?? {}),
      },
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const detail =
        data && typeof data.detail === 'string'
          ? data.detail
          : `HTTP ${response.status}`;
      return { ok: false, error: detail };
    }
    return { ok: true, data: data as T };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Network error',
    };
  }
}

export const deviceApi = {
  list(accessToken: string) {
    return deviceRequest<RemoteDevice[]>(accessToken, '/api/v1/devices');
  },
  pair(accessToken: string, payload: DevicePairPayload) {
    return deviceRequest<RemoteDevice>(accessToken, '/api/v1/devices/pair', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  unpair(accessToken: string, deviceId: string) {
    return deviceRequest<{ ok: boolean }>(
      accessToken,
      `/api/v1/devices/${encodeURIComponent(deviceId)}`,
      { method: 'DELETE' }
    );
  },
};
