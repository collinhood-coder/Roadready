import { useState, useRef, useEffect } from "react";
import { Trip, TripType } from "../../lib/roadTrip/types";

type Props = {
  onSave: (data: Omit<Trip, "id">) => void;
  onClose: () => void;
  initial?: Trip | null;
};

type PhotonFeature = {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
    postcode?: string;
  };
};

type GeoResult = {
  label: string;
  shortName: string;
  lat: number;
  lng: number;
};

const TRIP_TYPES: { value: TripType; label: string; icon: string }[] = [
  { value: "baseball", label: "Baseball", icon: "sports_baseball" },
  { value: "football", label: "Football", icon: "sports_football" },
  { value: "hockey", label: "Hockey", icon: "sports_hockey" },
  { value: "basketball", label: "Basketball", icon: "sports_basketball" },
  { value: "custom", label: "Custom", icon: "map" },
];

function photonToResult(f: PhotonFeature): GeoResult {
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  const parts: string[] = [];
  if (p.name) parts.push(p.name);
  if (p.street) parts.push(p.housenumber ? `${p.housenumber} ${p.street}` : p.street);
  const locality = p.city || p.town || p.village || p.county || "";
  if (locality) parts.push(locality);
  if (p.state) parts.push(p.state);
  const label = parts.length ? parts.join(", ") : "Unknown location";
  const short = p.name
    ? `${p.name}${locality ? `, ${locality}` : ""}${p.state ? `, ${p.state}` : ""}`
    : locality
      ? `${locality}${p.state ? `, ${p.state}` : ""}`
      : label;
  return { label, shortName: short, lat, lng };
}

