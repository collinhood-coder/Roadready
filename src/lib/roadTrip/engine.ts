import { format, eachDayOfInterval, parseISO } from "date-fns";
import { HardAnchor, DriveSegment, FlexOption, ItineraryDay, Trip, Lodging } from "./types";
import { estimateDriveHours, estimateDriveMiles } from "./cities";

const FATIGUE_HOURS = 6;

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(mins: number): string {
  const clamped = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function buildDriveSegment(
  fromName: string,
  fromLat: number,
  fromLng: number,
  toName: string,
  toLat: number,
  toLng: number,
  departAt: string,
): DriveSegment {
  const hours = estimateDriveHours(fromLat, fromLng, toLat, toLng);
  const miles = estimateDriveMiles(fromLat, fromLng, toLat, toLng);
  const departMins = timeToMinutes(departAt);
  const arriveAt = minutesToTime(departMins + Math.round(hours * 60));
  return {
    fromName,
    toName,
    fromLat,
    fromLng,
    toLat,
    toLng,
    distanceMiles: miles,
    driveHours: hours,
    departAt,
    arriveAt,
    hasLodgingPlaceholder: hours > 4,
  };
}

function flexOptionsForCorridor(
  fromName: string,
  fromLat: number,
  fromLng: number,
  toName: string,
  toLat: number,
  toLng: number,
): FlexOption[] {
  const directMiles = estimateDriveMiles(fromLat, fromLng, toLat, toLng);
  const directHours = estimateDriveHours(fromLat, fromLng, toLat, toLng);
  const scenicMiles = Math.round(directMiles * 1.2);
  const scenicHours = scenicMiles / 62 / 1.3;
  const midpointDesc = `Approx. midpoint between ${fromName.split(",")[0]} & ${toName.split(",")[0]}`;

  return [
    {
      type: "scenic",
      label: "Scenic / Nature",
      tagline: "Add national parks, scenic byways, and viewpoints along the route",
      suggestedStops: [
        "National/State Park Visitor Center",
        "Scenic Overlook Pull-off",
        "Local Craft Brewery",
      ],
      estimatedMiles: scenicMiles,
      estimatedHours: scenicHours,
      color: "#4edea3",
    },
    {
      type: "quickest",
      label: "Quickest Transit",
      tagline: "Straight-shot interstate route with minimal stops",
      suggestedStops: ["Rest Stop (30 min)", "Drive-Through Fuel + Coffee"],
      estimatedMiles: directMiles,
      estimatedHours: directHours,
      color: "#b9c7e0",
    },
    {
      type: "midpoint",
      label: "Midpoint City Stay",
      tagline: `Break the drive with an overnight at ${midpointDesc}`,
      suggestedStops: [
        "Downtown Hotel at Midpoint",
        "Local Dinner + Nightlife",
        "Morning Museum or Market",
      ],
      estimatedMiles: directMiles,
      estimatedHours: directHours / 2,
      color: "#ffb3af",
    },
  ];
}

export function buildItinerary(trip: Trip, anchors: HardAnchor[], lodgings: Lodging[] = []): ItineraryDay[] {
  const days = eachDayOfInterval({
    start: parseISO(trip.startDate),
    end: parseISO(trip.endDate),
  });

  const sorted = [...anchors].sort((a, b) => {
    const dateCompare = a.date.localeCompare(b.date);
    if (dateCompare !== 0) return dateCompare;
    return a.eventTime.localeCompare(b.eventTime);
  });

  return days.map((day, idx) => {
    const dateStr = format(day, "yyyy-MM-dd");
    const dayAnchors = sorted.filter((a) => a.date === dateStr);

    const prevDateStr = format(new Date(day.getTime() - 86400000), "yyyy-MM-dd");
    const prevLodging = lodgings.find((l) => l.date === prevDateStr);

    const prevAnchors = sorted.filter((a) => a.date < dateStr);
    const prevAnchor = prevAnchors[prevAnchors.length - 1];

    const prevName = prevLodging?.location ?? prevAnchor?.location ?? trip.startCity;
    const prevLat = prevLodging?.lat ?? prevAnchor?.lat ?? trip.startLat;
    const prevLng = prevLodging?.lng ?? prevAnchor?.lng ?? trip.startLng;

    const nextAnchors = sorted.filter((a) => a.date > dateStr);
    const nextAnchor = nextAnchors[0];

    const driveSegments: DriveSegment[] = [];
    let currentLat = prevLat;
    let currentLng = prevLng;
    let currentName = prevName;
    let currentTime = "08:00";

    for (const anchor of dayAnchors) {
      const targetArrivalMins = timeToMinutes(anchor.eventTime) - anchor.targetArrivalMinutes;
      const targetArrivalTime = minutesToTime(targetArrivalMins);

      if (currentName !== anchor.location) {
        const driveHours = estimateDriveHours(currentLat, currentLng, anchor.lat, anchor.lng);
        const departMins = targetArrivalMins - Math.round(driveHours * 60);
        const departAt = minutesToTime(Math.max(departMins, timeToMinutes(currentTime)));
        driveSegments.push(
          buildDriveSegment(currentName, currentLat, currentLng, anchor.location, anchor.lat, anchor.lng, departAt),
        );
        currentTime = targetArrivalTime;
      }

      currentLat = anchor.lat;
      currentLng = anchor.lng;
      currentName = anchor.location;
      const durationMins = Math.round((anchor.durationHours ?? 3) * 60);
      currentTime = minutesToTime(timeToMinutes(anchor.eventTime) + durationMins);
    }

    const totalDriveHours = driveSegments.reduce((sum, s) => sum + s.driveHours, 0);
    const isFlexDay = dayAnchors.length === 0;

    const flexOptions: FlexOption[] =
      isFlexDay && nextAnchor
        ? flexOptionsForCorridor(prevName, prevLat, prevLng, nextAnchor.location, nextAnchor.lat, nextAnchor.lng)
        : [];

    return {
      date: dateStr,
      dayNumber: idx + 1,
      anchors: dayAnchors,
      driveSegments,
      totalDriveHours,
      hasFatigueWarning: totalDriveHours > FATIGUE_HOURS,
      isFlexDay,
      flexOptions,
      prevLocation: prevName,
      nextAnchorLocation: nextAnchor?.location ?? null,
    };
  });
}
