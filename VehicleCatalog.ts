/**
 * Data-driven vehicle catalog for ANDIMESHK: OPEN WORLD
 * Author: Alireza Pourhossein Yazdi (علیرضا پورحسین یزدی)
 * Package: yazdi-andimeshk-open-world
 *
 * All numeric values are taken from manufacturer data sheets or
 * widely-cited secondary sources. When a value is estimated or
 * averaged across trims, `specApproximate` is true and the source
 * is still recorded.
 */

export type CarId =
  | 'pride_131'
  | 'peugeot_405_glx'
  | 'peugeot_pars'
  | 'samand_lx'
  | 'dena_plus'
  | 'tiba'
  | 'quik'
  | 'paykan'
  | 'elantra'
  | 'cerato'
  | 'hilux'
  | 'land_cruiser';

export type CarOrigin = 'IR' | 'foreign';
export type CarCategory =
  | 'compact'
  | 'sedan'
  | 'hatchback'
  | 'pickup'
  | 'suv'
  | 'classic';
export type DriveLayout = 'FWD' | 'RWD' | '4WD';
export type Induction = 'NA' | 'turbo' | 'supercharged';

export interface EngineSpec {
  displacementCc: number;
  cylinders: number;
  induction: Induction;
  powerHp: number;
  peakTorqueNm: number;
  redlineRpm: number;
}

export interface GearboxSpec {
  gears: number;
  ratios: number[]; // length === gears, 1st … top
  finalDrive: number;
  type: 'manual' | 'automatic' | 'cvt';
}

export interface SuspensionTuning {
  springRateNPerM: number; // per corner (front average)
  damperCoeffNsPerM: number;
  rideHeightM: number;
  antiRollFront: number; // relative 0–1
  antiRollRear: number;
}

export interface BodyStyleParams {
  frontOverhang: number;
  hoodHeight: number;
  cowlHeight: number;
  roofHeight: number;
  trunkHeight: number;
  rearOverhang: number;
  hasSpoiler: boolean;
  hasWideGrille: boolean;
  drlStrip: boolean;
  boxyProfile: boolean;
  /** Visual-only flag shown in garage when no licensed glTF is available */
  simpleModel: boolean;
}

