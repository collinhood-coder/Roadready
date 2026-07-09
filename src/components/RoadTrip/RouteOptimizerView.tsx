import { useMemo } from "react";
import { format, parseISO, differenceInCalendarDays, eachDayOfInterval, addDays } from "date-fns";
import { Trip, HardAnchor, Lodging } from "../../lib/roadTrip/types";
import { estimateDriveHours, estimateDriveMiles } from "../../lib/roadTrip/cities";

type Props = {
  trip: Trip;
  anchors: HardAnchor[];
  lodgings: Lodging[];
  onEditLodging: (date: string) => void;
};

type Leg = {
  fromName: string;
  fromDate: string;
  fromLat: number;
  fromLng: number;
  fromEventEndsAt?: number;
  toName: string;
  toDate: string;
  toLat: number;
  toLng: number;
  toMustArriveBy?: number;
  anchor?: HardAnchor;
  distanceMiles: number;
  driveHours: number;
  daysAvailable: number;
  nightDates: string[];
  feasibility: "easy" | "comfortable" | "tight" | "brutal" | "impossible";
  isSameDay: boolean;
};

function timeToMins(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function formatMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatHours(h: number): string {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function fmtTime(mins: number): string {
  const h = Math.floor(((mins % 1440) + 1440) % 1440 / 60);
  const m = ((mins % 1440) + 1440) % 1440 % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

const FEASIBILITY_CONFIG = {
  easy:        { color: "#4edea3", bg: "rgba(78,222,163,0.1)",  border: "rgba(78,222,163,0.25)",  icon: "check_circle",   label: "Easy"        },
  comfortable: { color: "#93c5fd", bg: "rgba(147,197,253,0.1)", border: "rgba(147,197,253,0.25)", icon: "thumb_up",       label: "Comfortable" },
  tight:       { color: "#f59e0b", bg: "rgba(245,158,11,0.1)",  border: "rgba(245,158,11,0.25)",  icon: "warning",        label: "Tight"       },
  brutal:      { color: "#ef4444", bg: "rgba(239,68,68,0.1)",   border: "rgba(239,68,68,0.25)",   icon: "dangerous",      label: "Brutal"      },
  impossible:  { color: "#ef4444", bg: "rgba(239,68,68,0.12)",  border: "rgba(239,68,68,0.4)",    icon: "block",          label: "Impossible"  },
};

export function RouteOptimizerView({ trip, anchors, lodgings, onEditLodging }: Props) {
  const legs = useMemo<Leg[]>(() => {
    if (anchors.length === 0) return [];

    const sorted = [...anchors].sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : a.eventTime.localeCompare(b.eventTime)
    );

    const waypoints = [
      { name: trip.startCity, date: trip.startDate, lat: trip.startLat, lng: trip.startLng, anchor: undefined as HardAnchor | undefined },
      ...sorted.map((a) => ({ name: a.location, date: a.date, lat: a.lat, lng: a.lng, anchor: a })),
      { name: trip.startCity, date: trip.endDate, lat: trip.startLat, lng: trip.startLng, anchor: undefined },
    ];

    const result: Leg[] = [];

    for (let i = 0; i < waypoints.length - 1; i++) {
      const from = waypoints[i];
      const to = waypoints[i + 1];

      const distMi = estimateDriveMiles(from.lat, from.lng, to.lat, to.lng);
      const driveHrs = estimateDriveHours(from.lat, from.lng, to.lat, to.lng);

      const isSameDay = from.date === to.date;
      const daysAvailable = Math.max(0, differenceInCalendarDays(parseISO(to.date), parseISO(from.date)));

      const fromAnchor = from.anchor;
      const fromEventEndsAt = fromAnchor
        ? timeToMins(fromAnchor.eventTime) + Math.round((fromAnchor.durationHours ?? 3) * 60)
        : 8 * 60;

      const toAnchor = to.anchor;
      const toMustArriveBy = toAnchor
        ? timeToMins(toAnchor.eventTime) - toAnchor.targetArrivalMinutes
        : 20 * 60;

      let feasibility: Leg["feasibility"];
      if (distMi < 5) {
        feasibility = "easy";
      } else if (isSameDay) {
        const minutesAvailable = toMustArriveBy - fromEventEndsAt;
        const minutesNeeded = Math.round(driveHrs * 60);
        if (minutesAvailable <= 0 || minutesNeeded > minutesAvailable) {
          feasibility = "impossible";
        } else if (minutesNeeded > minutesAvailable * 0.85) {
          feasibility = "tight";
        } else {
          feasibility = "easy";
        }
      } else {
        const dailyHrs = driveHrs / daysAvailable;
        if (dailyHrs <= 4)      feasibility = "easy";
        else if (dailyHrs <= 6) feasibility = "comfortable";
        else if (dailyHrs <= 8) feasibility = "tight";
        else                    feasibility = "brutal";
      }

      let nightDates: string[] = [];
      if (!isSameDay) {
        const interval = eachDayOfInterval({
          start: parseISO(from.date),
          end: addDays(parseISO(to.date), -1),
        });
        nightDates = interval.map((d) => format(d, "yyyy-MM-dd"));
      }

      result.push({
        fromName: from.name,
        fromDate: from.date,
        fromLat: from.lat,
        fromLng: from.lng,
        fromEventEndsAt,
        toName: to.name,
        toDate: to.date,
        toLat: to.lat,
        toLng: to.lng,
        toMustArriveBy,
        anchor: to.anchor,
        distanceMiles: distMi,
        driveHours: driveHrs,
        daysAvailable,
        nightDates,
        feasibility,
        isSameDay,
      });
    }
    return result;
  }, [trip, anchors]);

  const totalMiles = legs.reduce((s, l) => s + l.distanceMiles, 0);
  const totalHours = legs.reduce((s, l) => s + l.driveHours, 0);
  const issues = legs.filter((l) => l.feasibility === "impossible" || l.feasibility === "brutal");

  if (anchors.length === 0) {
    return (
      <div className="rt-optimizer-empty">
        <span className="material-symbols-outlined text-4xl" style={{ color: "var(--rt-primary)", opacity: 0.5 }}>route</span>
        <h3 className="rt-title-md mt-3">No anchors yet</h3>
        <p className="text-sm mt-2" style={{ color: "var(--rt-on-surface-variant)" }}>
          Add Hard Anchors to your trip to see the drive plan between them.
        </p>
      </div>
    );
  }

  return (
    <div className="rt-optimizer-root">
      <div className="rt-optimizer-header">
        <div>
          <h2 className="rt-title-md">Drive Planner</h2>
          <p className="text-xs mt-0.5" style={{ color: "var(--rt-on-surface-variant)" }}>
            Fixed event schedule · {anchors.length} anchor{anchors.length !== 1 ? "s" : ""} · {Math.round(totalMiles).toLocaleString()} mi total
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>Total drive</p>
            <p className="font-bold text-base" style={{ color: "var(--rt-primary)" }}>{formatHours(totalHours)}</p>
          </div>
        </div>
      </div>

      {issues.length > 0 && (
        <div className="rt-optimizer-banner rt-banner-amber" style={{ margin: "8px 12px 0" }}>
          <span className="material-symbols-outlined text-xl" style={{ flexShrink: 0 }}>warning</span>
          <div>
            <p className="font-bold text-sm">
              {issues.length} leg{issues.length > 1 ? "s" : ""} need{issues.length === 1 ? "s" : ""} attention
            </p>
            <p className="text-xs mt-0.5" style={{ opacity: 0.85 }}>
              Review the legs marked Impossible or Brutal below — you may need to adjust event dates or times.
            </p>
          </div>
        </div>
      )}

      {issues.length === 0 && (
        <div className="rt-optimizer-banner rt-banner-green" style={{ margin: "8px 12px 0" }}>
          <span className="material-symbols-outlined text-xl" style={{ flexShrink: 0 }}>verified</span>
          <div>
            <p className="font-bold text-sm">All legs are driveable</p>
            <p className="text-xs mt-0.5" style={{ opacity: 0.85 }}>
              Set lodging for each night below to lock in your overnight stops.
            </p>
          </div>
        </div>
      )}

      <div className="rt-driveplanner-legs">
        {legs.map((leg, i) => {
          const cfg = FEASIBILITY_CONFIG[leg.feasibility];
          const isHomeLeg = i === legs.length - 1;
          const isFirstLeg = i === 0;

          return (
            <div key={i} className="rt-driveplanner-leg">
              <div className="rt-driveplanner-leg-header">
                <div className="rt-driveplanner-leg-route">
                  <div className="rt-driveplanner-waypoint">
                    <div className="rt-driveplanner-dot" style={{ background: isFirstLeg ? "var(--rt-primary)" : "var(--rt-secondary)" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                        {isFirstLeg ? "home" : "local_activity"}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--rt-on-surface)" }}>
                        {leg.fromName.split(",")[0]}
                      </p>
                      <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                        {format(parseISO(leg.fromDate), "MMM d")}
                        {leg.fromEventEndsAt !== undefined && !isFirstLeg && (
                          <> · depart ~{fmtTime(leg.fromEventEndsAt)}</>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="rt-driveplanner-connector">
                    <div className="rt-driveplanner-connector-line" style={{ borderColor: cfg.color }} />
                    <div className="rt-driveplanner-connector-badge" style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color }}>
                      <span className="material-symbols-outlined" style={{ fontSize: 12 }}>{cfg.icon}</span>
                      <span>{formatHours(leg.driveHours)}</span>
                      <span style={{ opacity: 0.7 }}>·</span>
                      <span>{Math.round(leg.distanceMiles)} mi</span>
                    </div>
                  </div>

                  <div className="rt-driveplanner-waypoint">
                    <div className="rt-driveplanner-dot" style={{ background: isHomeLeg ? "var(--rt-primary)" : "#3c4a42" }}>
                      <span className="material-symbols-outlined" style={{ fontSize: 14 }}>
                        {isHomeLeg ? "home" : "local_activity"}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--rt-on-surface)" }}>
                        {leg.toName.split(",")[0]}
                      </p>
                      <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                        {format(parseISO(leg.toDate), "MMM d")}
                        {leg.toMustArriveBy !== undefined && !isHomeLeg && (
                          <> · arrive by {fmtTime(leg.toMustArriveBy)}</>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className="rt-driveplanner-feasibility"
                  style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 16 }}>{cfg.icon}</span>
                  <div>
                    <p className="font-bold text-xs">{cfg.label}</p>
                    {!leg.isSameDay && leg.daysAvailable > 0 && (
                      <p style={{ fontSize: 10, opacity: 0.8 }}>
                        {formatHours(leg.driveHours / leg.daysAvailable)}/day avg over {leg.daysAvailable} day{leg.daysAvailable !== 1 ? "s" : ""}
                      </p>
                    )}
                    {leg.isSameDay && leg.feasibility !== "impossible" && (
                      <p style={{ fontSize: 10, opacity: 0.8 }}>Same-day drive fits</p>
                    )}
                    {leg.feasibility === "impossible" && (
                      <p style={{ fontSize: 10, opacity: 0.8 }}>
                        Need {formatHours(leg.driveHours)} in {leg.isSameDay
                          ? formatMins(Math.max(0, (leg.toMustArriveBy ?? 0) - (leg.fromEventEndsAt ?? 0)))
                          : `${leg.daysAvailable}d`}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {leg.nightDates.length > 0 && (
                <div className="rt-driveplanner-nights">
                  <p className="rt-label-caps mb-2" style={{ color: "var(--rt-on-surface-variant)", paddingLeft: 4 }}>
                    Overnights on this leg
                  </p>
                  {leg.nightDates.map((date, ni) => {
                    const lodging = lodgings.find((l) => l.date === date);
                    const progress = Math.round(((ni + 1) / leg.nightDates.length) * 100);
                    return (
                      <div key={date} className="rt-driveplanner-night">
                        <div className="rt-driveplanner-night-left">
                          <div
                            className="rt-driveplanner-night-dot"
                            style={{ background: lodging ? "var(--rt-secondary-container)" : "var(--rt-outline-variant)" }}
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: 13, color: lodging ? "var(--rt-secondary)" : "var(--rt-on-surface-variant)" }}>
                              {lodging ? (lodging.lodgingType === "camping" ? "camping" : "hotel") : "bed"}
                            </span>
                          </div>
                          <div>
                            <p className="text-xs font-semibold" style={{ color: "var(--rt-on-surface)" }}>
                              {format(parseISO(date), "EEE, MMM d")}
                            </p>
                            {lodging ? (
                              <p className="text-xs" style={{ color: "var(--rt-primary)" }}>
                                {lodging.name} · {lodging.location.split(",")[0]}
                              </p>
                            ) : (
                              <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                                ~{progress}% of leg to {leg.toName.split(",")[0]}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          className={`rt-btn-ghost-sm ${lodging ? "" : "rt-btn-ghost-sm-accent"}`}
                          onClick={() => onEditLodging(date)}
                        >
                          <span className="material-symbols-outlined text-sm">{lodging ? "edit" : "add"}</span>
                          {lodging ? "Edit" : "Set Lodging"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {leg.isSameDay && leg.feasibility !== "impossible" && leg.distanceMiles > 5 && (
                <div className="rt-driveplanner-note">
                  <span className="material-symbols-outlined text-xs" style={{ color: "var(--rt-primary)" }}>info</span>
                  <span className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                    Same-day leg — depart by {fmtTime(leg.fromEventEndsAt ?? 0)} to arrive by {fmtTime(leg.toMustArriveBy ?? 0)} with{" "}
                    {formatMins(Math.round((((leg.toMustArriveBy ?? 0) - (leg.fromEventEndsAt ?? 0)) - leg.driveHours * 60)))} to spare.
                  </span>
                </div>
              )}

              {leg.feasibility === "impossible" && (
                <div className="rt-driveplanner-note" style={{ borderColor: "rgba(239,68,68,0.3)", background: "rgba(239,68,68,0.05)" }}>
                  <span className="material-symbols-outlined text-xs" style={{ color: "#ef4444" }}>block</span>
                  <span className="text-xs" style={{ color: "#ef4444" }}>
                    This leg may not be driveable as scheduled. Consider adjusting event times or dates.
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
