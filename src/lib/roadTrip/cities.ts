export const CITY_COORDS: Record<string, [number, number]> = {
  "New York, NY": [40.7128, -74.006],
  "Los Angeles, CA": [34.0522, -118.2437],
  "Chicago, IL": [41.8781, -87.6298],
  "Houston, TX": [29.7604, -95.3698],
  "Phoenix, AZ": [33.4484, -112.074],
  "Philadelphia, PA": [39.9526, -75.1652],
  "San Antonio, TX": [29.4241, -98.4936],
  "San Diego, CA": [32.7157, -117.1611],
  "Dallas, TX": [32.7767, -96.797],
  "San Jose, CA": [37.3382, -121.8863],
  "Austin, TX": [30.2672, -97.7431],
  "Jacksonville, FL": [30.3322, -81.6557],
  "Fort Worth, TX": [32.7555, -97.3308],
  "Columbus, OH": [39.9612, -82.9988],
  "Charlotte, NC": [35.2271, -80.8431],
  "Indianapolis, IN": [39.7684, -86.1581],
  "San Francisco, CA": [37.7749, -122.4194],
  "Seattle, WA": [47.6062, -122.3321],
  "Denver, CO": [39.7392, -104.9903],
  "Nashville, TN": [36.1627, -86.7816],
  "Oklahoma City, OK": [35.4676, -97.5164],
  "El Paso, TX": [31.7619, -106.485],
  "Washington, DC": [38.9072, -77.0369],
  "Las Vegas, NV": [36.1699, -115.1398],
  "Louisville, KY": [38.2527, -85.7585],
  "Memphis, TN": [35.1495, -90.049],
  "Portland, OR": [45.5051, -122.675],
  "Baltimore, MD": [39.2904, -76.6122],
  "Milwaukee, WI": [43.0389, -87.9065],
  "Albuquerque, NM": [35.0844, -106.6504],
  "Tucson, AZ": [32.2226, -110.9747],
  "Fresno, CA": [36.7378, -119.7871],
  "Mesa, AZ": [33.4152, -111.8315],
  "Sacramento, CA": [38.5816, -121.4944],
  "Atlanta, GA": [33.749, -84.388],
  "Kansas City, MO": [39.0997, -94.5786],
  "Minneapolis, MN": [44.9778, -93.265],
  "Cleveland, OH": [41.4993, -81.6944],
  "Pittsburgh, PA": [40.4406, -79.9959],
  "Cincinnati, OH": [39.1031, -84.512],
  "St. Louis, MO": [38.627, -90.1994],
  "Detroit, MI": [42.3314, -83.0458],
  "Boston, MA": [42.3601, -71.0589],
  "Miami, FL": [25.7617, -80.1918],
  "Tampa, FL": [27.9506, -82.4572],
  "Orlando, FL": [28.5383, -81.3792],
  "New Orleans, LA": [29.9511, -90.0715],
  "Salt Lake City, UT": [40.7608, -111.891],
  "Omaha, NE": [41.2565, -95.9345],
  "Des Moines, IA": [41.5868, -93.625],
  "Buffalo, NY": [42.8864, -78.8784],
  "Richmond, VA": [37.5407, -77.436],
  "Raleigh, NC": [35.7796, -78.6382],
  "Birmingham, AL": [33.5186, -86.8104],
  "Baton Rouge, LA": [30.4515, -91.1871],
  "Lexington, KY": [38.0406, -84.5037],
  "Knoxville, TN": [35.9606, -83.9207],
  "Chattanooga, TN": [35.0456, -85.3097],
  "Tulsa, OK": [36.154, -95.9928],
  "Wichita, KS": [37.6872, -97.3301],
  "Spokane, WA": [47.6588, -117.426],
  "Boise, ID": [43.615, -116.2023],
};

export function distanceMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3959;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getCityCoords(cityName: string): [number, number] | null {
  if (CITY_COORDS[cityName]) return CITY_COORDS[cityName];
  const lower = cityName.toLowerCase().trim();
  for (const [city, coords] of Object.entries(CITY_COORDS)) {
    const cityBase = city.split(",")[0].toLowerCase();
    if (city.toLowerCase().includes(lower) || lower.includes(cityBase)) {
      return coords;
    }
  }
  return null;
}

export function estimateDriveHours(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const straight = distanceMiles(lat1, lng1, lat2, lng2);
  return (straight * 1.3) / 62;
}

export function estimateDriveMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return Math.round(distanceMiles(lat1, lng1, lat2, lng2) * 1.3);
}

export const ALL_CITIES = Object.keys(CITY_COORDS);
