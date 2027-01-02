// Every 圖形 the notes offer, by school subject. The figures are in
// ./figures-by-subject; where one goes on a page is in ./figures.
import type { Figure } from './figure-lines';
import { BIOLOGY } from './figures-by-subject/biology';
import { BIOLOGY_BODY } from './figures-by-subject/biology-body';
import { BIOLOGY_CELLS } from './figures-by-subject/biology-cells';
import { BIOLOGY_LIFE } from './figures-by-subject/biology-life';
import { CHEMISTRY } from './figures-by-subject/chemistry';
import { CHEMISTRY_ADVANCED } from './figures-by-subject/chemistry-advanced';
import { EARTH } from './figures-by-subject/earth';
import { EARTH_ADVANCED } from './figures-by-subject/earth-advanced';
import { LAB } from './figures-by-subject/lab';
import { LAB_MORE } from './figures-by-subject/lab-more';
import { MATH } from './figures-by-subject/math';
import { NOTES } from './figures-by-subject/notes';
import { PHYSICS } from './figures-by-subject/physics';
import { PHYSICS_ADVANCED } from './figures-by-subject/physics-advanced';
import { SOCIETY } from './figures-by-subject/society';

// An id is kept in the toolbox on the phone, so it must not change.
const ALL = {
  ...MATH, ...PHYSICS, ...PHYSICS_ADVANCED, ...CHEMISTRY, ...CHEMISTRY_ADVANCED, ...LAB, ...LAB_MORE,
  ...BIOLOGY, ...BIOLOGY_CELLS, ...BIOLOGY_BODY, ...BIOLOGY_LIFE, ...EARTH, ...EARTH_ADVANCED, ...SOCIETY, ...NOTES,
};
export type FigureId = keyof typeof ALL;
export const FIGURES: Readonly<Record<FigureId, Figure>> = ALL;

export const FIGURE_SUBJECTS = [
  { id: 'math', label: '數學' },
  { id: 'physics', label: '物理' },
  { id: 'physicsAdvanced', label: '選修物理' },
  { id: 'chemistry', label: '化學' },
  { id: 'chemistryAdvanced', label: '選修化學' },
  { id: 'lab', label: '實驗器材' },
  { id: 'biology', label: '生物' },
  { id: 'biologyAdvanced', label: '選修生物' },
  { id: 'earth', label: '地科與地理' },
  { id: 'earthAdvanced', label: '選修地科' },
  { id: 'society', label: '歷史與公民' },
  { id: 'notes', label: '整理筆記' },
  { id: 'arts', label: '音樂與體育' },
] as const;
export type FigureSubject = (typeof FIGURE_SUBJECTS)[number]['id'];

export interface FigureGroup {
  subject: FigureSubject;
  title: string;
  figures: readonly FigureId[];
}

