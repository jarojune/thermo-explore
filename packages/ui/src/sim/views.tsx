/** Engine-specific views (canvas plus instruments), looked up by engine id. */

import type { ComponentType } from 'react';
import { ParticleLabView } from './ParticleLabView';
import { ThermalNetworkView } from './ThermalNetworkView';
import { PistonLabView } from './PistonLabView';
import type { ViewProps } from './view-props';

export type { ViewProps } from './view-props';

export const VIEWS: Record<string, ComponentType<ViewProps>> = {
  'particle-lab': ParticleLabView,
  'thermal-network': ThermalNetworkView,
  'piston-lab': PistonLabView,
};
