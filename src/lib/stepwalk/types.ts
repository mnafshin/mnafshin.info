export type Tone = 'ok' | 'warn' | 'bad' | 'idle' | 'info';

export type Chip = {
  label?: string;
  sub?: string;
  states: string[];
  tones: Tone[];
};

export type Slot = {
  offset: string;
  states: string[];
  tones: Tone[];
};

export type Lane = {
  title: string;
  note?: string;
  chips?: Chip[];
  slots?: Slot[];
  layout?: 'row' | 'stack';
};

export type Path = {
  id: string;
  label: string;
  captions: string[];
  lanes: Lane[];
  results: { text: string; tone: Tone }[];
};

export type Scenario = {
  id: string;
  title: string;
  where: string;
  paths: Path[];
  /** Shown in its own separate Fix box under the walkthrough (omit for educational flows without a failure). */
  fix?: string;
};