/** The figures as the picker lists them. */
export const FIGURE_GROUPS: readonly FigureGroup[] = [
  { subject: 'math', title: '三角形', figures: ['30-60-90', '45-45-90', 'equilateral', 'isosceles', 'rightTriangle', 'scalene', 'circumcircle', 'incircle'] },
  { subject: 'math', title: '平面圖形', figures: ['square', 'rectangle', 'parallelogram', 'trapezoid', 'rhombus', 'kite', 'pentagon', 'hexagon', 'octagon', 'circle', 'ellipse', 'semicircle', 'sector', 'annulus', 'angle', 'transversal'] },
  { subject: 'math', title: '座標與向量', figures: ['axes', 'gridAxes', 'quadrant', 'space', 'numberLine', 'polar', 'vectorSum'] },
  { subject: 'math', title: '三角函數', figures: ['sine', 'cosine', 'tangent', 'cotangent', 'secant', 'cosecant', 'arcsine', 'arccosine', 'arctangent', 'unitCircle'] },
  { subject: 'math', title: '函數圖形', figures: ['linear', 'quadratic', 'cubic', 'absolute', 'squareRoot', 'reciprocal', 'exponential', 'decay', 'logarithm', 'floor', 'normal'] },
  { subject: 'math', title: '圓錐曲線', figures: ['parabola', 'sideParabola', 'focusedEllipse', 'hyperbola', 'uprightHyperbola'] },
  { subject: 'math', title: '立體圖形', figures: ['cube', 'cuboid', 'triangularPrism', 'hexagonalPrism', 'cylinder', 'cone', 'frustum', 'sphere', 'hemisphere', 'tetrahedron', 'pyramid', 'octahedron'] },
  { subject: 'math', title: '符號與作圖工具', figures: ['matrix', 'determinant', 'root', 'integral', 'sum', 'protractor', 'ruler', 'setSquare', 'compasses'] },

  { subject: 'physics', title: '力學', figures: ['arrow', 'doubleArrow', 'ground', 'forces', 'incline', 'cart', 'pulley', 'movablePulley', 'atwood', 'lever', 'pendulum', 'spring', 'springMass', 'projectile', 'circularMotion', 'motionGraph'] },
  { subject: 'physics', title: '波動與光學', figures: ['wave', 'soundWave', 'standingWave', 'reflection', 'refraction', 'planeMirror', 'concaveMirror', 'convexMirror', 'convexLens', 'concaveLens', 'prism', 'doubleSlit', 'eye'] },
  { subject: 'physics', title: '電路', figures: ['resistor', 'rheostat', 'battery', 'cells', 'acSource', 'capacitor', 'inductor', 'diode', 'bulb', 'ammeter', 'voltmeter', 'galvanometer', 'switch', 'fuse', 'earthed', 'seriesCircuit', 'parallelCircuit', 'transformer'] },
  { subject: 'physics', title: '電磁與近代物理', figures: ['barMagnet', 'horseshoe', 'magneticField', 'solenoid', 'intoPage', 'outOfPage', 'pointCharge', 'platesField', 'energyLevels'] },

  { subject: 'physicsAdvanced', title: '力與運動', figures: ['inclineForces', 'frictionGraph', 'connectedBlocks', 'tablePulley', 'elevator', 'ladder', 'horizontalThrow', 'obliqueThrow', 'conicalPendulum', 'verticalCircle', 'bankedCurve', 'satellite', 'kepler'] },
  { subject: 'physicsAdvanced', title: '動量、能量與轉動', figures: ['collision', 'obliqueCollision', 'centreOfMass', 'impulseGraph', 'springWork', 'potentialCurve', 'torque', 'turningDisc', 'rolling', 'angularMomentum', 'shmCircle', 'shmGraphs'] },
  { subject: 'physicsAdvanced', title: '熱學與流體', figures: ['piston', 'gasMolecules', 'charlesGraph', 'isotherms', 'heatCycle', 'carnot', 'maxwellSpeed', 'heatEngine', 'jouleApparatus', 'heatConduction', 'heatConvection', 'barometer', 'hydraulicPress', 'communicating', 'waterJets', 'buoyancy', 'bernoulli', 'capillary'] },
  { subject: 'physicsAdvanced', title: '干涉與繞射', figures: ['twoSlit', 'slitPath', 'twoSlitGraph', 'singleSlit', 'slitAngle', 'singleSlitGraph', 'slitEnvelope', 'fringes', 'grating', 'thinFilm', 'airWedge', 'newtonRings', 'waterInterference', 'bragg', 'electronDiffraction'] },
  { subject: 'physicsAdvanced', title: '波動與聲音', figures: ['huygens', 'superposition', 'pulseReflection', 'beats', 'stringHarmonics', 'openPipe', 'closedPipe', 'resonanceTube', 'doppler', 'shockWave', 'polarisation'] },
  { subject: 'physicsAdvanced', title: '幾何光學', figures: ['lensImage', 'concaveLensImage', 'mirrorImage', 'convexMirrorImage', 'totalReflection', 'opticalFiber', 'apparentDepth', 'rainbow'] },
  { subject: 'physicsAdvanced', title: '電場與電路', figures: ['dipoleField', 'likeCharges', 'equipotentials', 'gaussSurface', 'electroscope', 'vanDeGraaff', 'rcCircuit', 'rcCurve', 'wheatstone', 'ivGraph'] },
  { subject: 'physicsAdvanced', title: '磁場與電磁感應', figures: ['wireField', 'loopField', 'parallelWires', 'chargeCircle', 'helix', 'velocitySelector', 'massSpectrometer', 'cyclotron', 'hallEffect', 'induction', 'slidingRod', 'generator', 'motor', 'eddyCurrent', 'emWave'] },
  { subject: 'physicsAdvanced', title: '量子現象與原子', figures: ['cathodeRay', 'millikan', 'blackbody', 'photoelectric', 'photoelectricSetup', 'photocurrent', 'stoppingGraph', 'compton', 'xrayTube', 'xraySpectrum', 'rutherford', 'goldFoil', 'bohr', 'hydrogenSeries', 'matterWave'] },
  { subject: 'physicsAdvanced', title: '原子核與半導體', figures: ['decayCurve', 'radiationField', 'radiationPenetration', 'fission', 'fusion', 'chainReaction', 'bindingEnergy', 'bands', 'pnJunction', 'led', 'transistor'] },

  { subject: 'chemistry', title: '有機化學', figures: ['benzene', 'kekule', 'naphthalene', 'cyclohexaneChair', 'carbonChain', 'doubleBond', 'tripleBond'] },
  { subject: 'chemistry', title: '原子與分子', figures: ['electronShells', 'atom', 'pOrbital', 'water', 'carbonDioxide', 'trigonalPlanar', 'tetrahedral', 'pyramidalMolecule', 'crystal'] },
  { subject: 'chemistry', title: '反應與圖表', figures: ['reversible', 'curvedBond', 'energyDiagram', 'endothermic', 'equilibrium', 'titrationCurve', 'heatingCurve', 'phaseDiagram', 'galvanicCell', 'electrolysis'] },

  { subject: 'chemistryAdvanced', title: '原子軌域', figures: ['sOrbital', 'pxOrbital', 'pyOrbital', 'pzOrbital', 'dxyOrbital', 'dyzOrbital', 'dxzOrbital', 'dx2y2Orbital', 'dz2Orbital', 'dOrbitals', 'electronCloud', 'radialProbability', 'electronBoxes', 'orbitalEnergies'] },
  { subject: 'chemistryAdvanced', title: '混成與鍵結', figures: ['spHybrid', 'sp2Hybrid', 'sp3Hybrid', 'sigmaBond', 'piBond', 'molecularOrbitals', 'hydrogenBond', 'vanDerWaals', 'metallicBond'] },
  { subject: 'chemistryAdvanced', title: '分子形狀', figures: ['bent', 'trigonalBipyramid', 'seesaw', 'tShape', 'octahedral', 'squarePyramid', 'squarePlanar', 'complexIon'] },
  { subject: 'chemistryAdvanced', title: '固體結構', figures: ['simpleCubic', 'bodyCentred', 'faceCentred', 'hexagonalPacked', 'sodiumChloride', 'brittleCrystal', 'diamond', 'graphite', 'fullerene'] },
  { subject: 'chemistryAdvanced', title: '反應速率與平衡', figures: ['catalystDiagram', 'boltzmann', 'effectiveCollision', 'zeroOrder', 'firstOrder', 'arrhenius', 'leChatelier', 'weakTitration', 'diproticTitration', 'phScale'] },
  { subject: 'chemistryAdvanced', title: '溶液與物質狀態', figures: ['solubilityCurve', 'vapourPressure', 'waterPhase', 'raoult', 'osmosis', 'tyndall'] },
  { subject: 'chemistryAdvanced', title: '電化學', figures: ['dryCell', 'leadBattery', 'fuelCell', 'lithiumCell', 'standardHydrogen', 'electroplating', 'waterElectrolysis', 'hofmann'] },
  { subject: 'chemistryAdvanced', title: '烴類', figures: ['methane', 'methane3d', 'ethane', 'ethylene', 'acetylene', 'lineFormula', 'cyclopropane', 'cyclobutane', 'cyclopentane', 'cyclohexaneBoat', 'toluene', 'anthracene'] },
  { subject: 'chemistryAdvanced', title: '官能基與衍生物', figures: ['hydroxyl', 'etherGroup', 'aldehyde', 'ketone', 'carboxyl', 'ester', 'amine', 'amide', 'ethanol', 'aceticAcid', 'phenol', 'aniline', 'benzoicAcid', 'salicylicAcid', 'pyridine'] },
  { subject: 'chemistryAdvanced', title: '異構物', figures: ['ortho', 'meta', 'para', 'cisIsomer', 'transIsomer', 'enantiomers', 'newman', 'fischer'] },
  { subject: 'chemistryAdvanced', title: '生物分子與聚合物', figures: ['glucose', 'aminoAcid', 'peptideBond', 'alphaHelix', 'betaSheet', 'triglyceride', 'nucleotide', 'soap', 'micelle', 'addition', 'nylon'] },
  { subject: 'chemistryAdvanced', title: '化學實驗', figures: ['flameTest', 'paperChromatography'] },

  { subject: 'lab', title: '容器', figures: ['beaker', 'flask', 'roundFlask', 'flatFlask', 'volumetricFlask', 'testTube', 'testTubeRack', 'gasBottle', 'reagentBottle', 'washBottle', 'petriDish', 'watchGlass', 'evaporatingDish', 'crucible', 'mortar', 'bubbling'] },
  { subject: 'lab', title: '測量', figures: ['graduatedCylinder', 'buret', 'pipette', 'dropper', 'syringe', 'thermometer', 'balance', 'electronicBalance', 'springScale', 'stopwatch', 'multimeter', 'manometer'] },
  { subject: 'lab', title: '加熱與分離', figures: ['spiritLamp', 'bunsenBurner', 'tripod', 'ironStand', 'funnel', 'separatoryFunnel', 'condenser'] },
  { subject: 'lab', title: '觀察與操作', figures: ['microscope', 'slide', 'magnifier', 'tongs', 'tweezers', 'goggles'] },
  { subject: 'lab', title: '實驗裝置', figures: ['heating', 'filtration', 'titration', 'waterDisplacement', 'distillation'] },
  { subject: 'lab', title: '儀器與工具', figures: ['glassRod', 'spatula', 'litmus', 'pipetteBulb', 'micropipette', 'microtube', 'centrifuge', 'phMeter', 'magneticStirrer', 'hotPlate', 'vernier', 'micrometer'] },
  { subject: 'lab', title: '分離與製備裝置', figures: ['suctionFiltration', 'columnChromatography', 'reflux', 'waterBath', 'calorimeter', 'gasGenerator', 'upwardDisplacement', 'downwardDisplacement', 'dryingTube', 'gelBox', 'dissectingKit'] },
  { subject: 'lab', title: '物理實驗儀器', figures: ['opticalBench', 'laser', 'rippleTank', 'airTrack', 'tickerTape', 'oscilloscope', 'tuningFork', 'powerSupply', 'magneticNeedle', 'spectroscope', 'colorimeter'] },

  { subject: 'biology', title: '細胞', figures: ['animalCell', 'plantCell', 'bacterium', 'phage', 'mitochondrion', 'chloroplast', 'membrane', 'mitosis'] },
  { subject: 'biology', title: '遺傳與分子', figures: ['dna', 'chromosome', 'punnett', 'pedigree', 'enzyme', 'antibody'] },
  { subject: 'biology', title: '構造', figures: ['neuron', 'synapse', 'heart', 'eyeball', 'leaf', 'stoma', 'flower'] },
  { subject: 'biology', title: '生態與演化', figures: ['growthS', 'growthJ', 'enzymeCurve', 'energyPyramid', 'foodWeb', 'phylogeny'] },

  { subject: 'biologyAdvanced', title: '胞器', figures: ['nucleusFigure', 'endoplasmicReticulum', 'golgi', 'ribosomes', 'centrioles', 'envelopedVirus'] },
  { subject: 'biologyAdvanced', title: '物質進出細胞', figures: ['membraneTransport', 'endocytosis', 'exocytosis', 'plasmolysis'] },
  { subject: 'biologyAdvanced', title: '細胞分裂', figures: ['cellCycle', 'interphase', 'prophase', 'anaphase', 'telophase', 'cellPlate', 'tetrad', 'meiosisOne', 'meiosisTwo'] },
  { subject: 'biologyAdvanced', title: '基因與生物技術', figures: ['nucleosome', 'replicationFork', 'transcription', 'codonStrand', 'tRNA', 'translation', 'operon', 'plasmid', 'recombinant', 'gel'] },
  { subject: 'biologyAdvanced', title: '能量代謝', figures: ['atp', 'krebsCycle', 'electronTransport', 'calvinCycle', 'absorption', 'lightResponse'] },
  { subject: 'biologyAdvanced', title: '人體器官', figures: ['heartOutside', 'brain', 'brainSection', 'ear', 'lungs', 'stomach', 'digestive', 'kidney', 'skin', 'bone', 'joint', 'ovary'] },
  { subject: 'biologyAdvanced', title: '組織與細胞', figures: ['alveoli', 'villus', 'nephron', 'bloodVessels', 'veinValve', 'bloodCells', 'muscle', 'sarcomere', 'reflexArc', 'sperm', 'ovum', 'blastocyst'] },
  { subject: 'biologyAdvanced', title: '生理與調節', figures: ['actionPotential', 'ecg', 'oxygenCurve', 'immuneResponse', 'hormoneCycle', 'bloodSugar', 'feedback'] },
  { subject: 'biologyAdvanced', title: '植物構造', figures: ['leafSection', 'rootTip', 'dicotRoot', 'dicotStem', 'monocotStem', 'treeRings', 'flowerSection', 'pollenTube', 'seed', 'germination', 'phototropism', 'photoperiod'] },
  { subject: 'biologyAdvanced', title: '微小生物與真菌', figures: ['paramecium', 'amoeba', 'euglena', 'hydra', 'yeast', 'mold', 'mushroom'] },
  { subject: 'biologyAdvanced', title: '族群與生態系', figures: ['survivorship', 'predatorPrey', 'selection', 'hardyWeinberg', 'islandBiogeography', 'succession', 'nitrogenCycle', 'carbonCycle', 'ecosystemEnergy'] },

  { subject: 'earth', title: '天文', figures: ['globe', 'moonPhases', 'orbit', 'eclipse', 'hrDiagram'] },
  { subject: 'earth', title: '地質', figures: ['earthLayers', 'strata', 'fault', 'fold', 'volcano', 'subduction', 'divergent', 'seismogram'] },
  { subject: 'earth', title: '天氣', figures: ['coldFront', 'warmFront', 'stationaryFront', 'occludedFront', 'typhoon', 'isobars'] },
  { subject: 'earth', title: '地圖與人文地理', figures: ['compass', 'windRose', 'scaleBar', 'contours', 'river', 'terraces', 'climograph', 'populationPyramid', 'urbanRings'] },

  { subject: 'earthAdvanced', title: '地質構造', figures: ['normalFault', 'reverseFault', 'strikeSlip', 'anticline', 'syncline', 'unconformity', 'intrusion', 'strikeDip', 'geologicColumn', 'rockCycle', 'ternary', 'groundwater'] },
  { subject: 'earthAdvanced', title: '板塊運動', figures: ['midOceanRidge', 'transformFault', 'islandArc', 'continentalCollision', 'hotspot', 'magneticStripes', 'mantleConvection', 'isostasy', 'geotherm', 'geomagnetism'] },
  { subject: 'earthAdvanced', title: '地震', figures: ['hypocentre', 'travelTime', 'epicentre', 'shadowZone', 'focalMechanism', 'seismicReflection'] },
  { subject: 'earthAdvanced', title: '大氣與環流', figures: ['atmosphereLayers', 'circulation', 'coriolis', 'geostrophic', 'cyclone', 'anticyclone', 'highLow', 'seaBreeze', 'landBreeze', 'walkerNormal', 'elNino', 'greenhouse'] },
  { subject: 'earthAdvanced', title: '雲雨與天氣圖', figures: ['cloudTypes', 'cumulonimbus', 'convectionRain', 'rainTypes', 'foehn', 'coldFrontSection', 'warmFrontSection', 'typhoonSection', 'windBarb', 'stationModel', 'saturation', 'lapse', 'inversion', 'skewT'] },
  { subject: 'earthAdvanced', title: '海洋', figures: ['thermocline', 'seafloor', 'seaCurrents', 'thermohaline', 'upwelling', 'ekman', 'seaWave', 'breaker', 'tides', 'springNeap', 'tidesGraph'] },
  { subject: 'earthAdvanced', title: '天球與行星', figures: ['celestialSphere', 'horizonCoords', 'sunPaths', 'analemma', 'seasons', 'parallax', 'retrograde', 'conjunctions', 'lunarEclipse', 'solarEclipse', 'solarSystem', 'saturn', 'comet'] },
  { subject: 'earthAdvanced', title: '恆星與宇宙', figures: ['sunLayers', 'stellarEvolution', 'clusterHR', 'spectra', 'redshift', 'hubbleGraph', 'binaryCurve', 'transit', 'cepheid', 'spiralGalaxy', 'milkyWay', 'ellipticalGalaxy', 'blackHole'] },
  { subject: 'earthAdvanced', title: '星座與望遠鏡', figures: ['bigDipper', 'cassiopeia', 'orion', 'summerTriangle', 'refractor', 'reflector'] },

  { subject: 'society', title: '歷史', figures: ['timeline', 'period', 'causes'] },
  { subject: 'society', title: '公民與經濟', figures: ['supplyDemand', 'demandShift', 'possibilities', 'lorenz', 'businessCycle', 'circularFlow', 'powers'] },

  { subject: 'notes', title: '括號與表格', figures: ['brace', 'bracket', 'sideBrace', 'table', 'compare', 'fourSquares'] },
  { subject: 'notes', title: '關係圖', figures: ['venn', 'venn3', 'tree', 'chart', 'mindMap', 'flow', 'decision', 'cycle', 'fishbone', 'layers', 'steps', 'storyArc'] },
  { subject: 'notes', title: '統計圖表', figures: ['barChart', 'lineChart', 'pieChart', 'scatter'] },
  { subject: 'notes', title: '箭頭與標示', figures: ['curvedArrow', 'elbowArrow', 'blockArrow', 'roundedBox', 'speech', 'cloud', 'sticky', 'ribbon', 'check', 'cross', 'checkbox', 'star', 'heartShape', 'warning', 'idea'] },
  { subject: 'notes', title: '書寫格', figures: ['fourLines', 'fieldGrid', 'riceGrid'] },

  { subject: 'arts', title: '音樂', figures: ['staff', 'trebleClef', 'quarterNote', 'eighthNotes'] },
  { subject: 'arts', title: '體育', figures: ['basketball', 'volleyball', 'badminton', 'track'] },
];
