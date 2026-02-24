import { useEffect, useRef, useState } from 'react';

export const useVersionCheck = (intervalMs = 60000) => {
  const currentVersion = useRef(null);
  const [nuevaVersion, setNuevaVersion] = useState(false);
  const reloadTimer = useRef(null);

  useEffect(() => {
    const checkVersion = async () => {
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`);
        if (!res.ok) return;
        const { version } = await res.json();

        if (currentVersion.current === null) {
          currentVersion.current = version;
        } else if (currentVersion.current !== version) {
          setNuevaVersion(true);
          // Recarga automática después de 8 segundos
          reloadTimer.current = setTimeout(() => {
            window.location.reload();
          }, 8000);
        }
      } catch (e) {
        // Sin conexión o version.json no existe, ignorar silenciosamente
      }
    };

    checkVersion();
    const interval = setInterval(checkVersion, intervalMs);
    return () => {
      clearInterval(interval);
      if (reloadTimer.current) clearTimeout(reloadTimer.current);
    };
  }, []);

  const recargarAhora = () => {
    if (reloadTimer.current) clearTimeout(reloadTimer.current);
    window.location.reload();
  };

  return { nuevaVersion, recargarAhora };
};