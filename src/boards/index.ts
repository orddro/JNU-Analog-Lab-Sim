import type { PcbBoardDefinition, WorkspaceMode } from '../types/lab';
import pcbExp1OpAmp from './pcbExp1OpAmp';
import pcbExp2Hysteresis from './pcbExp2Hysteresis';
import pcbExp6TwoStage from './pcbExp6TwoStage';
import pcbExp8DiffAmp from './pcbExp8DiffAmp';
import { BREADBOARD_PRESETS } from './breadboardPresets';
import { EXAM_QUESTIONS } from './examData';

export { pcbExp1OpAmp, pcbExp2Hysteresis, pcbExp6TwoStage, pcbExp8DiffAmp, BREADBOARD_PRESETS, EXAM_QUESTIONS };

/** 四块实验室预制 PCB 的统一入口，键与 WorkspaceMode 的 pcb-* 值一一对应。 */
export const PCB_BOARDS: Record<Exclude<WorkspaceMode, 'breadboard'>, PcbBoardDefinition> = {
  'pcb-exp1': pcbExp1OpAmp,
  'pcb-exp2': pcbExp2Hysteresis,
  'pcb-exp6': pcbExp6TwoStage,
  'pcb-exp8': pcbExp8DiffAmp,
};

export default {
  PCB_BOARDS,
  BREADBOARD_PRESETS,
  EXAM_QUESTIONS,
};
