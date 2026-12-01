import { useEffect, useState, useCallback } from 'react';
import {
  LOCATION_UPDATED_EVENT,
  clearSavedLocation,
  readSavedLocation,
  requestUserLocation,
  syncGrantedUserLocation
} from '../utils/geolocation';

/**
 * Shared React hook keeping all pages & map cards synced with the user's current
 * or chosen location, automatically reading already-granted GPS permission on mount.
 */
export default function useUserLocation() {
  const [userLocation, setUserLocation] = useState(() => readSavedLocation());

  useEffect(() => {
    let mounted = true;

    const handleUpdate = (e) => {
      if (!mounted) return;
      setUserLocation(e?.detail ?? readSavedLocation());
    };

    window.addEventListener(LOCATION_UPDATED_EVENT, handleUpdate);

    if (!readSavedLocation()) {
      syncGrantedUserLocation().then((coords) => {
        if (mounted && coords) setUserLocation(coords);
      });
    }

    return () => {
      mounted = false;
      window.removeEventListener(LOCATION_UPDATED_EVENT, handleUpdate);
    };
  }, []);

  const refreshLocation = useCallback(async () => {
    const coords = await requestUserLocation({ timeout: 10000, maximumAge: 60000 });
    setUserLocation(coords);
    return coords;
  }, []);

  const resetLocation = useCallback(() => {
    clearSavedLocation();
    setUserLocation(null);
  }, []);

  return { userLocation, refreshLocation, resetLocation };
}
