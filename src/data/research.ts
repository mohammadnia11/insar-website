/**
 * Verified research record of SARV's founder, taken from the founder's publication list
 * (https://mohammadnia11.github.io/publications.html). Do not add results, numbers or
 * claims that are not in the published articles. DOIs are listed as published.
 */
export type Paper = {
  slug?: string;
  authors: string;
  year: number;
  title: string;
  journal: string;
  issue: string;
  doi: string;
  summary: string;
  code?: string;
};

export const papers: Paper[] = [
  {
    slug: 'fars-arc',
    authors: 'Ajorlou, N., Mohammadnia, M., Aflaki, M., Mousavi, Z., & Vajedian, S.',
    year: 2026,
    title: 'A comprehensive satellite-based survey of salt diapir deformation and classification in the Fars arc of Zagros, Iran',
    journal: 'Tectonophysics',
    issue: '231366',
    doi: '10.1016/j.tecto.2026.231366',
    summary: '101 emergent diapirs across the Fars arc assessed with morphology and InSAR velocity, scaling salt-deformation analysis to a large, tectonically active province.',
  },
  {
    slug: 'tibesti',
    authors: 'Mohammadnia, M., Boulesteix, T., Webb, A. A. G., & González, P. J.',
    year: 2026,
    title: 'Satellite surface deformation survey reveals evidence for active magmatic processes at the Tibesti (Africa) continental intraplate volcanoes',
    journal: 'Bulletin of Volcanology',
    issue: '88, 37',
    doi: '10.1007/s00445-026-01954-0',
    summary: 'Satellite geodesy reveals active magmatic processes in an African continental intraplate province, supported by thermobarometry, Rhyolite-MELTS and cooling models.',
  },
  {
    slug: 'taftan',
    authors: 'Mohammadnia, M., Yip, M. W., Webb, A. A. G., & González, P. J.',
    year: 2025,
    title: 'Spontaneous transient summit uplift at Taftan volcano (Makran subduction arc) imaged using an InSAR common-mode filtering method',
    journal: 'Geophysical Research Letters',
    issue: '52(19), e2025GL114853',
    doi: '10.1029/2025GL114853',
    summary: 'A ten-month summit uplift at remote Taftan volcano, resolved with Common-Mode Filtering and modelled as a shallow pressure source beneath the summit.',
    code: 'https://github.com/mohammadnia11/Common-Mode-Filtering-CMF-',
  },
  {
    slug: 'sierra-negra',
    authors: 'Mohammadnia, M., Vajedian, S., Mousavi, Z., & Aflaki, M.',
    year: 2025,
    title: 'Surface deformation dynamics of Sierra Negra’s 2018 eruption: insights from InSAR, optical flow and pixel offset tracking',
    journal: 'Geophysical Journal International',
    issue: '240(3), 1773–1789',
    doi: '10.1093/gji/ggaf012',
    summary: 'Three complementary satellite-measurement techniques constrain deformation through the eruption cycle and estimate subsurface magma transfer.',
  },
  {
    slug: 'kalut',
    authors: 'Mohammadnia, M., Najafi, M., & Mousavi, Z.',
    year: 2021,
    title: 'InSAR constraints on the active deformation of salt diapirs in the Kalut basin, Central Iran',
    journal: 'Tectonophysics',
    issue: '810, 228860',
    doi: '10.1016/j.tecto.2021.228860',
    summary: 'An InSAR study of an entire diapiric basin using 137 SLC scenes and 724 interferograms, revealing distinct kinematic signatures across salt structures.',
  },
];

export const software = [
  {
    authors: 'Mohammadnia, M.',
    year: 2026,
    title: 'Earthquake–Volcano Proximity Explorer',
    note: 'Version 1.0.0 [Computer software]. Zenodo. GPL-3.0.',
    summary: 'Browser-based tool that finds Holocene volcanoes near an earthquake and checks radar coverage and potential co-event interferograms before processing.',
    doi: '10.5281/zenodo.22067994',
  },
  {
    authors: 'Mohammadnia, M., Yip, M. W., Webb, A. G., & González, P. J.',
    year: 2025,
    title: 'Common-Mode Filtering (CMF) for InSAR time series',
    note: 'Version 1 [Computer software]. Zenodo. GPL-3.0.',
    summary: 'Data-driven mitigation of atmospheric noise in small-area InSAR time series of volcano deformation.',
    doi: '10.5281/zenodo.14629139',
    code: 'https://github.com/mohammadnia11/Common-Mode-Filtering-CMF-',
  },
];

