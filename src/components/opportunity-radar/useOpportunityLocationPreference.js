import { useCallback, useEffect, useRef, useState } from "react";
import {
  deleteLocationPreference,
  getLocationPreference,
  saveLocationPreference,
  setLocationPreferenceEnabled,
} from "../../utils/opportunityLocationClient.js";

export function useOpportunityLocationPreference({ getApiAuthHeaders }) {
  const [data, setData] = useState({
    status: "loading",
    preference: null,
    error: null,
  });
  const [busy, setBusy] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [version, setVersion] = useState(0);

  const epoch = useRef(0);
  const writing = useRef(null);
  const lock = useRef(false);

  useEffect(() => {
    const generation = ++epoch.current;
    const controller = new AbortController();

    setData({
      status: "loading",
      preference: null,
      error: null,
    });
    setMutationError(null);

    getLocationPreference(getApiAuthHeaders, { signal: controller.signal })
      .then(preference => {
        if (epoch.current !== generation) return;

        setData({
          status: "ready",
          preference,
          error: null,
        });
      })
      .catch(error => {
        if (epoch.current !== generation || error?.code === "CANCELLED") return;

        setData({
          status: "error",
          preference: null,
          error,
        });
      });

    return () => {
      if (epoch.current === generation) epoch.current = generation + 1;
      controller.abort();
      writing.current?.abort();
    };
  }, [getApiAuthHeaders, version]);

  const reload = useCallback(() => {
    if (!lock.current) setVersion(value => value + 1);
  }, []);

  const runMutation = async (operation, task) => {
    if (lock.current) return null;

    lock.current = true;
    const generation = epoch.current;
    const controller = new AbortController();

    writing.current = controller;
    setBusy(operation);
    setMutationError(null);

    try {
      const preference = await task(controller.signal);

      if (epoch.current !== generation) return preference;

      setData({
        status: "ready",
        preference,
        error: null,
      });

      return preference;
    } catch (error) {
      if (epoch.current === generation && error?.code !== "CANCELLED") {
        setMutationError(error);
      }

      throw error;
    } finally {
      if (epoch.current === generation) {
        lock.current = false;
        writing.current = null;
        setBusy(null);
      }
    }
  };

  const save = input =>
    runMutation("saving", signal =>
      saveLocationPreference(getApiAuthHeaders, input, { signal })
    );

  const setEnabled = enabled =>
    runMutation(enabled ? "enabling" : "disabling", signal =>
      setLocationPreferenceEnabled(getApiAuthHeaders, enabled, { signal })
    );

  const removePreference = async () => {
    if (lock.current) return null;

    lock.current = true;
    const generation = epoch.current;
    const controller = new AbortController();

    writing.current = controller;
    setBusy("deleting");
    setMutationError(null);

    try {
      await deleteLocationPreference(getApiAuthHeaders, {
        signal: controller.signal,
      });

      if (epoch.current === generation) {
        setData({
          status: "ready",
          preference: null,
          error: null,
        });
      }

      return null;
    } catch (error) {
      if (epoch.current === generation && error?.code !== "CANCELLED") {
        setMutationError(error);
      }

      throw error;
    } finally {
      if (epoch.current === generation) {
        lock.current = false;
        writing.current = null;
        setBusy(null);
      }
    }
  };

  return {
    ...data,
    busy,
    mutationError,
    reload,
    save,
    setEnabled,
    removePreference,
  };
}