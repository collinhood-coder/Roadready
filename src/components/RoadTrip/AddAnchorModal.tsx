import { useState, useRef, useEffect } from "react";
import { HardAnchor } from "../../lib/roadTrip/types";

type Props = {
  tripId: string;
  tripStartDate: string;
  tripEndDate: string;
  onSave: (data: Omit<HardAnchor, "id">) => void;
  onClose: () => void;
  initial?: HardAnchor | null;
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
  const res = await fetch(
    `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=7&lang=en`
  );
  const json = await res.json() as { features: PhotonFeature[] };
  return (json.features ?? []).map(photonToResult);
}

const BUFFER_OPTIONS = [30, 60, 90, 120];

export function AddAnchorModal({ tripId, tripStartDate, tripEndDate, onSave, onClose, initial }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [eventTime, setEventTime] = useState(initial?.eventTime ?? "19:05");
  const [bufferEnabled, setBufferEnabled] = useState((initial?.targetArrivalMinutes ?? 90) > 0);
  const [bufferMins, setBufferMins] = useState(initial?.targetArrivalMinutes ?? 90);
  const [durationHours, setDurationHours] = useState<number>(initial?.durationHours ?? 3);
  const [customDuration, setCustomDuration] = useState(false);

  const [locationQuery, setLocationQuery] = useState(initial?.location ?? "");
  const [geoResults, setGeoResults] = useState<GeoResult[]>([]);
  const [showGeo, setShowGeo] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const selectedGeoRef = useRef<GeoResult | null>(null);

  const [error, setError] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (initial) {
      selectedGeoRef.current = {
        label: initial.location,
        shortName: initial.location,
        lat: initial.lat,
        lng: initial.lng,
      };
    }
  }, []);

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

  function handleSubmit() {
    if (!name.trim()) { setError("Event name is required."); return; }
    const geo = selectedGeoRef.current;
    if (!geo) { setError("Select a location from the dropdown."); return; }
    if (!date) { setError("Date is required."); return; }
    if (!eventTime) { setError("Event time is required."); return; }
    setError("");
    onSave({
      tripId,
      name: name.trim(),
      location: geo.shortName,
      lat: geo.lat,
      lng: geo.lng,
      date,
      eventTime,
      targetArrivalMinutes: bufferEnabled ? bufferMins : 0,
      durationHours,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <div className="rt-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rt-modal">
        <div className="rt-modal-header">
          <div className="flex items-center gap-3">
            <div className="rt-icon-badge">
              <span className="material-symbols-outlined rt-icon-primary">anchor</span>
            </div>
            <div>
              <h2 className="rt-title-md">{initial ? "Edit Anchor" : "Add Hard Anchor"}</h2>
              <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>Fixed stop with a mandatory arrival time</p>
            </div>
          </div>
          <button className="rt-icon-btn" onClick={onClose}>
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }} className="rt-modal-body" style={{ gap: 16 }}>
          {error && (
            <div className="rt-alert-error">
              <span className="material-symbols-outlined text-sm">error</span>
              {error}
            </div>
          )}

          <div className="rt-form-section">
            <p className="rt-form-section-label">Event</p>
            <div className="rt-field">
              <label className="rt-label">Event / Venue Name</label>
              <div className="rt-input-wrap">
                <span className="material-symbols-outlined rt-input-icon">stadium</span>
                <input
                  className="rt-input"
                  type="text"
                  placeholder="e.g. Wrigley Field — Cubs vs Cardinals"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>
            </div>

            <div className="rt-field" style={{ position: "relative" }}>
              <label className="rt-label">Venue / City / Address</label>
              <div className="rt-input-wrap">
                <span className="material-symbols-outlined rt-input-icon">
                  {geoLoading ? "progress_activity" : "location_on"}
                </span>
                <input
                  className="rt-input"
                  type="text"
                  placeholder="Search stadium, racetrack, arena, city…"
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
                    No results — try a more specific name
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Date & Time</p>
            <div className="rt-grid-2">
              <div className="rt-field">
                <label className="rt-label">Event Date</label>
                <div className="rt-input-wrap">
                  <span className="material-symbols-outlined rt-input-icon">calendar_today</span>
                  <input
                    className="rt-input rt-date-input"
                    type="date"
                    min={tripStartDate}
                    max={tripEndDate}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="rt-field">
                <label className="rt-label">First Pitch / Start</label>
                <div className="rt-input-wrap">
                  <span className="material-symbols-outlined rt-input-icon">schedule</span>
                  <input
                    className="rt-input rt-date-input"
                    type="time"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Time at Event</p>
            <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)", marginTop: -4 }}>
              How long will you be here? Used to calculate your departure for the next stop.
            </p>
            <div className="flex gap-2 flex-wrap">
              {[1.5, 2, 2.5, 3, 3.5, 4, 5].map((h) => (
                <button
                  key={h}
                  type="button"
                  className={`rt-chip ${!customDuration && durationHours === h ? "rt-chip-active" : ""}`}
                  onClick={() => { setDurationHours(h); setCustomDuration(false); }}
                >
                  {h % 1 === 0 ? `${h}h` : `${h}h`}
                </button>
              ))}
              <button
                type="button"
                className={`rt-chip ${customDuration ? "rt-chip-active" : ""}`}
                onClick={() => setCustomDuration(true)}
              >
                Custom
              </button>
            </div>
            {customDuration && (
              <div className="rt-input-wrap" style={{ maxWidth: 180 }}>
                <span className="material-symbols-outlined rt-input-icon">timer</span>
                <input
                  className="rt-input"
                  type="number"
                  min="0.5"
                  max="24"
                  step="0.5"
                  placeholder="e.g. 3.5"
                  value={durationHours}
                  onChange={(e) => setDurationHours(parseFloat(e.target.value) || 3)}
                />
              </div>
            )}
            <p className="text-xs" style={{ color: "var(--rt-primary)" }}>
              <span className="material-symbols-outlined" style={{ fontSize: 13, verticalAlign: "middle" }}>schedule</span>
              {" "}Departs around{" "}
              <strong>
                {(() => {
                  if (!eventTime) return "—";
                  const [h, m] = eventTime.split(":").map(Number);
                  const totalMins = h * 60 + m + Math.round(durationHours * 60);
                  const endH = Math.floor((totalMins % 1440) / 60);
                  const endM = totalMins % 60;
                  const suffix = endH >= 12 ? "PM" : "AM";
                  const displayH = endH % 12 || 12;
                  return `${displayH}:${String(endM).padStart(2, "0")} ${suffix}`;
                })()}
              </strong>
            </p>
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Arrival Buffer</p>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium" style={{ color: "var(--rt-on-surface)" }}>Arrive early for parking / gates</p>
                <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                  Route departs so you arrive this far before start
                </p>
              </div>
              <button
                type="button"
                className={`rt-toggle ${bufferEnabled ? "rt-toggle-on" : ""}`}
                onClick={() => setBufferEnabled(!bufferEnabled)}
                aria-label="Toggle buffer"
              >
                <span className="rt-toggle-dot" />
              </button>
            </div>
            {bufferEnabled && (
              <div className="flex gap-2 flex-wrap">
                {BUFFER_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className={`rt-chip ${bufferMins === mins ? "rt-chip-active" : ""}`}
                    onClick={() => setBufferMins(mins)}
                  >
                    {mins >= 60 ? `${mins / 60}h` : `${mins}m`} early
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rt-field">
            <label className="rt-label">Notes <span style={{ color: "var(--rt-on-surface-variant)", fontWeight: 400 }}>(optional)</span></label>
            <textarea
              className="rt-input rt-textarea"
              placeholder="Ticket info, parking notes, gate numbers…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>

          <div className="rt-info-box">
            <span className="material-symbols-outlined text-sm" style={{ color: "var(--rt-secondary)" }}>info</span>
            <p className="text-sm" style={{ color: "var(--rt-on-surface-variant)" }}>
              The routing engine calculates your departure time so you arrive at this anchor by the target time.
            </p>
          </div>
        </form>

        <div className="rt-modal-footer">
          <button className="rt-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="rt-btn-primary" type="button" onClick={handleSubmit}>
            <span className="material-symbols-outlined text-sm">check_circle</span>
            {initial ? "Save Anchor" : "Add Anchor"}
          </button>
        </div>
      </div>
    </div>
  );
}
