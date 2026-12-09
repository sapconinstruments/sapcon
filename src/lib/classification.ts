export const PRODUCT_TYPES = [
  'Flow Measurement',
  'Point Level Switch',
  'Continuous Level Transmitter',
  'Continuous Level Indicator',
  'Speed Monitor',
] as const;

export const SENSING_TYPES = [
  'Float',
  'Capacitive',
  'Electromechanical',
  'Vibrating Rod',
  'Vibrating Fork',
  'Admittance',
  'Open Channel Monitoring',
  'Conductive',
  'Pressure',
  'Transmitter De-oiled Toaster Application',
  'Ultrasonic',
  'Radar',
  'Electromagnetic',
] as const;

export const APPLICATION_MEDIA = ['Liquid', 'Solid', 'Liquid & Solid'] as const;

type ProductClassification = {
  application: string;
  segment: string;
  sensingType: string;
};

const CODE_CLASSIFICATION: Record<string, ProductClassification> = {
  MECH_FAB: {
    segment: 'Continuous Level Indicator',
    sensingType: 'Float',
    application: 'Liquid',
  },
  RPL: {
    segment: 'Point Level Switch',
    sensingType: 'Electromechanical',
    application: 'Solid',
  },
  RP: {
    segment: 'Point Level Switch',
    sensingType: 'Electromechanical',
    application: 'Solid',
  },
  SSSI: {
    segment: 'Speed Monitor',
    sensingType: 'Electromechanical',
    application: 'Solid',
  },
  VS: {
    segment: 'Point Level Switch',
    sensingType: 'Vibrating Rod',
    application: 'Solid',
  },
  VITAL: {
    segment: 'Point Level Switch',
    sensingType: 'Vibrating Fork',
    application: 'Solid',
  },
  VT: {
    segment: 'Point Level Switch',
    sensingType: 'Vibrating Fork',
    application: 'Solid',
  },
  ELIXIR: {
    segment: 'Point Level Switch',
    sensingType: 'Vibrating Fork',
    application: 'Liquid',
  },
  ETU: {
    segment: 'Point Level Switch',
    sensingType: 'Vibrating Fork',
    application: 'Liquid',
  },
  SLM: {
    segment: 'Point Level Switch',
    sensingType: 'Vibrating Fork',
    application: 'Solid',
  },
  VIBE: {
    segment: 'Point Level Switch',
    sensingType: 'Capacitive',
    application: 'Solid',
  },
  CE: {
    segment: 'Point Level Switch',
    sensingType: 'Admittance',
    application: 'Liquid & Solid',
  },
  SLA_D: {
    segment: 'Point Level Switch',
    sensingType: 'Admittance',
    application: 'Solid',
  },
  SLA_B: {
    segment: 'Point Level Switch',
    sensingType: 'Admittance',
    application: 'Solid',
  },
  SLA_S: {
    segment: 'Point Level Switch',
    sensingType: 'Admittance',
    application: 'Liquid & Solid',
  },
  SLA_T: {
    segment: 'Point Level Switch',
    sensingType: 'Admittance',
    application: 'Liquid & Solid',
  },
  CPR: {
    segment: 'Point Level Switch',
    sensingType: 'Capacitive',
    application: 'Liquid & Solid',
  },
  SLC_S: {
    segment: 'Point Level Switch',
    sensingType: 'Capacitive',
    application: 'Solid',
  },
  SLC_T: {
    segment: 'Point Level Switch',
    sensingType: 'Capacitive',
    application: 'Liquid',
  },
  CAPVEL_ICT: {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Capacitive',
    application: 'Liquid',
  },
  CAPVEL_LP: {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Capacitive',
    application: 'Liquid & Solid',
  },
  VAT: {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Capacitive',
    application: 'Liquid',
  },
  MPILC: {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Capacitive',
    application: 'Liquid',
  },
  SLW: {
    segment: 'Point Level Switch',
    sensingType: 'Conductive',
    application: 'Liquid',
  },
  MPLOH: {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Open Channel Monitoring',
    application: 'Liquid',
  },
  MPROF: {
    segment: 'Flow Measurement',
    sensingType: 'Open Channel Monitoring',
    application: 'Liquid',
  },
  DT: {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Transmitter De-oiled Toaster Application',
    application: 'Solid',
  },
  STLR: {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Pressure',
    application: 'Liquid',
  },
  ULTRASONIC: {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Ultrasonic',
    application: 'Liquid',
  },
  'RADAR-TRANSMITTER': {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Radar',
    application: 'Liquid & Solid',
  },
  'PRESSURE-TRANSMITTER': {
    segment: 'Continuous Level Transmitter',
    sensingType: 'Pressure',
    application: 'Liquid',
  },
  'FLOW-METER': {
    segment: 'Flow Measurement',
    sensingType: 'Electromagnetic',
    application: 'Liquid',
  },
};

