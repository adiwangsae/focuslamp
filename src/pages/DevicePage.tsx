import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Cpu,
  LampDesk,
  QrCode,
  Smartphone,
  Sun,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AnimatedCollapse,
  StaggerGrid,
  StaggerItem,
} from '../components/motion/MotionPrimitives';
import { StatusBadge } from '../components/common/StatePrimitives';
import { useApp } from '../contexts/AppContext';
import { DeviceConnectionStatus } from '../types';
import { parseFocusLampQr } from '../utils/smartDeviceQr';

export const DevicePage: React.FC = () => {
  const {
    copy,
    language,
    device,
    pairDevice,
    unpairDevice,
  } = useApp();

  const [techExpanded, setTechExpanded] = useState(false);
  const [hardwareProbeChecked, setHardwareProbeChecked] = useState(false);
  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [pairMode, setPairMode] = useState<'scan' | 'manual'>('scan');
  const [manualHardwareId, setManualHardwareId] = useState('');
  const [manualSetupId, setManualSetupId] = useState('');
  const [manualPairingToken, setManualPairingToken] = useState('');
  const [pairError, setPairError] = useState('');
  const [pairing, setPairing] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStatus, setCameraStatus] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const connectionLabelMap: Record<DeviceConnectionStatus, string> = {
    Connected: copy.common.connected,
    Disconnected: copy.common.disconnected,
    Connecting: copy.common.connecting,
    Reconnecting: copy.common.reconnecting,
    'Connection Failed': copy.common.connectionFailed,
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const handlePairPayload = async (
    hardwareId: string,
    setupId: string,
    pairingToken: string
  ) => {
    setPairing(true);
    setPairError('');
    const result = await pairDevice({
      hardwareId,
      deviceName: 'FocusLamp FL-01',
      setupId,
      pairingToken,
    });
    setPairing(false);
    stopCamera();

    if (!result.ok) {
      setPairError(
        result.error ??
          (language === 'id'
            ? 'Perangkat gagal dipasangkan.'
            : 'Device pairing failed.')
      );
      return;
    }

    setPairModalOpen(false);
  };

  const handleScannedQr = async (rawValue: string) => {
    const parsed = parseFocusLampQr(rawValue);
    if (!parsed.ok) {
      setPairError(
        parsed.error === 'missing-fields'
          ? language === 'id'
            ? 'QR tidak lengkap. Pastikan menggunakan QR resmi FocusLamp FL-01.'
            : 'The QR is incomplete. Use the official FocusLamp FL-01 QR.'
          : language === 'id'
            ? 'Format QR tidak dikenali.'
            : 'Unrecognized QR format.'
      );
      return;
    }

    await handlePairPayload(
      parsed.payload.deviceId,
      parsed.payload.setupId,
      parsed.payload.pairingToken
    );
  };

  const startCamera = async () => {
    setPairError('');
    setCameraStatus(
      language === 'id'
        ? 'Meminta izin kamera...'
        : 'Requesting camera permission...'
    );

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('');
      setPairError(
        language === 'id'
          ? 'Pemindaian kamera tidak tersedia di platform ini. Gunakan Setup Manual.'
          : 'Camera scanning is unavailable on this platform. Use Manual Setup.'
      );
      setPairMode('manual');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setCameraStatus(
        language === 'id'
          ? 'Arahkan kamera ke QR FocusLamp.'
          : 'Point the camera at the FocusLamp QR.'
      );

      const BarcodeDetectorCtor = (
        window as typeof window & {
          BarcodeDetector?: new (options?: {
            formats?: string[];
          }) => {
            detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
          };
        }
      ).BarcodeDetector;

      if (!BarcodeDetectorCtor) {
        setCameraStatus(
          language === 'id'
            ? 'WebView ini belum mendukung pembacaan QR otomatis. Gunakan Setup Manual.'
            : 'This WebView does not support automatic QR decoding. Use Manual Setup.'
        );
        setPairMode('manual');
        stopCamera();
        return;
      }

      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      let stopped = false;
      const scanLoop = async () => {
        if (stopped || !videoRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) {
            stopped = true;
            await handleScannedQr(codes[0].rawValue);
            return;
          }
        } catch {
          // Keep the live preview active and let the next scan attempt retry.
        }
        window.setTimeout(() => {
          void scanLoop();
        }, 350);
      };
      void scanLoop();
    } catch {
      setCameraActive(false);
      setCameraStatus('');
      setPairError(
        language === 'id'
          ? 'Izin kamera ditolak atau kamera tidak tersedia.'
          : 'Camera permission was denied or the camera is unavailable.'
      );
    }
  };

  useEffect(() => {
    if (pairModalOpen && pairMode === 'scan') void startCamera();
    if (!pairModalOpen) stopCamera();
  }, [pairModalOpen, pairMode]);

  const pairModal = pairModalOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-pair-title"
      className="fixed inset-0 z-[140] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <div className="fl-panel max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="device-pair-title" className="fl-type-card text-[var(--fl-text)]">
              {language === 'id'
                ? 'Pasangkan FocusLamp'
                : 'Pair FocusLamp'}
            </h2>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)]">
              {language === 'id'
                ? 'QR perangkat digunakan untuk identitas dan autentikasi pairing.'
                : 'The device QR provides identity and pairing authentication.'}
            </p>
          </div>
          <button
            type="button"
            aria-label={language === 'id' ? 'Tutup' : 'Close'}
            onClick={() => {
              stopCamera();
              setPairModalOpen(false);
            }}
            className="fl-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--fl-muted)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-[var(--fl-surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setPairMode('scan')}
            className={`fl-btn min-h-10 rounded-xl px-3 text-sm font-semibold ${
              pairMode === 'scan'
                ? 'bg-[var(--fl-surface)] text-[var(--fl-text)] shadow-sm'
                : 'text-[var(--fl-muted)]'
            }`}
          >
            <Camera className="mr-2 inline h-4 w-4" aria-hidden="true" />
            {language === 'id' ? 'Pindai QR' : 'Scan QR'}
          </button>
          <button
            type="button"
            onClick={() => setPairMode('manual')}
            className={`fl-btn min-h-10 rounded-xl px-3 text-sm font-semibold ${
              pairMode === 'manual'
                ? 'bg-[var(--fl-surface)] text-[var(--fl-text)] shadow-sm'
                : 'text-[var(--fl-muted)]'
            }`}
          >
            <QrCode className="mr-2 inline h-4 w-4" aria-hidden="true" />
            {language === 'id' ? 'Setup Manual' : 'Manual Setup'}
          </button>
        </div>

        {pairMode === 'scan' ? (
          <div className="mt-5">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[var(--fl-border)] bg-black">
              <video
                ref={videoRef}
                muted
                playsInline
                className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive && (
                <div className="absolute inset-0 flex items-center justify-center text-center text-white/80">
                  <Camera className="h-8 w-8" aria-hidden="true" />
                </div>
              )}
            </div>
            {cameraStatus && (
              <p role="status" className="fl-type-support mt-3 text-center text-[var(--fl-muted)]">
                {cameraStatus}
              </p>
            )}
          </div>
        ) : (
          <form
            className="mt-5 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void handlePairPayload(
                manualHardwareId.trim(),
                manualSetupId.trim(),
                manualPairingToken.trim()
              );
            }}
          >
            <label className="block">
              <span className="fl-type-label text-[var(--fl-text)]">Device ID</span>
              <input
                value={manualHardwareId}
                onChange={(event) => setManualHardwareId(event.target.value)}
                className="fl-input mt-2 w-full"
                required
                minLength={3}
                maxLength={120}
                placeholder="FL01-..."
              />
            </label>
            <label className="block">
              <span className="fl-type-label text-[var(--fl-text)]">Setup ID</span>
              <input
                value={manualSetupId}
                onChange={(event) => setManualSetupId(event.target.value)}
                className="fl-input mt-2 w-full"
                required
                minLength={3}
                maxLength={120}
              />
            </label>
            <label className="block">
              <span className="fl-type-label text-[var(--fl-text)]">Pairing Token</span>
              <input
                type="password"
                value={manualPairingToken}
                onChange={(event) => setManualPairingToken(event.target.value)}
                className="fl-input mt-2 w-full"
                required
                minLength={16}
                maxLength={512}
              />
            </label>
            <button
              type="submit"
              disabled={pairing}
              className="fl-btn-primary w-full"
            >
              {pairing
                ? language === 'id'
                  ? 'Memvalidasi...'
                  : 'Validating...'
                : language === 'id'
                  ? 'Daftarkan Perangkat'
                  : 'Register Device'}
            </button>
          </form>
        )}

        {pairError && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
            {pairError}
          </div>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface-subtle)] p-3 text-xs text-[var(--fl-muted)]">
          <Wifi className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {language === 'id'
              ? 'Provisioning Wi-Fi dan komunikasi ESP32 belum tersedia sampai firmware dan endpoint lokal diberikan. Tidak ada password Wi-Fi yang disimpan atau status koneksi palsu yang ditampilkan.'
              : 'Wi-Fi provisioning and ESP32 communication remain unavailable until firmware and a local endpoint are provided. Wi-Fi passwords are not stored and no fake connection status is shown.'}
          </span>
        </div>
      </div>
    </div>
  ) : null;

  // Disconnected view when no real FocusLamp companion hardware is paired
  if (!device.connected) {
    return (
      <>
        {pairModal}
        <StaggerGrid className="space-y-8">
        <StaggerItem className="flex flex-col items-center justify-between gap-3 text-center lg:flex-row lg:items-end lg:text-left">
          <div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
              <h1 className="fl-type-page">{copy.device.title}</h1>
              <StatusBadge tone="neutral">
                {language === 'id' ? 'Tidak Terhubung' : 'Not Connected'}
              </StatusBadge>
            </div>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)]">
              {language === 'id'
                ? 'Pasangkan dan kelola perangkat keras FocusLamp FL-01 Anda.'
                : 'Pair and manage your physical FocusLamp FL-01 companion hardware.'}
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <section
            data-testid="registered-no-device-panel"
            className="fl-panel p-6 sm:p-10"
          >
            <div className="mx-auto max-w-xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--fl-surface-subtle)] text-[var(--fl-muted)]">
                <WifiOff className="h-6 w-6" strokeWidth={1.5} aria-hidden="true" />
              </div>
              <h2 className="fl-type-section mt-4 text-[var(--fl-text)]">
                {language === 'id'
                  ? 'Belum Ada Perangkat Terhubung'
                  : 'No Device Connected'}
              </h2>
              <p className="fl-type-body mt-2 text-[var(--fl-muted)]">
                {language === 'id'
                  ? 'Belum ada lampu fisik FocusLamp FL-01 yang terpasang di akun ini. Data sensor langsung, lux cahaya sekitar, dan status dock tidak tersedia sebelum perangkat asli terhubung melalui Wi-Fi.'
                  : 'No physical FocusLamp FL-01 lamp is paired to this account yet. Live sensor readings, ambient light levels, and dock telemetry are unavailable until real hardware connects over Wi-Fi.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setPairModalOpen(true)}
                  className="fl-btn-primary"
                >
                  <QrCode className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {language === 'id' ? 'Pasangkan Perangkat' : 'Pair Device'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setHardwareProbeChecked(true)}
                  className="fl-btn-primary"
                >
                  <Wifi className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {language === 'id'
                      ? 'Periksa Koneksi Perangkat'
                      : 'Check Hardware Connection'}
                  </span>
                </button>
                <Link to="/focus" className="fl-btn-secondary">
                  <span>
                    {language === 'id'
                      ? 'Mulai Fokus (Mode Timer)'
                      : 'Start Focus (Timer Mode)'}
                  </span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </Link>
              </div>

              {hardwareProbeChecked && (
                <div
                  role="status"
                  data-testid="hardware-probe-result"
                  className="fl-card-soft fl-type-support mt-6 p-4 text-left text-[var(--fl-muted)]"
                >
                  <p className="font-semibold text-[var(--fl-text)]">
                    {language === 'id'
                      ? 'Tidak ada perangkat FocusLamp FL-01 yang terdeteksi'
                      : 'No paired FocusLamp FL-01 hardware detected'}
                  </p>
                  <p className="mt-1">
                    {language === 'id'
                      ? 'Pastikan unit FocusLamp FL-01 dinyalakan dan aplikasi pendamping aktif. Sementara itu, semua sesi fokus dan analitik tetap berjalan penuh melalui mode Timer Perangkat Lunak di halaman Fokus.'
                      : 'Ensure your FocusLamp FL-01 unit is powered on with a compatible companion bridge. In the meantime, all focus sessions and study analytics remain fully available in Software Timer mode from the Focus tab.'}
                  </p>
                </div>
              )}
            </div>
          </section>
        </StaggerItem>

        <StaggerItem>
          <section className="fl-card rounded-2xl p-6 text-center lg:text-left">
            <div className="flex items-center justify-center gap-2 lg:justify-start">
              <Cpu className="h-4 w-4 text-[var(--fl-primary)]" strokeWidth={1.5} aria-hidden="true" />
              <h2 className="fl-type-card">
                {language === 'id' ? 'Status Telemetri Perangkat' : 'Hardware Telemetry Availability'}
              </h2>
            </div>
            <dl className="fl-type-body mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-[var(--fl-border)]/65 bg-[var(--fl-surface-subtle)] p-4">
                <dt className="fl-type-label text-[var(--fl-muted)]">
                  {copy.device.connectionLabel}
                </dt>
                <dd className="fl-type-section mt-1.5 text-[var(--fl-muted)]">
                  {copy.common.disconnected}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--fl-border)]/65 bg-[var(--fl-surface-subtle)] p-4">
                <dt className="fl-type-label text-[var(--fl-muted)]">
                  {copy.device.dockLabel}
                </dt>
                <dd className="fl-type-section mt-1.5 text-[var(--fl-muted)]">
                  {language === 'id' ? 'Tidak tersedia' : 'Unavailable'}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--fl-border)]/65 bg-[var(--fl-surface-subtle)] p-4">
                <dt className="fl-type-label text-[var(--fl-muted)]">
                  {copy.device.ambientLabel}
                </dt>
                <dd className="fl-type-section mt-1.5 text-[var(--fl-muted)]">
                  {language === 'id' ? 'Tidak tersedia' : 'Unavailable'}
                </dd>
              </div>
            </dl>
          </section>
        </StaggerItem>
        </StaggerGrid>
      </>
    );
  }

  const connectionTone =
    device.connectionStatus === 'Connected'
      ? 'sage'
      : device.connectionStatus === 'Connecting' || device.connectionStatus === 'Reconnecting'
      ? 'primary'
      : 'danger';

  return (
    <>
      {pairModal}
      <StaggerGrid className="space-y-8">
      <StaggerItem className="flex flex-col items-center justify-between gap-4 text-center lg:flex-row lg:items-end lg:text-left">
        <div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
            <h1 className="fl-type-page">{copy.device.title}</h1>
            <StatusBadge tone={connectionTone}>
              {connectionLabelMap[device.connectionStatus]}
            </StatusBadge>
          </div>
          <p className="fl-type-support mt-1 text-[var(--fl-muted)]">
            {copy.device.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void unpairDevice();
          }}
          className="fl-btn-secondary"
        >
          <WifiOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>{language === 'id' ? 'Hapus Perangkat' : 'Remove Device'}</span>
        </button>
      </StaggerItem>

      {/* Status Grid with Varied Visual Weight */}
      <StaggerItem>
        <div className="grid grid-cols-1 gap-5 text-center lg:grid-cols-3 lg:text-left">
          <div className="fl-card-elevated p-5">
            <div className="fl-type-label flex items-center justify-center gap-2 text-[var(--fl-muted)] lg:justify-between">
              <span>{copy.device.connectionLabel}</span>
              {device.connected ? (
                <Wifi className="h-4 w-4 text-[var(--fl-sage)]" strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <WifiOff className="h-4 w-4 text-red-600 dark:text-red-400" strokeWidth={1.5} aria-hidden="true" />
              )}
            </div>
            <p className="fl-type-section mt-2">{connectionLabelMap[device.connectionStatus]}</p>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)] tabular-nums">
              {device.connectionType} · {device.signalStrengthDbm} dBm
            </p>
          </div>

          <div className="fl-card-elevated p-5">
            <div className="fl-type-label flex items-center justify-center gap-2 text-[var(--fl-muted)] lg:justify-between">
              <span>{copy.device.dockLabel}</span>
              <Smartphone
                className={`h-4 w-4 ${device.phoneDocked ? 'text-[var(--fl-sage)]' : 'text-[#D99B38]'}`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>
            <p className="fl-type-section mt-2">
              {device.phoneDocked ? copy.common.docked : copy.common.notDocked}
            </p>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)]">
              {language === 'id'
                ? 'Sensor induktif / Hall dock'
                : 'Hall / inductive presence pad'}
            </p>
          </div>

          <div
            className={`fl-card-elevated relative overflow-hidden p-5 ${
              device.lampOn ? 'ring-1 ring-[#E5A94C]/50' : ''
            }`}
          >
            <div className="fl-type-label flex items-center justify-center gap-2 text-[var(--fl-muted)] lg:justify-between">
              <span>{copy.device.lampLabel}</span>
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                  device.lampOn
                    ? 'bg-[#FFE8B8]/75 text-[#8F590A] dark:bg-[#F5C26B]/20 dark:text-[#F5C26B]'
                    : 'bg-[var(--fl-surface-subtle)] text-[var(--fl-muted)]'
                }`}
              >
                <LampDesk className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
            </div>
            <p className="fl-type-section mt-2 tabular-nums">
              {device.lampOn
                ? `${copy.common.on} · ${device.lampBrightness}%`
                : copy.common.off}
            </p>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)] tabular-nums">
              {device.lampColorTempK}K {language === 'id' ? 'Suhu Warna' : 'Color Temperature'}
            </p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--fl-surface-subtle)]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  device.lampOn ? 'bg-[#E5A94C] dark:bg-[#F5C26B]' : 'bg-[var(--fl-border)]'
                }`}
                style={{ width: device.lampOn ? `${device.lampBrightness}%` : '0%' }}
              />
            </div>
          </div>

          <div className="fl-card p-5">
            <div className="fl-type-label flex items-center justify-center gap-2 text-[var(--fl-muted)] lg:justify-between">
              <span>{copy.device.presenceLabel}</span>
              <UserCheck
                className={`h-4 w-4 ${device.userPresent ? 'text-[var(--fl-sage)]' : 'text-[#D99B38]'}`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>
            <p className="fl-type-section mt-2">
              {device.userPresent ? copy.common.present : copy.common.away}
            </p>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)]">
              {language === 'id'
                ? 'Sensor jarak meja mmWave / IR'
                : 'mmWave / IR desk proximity'}
            </p>
          </div>

          <div className="fl-card p-5">
            <div className="fl-type-label flex items-center justify-center gap-2 text-[var(--fl-muted)] lg:justify-between">
              <span>{copy.device.ambientLabel}</span>
              <Sun className="h-4 w-4 text-[#D99B38] dark:text-[#F5C26B]" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="fl-type-section mt-2 tabular-nums">{device.ambientLightLux} lux</p>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)]">
              {device.ambientLightLux < 200
                ? language === 'id'
                  ? 'Cahaya ruangan rendah'
                  : 'Low ambient room light'
                : device.ambientLightLux < 450
                ? language === 'id'
                  ? 'Pencahayaan belajar seimbang'
                  : 'Balanced study illumination'
                : language === 'id'
                ? 'Lingkungan terang'
                : 'Bright daylight environment'}
            </p>
          </div>

          <div className="fl-card p-5">
            <div className="fl-type-label flex items-center justify-center gap-2 text-[var(--fl-muted)] lg:justify-between">
              <span>{copy.device.networkLabel}</span>
              <Wifi
                className={`h-4 w-4 ${
                  device.syncFailed
                    ? 'text-red-600 dark:text-red-400'
                    : device.wifiConnected
                    ? 'text-[var(--fl-sage)]'
                    : 'text-[var(--fl-muted)]'
                }`}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </div>
            <p className="fl-type-section mt-2">
              {device.syncFailed
                ? language === 'id'
                  ? 'Sinkronisasi Gagal'
                  : 'Sync Failed'
                : device.wifiConnected
                ? language === 'id'
                  ? 'Tersinkron'
                  : 'Synced'
                : 'Offline'}
            </p>
            <p className="fl-type-support mt-1 text-[var(--fl-muted)] tabular-nums">
              ID: {device.deviceId} · {device.firmwareVersion}
            </p>
          </div>
        </div>
      </StaggerItem>

      {/* Expandable Technical Details */}
      <StaggerItem>
        <section className="fl-card overflow-hidden">
          <button
            type="button"
            aria-expanded={techExpanded}
            onClick={() => setTechExpanded((v) => !v)}
            className="fl-btn fl-type-card flex w-full items-center justify-between px-6 py-4 text-left"
          >
            <span>{copy.device.techDetailsTitle}</span>
            {techExpanded ? (
              <ChevronUp className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>

          <AnimatedCollapse open={techExpanded}>
            <div className="fl-type-support border-t border-[var(--fl-border)] px-6 py-4 text-center text-[var(--fl-muted)] lg:text-left">
              <dl className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <dt className="font-semibold text-[var(--fl-text)]">
                    {language === 'id' ? 'Model Perangkat Keras' : 'Hardware Model'}
                  </dt>
                  <dd>
                    {language === 'id'
                      ? 'FocusLamp FL-01 · Unit telemetri Wi-Fi berbasis mikrokontroler'
                      : 'FocusLamp FL-01 · Wi-Fi microcontroller telemetry unit'}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--fl-text)]">
                    {language === 'id' ? 'Batas Timer Blok' : 'Block Timer Bounds'}
                  </dt>
                  <dd>
                    {language === 'id'
                      ? 'Jendela hitung mundur 1–60 menit; telemetri perangkat memerlukan koneksi Wi-Fi'
                      : '1–60 minute countdown window; device telemetry requires a Wi-Fi connection'}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--fl-text)]">
                    {language === 'id' ? 'Sensor Kehadiran & Dock' : 'Presence & Dock Sensors'}
                  </dt>
                  <dd>
                    {language === 'id'
                      ? 'Sakelar bantalan dock + sensor kehadiran jarak meja. Hanya mencatat posisi fisik—tidak pernah membaca perhatian kognitif.'
                      : 'Dock pad switch + desk proximity presence sensor. Measures physical presence and dock state only—never cognitive attention.'}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-[var(--fl-text)]">
                    {language === 'id' ? 'Cakupan Android DND' : 'Android DND Scope'}
                  </dt>
                  <dd>
                    {language === 'id'
                      ? 'Kontrol DND tingkat sistem OS memerlukan aplikasi pendamping seluler asli.'
                      : 'OS-level DND control requires a native mobile companion bridge.'}
                  </dd>
                </div>
              </dl>
            </div>
          </AnimatedCollapse>
        </section>
      </StaggerItem>
      </StaggerGrid>
    </>
  );
};
