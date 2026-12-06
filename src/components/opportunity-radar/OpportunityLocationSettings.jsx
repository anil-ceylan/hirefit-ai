import { useEffect, useRef, useState } from "react";
import {
  LOCATION_CONSENT_VERSION,
  LOCATION_RADII,
} from "../../../lib/opportunityRadar/location/preferenceValidation.js";
import { PILOT_PLACES } from "../../../lib/opportunityRadar/location/places.js";
import { useOpportunityLocationPreference } from "./useOpportunityLocationPreference.js";
import { getApproximateBrowserLocation } from "../../utils/opportunityBrowserLocation.js";

function preferenceLabel(preference, lang) {
  const tr = lang === "TR";

  if (!preference) return null;

  if (preference.source === "manual") {
    const place = PILOT_PLACES.find(item => item.place_id === preference.place_id);
    return place?.display_labels?.[lang] || preference.city || (tr ? "Seçili bölge" : "Selected area");
  }

  return tr ? "Yaklaşık konum" : "Approximate location";
}

function locationErrorMessage(error, lang) {
  const tr = lang === "TR";

  if (error?.code === "AUTH_REQUIRED") {
    return tr
      ? "Oturum doğrulanamadı. Tekrar giriş yapman gerekebilir."
      : "Your session could not be verified. You may need to sign in again.";
  }

  if (error?.code === "TIMEOUT") {
    return tr
      ? "Konum ayarları beklenenden uzun sürdü. Tekrar deneyebilirsin."
      : "Location settings took too long. Please try again.";
  }

  if (error?.code === "INVALID_LOCATION_PREFERENCE") {
    return tr
      ? "Konum tercihi doğrulanamadı. Seçimlerini kontrol et."
      : "The location preference could not be validated. Check your selections.";
  }

  return tr
    ? "Konum ayarları şu anda kullanılamıyor. Tekrar deneyebilirsin."
    : "Location settings are unavailable right now. Please try again.";
}

