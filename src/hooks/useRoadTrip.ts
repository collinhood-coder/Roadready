import { useState, useEffect, useCallback } from "react";
import { Trip, HardAnchor, Lodging } from "../lib/roadTrip/types";

const TRIPS_KEY = "rr_trips";
const ANCHORS_KEY = "rr_anchors";
const LODGINGS_KEY = "rr_lodgings";

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function save<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

function uuid() {
  return crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2);
}

export function useRoadTrip() {
  const [trips, setTrips] = useState<Trip[]>(() => load<Trip[]>(TRIPS_KEY, []));
  const [anchors, setAnchors] = useState<HardAnchor[]>(() => load<HardAnchor[]>(ANCHORS_KEY, []));
  const [lodgings, setLodgings] = useState<Lodging[]>(() => load<Lodging[]>(LODGINGS_KEY, []));
  const [activeTripId, setActiveTripId] = useState<string | null>(() => {
    const stored = load<Trip[]>(TRIPS_KEY, []);
    return stored[0]?.id ?? null;
  });

  useEffect(() => { save(TRIPS_KEY, trips); }, [trips]);
  useEffect(() => { save(ANCHORS_KEY, anchors); }, [anchors]);
  useEffect(() => { save(LODGINGS_KEY, lodgings); }, [lodgings]);

  const activeTrip = trips.find((t) => t.id === activeTripId) ?? null;
  const tripAnchors = anchors.filter((a) => a.tripId === activeTripId);
  const tripLodgings = lodgings.filter((l) => l.tripId === activeTripId);

  const createTrip = useCallback((data: Omit<Trip, "id">) => {
    const trip: Trip = { ...data, id: uuid() };
    setTrips((prev) => [...prev, trip]);
    setActiveTripId(trip.id);
    return trip;
  }, []);

  const updateTrip = useCallback((id: string, data: Partial<Trip>) => {
    setTrips((prev) => prev.map((t) => (t.id === id ? { ...t, ...data } : t)));
  }, []);

  const deleteTrip = useCallback((id: string) => {
    setTrips((prev) => prev.filter((t) => t.id !== id));
    setAnchors((prev) => prev.filter((a) => a.tripId !== id));
    setActiveTripId((prev) => (prev === id ? null : prev));
  }, []);

  const addAnchor = useCallback((data: Omit<HardAnchor, "id">) => {
    const anchor: HardAnchor = { ...data, id: uuid() };
    setAnchors((prev) => [...prev, anchor]);
    return anchor;
  }, []);

  const updateAnchor = useCallback((id: string, data: Partial<HardAnchor>) => {
    setAnchors((prev) => prev.map((a) => (a.id === id ? { ...a, ...data } : a)));
  }, []);

  const deleteAnchor = useCallback((id: string) => {
    setAnchors((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const upsertLodging = useCallback((data: Omit<Lodging, "id">) => {
    setLodgings((prev) => {
      const existing = prev.find((l) => l.tripId === data.tripId && l.date === data.date);
      if (existing) {
        return prev.map((l) => (l.id === existing.id ? { ...l, ...data } : l));
      }
      return [...prev, { ...data, id: uuid() }];
    });
  }, []);

  const deleteLodging = useCallback((id: string) => {
    setLodgings((prev) => prev.filter((l) => l.id !== id));
  }, []);

  return {
    trips,
    anchors,
    lodgings,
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
  };
}