async function searchPhoton(query: string): Promise<GeoResult[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=7&lang=en`;
  const res = await fetch(url);
  const json = await res.json() as { features: PhotonFeature[] };
  return (json.features ?? []).map(photonToResult);
}

export function TripSetupModal({ onSave, onClose, initial }: Props) {
  const isEdit = !!initial;

  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [tripType, setTripType] = useState<TripType>(initial?.tripType ?? "baseball");
  const [startDate, setStartDate] = useState(initial?.startDate ?? "");
  const [endDate, setEndDate] = useState(initial?.endDate ?? "");
  const [travelers, setTravelers] = useState<string>(initial?.travelers?.toString() ?? "1");
  const [dailyBudget, setDailyBudget] = useState<string>(initial?.dailyBudget?.toString() ?? "");
  const [returnToStart, setReturnToStart] = useState(initial?.returnToStart ?? false);

  const [locationQuery, setLocationQuery] = useState(initial?.startAddress ?? initial?.startCity ?? "");
  const [geoResults, setGeoResults] = useState<GeoResult[]>([]);
  const [showGeo, setShowGeo] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const selectedGeoRef = useRef<GeoResult | null>(null);

  useEffect(() => {
    if (initial) {
      selectedGeoRef.current = {
        label: initial.startAddress ?? initial.startCity,
        shortName: initial.startCity,
        lat: initial.startLat,
        lng: initial.startLng,
      };
    }
  }, []);

  const [error, setError] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function onLocationChange(val: string) {
    setLocationQuery(val);
    selectedGeoRef.current = null;
    setShowGeo(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (val.length < 3) { setGeoResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      setGeoLoading(true);
      try {
        const results = await searchPhoton(val);
        setGeoResults(results);
      } catch {
        setGeoResults([]);
      } finally {
        setGeoLoading(false);
      }
    }, 350);
  }

  function selectGeo(r: GeoResult) {
    selectedGeoRef.current = r;
    setLocationQuery(r.label);
    setGeoResults([]);
    setShowGeo(false);
  }

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!name.trim()) { setError("Trip name is required."); return; }
    if (!startDate || !endDate) { setError("Start and end dates are required."); return; }
    if (endDate < startDate) { setError("End date must be after start date."); return; }
    const geo = selectedGeoRef.current;
    if (!geo) { setError("Select a starting location from the dropdown."); return; }
    setError("");
    onSave({
      name: name.trim(),
      description: description.trim() || undefined,
      tripType,
      travelers: parseInt(travelers) || 1,
      dailyBudget: dailyBudget ? parseFloat(dailyBudget) : undefined,
      startDate,
      endDate,
      startCity: geo.shortName,
      startAddress: geo.label,
      startLat: geo.lat,
      startLng: geo.lng,
      returnToStart,
    });
  }

  const nightCount = startDate && endDate
    ? Math.max(0, Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000))
    : null;

  return (
    <div className="rt-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rt-modal" style={{ maxWidth: 580 }}>
        <div className="rt-modal-header">
          <div className="flex items-center gap-3">
            <div className="rt-icon-badge">
              <span className="material-symbols-outlined rt-icon-primary">
                {isEdit ? "edit_road" : "add_road"}
              </span>
            </div>
            <div>
              <h2 className="rt-title-md">{isEdit ? "Edit Trip" : "Plan a Road Trip"}</h2>
              <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                {isEdit ? "Update your trip details" : "Set up your itinerary basics"}
              </p>
            </div>
          </div>
          <button className="rt-icon-btn" onClick={onClose}>
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="rt-modal-body" style={{ gap: 20 }}>
          {error && (
            <div className="rt-alert-error">
              <span className="material-symbols-outlined text-sm">error</span>
              {error}
            </div>
          )}

          <div className="rt-form-section">
            <p className="rt-form-section-label">Trip Details</p>
            <div className="rt-field">
              <label className="rt-label">Trip Name</label>
              <div className="rt-input-wrap">
                <span className="material-symbols-outlined rt-input-icon">directions_car</span>
                <input
                  className="rt-input"
                  type="text"
                  placeholder="e.g. Midwest Baseball Summer Run"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
            <div className="rt-field">
              <label className="rt-label">Description <span style={{ color: "var(--rt-on-surface-variant)", fontWeight: 400 }}>(optional)</span></label>
              <textarea
                className="rt-input rt-textarea"
                placeholder="Notes about this trip, goals, teams to see…"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="rt-field">
              <label className="rt-label">Trip Type</label>
              <div className="rt-type-grid">
                {TRIP_TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    className={`rt-type-chip ${tripType === t.value ? "rt-type-chip-active" : ""}`}
                    onClick={() => setTripType(t.value)}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>{t.icon}</span>
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Dates</p>
            <div className="rt-grid-2">
              <div className="rt-field">
                <label className="rt-label">Departure Date</label>
                <div className="rt-input-wrap">
                  <span className="material-symbols-outlined rt-input-icon">flight_takeoff</span>
                  <input
                    className="rt-input rt-date-input"
                    type="date"
                    value={startDate}
                    onChange={(e) => { setStartDate(e.target.value); if (endDate && e.target.value > endDate) setEndDate(""); }}
                  />
                </div>
              </div>
              <div className="rt-field">
                <label className="rt-label">Return Date</label>
                <div className="rt-input-wrap">
                  <span className="material-symbols-outlined rt-input-icon">flight_land</span>
                  <input
                    className="rt-input rt-date-input"
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                  />
                </div>
              </div>
            </div>
            {nightCount !== null && nightCount > 0 && (
              <p className="text-xs mt-1" style={{ color: "var(--rt-primary)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: 13, verticalAlign: "middle" }}>nights_stay</span>
                {" "}{nightCount} night{nightCount !== 1 ? "s" : ""} · {nightCount + 1} days
              </p>
            )}
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Starting Location</p>
            <div className="rt-field" style={{ position: "relative" }}>
              <label className="rt-label">Home City or Address</label>
              <div className="rt-input-wrap">
                <span className="material-symbols-outlined rt-input-icon">
                  {geoLoading ? "progress_activity" : "my_location"}
                </span>
                <input
                  className="rt-input"
                  type="text"
                  placeholder="Search any city or address…"
                  value={locationQuery}
                  onChange={(e) => onLocationChange(e.target.value)}
                  onFocus={() => geoResults.length > 0 && setShowGeo(true)}
                  onBlur={() => setTimeout(() => setShowGeo(false), 200)}
                  autoComplete="off"
                />
                {selectedGeoRef.current && (
                  <span className="material-symbols-outlined" style={{ color: "var(--rt-primary)", marginRight: 8, fontSize: 18 }}>check_circle</span>
                )}
              </div>
              {showGeo && geoResults.length > 0 && (
                <div className="rt-autocomplete" style={{ zIndex: 10 }}>
                  {geoResults.map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      className="rt-autocomplete-item"
                      onMouseDown={() => selectGeo(r)}
                    >
                      <span className="material-symbols-outlined text-sm" style={{ color: "var(--rt-primary)", flexShrink: 0 }}>location_on</span>
                      <span style={{ fontSize: 13, lineHeight: "1.3" }}>{r.label}</span>
                    </button>
                  ))}
                </div>
              )}
              {showGeo && locationQuery.length >= 3 && geoResults.length === 0 && !geoLoading && (
                <div className="rt-autocomplete">
                  <div className="rt-autocomplete-item" style={{ color: "var(--rt-on-surface-variant)", cursor: "default" }}>
                    <span className="material-symbols-outlined text-sm">search_off</span>
                    No results found
                  </div>
                </div>
              )}
            </div>
            <div className="rt-field" style={{ marginTop: -4 }}>
              <label className="rt-toggle-row" style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  className={`rt-toggle ${returnToStart ? "rt-toggle-on" : ""}`}
                  onClick={() => setReturnToStart(!returnToStart)}
                />
                <span className="text-sm" style={{ color: "var(--rt-on-surface)" }}>Return to starting location</span>
                <span className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>(round trip)</span>
              </label>
            </div>
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Group & Budget <span style={{ color: "var(--rt-on-surface-variant)", fontWeight: 400, fontSize: 11 }}>(optional)</span></p>
            <div className="rt-grid-2">
              <div className="rt-field">
                <label className="rt-label">Travelers</label>
                <div className="rt-input-wrap">
                  <span className="material-symbols-outlined rt-input-icon">group</span>
                  <input
                    className="rt-input"
                    type="number"
                    min="1"
                    max="20"
                    placeholder="1"
                    value={travelers}
                    onChange={(e) => setTravelers(e.target.value)}
                  />
                </div>
              </div>
              <div className="rt-field">
                <label className="rt-label">Daily Budget ($/person)</label>
                <div className="rt-input-wrap">
                  <span className="material-symbols-outlined rt-input-icon">attach_money</span>
                  <input
                    className="rt-input"
                    type="number"
                    min="0"
                    placeholder="e.g. 150"
                    value={dailyBudget}
                    onChange={(e) => setDailyBudget(e.target.value)}
                  />
                </div>
              </div>
            </div>
            {nightCount && dailyBudget && parseInt(travelers) ? (
              <p className="text-xs mt-1" style={{ color: "var(--rt-primary)" }}>
                <span className="material-symbols-outlined" style={{ fontSize: 13, verticalAlign: "middle" }}>calculate</span>
                {" "}Estimated total: <strong>${(nightCount * parseFloat(dailyBudget) * parseInt(travelers)).toLocaleString()}</strong> for {parseInt(travelers)} traveler{parseInt(travelers) !== 1 ? "s" : ""} × {nightCount} nights
              </p>
            ) : null}
          </div>
        </form>

        <div className="rt-modal-footer">
          <button className="rt-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="rt-btn-primary" type="button" onClick={() => handleSubmit()}>
            <span className="material-symbols-outlined text-sm">check_circle</span>
            {isEdit ? "Save Changes" : "Create Trip"}
          </button>
        </div>
      </div>
    </div>
  );
}