export default function OpportunityLocationSettings({
  getApiAuthHeaders,
  lang = "TR",
  onChanged,
}) {
  const tr = lang === "TR";
  const location = useOpportunityLocationPreference({ getApiAuthHeaders });

  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState("manual");
  const [browserPoint, setBrowserPoint] = useState(null);
  const [geoStatus, setGeoStatus] = useState("idle");
  const [geoError, setGeoError] = useState(null);
  const browserGeneration = useRef(0);

  useEffect(() => () => {
    browserGeneration.current += 1;
  }, []);
  const [dismissed, setDismissed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState(null);

  const [placeId, setPlaceId] = useState(PILOT_PLACES[0]?.place_id || "");
  const [radiusKm, setRadiusKm] = useState(25);
  const [includeRemote, setIncludeRemote] = useState(false);

  useEffect(() => {
    const preference = location.preference;

    if (!preference) return;

    if (preference.source === "manual" && preference.place_id) {
      setPlaceId(preference.place_id);
    }

    setRadiusKm(preference.radius_km);
    setIncludeRemote(preference.include_remote);
  }, [location.preference]);

  const notifyChanged = preference => {
    onChanged?.(preference);
  };

  const showManualForm = () => {
    browserGeneration.current += 1;
    setMode("manual");
    setBrowserPoint(null);
    setGeoStatus("idle");
    setGeoError(null);
    setFormError(null);
    setEditing(true);
  };

  const showBrowserForm = () => {
    browserGeneration.current += 1;
    setMode("browser");
    setBrowserPoint(null);
    setGeoStatus("idle");
    setGeoError(null);
    setFormError(null);
    setEditing(true);
  };

  const requestBrowserLocation = async () => {
    const generation = ++browserGeneration.current;
    setGeoStatus("loading");
    setGeoError(null);
    setBrowserPoint(null);

    try {
      const point = await getApproximateBrowserLocation();
      if (generation !== browserGeneration.current) return;
      setBrowserPoint(point);
      setGeoStatus("ready");
    } catch (error) {
      if (generation !== browserGeneration.current) return;
      setGeoError(error);
      setGeoStatus("error");
    }
  };
  const savePreference = async event => {
    event.preventDefault();
    setFormError(null);

    if (mode === "browser" && !browserPoint) return;

    const input = {
      source: mode,
      enabled: true,
      radius_km: Number(radiusKm),
      include_remote: includeRemote,
      consent_version: LOCATION_CONSENT_VERSION,
      ...(mode === "browser"
        ? browserPoint
        : { place_id: placeId }),
    };

    try {
      const preference = await location.save(input);
      browserGeneration.current += 1;
      setBrowserPoint(null);
      setEditing(false);
      setDismissed(false);
      notifyChanged(preference);
    } catch (error) {
      setFormError(error);
    }
  };

  const toggleEnabled = async () => {
    setFormError(null);

    try {
      const preference = await location.setEnabled(!location.preference.enabled);
      notifyChanged(preference);
    } catch (error) {
      setFormError(error);
    }
  };

  const remove = async () => {
    setFormError(null);

    try {
      await location.removePreference();
      setConfirmDelete(false);
      setEditing(false);
      notifyChanged(null);
    } catch (error) {
      setFormError(error);
    }
  };

  if (location.status === "loading") {
    return (
      <section className="hf-card hf-radar-location-settings" aria-busy="true">
        <p className="hf-radar-muted">
          {tr ? "Konum tercihin yükleniyor…" : "Loading your location preference…"}
        </p>
      </section>
    );
  }

  if (location.status === "error") {
    return (
      <section className="hf-card hf-radar-location-settings">
        <h2>{tr ? "Konum ayarları yüklenemedi" : "Location settings could not load"}</h2>
        <p>{locationErrorMessage(location.error, lang)}</p>
        <button type="button" className="hf-btn-secondary" onClick={location.reload}>
          {tr ? "Tekrar dene" : "Try again"}
        </button>
      </section>
    );
  }

  if (!location.preference && dismissed && !editing) return null;

  if (!location.preference && !editing) {
    return (
      <section className="hf-card hf-radar-location-settings">
        <div>
          <p className="hf-radar-eyebrow">{tr ? "Yakınımdaki fırsatlar" : "Nearby opportunities"}</p>
          <h2>{tr ? "Yakınındaki fırsatları da bulalım mı?" : "Want to find opportunities near you?"}</h2>
          <p className="hf-radar-muted">
            {tr
              ? "Arama bölgeni kaydederiz; konumunu sürekli takip etmeyiz."
              : "We save your search area; we do not continuously track your location."}
          </p>
        </div>

        <div className="hf-radar-actions">
          <button type="button" className="hf-btn-primary" onClick={showManualForm}>
            {tr ? "Şehir/bölge seç" : "Choose city/area"}
          </button>

          <button type="button" className="hf-btn-secondary" onClick={showBrowserForm}>
            {tr ? "Konumumu kullan" : "Use my location"}
          </button>
          <button type="button" className="hf-btn-secondary" onClick={() => setDismissed(true)}>
            {tr ? "Şimdilik geç" : "Not now"}
          </button>
        </div>
      </section>
    );
  }

  if (!editing) {
    const preference = location.preference;
    const label = preferenceLabel(preference, lang);

    return (
      <section className="hf-card hf-radar-location-settings">
        <div className="hf-radar-location-summary">
          <div>
            <p className="hf-radar-eyebrow">{tr ? "Arama bölgesi" : "Search area"}</p>
            <h2>{label}</h2>
            <p className="hf-radar-muted">
              {preference.radius_km} km
              {preference.include_remote
                ? (tr ? " · Uzaktan fırsatlar dahil" : " · Remote opportunities included")
                : ""}
              {!preference.enabled
                ? (tr ? " · Devre dışı" : " · Disabled")
                : ""}
            </p>
          </div>
        </div>

        {(formError || location.mutationError) && (
          <div className="hf-radar-notice" role="alert">
            {locationErrorMessage(formError || location.mutationError, lang)}
          </div>
        )}

        <div className="hf-radar-actions">
          {(
            <button
              type="button"
              className="hf-btn-secondary"
              disabled={Boolean(location.busy)}
              onClick={() => {
                setFormError(null);
                if (preference.source === "browser") showBrowserForm(); else showManualForm();
              }}
            >
              {tr ? "Düzenle" : "Edit"}
            </button>
          )}

          <button
            type="button"
            className="hf-btn-secondary"
            disabled={Boolean(location.busy)}
            onClick={toggleEnabled}
          >
            {preference.enabled
              ? (tr ? "Devre dışı bırak" : "Disable")
              : (tr ? "Etkinleştir" : "Enable")}
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              className="hf-btn-secondary"
              disabled={Boolean(location.busy)}
              onClick={() => setConfirmDelete(true)}
            >
              {tr ? "Konum tercihini sil" : "Remove location preference"}
            </button>
          ) : (
            <>
              <span className="hf-radar-muted">
                {tr ? "Kalıcı olarak silinsin mi?" : "Remove permanently?"}
              </span>

              <button
                type="button"
                className="hf-btn-secondary"
                disabled={Boolean(location.busy)}
                onClick={remove}
              >
                {tr ? "Evet, sil" : "Yes, remove"}
              </button>

              <button
                type="button"
                className="hf-btn-secondary"
                disabled={Boolean(location.busy)}
                onClick={() => setConfirmDelete(false)}
              >
                {tr ? "Vazgeç" : "Cancel"}
              </button>
            </>
          )}

          {location.busy && (
            <span role="status" className="hf-radar-muted">
              {tr ? "Güncelleniyor…" : "Updating…"}
            </span>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="hf-card hf-radar-location-settings">
      <form onSubmit={savePreference}>
        <p className="hf-radar-eyebrow">{tr ? "Arama bölgesi" : "Search area"}</p>
        <h2>{tr ? "Yakındaki fırsatları ayarla" : "Set nearby opportunities"}</h2>
        <div className="hf-radar-actions">
          <button type="button" className="hf-btn-secondary"
            aria-pressed={mode === "manual"}
            disabled={Boolean(location.busy)}
            onClick={showManualForm}>
            {tr ? "Şehir/bölge seç" : "Choose city/area"}
          </button>
          <button type="button" className="hf-btn-secondary"
            aria-pressed={mode === "browser"}
            disabled={Boolean(location.busy)}
            onClick={showBrowserForm}>
            {tr ? "Konumumu kullan" : "Use my location"}
          </button>
        </div>

        {mode === "browser" && (
          <div className="hf-radar-location-field">
            <p className="hf-radar-muted">
              {tr
                ? "Konumun yalnızca isteğin üzerine bir kez alınır. Kaydedilirse yaklaşık 0,01 derece hassasiyetinde saklanır; sürekli takip yapılmaz."
                : "Your location is requested once, only when you choose. If saved, it is rounded to about 0.01 degrees; continuous tracking is not used."}
            </p>

            <button type="button" className="hf-btn-secondary"
              disabled={Boolean(location.busy) || geoStatus === "loading"}
              onClick={requestBrowserLocation}>
              {geoStatus === "loading"
                ? (tr ? "Konum alınıyor…" : "Getting location…")
                : (tr ? "Tarayıcıdan konum izni iste" : "Request browser location")}
            </button>

            {geoStatus === "ready" && (
              <p role="status" className="hf-radar-muted">
                {tr
                  ? "Yaklaşık konum hazır. Kaydetmeden önce ayarlarını kontrol et."
                  : "Approximate location ready. Review your settings before saving."}
              </p>
            )}

            {geoError && (
              <p role="alert" className="hf-radar-muted">
                {geoError.code === "GEOLOCATION_DENIED"
                  ? (tr ? "Konum izni reddedildi. Şehir/bölgeyi elle seçebilirsin." : "Location permission denied. You can select a city manually.")
                  : geoError.code === "GEOLOCATION_TIMEOUT"
                    ? (tr ? "Konum isteği zaman aşımına uğradı. Tekrar dene veya şehir seç." : "Location request timed out. Try again or choose a city.")
                    : (tr ? "Konum alınamadı. Şehir/bölgeyi elle seçebilirsin." : "Location unavailable. You can choose a city manually.")}
              </p>
            )}
          </div>
        )}

        <label className="hf-radar-location-field" hidden={mode === "browser"}>
          <span>{tr ? "Şehir / bölge" : "City / area"}</span>
          <select
            value={placeId}
            disabled={Boolean(location.busy)}
            onChange={event => setPlaceId(event.target.value)}
          >
            {PILOT_PLACES.map(place => (
              <option key={place.place_id} value={place.place_id}>
                {place.display_labels[lang]}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="hf-radar-location-radius">
          <legend>{tr ? "Arama yarıçapı" : "Search radius"}</legend>

          <div>
            {LOCATION_RADII.map(radius => (
              <label key={radius}>
                <input
                  type="radio"
                  name="radar-location-radius"
                  value={radius}
                  checked={radiusKm === radius}
                  disabled={Boolean(location.busy)}
                  onChange={() => setRadiusKm(radius)}
                />
                <span>{radius} km</span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="hf-radar-location-check">
          <input
            type="checkbox"
            checked={includeRemote}
            disabled={Boolean(location.busy)}
            onChange={event => setIncludeRemote(event.target.checked)}
          />
          <span>{tr ? "Uzaktan fırsatları da göster" : "Also show remote opportunities"}</span>
        </label>

        {(formError || location.mutationError) && (
          <div className="hf-radar-notice" role="alert">
            {locationErrorMessage(formError || location.mutationError, lang)}
          </div>
        )}

        <div className="hf-radar-actions">
          <button
            type="submit"
            className="hf-btn-primary"
            disabled={Boolean(location.busy) || (mode === "browser" ? !browserPoint : !placeId)}
          >
            {tr ? "Kaydet" : "Save"}
          </button>

          <button
            type="button"
            className="hf-btn-secondary"
            disabled={Boolean(location.busy)}
            onClick={() => {
              setFormError(null);
              browserGeneration.current += 1;
              setBrowserPoint(null);
              setEditing(false);
            }}
          >
            {tr ? "Vazgeç" : "Cancel"}
          </button>

          {location.busy && (
            <span role="status" className="hf-radar-muted">
              {tr ? "Kaydediliyor…" : "Saving…"}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}