export interface CarSpec {
  id: CarId;
  nameFa: string;
  nameEn: string;
  tagline: string;
  origin: CarOrigin;
  category: CarCategory;
  massKg: number;
  lengthM: number;
  widthM: number;
  heightM: number;
  wheelbaseM: number;
  trackFrontM: number;
  trackRearM: number;
  engine: EngineSpec;
  gearbox: GearboxSpec;
  drive: DriveLayout;
  topSpeedKmh: number;
  accel0to100S: number;
  maxGrip: number;
  suspension: SuspensionTuning;
  fuelTankL: number;
  defaultPaintHex: number;
  availablePaints: number[];
  bodyStyle: BodyStyleParams;
  /** Citation string (manufacturer sheet, Wikipedia, carfolio, official brochure, …) */
  specSource: string;
  /** True when one or more critical numbers are averaged / estimated */
  specApproximate: boolean;
  /** Optional glTF/GLB file in the repo root, e.g. kenney-sedan.glb (CC0/CC-BY only, registered in ASSETS.json) */
  modelPath?: string;
  /** Relative traffic spawn weight (higher = more common on Andimeshk streets) */
  trafficWeight: number;
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const CAR_CATALOG: Record<CarId, CarSpec> = {
  pride_131: {
    id: 'pride_131',
    nameFa: 'سایپا پراید ۱۳۱',
    nameEn: 'Saipa Pride 131',
    tagline: '1.3L M13 · Lightweight urban classic',
    origin: 'IR',
    category: 'compact',
    massKg: 915,
    lengthM: 3.935,
    widthM: 1.605,
    heightM: 1.455,
    wheelbaseM: 2.345,
    trackFrontM: 1.405,
    trackRearM: 1.385,
    engine: {
      displacementCc: 1323,
      cylinders: 4,
      induction: 'NA',
      powerHp: 71,
      peakTorqueNm: 108,
      redlineRpm: 5800,
    },
    gearbox: {
      gears: 5,
      ratios: [3.416, 1.913, 1.258, 0.948, 0.777],
      finalDrive: 3.850,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 170,
    accel0to100S: 14.5,
    maxGrip: 1.05,
    suspension: {
      springRateNPerM: 18_000,
      damperCoeffNsPerM: 1_400,
      rideHeightM: 0.145,
      antiRollFront: 0.35,
      antiRollRear: 0.25,
    },
    fuelTankL: 40,
    defaultPaintHex: 0xdedbd2,
    availablePaints: [0xdedbd2, 0xffffff, 0x1a1a1a, 0xc41e3a, 0x2e5a88],
    bodyStyle: {
      frontOverhang: 1.92,
      hoodHeight: 0.67,
      cowlHeight: 0.78,
      roofHeight: 1.35,
      trunkHeight: 0.80,
      rearOverhang: 1.92,
      hasSpoiler: false,
      hasWideGrille: false,
      drlStrip: false,
      boxyProfile: true,
      simpleModel: false,
    },
    specSource:
      'Saipa official / baravard.com / carfolio.com (kerb 900–915 kg, 71 hp / 108 Nm @ 2750)',
    specApproximate: false,
    trafficWeight: 28,
    modelPath: 'kenney-sedan.glb',
  },

  peugeot_405_glx: {
    id: 'peugeot_405_glx',
    nameFa: 'پژو ۴۰۵ GLX',
    nameEn: 'IKCO Peugeot 405 GLX',
    tagline: '1.8L XU7 · Everyday Khuzestan workhorse',
    origin: 'IR',
    category: 'sedan',
    massKg: 1100,
    lengthM: 4.408,
    widthM: 1.694,
    heightM: 1.410,
    wheelbaseM: 2.669,
    trackFrontM: 1.450,
    trackRearM: 1.440,
    engine: {
      displacementCc: 1761,
      cylinders: 4,
      induction: 'NA',
      powerHp: 100,
      peakTorqueNm: 153,
      redlineRpm: 6200,
    },
    gearbox: {
      gears: 5,
      ratios: [3.455, 1.870, 1.280, 0.969, 0.756],
      finalDrive: 4.063,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 190,
    accel0to100S: 11.0,
    maxGrip: 1.12,
    suspension: {
      springRateNPerM: 22_000,
      damperCoeffNsPerM: 1_700,
      rideHeightM: 0.140,
      antiRollFront: 0.45,
      antiRollRear: 0.35,
    },
    fuelTankL: 70,
    defaultPaintHex: 0xeaecef,
    availablePaints: [0xeaecef, 0xffffff, 0x1c1c1c, 0x2f4f6f, 0x8b0000],
    bodyStyle: {
      frontOverhang: 2.15,
      hoodHeight: 0.70,
      cowlHeight: 0.84,
      roofHeight: 1.34,
      trunkHeight: 0.86,
      rearOverhang: 2.10,
      hasSpoiler: false,
      hasWideGrille: false,
      drlStrip: false,
      boxyProfile: false,
      simpleModel: false,
    },
    specSource:
      'IKCO Peugeot 405 GLX owner manual / akharinkhodro.ir / kianbattery tech sheet (100 hp / 153 Nm, 1100 kg)',
    specApproximate: false,
    trafficWeight: 22,
    modelPath: 'kenney-sedan.glb',
  },

  peugeot_pars: {
    id: 'peugeot_pars',
    nameFa: 'پژو پارس ELX',
    nameEn: 'Peugeot Pars ELX',
    tagline: '1.8L XU7JP4 · Iconic Khuzestan cruiser',
    origin: 'IR',
    category: 'sedan',
    massKg: 1180,
    lengthM: 4.50,
    widthM: 1.70,
    heightM: 1.42,
    wheelbaseM: 2.67,
    trackFrontM: 1.45,
    trackRearM: 1.44,
    engine: {
      displacementCc: 1761,
      cylinders: 4,
      induction: 'NA',
      powerHp: 100,
      peakTorqueNm: 153,
      redlineRpm: 6200,
    },
    gearbox: {
      gears: 5,
      ratios: [3.455, 1.870, 1.280, 0.969, 0.756],
      finalDrive: 4.063,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 195,
    accel0to100S: 11.2,
    maxGrip: 1.15,
    suspension: {
      springRateNPerM: 23_000,
      damperCoeffNsPerM: 1_750,
      rideHeightM: 0.138,
      antiRollFront: 0.48,
      antiRollRear: 0.38,
    },
    fuelTankL: 70,
    defaultPaintHex: 0xeaecef,
    availablePaints: [0xeaecef, 0xffffff, 0x1a1d22, 0x3a5f7a, 0x6b2d2d],
    bodyStyle: {
      frontOverhang: 2.20,
      hoodHeight: 0.68,
      cowlHeight: 0.82,
      roofHeight: 1.34,
      trunkHeight: 0.84,
      rearOverhang: 2.14,
      hasSpoiler: false,
      hasWideGrille: false,
      drlStrip: false,
      boxyProfile: false,
      simpleModel: false,
    },
    specSource:
      'IKCO data + previous catalog baseline (Pars is 405 derivative; same XU7 family)',
    specApproximate: true,
    trafficWeight: 18,
    modelPath: 'kenney-sedan.glb',
  },

  samand_lx: {
    id: 'samand_lx',
    nameFa: 'سمند LX',
    nameEn: 'IKCO Samand LX',
    tagline: '1.7L EF7 · Planted executive sedan',
    origin: 'IR',
    category: 'sedan',
    massKg: 1240,
    lengthM: 4.502,
    widthM: 1.720,
    heightM: 1.460,
    wheelbaseM: 2.671,
    trackFrontM: 1.460,
    trackRearM: 1.450,
    engine: {
      displacementCc: 1648,
      cylinders: 4,
      induction: 'NA',
      powerHp: 113,
      peakTorqueNm: 155,
      redlineRpm: 6400,
    },
    gearbox: {
      gears: 5,
      ratios: [3.545, 1.920, 1.310, 0.971, 0.795],
      finalDrive: 4.063,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 190,
    accel0to100S: 12.0,
    maxGrip: 1.14,
    suspension: {
      springRateNPerM: 24_000,
      damperCoeffNsPerM: 1_850,
      rideHeightM: 0.142,
      antiRollFront: 0.50,
      antiRollRear: 0.40,
    },
    fuelTankL: 60,
    defaultPaintHex: 0x9fa6b0,
    availablePaints: [0x9fa6b0, 0xffffff, 0x1a1a1a, 0x2c3e50, 0x7b3f00],
    bodyStyle: {
      frontOverhang: 2.21,
      hoodHeight: 0.74,
      cowlHeight: 0.87,
      roofHeight: 1.38,
      trunkHeight: 0.88,
      rearOverhang: 2.15,
      hasSpoiler: false,
      hasWideGrille: false,
      drlStrip: false,
      boxyProfile: false,
      simpleModel: false,
    },
    specSource:
      'carfolio.com IKCO Samand LX / Wikipedia EF7 (113 PS / 155–157 Nm, 1220–1240 kg)',
    specApproximate: false,
    trafficWeight: 16,
    modelPath: 'kenney-sedan.glb',
  },

  dena_plus: {
    id: 'dena_plus',
    nameFa: 'دنا پلاس توربو',
    nameEn: 'IKCO Dena+ Turbo',
    tagline: '1.7L EF7-TC · Fastback turbo sedan',
    origin: 'IR',
    category: 'sedan',
    massKg: 1334,
    lengthM: 4.559,
    widthM: 1.720,
    heightM: 1.460,
    wheelbaseM: 2.671,
    trackFrontM: 1.460,
    trackRearM: 1.448,
    engine: {
      displacementCc: 1645,
      cylinders: 4,
      induction: 'turbo',
      powerHp: 150,
      peakTorqueNm: 215,
      redlineRpm: 6200,
    },
    gearbox: {
      gears: 6,
      ratios: [3.583, 1.947, 1.300, 0.943, 0.789, 0.675],
      finalDrive: 3.941,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 205,
    accel0to100S: 10.0,
    maxGrip: 1.22,
    suspension: {
      springRateNPerM: 26_000,
      damperCoeffNsPerM: 2_000,
      rideHeightM: 0.140,
      antiRollFront: 0.55,
      antiRollRear: 0.45,
    },
    fuelTankL: 60,
    defaultPaintHex: 0x1a1d22,
    availablePaints: [0x1a1d22, 0xffffff, 0xc0c0c0, 0x8b0000, 0x1e3a5f],
    bodyStyle: {
      frontOverhang: 2.24,
      hoodHeight: 0.72,
      cowlHeight: 0.86,
      roofHeight: 1.35,
      trunkHeight: 0.90,
      rearOverhang: 2.18,
      hasSpoiler: true,
      hasWideGrille: true,
      drlStrip: true,
      boxyProfile: false,
      simpleModel: false,
    },
    specSource:
      'IKCO Dena+ Turbo brochure / bama.ir PDF / ikcoglobal.com (150 hp / 215 Nm, 1334 kg, 6MT)',
    specApproximate: false,
    trafficWeight: 8,
    modelPath: 'kenney-sedan-sports.glb',
  },

  tiba: {
    id: 'tiba',
    nameFa: 'سایپا تیبا',
    nameEn: 'Saipa Tiba',
    tagline: '1.5L M15 · Compact family sedan',
    origin: 'IR',
    category: 'compact',
    massKg: 1010,
    lengthM: 4.105,
    widthM: 1.635,
    heightM: 1.484,
    wheelbaseM: 2.415,
    trackFrontM: 1.440,
    trackRearM: 1.410,
    engine: {
      displacementCc: 1503,
      cylinders: 4,
      induction: 'NA',
      powerHp: 87,
      peakTorqueNm: 128,
      redlineRpm: 6000,
    },
    gearbox: {
      gears: 5,
      ratios: [3.545, 1.955, 1.310, 0.971, 0.795],
      finalDrive: 3.941,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 180,
    accel0to100S: 13.5,
    maxGrip: 1.08,
    suspension: {
      springRateNPerM: 19_500,
      damperCoeffNsPerM: 1_500,
      rideHeightM: 0.155,
      antiRollFront: 0.40,
      antiRollRear: 0.30,
    },
    fuelTankL: 41,
    defaultPaintHex: 0xf5f5f0,
    availablePaints: [0xf5f5f0, 0xffffff, 0x222222, 0x4a6fa5, 0x8b4513],
    bodyStyle: {
      frontOverhang: 2.00,
      hoodHeight: 0.70,
      cowlHeight: 0.82,
      roofHeight: 1.40,
      trunkHeight: 0.86,
      rearOverhang: 1.95,
      hasSpoiler: false,
      hasWideGrille: true,
      drlStrip: false,
      boxyProfile: false,
      simpleModel: false,
    },
    specSource:
      'Wikipedia Saipa Tiba / carfolio.com (87 hp / 126–128 Nm, 1000–1013 kg)',
    specApproximate: false,
    trafficWeight: 14,
    modelPath: 'kenney-sedan.glb',
  },

  quik: {
    id: 'quik',
    nameFa: 'سایپا کوییک',
    nameEn: 'Saipa Quik',
    tagline: '1.5L M15 · Agile hatchback',
    origin: 'IR',
    category: 'hatchback',
    massKg: 1065,
    lengthM: 4.005,
    widthM: 1.688,
    heightM: 1.524,
    wheelbaseM: 2.412,
    trackFrontM: 1.450,
    trackRearM: 1.430,
    engine: {
      displacementCc: 1503,
      cylinders: 4,
      induction: 'NA',
      powerHp: 87,
      peakTorqueNm: 128,
      redlineRpm: 6000,
    },
    gearbox: {
      gears: 5,
      ratios: [3.545, 1.955, 1.310, 0.971, 0.795],
      finalDrive: 3.941,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 175,
    accel0to100S: 12.8,
    maxGrip: 1.10,
    suspension: {
      springRateNPerM: 20_500,
      damperCoeffNsPerM: 1_600,
      rideHeightM: 0.165,
      antiRollFront: 0.42,
      antiRollRear: 0.32,
    },
    fuelTankL: 41,
    defaultPaintHex: 0xf0e6d2,
    availablePaints: [0xf0e6d2, 0xffffff, 0x1a1a1a, 0x2e8b57, 0x4169e1],
    bodyStyle: {
      frontOverhang: 1.95,
      hoodHeight: 0.72,
      cowlHeight: 0.85,
      roofHeight: 1.45,
      trunkHeight: 1.10,
      rearOverhang: 1.80,
      hasSpoiler: false,
      hasWideGrille: true,
      drlStrip: true,
      boxyProfile: false,
      simpleModel: false,
    },
    specSource:
      'Wikipedia Saipa Quik / moqayese.com (87 hp / 128 Nm, ~1060–1065 kg)',
    specApproximate: false,
    trafficWeight: 12,
    modelPath: 'kenney-hatchback-sports.glb',
  },

  paykan: {
    id: 'paykan',
    nameFa: 'پیکان',
    nameEn: 'IKCO Paykan',
    tagline: '1.6–1.8L RWD · Iranian classic (Hillman Hunter lineage)',
    origin: 'IR',
    category: 'classic',
    massKg: 980,
    lengthM: 4.343,
    widthM: 1.600,
    heightM: 1.422,
    wheelbaseM: 2.489,
    trackFrontM: 1.320,
    trackRearM: 1.320,
    engine: {
      displacementCc: 1598,
      cylinders: 4,
      induction: 'NA',
      powerHp: 64,
      peakTorqueNm: 110,
      redlineRpm: 5400,
    },
    gearbox: {
      gears: 4,
      ratios: [3.54, 2.04, 1.37, 1.00],
      finalDrive: 3.89,
      type: 'manual',
    },
    drive: 'RWD',
    topSpeedKmh: 150,
    accel0to100S: 18.0,
    maxGrip: 0.98,
    suspension: {
      springRateNPerM: 16_000,
      damperCoeffNsPerM: 1_200,
      rideHeightM: 0.160,
      antiRollFront: 0.25,
      antiRollRear: 0.15,
    },
    fuelTankL: 45,
    defaultPaintHex: 0xffffff,
    availablePaints: [0xffffff, 0xc0c0c0, 0x1a1a1a, 0x8b0000, 0x2f4f4f],
    bodyStyle: {
      frontOverhang: 2.05,
      hoodHeight: 0.78,
      cowlHeight: 0.90,
      roofHeight: 1.38,
      trunkHeight: 0.92,
      rearOverhang: 2.00,
      hasSpoiler: false,
      hasWideGrille: true,
      drlStrip: false,
      boxyProfile: true,
      simpleModel: false,
    },
    specSource:
      'Wikipedia Paykan / carspector.com (RWD, 64 hp / ~110 Nm class, ~950–1000 kg)',
    specApproximate: true,
    trafficWeight: 4,
    modelPath: 'kenney-sedan.glb',
  },

  // ---------- Foreign ----------
  elantra: {
    id: 'elantra',
    nameFa: 'هیوندای النترا',
    nameEn: 'Hyundai Elantra',
    tagline: '2.0L MPI · Modern compact sedan',
    origin: 'foreign',
    category: 'sedan',
    massKg: 1290,
    lengthM: 4.620,
    widthM: 1.800,
    heightM: 1.435,
    wheelbaseM: 2.700,
    trackFrontM: 1.563,
    trackRearM: 1.572,
    engine: {
      displacementCc: 1999,
      cylinders: 4,
      induction: 'NA',
      powerHp: 147,
      peakTorqueNm: 179,
      redlineRpm: 6500,
    },
    gearbox: {
      gears: 6,
      ratios: [3.308, 1.962, 1.257, 0.976, 0.778, 0.633],
      finalDrive: 4.333,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 205,
    accel0to100S: 9.5,
    maxGrip: 1.20,
    suspension: {
      springRateNPerM: 27_000,
      damperCoeffNsPerM: 2_100,
      rideHeightM: 0.135,
      antiRollFront: 0.55,
      antiRollRear: 0.48,
    },
    fuelTankL: 50,
    defaultPaintHex: 0x2c3e50,
    availablePaints: [0x2c3e50, 0xffffff, 0x1a1a1a, 0xc0392b, 0x2980b9],
    bodyStyle: {
      frontOverhang: 2.25,
      hoodHeight: 0.68,
      cowlHeight: 0.82,
      roofHeight: 1.32,
      trunkHeight: 0.85,
      rearOverhang: 2.20,
      hasSpoiler: false,
      hasWideGrille: true,
      drlStrip: true,
      boxyProfile: false,
      simpleModel: false,
    },
    specSource:
      'Hyundai US 2018–2020 Elantra press kit (147 hp / 132 lb-ft ≈ 179 Nm, curb ~1255–1320 kg)',
    specApproximate: false,
    trafficWeight: 3,
    modelPath: 'kenney-sedan-sports.glb',
  },

  cerato: {
    id: 'cerato',
    nameFa: 'کیا سراتو',
    nameEn: 'Kia Cerato / Forte',
    tagline: '2.0L MPI · Sharp compact sedan',
    origin: 'foreign',
    category: 'sedan',
    massKg: 1295,
    lengthM: 4.640,
    widthM: 1.800,
    heightM: 1.440,
    wheelbaseM: 2.700,
    trackFrontM: 1.570,
    trackRearM: 1.580,
    engine: {
      displacementCc: 1999,
      cylinders: 4,
      induction: 'NA',
      powerHp: 147,
      peakTorqueNm: 179,
      redlineRpm: 6500,
    },
    gearbox: {
      gears: 6,
      ratios: [3.308, 1.962, 1.257, 0.976, 0.778, 0.633],
      finalDrive: 4.333,
      type: 'manual',
    },
    drive: 'FWD',
    topSpeedKmh: 205,
    accel0to100S: 9.4,
    maxGrip: 1.21,
    suspension: {
      springRateNPerM: 27_500,
      damperCoeffNsPerM: 2_150,
      rideHeightM: 0.135,
      antiRollFront: 0.58,
      antiRollRear: 0.50,
    },
    fuelTankL: 50,
    defaultPaintHex: 0x1a252f,
    availablePaints: [0x1a252f, 0xffffff, 0xe74c3c, 0x34495e, 0xf1c40f],
    bodyStyle: {
      frontOverhang: 2.28,
      hoodHeight: 0.67,
      cowlHeight: 0.81,
      roofHeight: 1.31,
      trunkHeight: 0.84,
      rearOverhang: 2.22,
      hasSpoiler: false,
      hasWideGrille: true,
      drlStrip: true,
      boxyProfile: false,
      simpleModel: false,
    },
    specSource:
      'Kia Forte / Cerato 2019+ European & US data (147–152 hp, ~1295 kg, 2700 mm WB)',
    specApproximate: false,
    trafficWeight: 2,
    modelPath: 'kenney-sedan-sports.glb',
  },

  hilux: {
    id: 'hilux',
    nameFa: 'تویوتا هایلوکس (دو کابین)',
    nameEn: 'Toyota Hilux Double Cab',
    tagline: '2.4L turbo-diesel · Rugged 4WD pickup',
    origin: 'foreign',
    category: 'pickup',
    massKg: 2120,
    lengthM: 5.325,
    widthM: 1.855,
    heightM: 1.815,
    wheelbaseM: 3.085,
    trackFrontM: 1.540,
    trackRearM: 1.540,
    engine: {
      displacementCc: 2393,
      cylinders: 4,
      induction: 'turbo',
      powerHp: 150,
      peakTorqueNm: 400,
      redlineRpm: 4200,
    },
    gearbox: {
      gears: 6,
      ratios: [3.818, 2.022, 1.355, 1.000, 0.792, 0.634],
      finalDrive: 3.583,
      type: 'manual',
    },
    drive: '4WD',
    topSpeedKmh: 170,
    accel0to100S: 12.8,
    maxGrip: 1.05,
    suspension: {
      springRateNPerM: 32_000,
      damperCoeffNsPerM: 2_800,
      rideHeightM: 0.270,
      antiRollFront: 0.40,
      antiRollRear: 0.20,
    },
    fuelTankL: 80,
    defaultPaintHex: 0xffffff,
    availablePaints: [0xffffff, 0x1a1a1a, 0x4a4a4a, 0x8b4513, 0x2f4f2f],
    bodyStyle: {
      frontOverhang: 2.40,
      hoodHeight: 0.95,
      cowlHeight: 1.10,
      roofHeight: 1.70,
      trunkHeight: 1.35,
      rearOverhang: 2.55,
      hasSpoiler: false,
      hasWideGrille: true,
      drlStrip: true,
      boxyProfile: true,
      simpleModel: false,
    },
    specSource:
      'Toyota UK Hilux technical specifications PDF (2.4 D-4D 150 hp / 400 Nm, double-cab kerb ~2100–2325 kg)',
    specApproximate: false,
    trafficWeight: 2,
    modelPath: 'kenney-truck.glb',
  },

  land_cruiser: {
    id: 'land_cruiser',
    nameFa: 'تویوتا لندکروزر',
    nameEn: 'Toyota Land Cruiser',
    tagline: '3.3L twin-turbo diesel · Heavy full-size 4WD',
    origin: 'foreign',
    category: 'suv',
    massKg: 2550,
    lengthM: 4.980,
    widthM: 1.980,
    heightM: 1.950,
    wheelbaseM: 2.850,
    trackFrontM: 1.680,
    trackRearM: 1.680,
    engine: {
      displacementCc: 3346,
      cylinders: 6,
      induction: 'turbo',
      powerHp: 309,
      peakTorqueNm: 700,
      redlineRpm: 4500,
    },
    gearbox: {
      gears: 10,
      ratios: [4.923, 3.214, 2.105, 1.637, 1.254, 1.000, 0.852, 0.728, 0.601, 0.520],
      finalDrive: 3.307,
      type: 'automatic',
    },
    drive: '4WD',
    topSpeedKmh: 210,
    accel0to100S: 8.0,
    maxGrip: 1.10,
    suspension: {
      springRateNPerM: 38_000,
      damperCoeffNsPerM: 3_200,
      rideHeightM: 0.225,
      antiRollFront: 0.35,
      antiRollRear: 0.30,
    },
    fuelTankL: 110,
    defaultPaintHex: 0x1a1a1a,
    availablePaints: [0x1a1a1a, 0xffffff, 0x4a3728, 0x2c3e50, 0x556b2f],
    bodyStyle: {
      frontOverhang: 2.35,
      hoodHeight: 1.05,
      cowlHeight: 1.25,
      roofHeight: 1.85,
      trunkHeight: 1.55,
      rearOverhang: 2.40,
      hasSpoiler: false,
      hasWideGrille: true,
      drlStrip: true,
      boxyProfile: true,
      simpleModel: false,
    },
    specSource:
      'Toyota Land Cruiser 300 series data (F33A-FTV ~309 PS / 700 Nm, kerb ~2495–2630 kg class)',
    specApproximate: false,
    trafficWeight: 1,
    modelPath: 'kenney-suv.glb',
  },
};

/** Ordered list used by garage UI and traffic spawn */
export const CAR_LIST: CarSpec[] = [
  CAR_CATALOG.pride_131,
  CAR_CATALOG.peugeot_405_glx,
  CAR_CATALOG.peugeot_pars,
  CAR_CATALOG.samand_lx,
  CAR_CATALOG.dena_plus,
  CAR_CATALOG.tiba,
  CAR_CATALOG.quik,
  CAR_CATALOG.paykan,
  CAR_CATALOG.elantra,
  CAR_CATALOG.cerato,
  CAR_CATALOG.hilux,
  CAR_CATALOG.land_cruiser,
];

/** Backward-compatible aliases (old code still imports these) */
export type IranianCarId = CarId;
export type IranianCarSpec = CarSpec;
export const IRANIAN_CARS = CAR_CATALOG;
export const IRANIAN_CAR_LIST = CAR_LIST;

export function getCar(id: CarId): CarSpec {
  return CAR_CATALOG[id];
}

export function getCarsByOrigin(origin: CarOrigin): CarSpec[] {
  return CAR_LIST.filter((c) => c.origin === origin);
}

/** Weighted random pick for traffic AI */
export function pickTrafficCar(rng: () => number = Math.random): CarId {
  const total = CAR_LIST.reduce((s, c) => s + c.trafficWeight, 0);
  let r = rng() * total;
  for (const c of CAR_LIST) {
    r -= c.trafficWeight;
    if (r <= 0) return c.id;
  }
  return 'pride_131';
}

/** Sanity-check catalog at module load (dev only) */
export function validateCatalog(): string[] {
  const errors: string[] = [];
  for (const car of CAR_LIST) {
    if (car.massKg < 700 || car.massKg > 3500) {
      errors.push(`${car.id}: massKg out of range (${car.massKg})`);
    }
    if (car.engine.powerHp / car.massKg > 0.25) {
      errors.push(`${car.id}: power/weight suspiciously high`);
    }
    if (car.gearbox.ratios.length !== car.gearbox.gears) {
      errors.push(`${car.id}: gear ratio count mismatch`);
    }
    if (car.lengthM < 3.5 || car.lengthM > 5.6) {
      errors.push(`${car.id}: length out of realistic range`);
    }
    if (!car.specSource || car.specSource.length < 10) {
      errors.push(`${car.id}: missing specSource`);
    }
  }
  return errors;
}
