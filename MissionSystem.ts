import { CityWaypoint } from './NavigationSystem';

export type MissionKind = 'delivery' | 'time_trial' | 'taxi' | 'patrol' | 'sprint';

export interface StreetChallenge {
  id: string;
  titleFa: string;
  titleEn: string;
  description: string;
  kind: MissionKind;
  /** Start hint (lat/lon) – optional for free-roam start */
  startLat?: number;
  startLon?: number;
  targetLat: number;
  targetLon: number;
  parTimeSec: number;
  rewardHint?: string;
}

/** At least 5 real Andimeshk missions using known landmarks */
export const ANDIMESHK_CHALLENGES: StreetChallenge[] = [
  {
    id: 'railway_express',
    titleFa: 'مسیر سریع راه‌آهن',
    titleEn: 'Railway Quarter Express',
    description:
      'Drive from Enghelab Blvd area to Andimeshk Historic Railway Station before par time.',
    kind: 'time_trial',
    targetLat: 32.45379,
    targetLon: 48.35221,
    parTimeSec: 45,
    rewardHint: 'Unlocked: Railway badge',
  },
  {
    id: 'dez_dam_sprint',
    titleFa: 'اسپرینت جاده سد دز',
    titleEn: 'Dez Dam Highway Sprint',
    description: 'Blast north up Enghelab Boulevard toward Janbazan / Dez Dam road gate.',
    kind: 'sprint',
    targetLat: 32.47655,
    targetLon: 48.34997,
    parTimeSec: 75,
  },
  {
    id: 'azadegan_cruise',
    titleFa: 'گشت شهری میدان آزادگان',
    titleEn: 'Azadegan Square Run',
    description: 'Thread through central Andimeshk traffic to Azadegan Square.',
    kind: 'time_trial',
    targetLat: 32.4631,
    targetLon: 48.3504,
    parTimeSec: 40,
  },
  {
    id: 'imam_khomeini_delivery',
    titleFa: 'تحویل میدان امام خمینی',
    titleEn: 'Imam Khomeini Square Delivery',
    description:
      'Delivery run: reach Imam Khomeini Square (central landmark) without excessive damage.',
    kind: 'delivery',
    targetLat: 32.4608,
    targetLon: 48.3532,
    parTimeSec: 55,
    rewardHint: 'Delivery bonus',
  },
  {
    id: 'taxi_enghelab',
    titleFa: 'تاکسی بلوار انقلاب',
    titleEn: 'Enghelab Boulevard Taxi',
    description:
      'Taxi mission: pick up the route along Enghelab Blvd and drop off near the railway quarter.',
    kind: 'taxi',
    startLat: 32.468,
    startLon: 48.351,
    targetLat: 32.4545,
    targetLon: 48.3518,
    parTimeSec: 60,
  },
  {
    id: 'patrol_ring',
    titleFa: 'گشت‌زنی کمربندی',
    titleEn: 'Ring Road Patrol',
    description: 'Patrol loop: pass Azadegan then head toward the northern ring / dam road approach.',
    kind: 'patrol',
    targetLat: 32.472,
    targetLon: 48.3485,
    parTimeSec: 90,
  },
];

export interface ActiveChallengeState {
  challenge: StreetChallenge | null;
  elapsedSec: number;
  completed: boolean;
  bestTimeSec: number | null;
}

export function challengeToWaypoint(
  c: StreetChallenge,
  project: (lat: number, lon: number) => { x: number; z: number }
): CityWaypoint {
  const p = project(c.targetLat, c.targetLon);
  return {
    id: 99000 + c.id.length,
    name: c.titleFa,
    en: c.titleEn,
    kind: 'challenge',
    lat: c.targetLat,
    lon: c.targetLon,
    x: p.x,
    z: p.z,
  };
}

/** Persist best times (localStorage, safe) */
export function loadBestTimes(): Record<string, number> {
  try {
    const raw = localStorage.getItem('yazdi_andimeshk_mission_best');
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, number>;
  } catch {
    return {};
  }
}

export function saveBestTime(id: string, sec: number): void {
  try {
    const cur = loadBestTimes();
    if (cur[id] === undefined || sec < cur[id]) {
      cur[id] = sec;
      localStorage.setItem('yazdi_andimeshk_mission_best', JSON.stringify(cur));
    }
  } catch {
    /* private mode / quota */
  }
}