export const talks = [
  ['González, P. J., Mohammadnia, M., Boulesteix, T., Webb, A. A. G., & Charco, M. (2026)', 'Atmospherically corrected deformation at a prominent-topography volcano: Teide–Pico Viejo, Tenerife, Canary Islands (2015–2025)', 'EGU General Assembly 2026, Vienna, Austria'],
  ['González, P. J., Boulesteix, T., & Mohammadnia, M. (2025)', 'Teide volcano: review of its eruptive history and current active hydrothermal system', '1st ERC Synergy Grant ROTTnROCK Assembly, Uppsala, Sweden'],
  ['Mohammadnia, M., Yip, M. W., Webb, A. A. G., & González, P. J. (2025)', 'Spontaneous transient summit uplift at Taftan volcano (Makran subduction arc) imaged using an InSAR common-mode filtering method', 'EGU General Assembly 2025, Vienna, Austria'],
  ['Mohammadnia, M., Mousavi, Z., & Najafi, M. (2021)', 'InSAR constraints on active deformation of salt structures in the Kalut basin, Central Iran', 'FRINGE 2021, Delft, The Netherlands'],
  ['Darvishi, M., Mohammadnia, M., & Jaramillo, F. (2021)', 'Monitoring glacier dynamics in Tarfala Valley, Sweden, with Sentinel-1 data', 'FRINGE 2021, Delft, The Netherlands'],
  ['Shahbazi, S., Mousavi, Z., Rezaei, A., & Mohammadnia, M. (2021)', 'Characterization of hydrological properties through joint InSAR–well measurements, Salmas Plain, NW Iran', 'FRINGE 2021, Delft, The Netherlands'],
  ['Jaramillo, F., Aminjafari, S., Mohammadnia, M., Darvishi, M., & García, J. (2020)', 'Using InSAR observations to understand changes to coastal and inland water resources in the Baltic basin', '3rd Baltic Earth Conference, Jastarnia, Poland, p. 199'],
] as const;

/**
 * Case-study pages for the research demonstrations. Everything under `findings` restates the
 * published summary; `limits` and `relevance` describe the method, not new results.
 * To show the article's figures, add `figures: [{ src, alt, caption, credit }]` only after
 * confirming the article's licence or obtaining the publisher's permission.
 */
export type Figure = { src: string; alt: string; caption: string; credit: string };
export type CaseStudy = {
  slug: string;
  short: string;
  tag: string;
  place: string;
  question: string;
  data: string;
  method: string;
  findings: string;
  limits: string[];
  relevance: string;
  figures?: Figure[];
};

