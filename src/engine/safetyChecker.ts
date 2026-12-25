import type { SafetyAlert } from '../types/lab';
import type { SimulationInput } from './netlistBuilder';
import { buildSimulationNetlists, getBreadboardNetName, getGroundShortLeads } from './netlistBuilder';

function lookupVoltage(dcNodes: Record<string, number>, name: string | undefined): number | undefined {
  if (!name) return undefined;
  if (name === '0' || /^v\(0\)$/i.test(name)) return 0;
  if (Object.prototype.hasOwnProperty.call(dcNodes, name)) return dcNodes[name];
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(dcNodes)) {
    const bare = k.replace(/^v\((.*)\)$/i, '$1').toLowerCase();
    if (bare === target || k.toLowerCase() === target) return v;
  }
  return undefined;
}

/**
 * Pre-flight and post-DC safety checks.
 *
 * Returns alerts in a deterministic order. `dcNodes` may be omitted (or {})
 * for the pre-simulation structural checks; electrolytic polarity needs the
 * actual DC operating point.
 */
export function checkSafety(input: SimulationInput, dcNodes: Record<string, number> = {}): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  const psu = input.psu;
  const psuLive = !!(psu.powerOn && psu.outputOn);

  // Rule 1: ohmmeter must not be used on a live circuit.
  if (psuLive && input.dmm.mode === 'OHM') {
    alerts.push({
      id: 'dmm-ohm-powered',
      severity: 'error',
      title: '禁止带电测电阻',
      message: '禁止带电测电阻！请先关闭龙威直流电源输出或总开关。',
    });
  }

  // Rule 2: the green chassis earth terminal must not be used as circuit GND.
  const earth = input.connections?.['psu_earth'];
  if (earth !== null && earth !== undefined && earth !== '') {
    alerts.push({
      id: 'psu-earth-connected',
      severity: 'warning',
      title: '机壳保护地接入电路',
      message: '绿色接线柱为机壳保护地，请勿接入电路作为工作地 GND。',
    });
  }

  // Rule 3: scope / AWG ground clip shorted to a non-reference supply rail.
  for (const lead of getGroundShortLeads(input)) {
    alerts.push({
      id: `ground-clip-short-${lead}`,
      severity: 'error',
      title: `探头地夹共地短路风险（${lead}）`,
      message: '示波器/信号源地夹共地短路风险！探头地夹只允许接电路 GND。',
    });
  }

  // Rule 4: electrolytic capacitor connected backwards.
  const boardNodeMap = (() => {
    try {
      return buildSimulationNetlists(input).nodeMap;
    } catch {
      return {} as Record<string, string>;
    }
  })();

  for (const c of input.breadboardComponents ?? []) {
    if (c.kind !== 'electrolytic') continue;
    const pins = c.pins ?? [];
    if (pins.length < 2) continue;
    const candidates = (pin: string, idx: number): string[] => {
      const names: string[] = [];
      if (boardNodeMap[pin]) names.push(boardNodeMap[pin]);
      names.push(getBreadboardNetName(pin));
      names.push(pin);
      void idx;
      return names;
    };
    let vPos: number | undefined;
    let vNeg: number | undefined;
    for (const n of candidates(pins[0], 0)) vPos = vPos ?? lookupVoltage(dcNodes, n);
    for (const n of candidates(pins[1], 1)) vNeg = vNeg ?? lookupVoltage(dcNodes, n);
    if (vPos === undefined || vNeg === undefined) continue;
    const diff = vPos - vNeg;
    if (diff < -0.5) {
      alerts.push({
        id: `electrolytic-reverse-${c.id}`,
        severity: 'warning',
        title: '电解电容反接',
        message: `电解电容 ${c.label || c.id} 两端电压为 ${diff.toFixed(2)} V（正极低于负极超过 0.5 V），疑似反接，请检查极性。`,
      });
    }
  }

  return alerts;
}

export default checkSafety;
