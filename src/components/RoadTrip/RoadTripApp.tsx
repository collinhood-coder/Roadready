import { useState, useMemo } from "react";
import { format, parseISO } from "date-fns";
import { useRoadTrip } from "../../hooks/useRoadTrip";
import { buildItinerary } from "../../lib/roadTrip/engine";
import { HardAnchor } from "../../lib/roadTrip/types";
import { TripSetupModal } from "./TripSetupModal";
import { AddAnchorModal } from "./AddAnchorModal";
import { ItineraryTimeline } from "./ItineraryTimeline";
import { TripSummaryView } from "./TripSummaryView";
import { TripMap } from "./TripMap";
import { RouteOptimizerView } from "./RouteOptimizerView";
import { LodgingModal } from "./LodgingModal";

type SidebarTab = "trips" | "optimizer";

export function RoadTripApp() {
  const {
    trips,
    activeTrip,
    tripAnchors,
    tripLodgings,
    activeTripId,
    setActiveTripId,
    createTrip,
    updateTrip,
    deleteTrip,
    addAnchor,
    updateAnchor,
    deleteAnchor,
    upsertLodging,
    deleteLodging,
  } = useRoadTrip();

  const [showTripModal, setShowTripModal] = useState(false);
  const [editingTrip, setEditingTrip] = useState(false);
  const [showAnchorModal, setShowAnchorModal] = useState(false);
  const [editingAnchor, setEditingAnchor] = useState<HardAnchor | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [timelineView, setTimelineView] = useState<"timeline" | "summary">("timeline");
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("trips");
  const [lodgingDate, setLodgingDate] = useState<string | null>(null);

  const itinerary = useMemo(() => {
    if (!activeTrip) return [];
    return buildItinerary(activeTrip, tripAnchors, tripLodgings);
  }, [activeTrip, tripAnchors, tripLodgings]);

  const totalDriveHours = itinerary.reduce((s, d) => s + d.totalDriveHours, 0);
  const fatigueDays = itinerary.filter((d) => d.hasFatigueWarning).length;
  const totalMiles = itinerary.reduce(
    (s, d) => s + d.driveSegments.reduce((ss, seg) => ss + seg.distanceMiles, 0),
    0,
  );

  function handleSaveAnchor(data: Omit<HardAnchor, "id">) {
    if (editingAnchor) {
      updateAnchor(editingAnchor.id, data);
    } else {
      addAnchor(data);
    }
    setShowAnchorModal(false);
    setEditingAnchor(null);
  }

  return (
    <div className="rt-root" data-theme="road-trip">
      {/* Sidebar */}
      <aside className={`rt-sidebar ${sidebarOpen ? "rt-sidebar-open" : ""}`}>
        {/* Brand */}
        <div className="rt-sidebar-brand">
          <div className="rt-icon-badge" style={{ width: 40, height: 40 }}>
            <span className="material-symbols-outlined" style={{ color: "var(--rt-on-primary-container)" }}>directions_car</span>
          </div>
          <div>
            <h1 className="font-bold text-lg leading-none" style={{ color: "var(--rt-primary)" }}>RoadReady</h1>
            <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>PRO PLANNER</p>
          </div>
        </div>

        {/* Trip list */}
        <div className="px-4 py-2">
          <p className="rt-label-caps mb-2" style={{ color: "var(--rt-on-surface-variant)" }}>Your Trips</p>
          {trips.length === 0 ? (
            <p className="text-xs py-2" style={{ color: "var(--rt-on-surface-variant)" }}>No trips yet. Create one below.</p>
          ) : (
            <div className="flex flex-col gap-1">
              {trips.map((trip) => (
                <button
                  key={trip.id}
                  className={`rt-trip-item ${activeTripId === trip.id ? "rt-trip-item-active" : ""}`}
                  onClick={() => { setActiveTripId(trip.id); setSidebarOpen(false); }}
                >
                  <span className="material-symbols-outlined text-sm">map</span>
                  <span className="text-sm truncate text-left flex-1">{trip.name}</span>
                  {activeTripId === trip.id && (
                    <span className="material-symbols-outlined text-xs" style={{ color: "var(--rt-primary)" }}>chevron_right</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-4 py-4 space-y-1 border-t mt-2" style={{ borderColor: "var(--rt-outline-variant)" }}>
          {[
            { icon: "directions_car", label: "My Trips", tab: "trips" as SidebarTab },
            { icon: "route", label: "Drive Planner", tab: "optimizer" as SidebarTab },
          ].map((item) => (
            <div
              key={item.label}
              className={`rt-nav-item ${sidebarTab === item.tab ? "rt-nav-item-active" : ""}`}
              onClick={() => { setSidebarTab(item.tab); setSidebarOpen(false); }}
            >
              <span className="material-symbols-outlined text-sm">{item.icon}</span>
              <span className="text-sm">{item.label}</span>
            </div>
          ))}
          <div className="rt-nav-item" style={{ opacity: 0.4, cursor: "not-allowed" }}>
            <span className="material-symbols-outlined text-sm">local_activity</span>
            <span className="text-sm">Game Tickets</span>
            <span className="ml-auto text-xs px-1.5 py-0.5 rounded" style={{ background: "var(--rt-outline-variant)", color: "var(--rt-on-surface-variant)" }}>soon</span>
          </div>
          <div className="rt-nav-item" style={{ opacity: 0.4, cursor: "not-allowed" }}>
            <span className="material-symbols-outlined text-sm">bookmark</span>
            <span className="text-sm">Saved Stays</span>
            <span className="ml-auto text-xs px-1.5 py-0.5 rounded" style={{ background: "var(--rt-outline-variant)", color: "var(--rt-on-surface-variant)" }}>soon</span>
          </div>
        </nav>

        {/* Bottom actions */}
        <div className="p-4 border-t space-y-2" style={{ borderColor: "var(--rt-outline-variant)" }}>
          <button className="rt-btn-primary w-full" onClick={() => setShowTripModal(true)}>
            <span className="material-symbols-outlined text-sm">add</span>
            New Trip
          </button>
          {activeTrip && (
            <button
              className="rt-btn-ghost w-full text-sm"
              onClick={() => { setEditingTrip(true); setShowTripModal(true); }}
            >
              <span className="material-symbols-outlined text-sm">edit</span>
              Edit Current Trip
            </button>
          )}
          {activeTrip && (
            <button
              className="rt-btn-ghost w-full text-sm"
              style={{ color: "var(--rt-error)", borderColor: "var(--rt-error-container)" }}
              onClick={() => {
                if (confirm(`Delete "${activeTrip.name}"?`)) deleteTrip(activeTrip.id);
              }}
            >
              <span className="material-symbols-outlined text-sm">delete</span>
              Delete Trip
            </button>
          )}
        </div>
      </aside>

      {/* Sidebar overlay for mobile */}
      {sidebarOpen && (
        <div className="rt-sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main content */}
      <div className="rt-main">
        {/* Top bar */}
        <header className="rt-topbar">
          <div className="flex items-center gap-3">
            <button className="rt-icon-btn" onClick={() => setSidebarOpen(true)} style={{ display: "none" }}>
              <span className="material-symbols-outlined">menu</span>
            </button>
            {activeTrip ? (
              <div>
                <h2 className="font-semibold text-sm leading-none" style={{ color: "var(--rt-on-surface)" }}>
                  {activeTrip.name}
                </h2>
                <p className="text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                  {format(parseISO(activeTrip.startDate), "MMM d")} – {format(parseISO(activeTrip.endDate), "MMM d, yyyy")} · {activeTrip.startCity}
                </p>
              </div>
            ) : (
              <h2 className="font-semibold text-sm" style={{ color: "var(--rt-on-surface)" }}>RoadReady Planner</h2>
            )}
          </div>
          <div className="flex items-center gap-3">
            {activeTrip && (
              <>
                {fatigueDays > 0 && (
                  <div className="rt-fatigue-warning">
                    <span className="material-symbols-outlined text-xs">warning</span>
                    {fatigueDays} fatigue day{fatigueDays > 1 ? "s" : ""}
                  </div>
                )}
                <button className="rt-btn-primary" onClick={() => { setEditingAnchor(null); setShowAnchorModal(true); }}>
                  <span className="material-symbols-outlined text-sm">add_location</span>
                  Add Anchor
                </button>
              </>
            )}
          </div>
        </header>

        {/* Content area */}
        <div className="rt-content">
          {!activeTrip ? (
            <div className="flex flex-col items-center justify-center h-full gap-6 p-8 text-center">
              <div style={{ fontSize: 80 }}>🗺️</div>
              <div>
                <h2 className="rt-headline-lg mb-2">Plan Your Next Road Trip</h2>
                <p className="text-base max-w-md" style={{ color: "var(--rt-on-surface-variant)" }}>
                  Add Hard Anchors for games or events with fixed dates, then let the routing engine build your itinerary with driving times, flex day options, and fatigue warnings.
                </p>
              </div>
              <button className="rt-btn-primary text-base px-8 py-3" onClick={() => setShowTripModal(true)}>
                <span className="material-symbols-outlined">add</span>
                Create Your First Trip
              </button>
            </div>
          ) : (
            <div className="rt-split-layout">
              {/* Drive Planner full-panel view */}
              {sidebarTab === "optimizer" && (
                <div style={{ flex: 1, overflow: "hidden", display: "flex" }}>
                  <div style={{ flex: 1, overflowY: "auto" }}>
                    <RouteOptimizerView
                      trip={activeTrip}
                      anchors={tripAnchors}
                      lodgings={tripLodgings}
                      onEditLodging={(date) => setLodgingDate(date)}
                    />
                  </div>
                  <div className="rt-map-panel">
                    <div className="rt-stats-grid">
                      <div className="rt-stat-card">
                        <span className="material-symbols-outlined text-2xl" style={{ color: "var(--rt-primary)" }}>route</span>
                        <div>
                          <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Total Days</p>
                          <p className="font-bold text-lg" style={{ color: "var(--rt-on-surface)" }}>{itinerary.length}</p>
                        </div>
                      </div>
                      <div className="rt-stat-card">
                        <span className="material-symbols-outlined text-2xl" style={{ color: "var(--rt-primary)" }}>anchor</span>
                        <div>
                          <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Hard Anchors</p>
                          <p className="font-bold text-lg" style={{ color: "var(--rt-on-surface)" }}>{tripAnchors.length}</p>
                        </div>
                      </div>
                      <div className="rt-stat-card">
                        <span className="material-symbols-outlined text-2xl" style={{ color: "var(--rt-primary)" }}>directions_car</span>
                        <div>
                          <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Drive Time</p>
                          <p className="font-bold text-lg" style={{ color: "var(--rt-on-surface)" }}>
                            {Math.floor(totalDriveHours)}h {Math.round((totalDriveHours % 1) * 60)}m
                          </p>
                        </div>
                      </div>
                      <div className="rt-stat-card">
                        <span className="material-symbols-outlined text-2xl" style={{ color: "var(--rt-primary)" }}>straighten</span>
                        <div>
                          <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Total Miles</p>
                          <p className="font-bold text-lg" style={{ color: "var(--rt-on-surface)" }}>{Math.round(totalMiles)}</p>
                        </div>
                      </div>
                    </div>
                    <div className="rt-map-placeholder" style={{ flex: 1, margin: "0 12px 12px" }}>
                      <TripMap trip={activeTrip} anchors={tripAnchors} />
                    </div>
                  </div>
                </div>
              )}

              {/* Timeline panel */}
              {sidebarTab === "trips" && <>
              <div className={`rt-timeline-panel ${timelineView === "summary" ? "rt-timeline-panel-full" : ""}`}>
                <div className="rt-panel-header">
                  <div className="rt-view-toggle">
                    <button
                      className={`rt-view-toggle-btn ${timelineView === "timeline" ? "active" : ""}`}
                      onClick={() => setTimelineView("timeline")}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 14 }}>view_timeline</span>
                      Timeline
                    </button>
                    <button
                      className={`rt-view-toggle-btn ${timelineView === "summary" ? "active" : ""}`}
                      onClick={() => setTimelineView("summary")}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 14 }}>table_rows</span>
                      Summary
                    </button>
                  </div>
                  <div className="flex items-center gap-3 text-xs" style={{ color: "var(--rt-on-surface-variant)" }}>
                    <span>{tripAnchors.length} anchor{tripAnchors.length !== 1 ? "s" : ""}</span>
                    {totalDriveHours > 0 && <span>~{Math.round(totalDriveHours)}h driving</span>}
                  </div>
                </div>

                {timelineView === "timeline" ? (
                  <ItineraryTimeline
                    days={itinerary}
                    lodgings={tripLodgings}
                    onDeleteAnchor={deleteAnchor}
                    onEditAnchor={(anchor) => { setEditingAnchor(anchor); setShowAnchorModal(true); }}
                    onAddAnchor={() => { setEditingAnchor(null); setShowAnchorModal(true); }}
                    onEditLodging={(date) => setLodgingDate(date)}
                  />
                ) : (
                  <TripSummaryView
                    trip={activeTrip}
                    days={itinerary}
                    lodgings={tripLodgings}
                    totalDriveHours={totalDriveHours}
                    totalMiles={Math.round(totalMiles)}
                    onDayClick={() => setTimelineView("timeline")}
                    onEditLodging={(date) => setLodgingDate(date)}
                  />
                )}
              </div>

              {/* Map panel — hidden in summary view */}
              <div className="rt-map-panel" style={{ display: timelineView === "summary" ? "none" : undefined }}>
                <div className="rt-stats-grid">
                  <div className="rt-stat-card">
                    <span className="material-symbols-outlined text-2xl" style={{ color: "var(--rt-primary)" }}>route</span>
                    <div>
                      <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Total Days</p>
                      <p className="font-bold text-lg" style={{ color: "var(--rt-on-surface)" }}>{itinerary.length}</p>
                    </div>
                  </div>
                  <div className="rt-stat-card">
                    <span className="material-symbols-outlined text-2xl" style={{ color: "var(--rt-primary)" }}>anchor</span>
                    <div>
                      <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Hard Anchors</p>
                      <p className="font-bold text-lg" style={{ color: "var(--rt-on-surface)" }}>{tripAnchors.length}</p>
                    </div>
                  </div>
                  <div className="rt-stat-card">
                    <span className="material-symbols-outlined text-2xl" style={{ color: "var(--rt-primary)" }}>directions_car</span>
                    <div>
                      <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Drive Time</p>
                      <p className="font-bold text-lg" style={{ color: "var(--rt-on-surface)" }}>
                        {Math.floor(totalDriveHours)}h {Math.round((totalDriveHours % 1) * 60)}m
                      </p>
                    </div>
                  </div>
                  <div className="rt-stat-card" style={fatigueDays > 0 ? { borderColor: "var(--rt-error)", background: "color-mix(in srgb, var(--rt-error) 5%, var(--rt-surface-container))" } : {}}>
                    <span className="material-symbols-outlined text-2xl" style={{ color: fatigueDays > 0 ? "var(--rt-error)" : "var(--rt-primary)" }}>warning</span>
                    <div>
                      <p className="rt-label-caps" style={{ color: "var(--rt-on-surface-variant)" }}>Fatigue Days</p>
                      <p className="font-bold text-lg" style={{ color: fatigueDays > 0 ? "var(--rt-error)" : "var(--rt-on-surface)" }}>
                        {fatigueDays}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rt-map-placeholder" style={{ flex: 1, margin: "0 12px" }}>
                  <TripMap trip={activeTrip} anchors={tripAnchors} />
                </div>

                <div className="rt-anchor-list">
                  <div className="rt-panel-header">
                    <h4 className="font-semibold text-sm" style={{ color: "var(--rt-on-surface)" }}>Hard Anchors</h4>
                    <button
                      className="rt-btn-ghost-sm"
                      onClick={() => { setEditingAnchor(null); setShowAnchorModal(true); }}
                    >
                      <span className="material-symbols-outlined text-sm">add</span>
                      Add
                    </button>
                  </div>
                  {tripAnchors.length === 0 ? (
                    <p className="text-xs p-4" style={{ color: "var(--rt-on-surface-variant)" }}>
                      No hard anchors yet. Add a game or event above.
                    </p>
                  ) : (
                    <div className="p-2 space-y-1">
                      {[...tripAnchors]
                        .sort((a, b) => a.date.localeCompare(b.date))
                        .map((anchor) => (
                          <div key={anchor.id} className="flex items-center gap-3 p-2 rounded-lg" style={{ background: "var(--rt-surface-container)" }}>
                            <div className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: "color-mix(in srgb, var(--rt-primary) 15%, transparent)" }}>
                              <span className="material-symbols-outlined text-sm" style={{ color: "var(--rt-primary)" }}>local_activity</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-xs truncate" style={{ color: "var(--rt-on-surface)" }}>{anchor.name}</p>
                              <p className="text-xs truncate" style={{ color: "var(--rt-on-surface-variant)" }}>
                                {format(parseISO(anchor.date), "MMM d")} · {anchor.location.split(",")[0]}
                              </p>
                            </div>
                            <button className="rt-icon-btn" onClick={() => { setEditingAnchor(anchor); setShowAnchorModal(true); }}>
                              <span className="material-symbols-outlined text-sm">edit</span>
                            </button>
                            <button className="rt-icon-btn" onClick={() => deleteAnchor(anchor.id)}>
                              <span className="material-symbols-outlined text-sm">close</span>
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </>}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showTripModal && (
        <TripSetupModal
          initial={editingTrip && activeTrip ? activeTrip : null}
          onSave={(data) => {
            if (editingTrip && activeTrip) {
              updateTrip(activeTrip.id, data);
            } else {
              createTrip(data);
            }
            setShowTripModal(false);
            setEditingTrip(false);
          }}
          onClose={() => { setShowTripModal(false); setEditingTrip(false); }}
        />
      )}

      {showAnchorModal && activeTrip && (
        <AddAnchorModal
          tripId={activeTrip.id}
          tripStartDate={activeTrip.startDate}
          tripEndDate={activeTrip.endDate}
          initial={editingAnchor}
          onSave={handleSaveAnchor}
          onClose={() => { setShowAnchorModal(false); setEditingAnchor(null); }}
        />
      )}

      {lodgingDate && activeTrip && (
        <LodgingModal
          tripId={activeTrip.id}
          date={lodgingDate}
          initial={tripLodgings.find((l) => l.date === lodgingDate) ?? null}
          onSave={(data) => { upsertLodging(data); setLodgingDate(null); }}
          onDelete={() => {
            const existing = tripLodgings.find((l) => l.date === lodgingDate);
            if (existing) deleteLodging(existing.id);
            setLodgingDate(null);
          }}
          onClose={() => setLodgingDate(null)}
        />
      )}
    </div>
  );
}
