import { useState } from "react";
import { format, parseISO } from "date-fns";
import { ItineraryDay, HardAnchor, DriveSegment, FlexOption, Lodging } from "../../lib/roadTrip/types";

type Props = {
  days: ItineraryDay[];
  lodgings: Lodging[];
  onDeleteAnchor: (id: string) => void;
  onEditAnchor: (anchor: HardAnchor) => void;
  onAddAnchor: () => void;
  onEditLodging: (date: string) => void;
};

function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, "0")} ${ampm}`;
}

function formatHours(h: number) {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function DriveSegmentCard({ seg }: { seg: DriveSegment }) {
  return (
    <>
      <div className="rt-timeline-item">
        <div className="rt-timeline-marker rt-marker-drive">
          <span className="material-symbols-outlined text-base">directions_car</span>
        </div>
        <div className="rt-card rt-card-drive">
          <div className="flex justify-between items-start mb-1">
            <span className="rt-label-caps" style={{ color: "var(--rt-primary)" }}>
              {formatTime(seg.departAt)} — {formatTime(seg.arriveAt)}
            </span>
            <span className="rt-badge rt-badge-primary">DRIVE</span>
          </div>
          <h4 className="font-semibold text-sm" style={{ color: "var(--rt-on-surface)" }}>
            {seg.fromName.split(",")[0]} → {seg.toName.split(",")[0]}
          </h4>
          <p className="text-xs mt-0.5" style={{ color: "var(--rt-on-surface-variant)" }}>
            {formatHours(seg.driveHours)} · {seg.distanceMiles} miles
          </p>
        </div>
      </div>

      {seg.hasLodgingPlaceholder && <LodgingAffiliatePlaceholder midpoint={`between ${seg.fromName.split(",")[0]} & ${seg.toName.split(",")[0]}`} />}
    </>
  );
}

function LodgingAffiliatePlaceholder({ midpoint }: { midpoint: string }) {
  return (
    <div className="rt-timeline-item">
      <div className="rt-timeline-marker rt-marker-lodging">
        <span className="material-symbols-outlined text-base">bed</span>
      </div>
      <div className="rt-card rt-card-lodging">
        <div className="flex items-center gap-2 mb-2">
          <span className="rt-badge rt-badge-lodging">PARTNER STAY</span>
          <span className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>Affiliate recommendation</span>
        </div>
        <h4 className="font-semibold text-sm mb-1" style={{ color: "var(--rt-on-surface)" }}>
          Suggested Lodging — {midpoint}
        </h4>
        <p className="text-xs mb-3" style={{ color: "var(--rt-on-surface-variant)" }}>
          Break up this long drive with a rest stop. Hotels near the midpoint of your route.
        </p>
        <div className="flex gap-2">
          <button className="rt-chip rt-chip-active text-xs">
            <span className="material-symbols-outlined text-xs">hotel</span>
            Browse Hotels
          </button>
          <button className="rt-chip text-xs">
            <span className="material-symbols-outlined text-xs">local_activity</span>
            View Deals
          </button>
        </div>
      </div>
    </div>
  );
}

function AnchorCard({ anchor, onDelete, onEdit }: { anchor: HardAnchor; onDelete: () => void; onEdit: () => void }) {
  const bufferLabel = anchor.targetArrivalMinutes >= 60
    ? `${anchor.targetArrivalMinutes / 60}h early`
    : anchor.targetArrivalMinutes > 0
    ? `${anchor.targetArrivalMinutes}m early`
    : null;

  return (
    <div className="rt-timeline-item">
      <div className="rt-timeline-marker rt-marker-anchor">
        <span className="material-symbols-outlined text-base">local_activity</span>
      </div>
      <div className="rt-card rt-card-anchor">
        <div className="flex justify-between items-start mb-1">
          <span className="rt-label-caps" style={{ color: "var(--rt-primary)" }}>
            {formatTime(anchor.eventTime)}
          </span>
          <div className="flex items-center gap-1">
            {bufferLabel && (
              <span className="rt-badge rt-badge-buffer">
                <span className="material-symbols-outlined" style={{ fontSize: "10px" }}>schedule</span>
                Arrive {bufferLabel} early
              </span>
            )}
          </div>
        </div>
        <h4 className="font-semibold text-sm mb-0.5" style={{ color: "var(--rt-on-surface)" }}>{anchor.name}</h4>
        <p className="text-xs mb-2" style={{ color: "var(--rt-on-surface-variant)" }}>{anchor.location}</p>
        {anchor.notes && (
          <p className="text-xs italic mb-2" style={{ color: "var(--rt-on-surface-variant)" }}>{anchor.notes}</p>
        )}
        <div className="flex gap-2">
          <button className="rt-chip text-xs" onClick={onEdit}>
            <span className="material-symbols-outlined text-xs">edit</span>
            Edit
          </button>
          <button className="rt-chip text-xs" onClick={onDelete} style={{ color: "var(--rt-error)" }}>
            <span className="material-symbols-outlined text-xs">delete</span>
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

const LODGING_ICONS: Record<string, string> = {
  hotel: "hotel", motel: "night_shelter", airbnb: "cottage",
  friend: "home", camping: "camping", other: "place",
};

function LodgingCard({ lodging, date, onEdit }: { lodging: Lodging | null; date: string; onEdit: () => void }) {
  const formatT = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
  };

  if (!lodging) {
    return (
      <div className="rt-timeline-item">
        <div className="rt-timeline-marker rt-marker-lodging">
          <span className="material-symbols-outlined text-base">hotel</span>
        </div>
        <div className="rt-card rt-card-lodging" style={{ borderStyle: "dashed", opacity: 0.7 }}>
          <div className="flex items-center justify-between">
            <div>
              <span className="rt-badge rt-badge-lodging">LODGING</span>
              <h4 className="font-semibold text-sm mt-1" style={{ color: "var(--rt-on-surface-variant)" }}>
                No lodging set for tonight
              </h4>
            </div>
            <button className="rt-btn-ghost-sm" onClick={onEdit}>
              <span className="material-symbols-outlined text-sm">add</span>
              Set
            </button>
          </div>
        </div>
      </div>
    );
  }

  const icon = LODGING_ICONS[lodging.lodgingType ?? "hotel"] ?? "hotel";
  return (
    <div className="rt-timeline-item">
      <div className="rt-timeline-marker rt-marker-lodging">
        <span className="material-symbols-outlined text-base">{icon}</span>
      </div>
      <div className="rt-card rt-card-lodging">
        <div className="flex justify-between items-start mb-1">
          <span className="rt-label-caps" style={{ color: "var(--rt-secondary)" }}>
            {lodging.checkIn ? `Check-in ${formatT(lodging.checkIn)}` : "LODGING"}
            {lodging.checkOut ? ` · Out ${formatT(lodging.checkOut)}` : ""}
          </span>
          <span className="rt-badge rt-badge-lodging">{lodging.lodgingType?.toUpperCase() ?? "STAY"}</span>
        </div>
        <h4 className="font-semibold text-sm mb-0.5" style={{ color: "var(--rt-on-surface)" }}>{lodging.name}</h4>
        <p className="text-xs mb-1" style={{ color: "var(--rt-on-surface-variant)" }}>{lodging.location}</p>
        {lodging.confirmationNumber && (
          <p className="text-xs mb-2" style={{ color: "var(--rt-on-surface-variant)" }}>
            <span className="material-symbols-outlined" style={{ fontSize: 12, verticalAlign: "middle" }}>confirmation_number</span>
            {" "}#{lodging.confirmationNumber}
          </p>
        )}
        {lodging.notes && (
          <p className="text-xs italic mb-2" style={{ color: "var(--rt-on-surface-variant)" }}>{lodging.notes}</p>
        )}
        <button className="rt-chip text-xs" onClick={onEdit}>
          <span className="material-symbols-outlined text-xs">edit</span>
          Edit Lodging
        </button>
      </div>
    </div>
  );
}

function FlexDayCard({ day, onAddAnchor }: { day: ItineraryDay; onAddAnchor: () => void }) {
  const [selected, setSelected] = useState<string | null>(null);

  const typeColors: Record<string, string> = {
    scenic: "#4edea3",
    quickest: "#b9c7e0",
    midpoint: "#ffb3af",
  };

  const typeIcons: Record<string, string> = {
    scenic: "nature",
    quickest: "speed",
    midpoint: "hotel",
  };

  return (
    <div>
      <div className="rt-timeline-item">
        <div className="rt-timeline-marker rt-marker-flex">
          <span className="material-symbols-outlined text-base">more_time</span>
        </div>
        <div className="rt-card rt-card-flex">
          <div className="flex justify-between items-center mb-3">
            <div>
              <span className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Flex Day</span>
              <h4 className="font-semibold text-sm" style={{ color: "var(--rt-on-surface)" }}>
                {day.prevLocation?.split(",")[0]} → {day.nextAnchorLocation?.split(",")[0] ?? "TBD"}
              </h4>
            </div>
            <button className="rt-btn-ghost-sm" onClick={onAddAnchor}>
              <span className="material-symbols-outlined text-sm">add</span>
              Add Stop
            </button>
          </div>

          <p className="text-xs mb-3" style={{ color: "var(--rt-on-surface-variant)" }}>
            <span className="material-symbols-outlined text-xs" style={{ verticalAlign: "middle" }}>auto_awesome</span>{" "}
            Choose a route style for this leg:
          </p>

          <div className="flex flex-col gap-2">
            {day.flexOptions.map((opt: FlexOption) => (
              <button
                key={opt.type}
                className={`rt-flex-option ${selected === opt.type ? "rt-flex-option-selected" : ""}`}
                style={selected === opt.type ? { borderColor: typeColors[opt.type] } : {}}
                onClick={() => setSelected(selected === opt.type ? null : opt.type)}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                    style={{ background: typeColors[opt.type] + "20", color: typeColors[opt.type] }}
                  >
                    <span className="material-symbols-outlined text-sm">{typeIcons[opt.type]}</span>
                  </div>
                  <div className="text-left">
                    <p className="font-semibold text-xs" style={{ color: "var(--rt-on-surface)" }}>{opt.label}</p>
                    <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>{opt.tagline}</p>
                  </div>
                  <div className="ml-auto text-right shrink-0">
                    <p className="text-xs font-semibold" style={{ color: typeColors[opt.type] }}>
                      {formatHours(opt.estimatedHours)}
                    </p>
                    <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>{opt.estimatedMiles} mi</p>
                  </div>
                </div>

                {selected === opt.type && (
                  <div className="mt-3 pt-3 border-t" style={{ borderColor: "var(--rt-outline-variant)" }}>
                    <p className="rt-label-caps mb-2" style={{ color: "var(--rt-on-surface-variant)" }}>Suggested Waypoints</p>
                    {opt.suggestedStops.map((stop, i) => (
                      <div key={i} className="flex items-center gap-2 py-1">
                        <div className="w-1.5 h-1.5 rounded-full" style={{ background: typeColors[opt.type] }} />
                        <span className="text-xs" style={{ color: "var(--rt-on-surface)" }}>{stop}</span>
                      </div>
                    ))}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ItineraryTimeline({ days, lodgings, onDeleteAnchor, onEditAnchor, onAddAnchor, onEditLodging }: Props) {
  if (days.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
        <div className="rt-icon-badge" style={{ width: 64, height: 64 }}>
          <span className="material-symbols-outlined" style={{ fontSize: 32, color: "var(--rt-primary)" }}>route</span>
        </div>
        <h3 className="rt-title-md">No itinerary yet</h3>
        <p className="text-sm" style={{ color: "var(--rt-on-surface-variant)" }}>
          Set up a trip with start and end dates to see the timeline.
        </p>
      </div>
    );
  }

  return (
    <div className="rt-timeline-scroll">
      {days.map((day, dayIdx) => (
        <div key={day.date} className="rt-day-section">
          <div className="rt-day-header">
            <div className="flex items-center gap-3">
              <div className="rt-day-badge">
                <span className="rt-label-caps" style={{ color: "var(--rt-primary)" }}>Day {day.dayNumber}</span>
              </div>
              <div>
                <h3 className="font-semibold text-sm" style={{ color: "var(--rt-on-surface)" }}>
                  {format(parseISO(day.date), "EEEE, MMMM d")}
                </h3>
                {day.totalDriveHours > 0 && (
                  <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                    {formatHours(day.totalDriveHours)} driving
                  </p>
                )}
              </div>
            </div>
            {day.hasFatigueWarning && (
              <div className="rt-fatigue-warning">
                <span className="material-symbols-outlined text-xs">warning</span>
                Fatigue Warning — {formatHours(day.totalDriveHours)} driving today
              </div>
            )}
          </div>

          <div className="rt-timeline-items">
            {day.driveSegments.map((seg, i) => (
              <DriveSegmentCard key={i} seg={seg} />
            ))}
            {day.anchors.map((anchor) => (
              <AnchorCard
                key={anchor.id}
                anchor={anchor}
                onDelete={() => onDeleteAnchor(anchor.id)}
                onEdit={() => onEditAnchor(anchor)}
              />
            ))}
            {day.isFlexDay && day.flexOptions.length > 0 && (
              <FlexDayCard day={day} onAddAnchor={onAddAnchor} />
            )}
            {day.isFlexDay && day.flexOptions.length === 0 && (
              <div className="rt-timeline-item">
                <div className="rt-timeline-marker rt-marker-flex">
                  <span className="material-symbols-outlined text-base">more_time</span>
                </div>
                <div className="rt-card rt-card-flex flex items-center justify-between">
                  <div>
                    <span className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Free Day</span>
                    <h4 className="font-semibold text-sm" style={{ color: "var(--rt-on-surface-variant)" }}>No route calculated yet</h4>
                  </div>
                  <button className="rt-btn-ghost-sm" onClick={onAddAnchor}>
                    <span className="material-symbols-outlined text-sm">add</span>
                    Add Stop
                  </button>
                </div>
              </div>
            )}

            {dayIdx < days.length - 1 && (
              <LodgingCard
                lodging={lodgings.find((l) => l.date === day.date) ?? null}
                date={day.date}
                onEdit={() => onEditLodging(day.date)}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
