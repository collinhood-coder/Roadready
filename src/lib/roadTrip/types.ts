export type TripType = "baseball" | "football" | "hockey" | "basketball" | "custom";

export type Trip = {
  id: string;
  name: string;
  description?: string;
  tripType?: TripType;
  travelers?: number;
  dailyBudget?: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  startCity: string;       // display name
  startAddress?: string;   // full geocoded address
  startLat: number;
  startLng: number;
  returnToStart?: boolean;
};

export type HardAnchor = {
  id: string;
  tripId: string;
  name: string;
  location: string;
  lat: number;
  lng: number;
  date: string; // YYYY-MM-DD
  eventTime: string; // HH:MM (24h)
  targetArrivalMinutes: number; // minutes before event
  durationHours?: number; // how long you'll be at the event
  notes?: string;
};

export type DriveSegment = {
  fromName: string;
  toName: string;
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  distanceMiles: number;
  driveHours: number;
  departAt: string; // HH:MM
  arriveAt: string; // HH:MM
  hasLodgingPlaceholder: boolean; // true if leg > 4h (midpoint lodging)
};

export type FlexOption = {
  type: "scenic" | "quickest" | "midpoint";
  label: string;
  tagline: string;
  suggestedStops: string[];
  estimatedMiles: number;
  estimatedHours: number;
  color: string;
};

export type LodgingType = "hotel" | "airbnb" | "friend" | "camping" | "motel" | "other";

export type Lodging = {
  id: string;
  tripId: string;
  date: string;         // YYYY-MM-DD — the night being slept
  name: string;         // hotel / host name
  lodgingType?: LodgingType;
  location: string;     // display label
  lat: number;
  lng: number;
  checkIn?: string;     // HH:MM
  checkOut?: string;    // HH:MM
  confirmationNumber?: string;
  notes?: string;
};

export type ItineraryDay = {
  date: string;
  dayNumber: number;
  anchors: HardAnchor[];
  driveSegments: DriveSegment[];
  totalDriveHours: number;
  hasFatigueWarning: boolean;
  isFlexDay: boolean;
  flexOptions: FlexOption[];
  prevLocation: string | null; // city/name of prior night
  nextAnchorLocation: string | null; // next hard anchor
};
