import type { LocationEvidence } from '../types';

export function captureDeviceGps(timeoutMs = 8000): Promise<LocationEvidence> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(new Error('Geolocation is not supported in this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          source: 'device-gps',
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy),
          capturedAt: new Date(pos.timestamp).toISOString(),
          label: 'Device GPS captured',
        });
      },
      (err) => {
        reject(new Error(err.message || 'Location permission denied or unavailable.'));
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 30000,
      }
    );
  });
}

export function createManualLocation(landmark: string): LocationEvidence {
  return {
    source: 'manual',
    capturedAt: new Date().toISOString(),
    label: landmark.trim() || 'Manual location',
  };
}

export function createDemoLocation(): LocationEvidence {
  return {
    source: 'demo',
    latitude: 12.9716,
    longitude: 77.5946,
    accuracyMeters: 25,
    capturedAt: new Date().toISOString(),
    label: 'Demo location (sample coordinates)',
  };
}
