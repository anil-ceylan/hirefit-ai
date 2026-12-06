import { coarsenBrowserCoordinates } from "../../lib/opportunityRadar/location/primitives.js";

const failure = code => Object.assign(new Error(code), { code });

export function getApproximateBrowserLocation() {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.reject(failure("GEOLOCATION_UNAVAILABLE"));
  }

  return new Promise((resolve, reject) => {
    try {
      navigator.geolocation.getCurrentPosition(
        position => {
          try {
            const point = coarsenBrowserCoordinates({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            });

            resolve({
              approximate_latitude: point.latitude,
              approximate_longitude: point.longitude,
            });
          } catch {
            reject(failure("GEOLOCATION_INVALID_POSITION"));
          }
        },
        error => {
          const code = error?.code === 1
            ? "GEOLOCATION_DENIED"
            : error?.code === 2
              ? "GEOLOCATION_UNAVAILABLE"
              : error?.code === 3
                ? "GEOLOCATION_TIMEOUT"
                : "GEOLOCATION_FAILED";

          reject(failure(code));
        },
        {
          enableHighAccuracy: false,
          timeout: 12000,
          maximumAge: 0,
        }
      );
    } catch {
      reject(failure("GEOLOCATION_FAILED"));
    }
  });
}