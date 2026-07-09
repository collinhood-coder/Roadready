import { useState, useRef, useEffect } from "react";
import { format, parseISO } from "date-fns";
import { Lodging, LodgingType } from "../../lib/roadTrip/types";

type Props = {
  tripId: string;
  date: string;
  initial?: Lodging | null;
  onSave: (data: Omit<Lodging, "id">) => void;
  onDelete?: () => void;
  onClose: () => void;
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
    postcode?: string;
  };
};

type GeoResult = { label: string; shortName: string; lat: number; lng: number };

function photonToResult(f: PhotonFeature): GeoResult {
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  const parts: string[] = [];
  if (p.name) parts.push(p.name);
  if (p.street) parts.push(p.housenumber ? `${p.housenumber} ${p.street}` : p.street);
  const locality = p.city || p.town || p.village || p.county || "";
  if (locality) parts.push(locality);
  if (p.state) parts.push(p.state);
  const label = parts.join(", ") || "Unknown location";
  const short = p.name
    ? `${p.name}${locality ? `, ${locality}` : ""}${p.state ? `, ${p.state}` : ""}`
    : locality ? `${locality}${p.state ? `, ${p.state}` : ""}` : label;
  return { label, shortName: short, lat, lng };
}

async function searchPhoton(query: string): Promise<GeoResult[]> {
  const res = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=6&lang=en`);
  const json = await res.json() as { features: PhotonFeature[] };
  return (json.features ?? []).map(photonToResult);
}

const LODGING_TYPES: { value: LodgingType; label: string; icon: string }[] = [
  { value: "hotel", label: "Hotel", icon: "hotel" },
  { value: "motel", label: "Motel", icon: "night_shelter" },
  { value: "airbnb", label: "Airbnb", icon: "cottage" },
  { value: "friend", label: "Friend / Family", icon: "home" },
  { value: "camping", label: "Camping", icon: "camping" },
  { value: "other", label: "Other", icon: "place" },
];

export function LodgingModal({ tripId, date, initial, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [lodgingType, setLodgingType] = useState<LodgingType>(initial?.lodgingType ?? "hotel");
  const [checkIn, setCheckIn] = useState(initial?.checkIn ?? "15:00");
  const [checkOut, setCheckOut] = useState(initial?.checkOut ?? "11:00");
  const [confirmationNumber, setConfirmationNumber] = useState(initial?.confirmationNumber ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [locationQuery, setLocationQuery] = useState(initial?.location ?? "");
  const [geoResults, setGeoResults] = useState<GeoResult[]>([]);
  const [showGeo, setShowGeo] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const selectedGeoRef = useRef<GeoResult | null>(null);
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
      try { setGeoResults(await searchPhoton(val)); }
      catch { setGeoResults([]); }
      finally { setGeoLoading(false); }
    }, 350);
  }

  function selectGeo(r: GeoResult) {
    selectedGeoRef.current = r;
    setLocationQuery(r.label);
    if (!name.trim()) {
      const firstName = r.label.split(",")[0].trim();
      setName(firstName);
    }
    setGeoResults([]);
    setShowGeo(false);
  }

  function handleSave() {
    if (!name.trim()) { setError("Accommodation name is required."); return; }
    const geo = selectedGeoRef.current;
    if (!geo) { setError("Select a location from the dropdown."); return; }
    setError("");
    onSave({
      tripId,
      date,
      name: name.trim(),
      lodgingType,
      location: geo.shortName,
      lat: geo.lat,
      lng: geo.lng,
      checkIn: checkIn || undefined,
      checkOut: checkOut || undefined,
      confirmationNumber: confirmationNumber.trim() || undefined,
      notes: notes.trim() || undefined,
    });
  }

  const nightLabel = (() => {
    try { return format(parseISO(date), "EEEE, MMMM d"); } catch { return date; }
  })();

  return (
    <div className="rt-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rt-modal">
        <div className="rt-modal-header">
          <div className="flex items-center gap-3">
            <div className="rt-icon-badge">
              <span className="material-symbols-outlined rt-icon-primary">hotel</span>
            </div>
            <div>
              <h2 className="rt-title-md">{initial ? "Edit Lodging" : "Set Lodging"}</h2>
              <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                Night of {nightLabel}
              </p>
            </div>
          </div>
          <button className="rt-icon-btn" onClick={onClose}>
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="rt-modal-body" style={{ gap: 16 }}>
          {error && (
            <div className="rt-alert-error">
              <span className="material-symbols-outlined text-sm">error</span>
              {error}
            </div>
          )}

          <div className="rt-form-section">
            <p className="rt-form-section-label">Accommodation Type</p>
            <div className="rt-type-grid">
              {LODGING_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  className={`rt-type-chip ${lodgingType === t.value ? "rt-type-chip-active" : ""}`}
                  onClick={() => setLodgingType(t.value)}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 17 }}>{t.icon}</span>
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Where</p>

            <div className="rt-field" style={{ position: "relative" }}>
              <label className="rt-label">Search Hotel / Address</label>
              <div className="rt-input-wrap">
                <span className="material-symbols-outlined rt-input-icon">
                  {geoLoading ? "progress_activity" : "search"}
                </span>
                <input
                  className="rt-input"
                  type="text"
                  placeholder="Search hotel name, address, campground…"
                  value={locationQuery}
                  onChange={(e) => onLocationChange(e.target.value)}
                  onFocus={() => geoResults.length > 0 && setShowGeo(true)}
                  onBlur={() => setTimeout(() => setShowGeo(false), 200)}
                  autoComplete="off"
                  autoFocus
                />
              </div>
              {showGeo && geoResults.length > 0 && (
                <div className="rt-autocomplete" style={{ zIndex: 10 }}>
                  {geoResults.map((r, i) => (
                    <button key={i} type="button" className="rt-autocomplete-item" onMouseDown={() => selectGeo(r)}>
                      <span className="material-symbols-outlined text-sm" style={{ color: "var(--rt-primary)", flexShrink: 0 }}>hotel</span>
                      <span style={{ fontSize: 13, lineHeight: "1.3" }}>{r.label}</span>
                    </button>
                  ))}
                </div>
              )}
              {showGeo && locationQuery.length >= 3 && geoResults.length === 0 && !geoLoading && (
                <div className="rt-autocomplete">
                  <div className="rt-autocomplete-item" style={{ color: "var(--rt-on-surface-variant)", cursor: "default" }}>
                    <span className="material-symbols-outlined text-sm">search_off</span>
                    No results — try a different name or address
                  </div>
                </div>
              )}
            </div>

            <div className="rt-field">
              <label className="rt-label">Accommodation Name</label>
              <div className="rt-input-wrap">
                <span className="material-symbols-outlined rt-input-icon">hotel</span>
                <input
                  className="rt-input"
                  type="text"
                  placeholder="e.g. Marriott Downtown, Airbnb on Elm St"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Check-in / Check-out</p>
            <div className="rt-grid-2">
              <div className="rt-field">
                <label className="rt-label">Check-in</label>
                <div className="rt-input-wrap">
                  <span className="material-symbols-outlined rt-input-icon">login</span>
                  <input className="rt-input rt-date-input" type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
                </div>
              </div>
              <div className="rt-field">
                <label className="rt-label">Check-out</label>
                <div className="rt-input-wrap">
                  <span className="material-symbols-outlined rt-input-icon">logout</span>
                  <input className="rt-input rt-date-input" type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
                </div>
              </div>
            </div>
          </div>

          <div className="rt-form-section">
            <p className="rt-form-section-label">Booking Details <span style={{ color: "var(--rt-on-surface-variant)", fontWeight: 400, fontSize: 11 }}>(optional)</span></p>
            <div className="rt-field">
              <label className="rt-label">Confirmation Number</label>
              <div className="rt-input-wrap">
                <span className="material-symbols-outlined rt-input-icon">confirmation_number</span>
                <input
                  className="rt-input"
                  type="text"
                  placeholder="e.g. ABC123456"
                  value={confirmationNumber}
                  onChange={(e) => setConfirmationNumber(e.target.value)}
                />
              </div>
            </div>
            <div className="rt-field">
              <label className="rt-label">Notes</label>
              <textarea
                className="rt-input rt-textarea"
                placeholder="Parking info, access code, amenities…"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </form>

        <div className="rt-modal-footer">
          {initial && onDelete && (
            confirmDelete ? (
              <div className="flex items-center gap-2 mr-auto">
                <span className="text-xs" style={{ color: "var(--rt-error)" }}>Remove lodging?</span>
                <button
                  className="rt-btn-ghost text-xs"
                  style={{ color: "var(--rt-error)", borderColor: "var(--rt-error)" }}
                  type="button"
                  onClick={() => { onDelete(); onClose(); }}
                >Yes, remove</button>
                <button className="rt-btn-ghost text-xs" type="button" onClick={() => setConfirmDelete(false)}>Cancel</button>
              </div>
            ) : (
              <button
                className="rt-btn-ghost text-xs mr-auto"
                style={{ color: "var(--rt-error)" }}
                type="button"
                onClick={() => setConfirmDelete(true)}
              >
                <span className="material-symbols-outlined text-sm">delete</span>
                Remove
              </button>
            )
          )}
          <button className="rt-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="rt-btn-primary" type="button" onClick={handleSave}>
            <span className="material-symbols-outlined text-sm">check_circle</span>
            {initial ? "Save Changes" : "Set Lodging"}
          </button>
        </div>
      </div>
    </div>
  );
}
