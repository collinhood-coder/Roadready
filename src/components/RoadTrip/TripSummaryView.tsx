import { format, parseISO } from "date-fns";
import { ItineraryDay, Trip, Lodging } from "../../lib/roadTrip/types";

type Props = {
  trip: Trip;
  days: ItineraryDay[];
  lodgings: Lodging[];
  totalDriveHours: number;
  totalMiles: number;
  onDayClick?: (dayIndex: number) => void;
  onEditLodging?: (date: string) => void;
};

function formatHours(h: number) {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function DriveChip({ hours, warning }: { hours: number; warning: boolean }) {
  if (hours === 0) return null;
  return (
    <div className={`rt-summary-chip ${warning ? "rt-chip-warn" : "rt-chip-drive"}`}>
      <span className="material-symbols-outlined" style={{ fontSize: 15 }}>directions_car</span>
      {formatHours(hours)}
    </div>
  );
}

function AnchorChip({ label, icon }: { label: string; icon: string }) {
  return (
    <div className="rt-summary-chip rt-chip-anchor">
      <span className="material-symbols-outlined" style={{ fontSize: 15 }}>{icon}</span>
      {label}
    </div>
  );
}

function HotelChip({ label, hasLodging, onClick }: { label: string; hasLodging: boolean; onClick?: () => void }) {
  return (
    <div
      className={`rt-summary-chip rt-chip-hotel ${onClick ? "rt-chip-clickable" : ""}`}
      onClick={onClick}
      title={onClick ? "Edit lodging" : undefined}
    >
      <span className="material-symbols-outlined" style={{ fontSize: 15 }}>
        {hasLodging ? "hotel" : "add_home"}
      </span>
      {label}
      {onClick && (
        <span className="material-symbols-outlined" style={{ fontSize: 12, opacity: 0.6 }}>edit</span>
      )}
    </div>
  );
}

export function TripSummaryView({ trip, days, lodgings, totalDriveHours, totalMiles, onDayClick, onEditLodging }: Props) {
  const fuelCost = Math.round((totalMiles / 28.5) * 3.45 * 100) / 100;
  const fatigueDays = days.filter((d) => d.hasFatigueWarning).length;
  const anchorCount = days.reduce((s, d) => s + d.anchors.length, 0);

  return (
    <div className="rt-summary-root">
      <div className="rt-summary-header">
        <div>
          <h2 className="rt-headline-lg" style={{ fontSize: 24 }}>{trip.name}</h2>
          <div className="flex items-center gap-2 text-xs mt-0.5" style={{ color: "var(--rt-on-surface-variant)" }}>
            <span>{days.length} Days</span>
            <span className="w-1 h-1 rounded-full" style={{ background: "var(--rt-outline)" }} />
            <span>{totalMiles.toLocaleString()} Miles</span>
            <span className="w-1 h-1 rounded-full" style={{ background: "var(--rt-outline)" }} />
            <span>{anchorCount} Key Stop{anchorCount !== 1 ? "s" : ""}</span>
            <span className="w-1 h-1 rounded-full" style={{ background: "var(--rt-outline)" }} />
            <span>From {trip.startCity.split(",")[0]}</span>
          </div>
        </div>
      </div>

      <div className="rt-summary-list">
        {days.map((day, idx) => {
          const fromCity = day.driveSegments[0]?.fromName ?? day.prevLocation ?? trip.startCity;
          const toCity =
            day.driveSegments[day.driveSegments.length - 1]?.toName ??
            day.anchors[day.anchors.length - 1]?.location ??
            fromCity;

          const sameCity = fromCity.split(",")[0] === toCity.split(",")[0];

          let activityLabel = "";
          let activityIcon = "more_time";
          if (day.anchors.length > 0) {
            const a = day.anchors[0];
            activityLabel = `${a.name.length > 22 ? a.name.slice(0, 20) + "…" : a.name} · ${a.eventTime}`;
            activityIcon = "confirmation_number";
          } else if (day.isFlexDay && day.flexOptions.length > 0) {
            activityLabel = "Explore Day";
            activityIcon = "explore";
          } else if (day.isFlexDay) {
            activityLabel = "Free Day";
            activityIcon = "more_time";
          }

          const isLastDay = idx === days.length - 1;
          const lodging = lodgings.find((l) => l.date === day.date);
          const stayLabel = isLastDay
            ? "Home Arrival"
            : lodging
              ? lodging.name
              : `Stay: ${day.anchors[day.anchors.length - 1]?.location.split(",")[0] ?? toCity.split(",")[0] ?? "En Route"}`;

          return (
            <div
              key={day.date}
              className={`rt-summary-row ${day.hasFatigueWarning ? "rt-summary-row-warn" : ""}`}
              onClick={() => onDayClick?.(idx)}
            >
              <div className="rt-summary-day-col">
                <span className="font-semibold text-sm" style={{ color: "var(--rt-on-surface)" }}>
                  Day {day.dayNumber}
                </span>
                <span className="text-xs mt-0.5" style={{ color: "var(--rt-on-surface-variant)" }}>
                  {format(parseISO(day.date), "MMM d")}
                </span>
                {!sameCity && (
                  <span className="text-xs mt-0.5 truncate" style={{ color: "var(--rt-on-surface-variant)" }}>
                    {fromCity.split(",")[0]} → {toCity.split(",")[0]}
                  </span>
                )}
                {sameCity && (
                  <span className="text-xs mt-0.5 truncate" style={{ color: "var(--rt-on-surface-variant)" }}>
                    {fromCity.split(",")[0]}
                  </span>
                )}
              </div>

              <div className="rt-summary-chips">
                {day.totalDriveHours > 0 && (
                  <DriveChip hours={day.totalDriveHours} warning={day.hasFatigueWarning} />
                )}
                {activityLabel && (
                  <AnchorChip label={activityLabel} icon={activityIcon} />
                )}
                {day.driveSegments.some((s) => s.hasLodgingPlaceholder) && (
                  <div className="rt-summary-chip rt-chip-lodging">
                    <span className="material-symbols-outlined" style={{ fontSize: 15 }}>bed</span>
                    Partner Stay
                  </div>
                )}
                <HotelChip
                  label={stayLabel}
                  hasLodging={!!lodging}
                  onClick={!isLastDay ? () => onEditLodging?.(day.date) : undefined}
                />
              </div>

              <div className="rt-summary-row-right">
                {day.hasFatigueWarning && (
                  <div className="w-2.5 h-2.5 rounded-full rt-pulse-dot" style={{ background: "#f59e0b", boxShadow: "0 0 8px rgba(245,158,11,0.6)" }} />
                )}
                <span className="material-symbols-outlined rt-summary-chevron" style={{ color: "var(--rt-primary)" }}>
                  chevron_right
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rt-summary-footer">
        <div className="rt-summary-stat">
          <span className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Fuel Est.</span>
          <span className="rt-summary-stat-value" style={{ color: "var(--rt-primary)" }}>
            ${fuelCost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="rt-summary-stat">
          <span className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Drive Time</span>
          <span className="rt-summary-stat-value" style={{ color: "var(--rt-on-surface)" }}>
            {formatHours(totalDriveHours)}
          </span>
        </div>
        <div className="rt-summary-stat">
          <span className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Total Miles</span>
          <span className="rt-summary-stat-value" style={{ color: "var(--rt-on-surface)" }}>
            {totalMiles.toLocaleString()}
          </span>
        </div>
        <div className="rt-summary-stat" style={fatigueDays > 0 ? { borderColor: "rgba(245,158,11,0.4)" } : {}}>
          <span className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>
            {fatigueDays > 0 ? "Fatigue Days" : "Anchors"}
          </span>
          <span
            className="rt-summary-stat-value flex items-center gap-1.5"
            style={{ color: fatigueDays > 0 ? "#f59e0b" : "var(--rt-on-surface)" }}
          >
            {fatigueDays > 0 && <span className="material-symbols-outlined" style={{ fontSize: 20 }}>warning</span>}
            {fatigueDays > 0 ? `${fatigueDays} day${fatigueDays > 1 ? "s" : ""}` : anchorCount}
          </span>
        </div>
      </div>
    </div>
  );
}