const PLACEHOLDER_PRODUCT_TYPES = new Set([
  'product templates',
  'general',
  'uncategorized',
  'other',
]);

export function inferProductClassification(input: {
  code: string;
  name: string;
  productType?: unknown;
  principle?: unknown;
  apps?: unknown;
  application?: unknown;
  segment?: unknown;
  sensingType?: unknown;
}): ProductClassification {
  const explicitApp = typeof input.application === 'string' ? input.application.trim() : '';
  const rawSeg = typeof input.segment === 'string' ? input.segment.trim() : '';
  const rawProdType = typeof input.productType === 'string' ? input.productType.trim() : '';
  const explicitSeg =
    rawSeg ||
    (rawProdType && !PLACEHOLDER_PRODUCT_TYPES.has(rawProdType.toLowerCase()) ? rawProdType : '');
  const explicitSensing = typeof input.sensingType === 'string' ? input.sensingType.trim() : '';
  if (explicitApp && explicitSeg && explicitSensing) {
    return {
      application: explicitApp,
      segment: explicitSeg,
      sensingType: explicitSensing,
    };
  }

  const preset = CODE_CLASSIFICATION[input.code.trim().toUpperCase()];
  if (preset) {
    return {
      application: explicitApp || preset.application,
      segment: explicitSeg || preset.segment,
      sensingType: explicitSensing || preset.sensingType,
    };
  }

  const n = input.name.toLowerCase();
  const principleText = typeof input.principle === 'string' ? input.principle.toLowerCase() : '';
  const appsText = Array.isArray(input.apps) ? input.apps.join(' ').toLowerCase() : '';
  const combined = `${n} ${principleText} ${appsText}`;

  let inferredApp = 'Liquid & Solid';
  const hasLiquid =
    combined.includes('liquid') ||
    combined.includes('water') ||
    combined.includes('fuel') ||
    combined.includes('flow') ||
    combined.includes('slurr') ||
    combined.includes('oil');
  const hasSolid =
    combined.includes('solid') ||
    combined.includes('powder') ||
    combined.includes('granul') ||
    combined.includes('cement') ||
    combined.includes('grain') ||
    combined.includes('silo') ||
    combined.includes('hopper');
  if (hasLiquid && !hasSolid) inferredApp = 'Liquid';
  else if (hasSolid && !hasLiquid) inferredApp = 'Solid';

  let inferredSeg = 'Point Level Switch';
  if (n.includes('flow')) inferredSeg = 'Flow Measurement';
  else if (n.includes('speed')) inferredSeg = 'Speed Monitor';
  else if (n.includes('indicator') || n.includes('float')) inferredSeg = 'Continuous Level Indicator';
  else if (n.includes('transmitter')) inferredSeg = 'Continuous Level Transmitter';

  let inferredSensing = 'Electronic / Industrial';
  if (combined.includes('float')) inferredSensing = 'Float';
  else if (combined.includes('admittance') || combined.includes('rf')) inferredSensing = 'Admittance';
  else if (combined.includes('capacit') || combined.includes('capvel') || combined.includes('dielectric'))
    inferredSensing = 'Capacitive';
  else if (combined.includes('paddle') || combined.includes('speed')) inferredSensing = 'Electromechanical';
  else if (combined.includes('rod')) inferredSensing = 'Vibrating Rod';
  else if (combined.includes('fork')) inferredSensing = 'Vibrating Fork';
  else if (combined.includes('open channel') || combined.includes('differential'))
    inferredSensing = 'Open Channel Monitoring';
  else if (combined.includes('conduct')) inferredSensing = 'Conductive';
  else if (combined.includes('pressure') || combined.includes('diaphragm')) inferredSensing = 'Pressure';
  else if (combined.includes('toaster') || combined.includes('elefant'))
    inferredSensing = 'Transmitter De-oiled Toaster Application';
  else if (combined.includes('ultrasonic')) inferredSensing = 'Ultrasonic';
  else if (combined.includes('radar')) inferredSensing = 'Radar';
  else if (combined.includes('electromagnetic')) inferredSensing = 'Electromagnetic';

  return {
    application: explicitApp || inferredApp,
    segment: explicitSeg || inferredSeg,
    sensingType: explicitSensing || inferredSensing,
  };
}