export const cases: CaseStudy[] = [
  {
    slug: 'taftan',
    short: 'Transient uplift at a remote volcano',
    tag: 'Volcano',
    place: 'Taftan volcano, Makran subduction arc, southeastern Iran',
    question: 'Is a remote volcano with no ground instruments deforming, and can a small transient signal be separated from atmospheric noise over steep topography?',
    data: 'Satellite radar time series over the volcano’s summit area. The article lists the acquisitions, geometries and dates.',
    method: 'Multi-temporal InSAR with Common-Mode Filtering (CMF), a data-driven method that reduces tropospheric noise in small-area time series, followed by modelling of the deformation source.',
    findings: 'A ten-month transient uplift of the summit, resolved with CMF and modelled as a shallow pressure source beneath the summit: the first documented unrest at Taftan.',
    limits: [
      'Over high topography, tropospheric delays correlate with elevation and can mimic deformation; this is the noise CMF is designed to reduce, and residual atmosphere remains part of the uncertainty.',
      'A single geometry measures line-of-sight motion; the article sets out the geometries used and how vertical motion is interpreted.',
      'Source models are non-unique; model parameters carry uncertainties stated in the article.',
    ],
    relevance: 'The same problem, small signals hidden in atmospheric noise over steep terrain, affects dams, mountain roads, mine slopes and reservoir rims. CMF is now part of our correction toolbox.',
  },
  {
    slug: 'tibesti',
    short: 'A province-wide deformation baseline',
    tag: 'Volcano',
    place: 'Tibesti Volcanic Province, Chad',
    question: 'Are the volcanoes of a remote continental intraplate province active, where there is no ground monitoring?',
    data: 'A satellite surface-deformation survey across the volcanic province. The article lists the data used.',
    method: 'Province-wide InSAR survey, combined with thermobarometry, Rhyolite-MELTS and cooling models to interpret the signals.',
    findings: 'The first province-wide InSAR deformation baseline for the Tibesti Volcanic Province, with evidence for active magmatic processes.',
    limits: [
      'Remote areas lack GNSS or levelling for independent validation; interpretation relies on consistency between methods and models.',
      'Deformation rates at the limit of detection carry larger relative uncertainty.',
    ],
    relevance: 'Shows how to build a defensible baseline over a large, uninstrumented region: the starting point for any regional screening or national programme.',
  },
  {
    slug: 'sierra-negra',
    short: 'Three techniques through an eruption',
    tag: 'Volcano',
    place: 'Sierra Negra volcano, Galápagos',
    question: 'How did the ground deform through the 2018 eruption, including motion too large or fast for interferometric phase alone?',
    data: 'Satellite radar and optical imagery spanning the 2018 eruption cycle. The article lists the datasets.',
    method: 'InSAR combined with optical flow and pixel offset tracking, three complementary techniques, with modelling of subsurface magma transfer.',
    findings: 'The three techniques together constrain deformation through the eruption cycle and allow subsurface magma transfer to be estimated.',
    limits: [
      'Phase-based InSAR loses coherence where motion is large or the surface changes; offset tracking covers this at lower precision.',
      'Combining techniques with different precision needs careful weighting, as set out in the article.',
    ],
    relevance: 'Fast landslides, mining collapses and post-earthquake surfaces need the same combination of phase and offset methods.',
  },
  {
    slug: 'kalut',
    short: 'A whole basin of moving salt',
    tag: 'Geohazard',
    place: 'Kalut basin, Central Iran',
    question: 'How are the salt diapirs of an entire basin deforming, and do different structures behave differently?',
    data: '137 Sentinel-1 SLC scenes and 724 interferograms covering the basin.',
    method: 'Basin-wide multi-temporal InSAR survey of the salt structures.',
    findings: 'Distinct kinematic signatures across the basin’s salt structures.',
    limits: [
      'Arid salt surfaces are generally coherent, but surface processes can still cause local decorrelation.',
      'Line-of-sight measurements were interpreted with the geometry assumptions set out in the article.',
    ],
    relevance: 'The workflow, a large stack, a dense interferogram network, and classification of motion across hundreds of square kilometres, is what regional subsidence and pipeline-corridor screening require.',
  },
  {
    slug: 'fars-arc',
    short: 'Classifying 101 salt diapirs',
    tag: 'Geohazard',
    place: 'Fars arc, Zagros, Iran',
    question: 'Can deformation be surveyed and classified consistently across a large, tectonically active province?',
    data: 'Satellite InSAR velocities and morphology for 101 emergent diapirs. The article lists the data used.',
    method: 'Province-scale InSAR velocity analysis combined with morphological classification.',
    findings: '101 emergent diapirs assessed with morphology and InSAR velocity, scaling salt-deformation analysis to a large, tectonically active province.',
    limits: [
      'Classification depends on velocity precision, which varies with coherence and local atmosphere.',
      'Province-scale processing trades resolution for coverage.',
    ],
    relevance: 'A model for portfolio-scale screening: many sites, one consistent method, results ranked for follow-up.',
  },
];
