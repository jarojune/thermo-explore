/**
 * @thermo/ui: React components for concept pages (architecture §6). Layering: imports
 * @thermo/core and @thermo/runtime, never the site. Styles: import '@thermo/ui/styles.css'.
 */

export * from './format';
export * from './Tex';
export * from './bindings';
export * from './Equation';
export * from './plot/index';
export * from './viz/Gauges';
export * from './viz/ParticleCanvas';
export * from './viz/EnergyLedger';
export * from './sim/ParamControls';
export * from './sim/Sim';
export * from './sim/views';
export * from './sim/ParticleLabView';
export * from './sim/ThermalNetworkView';
export * from './sim/PistonLabView';
export * from './sim/QuantaExchangeView';
export * from './sim/MonteCarloView';
export * from './sim/PressureOverlay';
export * from './sim/SpeedHistogram';
export * from './sim/DensityProfile';
export * from './sim/TimeSeries';
export * from './sim/Sandbox';
export * from './learn/IsothermExplorer';
export * from './learn/Calculator';
export * from './learn/Exercise';
export * from './learn/UnitConverter';
export * from './learn/DimensionGame';
export * from './learn/CollisionSandbox';
export * from './learn/DiceSampler';
export * from './learn/BoundaryExplorer';
export * from './learn/Progress';
export * from './learn/ConceptMap';
export * from './learn/ProcessDiagrams';
export * from './learn/ProcessExplorer';
export * from './learn/CycleBuilder';
export * from './learn/EinsteinCurves';
export * from './learn/IsingScan';
export * from './learn/RangeControl';
export * from './learn/LevelDiagramEditor';
export * from './learn/HeatCapacityCurves';
export * from './learn/ParamagnetExplorer';
export * from './learn/LegendreExplorer';
export * from './learn/MaxwellRelations';
export * from './learn/VdwExplorer';
export * from './learn/PhaseDiagram';
export * from './learn/CoolingExplorer';
export * from './learn/PlanckExplorer';
export * from './learn/RadiativeExchange';
export * from './learn/RandomWalk';
export * from './learn/RealFluidCyclesLazy';
export * from './learn/JarzynskiLab';
export * from './learn/InformationLabs';
export * from './viz/EnergySankey';

/** Site-wide visual grammar (architecture §6.1): one meaning, one encoding, everywhere. */
export const visualGrammar = {
  heat: { token: '--color-heat', arrow: 'wavy' },
  work: { token: '--color-work', arrow: 'straight' },
  internalEnergy: { token: '--color-energy' },
  entropy: { token: '--color-entropy' },
  measured: { token: '--color-measured', mark: 'filled circle with error bar' },
  theory: { token: '--color-theory', mark: 'solid line' },
  correctedTheory: { token: '--color-theory-alt', mark: 'dashed line' },
} as const;
