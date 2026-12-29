// ---------------------------------------------------------------------------
// Single source of truth: portfolio content + the ambient scene's layout.
//
// Hero, about, experience, skills, education, and certifications come from the
// CV, and all three projects are written up. Nothing here should be anything
// you couldn't be questioned on in an interview.
// ---------------------------------------------------------------------------

export const PALETTE = {
  void: '#080b10',
  steelDark: '#19222c',
  steel: '#2c3a47',
  steelLight: '#485c6a',
  blue: '#4d9fd6',
  blueDeep: '#2f6f9c',
  blueBright: '#9ad7f5',
  amber: '#ff9d4d',
  amberBright: '#ffc794',
  amberDeep: '#b1541c',
  green: '#5fd39a',
  inkFaint: '#5d7280',
};

// --- search -------------------------------------------------------------
// What Google reads about you beyond the page copy: ui/StructuredData.jsx
// builds its schema.org profile from this and the sections below. The <title>
// and meta description live in index.html, since they have to be in the page
// before any JS runs.
export const SITE = {
  url: 'https://aleksa-milic.com/',
  // The name as it's written in Serbian, in Latin and in Cyrillic. The page
  // itself only ever says "Milic", so this is what tells a search engine that
  // someone typing either of these means the same person. Schema only: it's
  // not drawn anywhere.
  alternateNames: ['Aleksa Milić', 'Алекса Милић'],
  summary:
    'Data engineer in Niš, Serbia with four years building pipelines and ' +
    'multi-cloud data platforms on Databricks, Azure Data Factory, and Spark.',
  // The field in general, listed ahead of the SKILLS tools.
  topics: ['Data engineering', 'ETL', 'Data warehousing'],
  // When the page last changed in a way its readers would notice: the copy,
  // the links, or the facts in the schema. Search engines go by it when they
  // decide whether to come back, so change it along with those, and leave it
  // alone for work on the 3D or the build. The schema and docs/sitemap.xml
  // both take their date from here.
  updated: '2026-12-29T14:36:00+01:00',
};

// --- who ----------------------------------------------------------------
export const HERO = {
  name: 'Aleksa Milic',
  role: 'Data Engineer',
  location: 'Niš, Serbia',
  status: 'Open to work',
  // In public/ under a fixed, descriptive name, like the CV. Google Images
  // indexes a photo by its URL, and a hashed asset name would hand it a new
  // one every time the file changed. public/sitemap.xml lists it too.
  // The 400px copy is for screens that draw the card's photo no wider than
  // that, phones and desktops at 1x: 10 kB instead of 28. The 800px file
  // stays the one search engines and the schema name.
  photo: {
    src: '/aleksa-milic.webp',
    srcSet: '/aleksa-milic-400.webp 400w, /aleksa-milic.webp 800w',
    width: 800,
    height: 800,
  },
  value:
    'I build and run data platforms end to end: Spark and Azure Data Factory ' +
    'pipelines, warehouses that stay fast at billions of rows, and the CI/CD ' +
    'and infrastructure under them.',
  tagline: 'Raw in. Value out.',
  ctas: [
    { label: 'See selected work', to: 'work', primary: true },
    { label: 'Get in touch', to: 'contact' },
  ],
};

export const ABOUT =
  'I’m a data engineer with four years building pipelines and cloud ' +
  'data platforms across AWS, Azure, and GCP, mostly on Databricks and Azure ' +
  'Data Factory. Enough of my time has gone into DevOps (containers, CI/CD, ' +
  'infrastructure-as-code) that I can take a pipeline from ingestion to ' +
  'production without handing it off.';

// --- selected work ----------------------------------------------------
// Keep this to your 3 strongest. Each entry: what it was, your role, the
// stack, and a concrete outcome. Lead with the outcome.
//
// Each project shows its evidence in its own way, so the three don't read as
// one template three times:
//
// `embed` is a live page in an iframe, spanning the full row under the text.
// A same-origin one posts its height back (see ProjectEmbed in ui/HUD.jsx).
// Mark a cross-origin one `external` for a fixed height, a click-to-activate
// shield, and a hand-off link below 1100px. `linkKind` names its link in
// analytics: 'repo' (the default) or 'docs'.
//
// `bench` is a results graph that sits to the right of the text, in the
// figure slot (ui/BenchFigure.jsx). It's drawn from the numbers here, so its
// labels stay readable at any width.
//
// `image` is a picture for that same slot. Drop a file in src/assets/, import
// it at the top of this file, and set `image` to the import.
//
// `key` names the project in analytics events (see track() in ui/HUD.jsx).
export const PROJECTS = [
  {
    id: 'project-1',
    key: 'nis-radar',
    title: 'Niš Urban Development Radar',
    year: '2026',
    context:
      'Construction activity in Niš from official Statistical Office open data: ' +
      'normalised and validated in Python, loaded into PostgreSQL, served as an ' +
      'Apache Superset dashboard.',
    role:
      'Ingestion and validation, the SQL schema and views, the dashboard as ' +
      'code, and the Dockerised deploy on one VM.',
    stack: ['Python', 'PostgreSQL', 'Apache Superset', 'Docker', 'Caddy'],
    outcome:
      'Reproducible from a clean clone. Sources are checksummed and gaps are ' +
      'never zero-filled. The panel below is a self-contained rebuild.',
    // No top-level `href` here on purpose: the embed below already links this
    // same repo (as "Pipeline and methodology on GitHub"), and Work() only
    // renders the plain "Source on GitHub" link when `href` is set — so this
    // is the one project of the three that doesn't get that second, redundant
    // link to the identical URL. Projects 2 and 3 keep `href`: their panels
    // link the published report and the published dbt docs, which are
    // different URLs from their repos.
    image: null,
    imageAlt: '',
    embed: {
      src: '/nis-urban-development-radar.html',
      source: 'nis-radar',
      title: 'Live dashboard',
      repo: 'https://github.com/aleksamilic-dev/nis-urban-development-radar',
      repoLabel: 'Pipeline and methodology on GitHub',
      // How tall it turns out to be, near enough, on a wide page and on a
      // narrow one, where it stacks. It's the room held for it until it loads
      // and says exactly, so what's below it stays where it is.
      room: { wide: 707, narrow: 1050 },
    },
  },
  {
    id: 'project-2',
    key: 'tpch-benchmark',
    title: 'When do you actually need a cluster?',
    year: '2026',
    context:
      'A reproducible TPC-H benchmark: Apache Spark (local, plus a real 2-worker ' +
      'cluster) against DuckDB, Polars and DataFusion on identical Parquet. How ' +
      'far does one machine get before a cluster earns its overhead?',
    role:
      'Engine adapters, the timing and memory harness, a cross-run correctness ' +
      'gate, the Dockerised cluster, CI, and the report generator.',
    stack: ['Apache Spark', 'DuckDB', 'Polars', 'DataFusion', 'Docker', 'TPC-H'],
    outcome:
      'The in-process engines finish ~10x faster than Spark at SF1 and SF10, and ' +
      'the gap holds as data grows. Every run gated on 96 correctness checks.',
    href: 'https://github.com/aleksamilic-dev/tpch-engine-benchmark',
    image: null,
    imageAlt: '',
    bench: {
      title: 'Total time · 8 TPC-H queries',
      unit: 'seconds · log scale',
      // The two kinds of engine. Each is drawn as a band from its fastest
      // setup to its slowest, with a line through `line`.
      groups: [
        {
          id: 'inproc',
          label: 'DuckDB · Polars · DataFusion',
          line: 'duckdb',
          lineName: 'DuckDB',
        },
        {
          id: 'spark',
          label: 'Apache Spark',
          line: 'spark',
          lineName: 'Spark, default setup',
        },
      ],
      engines: [
        { id: 'duckdb', name: 'DuckDB', group: 'inproc' },
        { id: 'datafusion', name: 'DataFusion', group: 'inproc' },
        { id: 'polars', name: 'Polars', group: 'inproc' },
        { id: 'spark', name: 'Spark', group: 'spark' },
        { id: 'spark-tuned', name: 'Spark tuned', group: 'spark' },
        { id: 'spark-cluster', name: 'Spark cluster', group: 'spark' },
      ],
      // Seconds for the whole workload: the sum over the 8 queries of each
      // one's warm-run median, which is how the project's own report totals
      // them (report/build_report.py). These come straight from the
      // results/*.csv committed in that repo. If the benchmark is re-run,
      // recompute them the same way rather than editing a number by hand.
      scales: [
        {
          id: 'sf1',
          label: 'SF1',
          size: 'about 1 GB',
          seconds: {
            duckdb: 0.584,
            datafusion: 0.754,
            polars: 0.861,
            spark: 10.459,
            'spark-tuned': 9.769,
            'spark-cluster': 15.958,
          },
        },
        {
          id: 'sf10',
          label: 'SF10',
          size: 'about 10 GB',
          seconds: {
            duckdb: 8.046,
            datafusion: 9.819,
            polars: 15.33,
            spark: 79.565,
            'spark-tuned': 88.155,
            'spark-cluster': 125.493,
          },
        },
      ],
      caption:
        'Lines are DuckDB and Spark’s default setup. Bands span every engine of ' +
        'each kind, a 2-worker Spark cluster included. Warm runs on one 8-vCPU laptop.',
      report: 'https://aleksamilic-dev.github.io/tpch-engine-benchmark/',
      reportLabel: 'Full report with per-query timings',
    },
  },
  {
    id: 'project-3',
    key: 'harvest-warehouse',
    title: 'Harvest Yield Warehouse',
    year: '2026',
    context:
      'A dimensional warehouse for a produce cooperative’s harvest deliveries: an ' +
      'operational feed modelled into a Kimball star schema with slowly-changing ' +
      'dimensions and a tested dbt layer.',
    role:
      'The data model, the dbt project, the test suite, CI, and the published ' +
      'lineage site. A rebuild of an old Oracle and Apache NiFi coursework mart.',
    stack: ['dbt', 'DuckDB', 'Kimball / SCD2', 'GitHub Actions', 'SQL'],
    outcome:
      'Rebuilds from a clean clone in one command. Every CI run is gated on 65 data ' +
      'tests. Model docs and the lineage graph deploy to GitHub Pages on each push.',
    href: 'https://github.com/aleksamilic-dev/harvest-yield-warehouse',
    image: null,
    imageAlt: '',
    embed: {
      // The project's own dbt docs, deep-linked past the landing page straight
      // onto the lineage graph (?g_v=1). Cross-origin, so there's no height
      // handshake — `external` gives it a fixed viewport and a click-to-activate
      // shield, without which a scroll down the page gets eaten by the graph's
      // own zoom.
      src: 'https://aleksamilic-dev.github.io/harvest-yield-warehouse/#!/overview?g_v=1',
      external: true,
      title: 'Lineage graph',
      // dbt fits the DAG to whatever viewport it's given, so an over-tall frame
      // doesn't show more graph — it shows the same graph with a band of empty
      // page colour under it, which is the one thing on this site that isn't
      // in the palette. Sized to what the graph actually fills.
      height: 'clamp(320px, 42vh, 430px)',
      // dbt's graph sits 20px inside its own page, so the docs article behind it
      // shows as a band around the frame and puts a scrollbar there that the
      // shield makes unusable. Oversize the frame by that much and clip it.
      inset: 20,
      activate: 'Click to explore the graph',
      repo: 'https://aleksamilic-dev.github.io/harvest-yield-warehouse/',
      repoLabel: 'Open the full dbt docs',
      linkKind: 'docs',
      narrowLabel: 'Open the interactive lineage graph',
      // Rendered as native markup above the frame rather than inside it, so it
      // prerenders, stays on-brand, and costs nothing to load.
      stats: {
        counts: [
          { n: 11, label: 'models' },
          { n: 5, label: 'seeds' },
          { n: 65, label: 'tests' },
        ],
        tests: [
          { name: 'not_null', n: 30, tone: 'blue' },
          { name: 'unique', n: 13, tone: 'blue-bright' },
          { name: 'accepted_values', n: 9, tone: 'green' },
          { name: 'relationships', n: 8, tone: 'amber' },
          { name: 'custom', n: 5, tone: 'ink-faint' },
        ],
      },
    },
  },
];

// --- experience ------------------------------------------------------
export const EXPERIENCE = [
  {
    role: 'Data Engineer',
    org: 'Ingsoftware / ASML',
    period: 'Jan 2026 – Present',
    points: [
      'Run distributed processing on Databricks and Spark over 10+ TB, with Delta Lake for ACID transactions on AWS. Extended the same patterns to GCP (BigQuery, Dataflow) for a multi-cloud setup.',
      'Cut average runtime on critical Spark jobs by 40% through partition tuning, caching, and cluster right-sizing.',
      'Own data governance across Databricks and Delta Lake: quality checks, access control, and lineage for production datasets.',
    ],
    // `photo` is an optional snapshot under the text (ui/HUD.jsx SnapPhoto).
    // Files sit in public/ under descriptive names, like the hero photo.
    photo: {
      src: '/aleksa-milic-asml.webp',
      width: 960,
      height: 499,
      alt: 'Aleksa Milic smiling outside the ASML building.',
      caption: 'Outside ASML',
    },
  },
  {
    role: 'Data Engineer',
    org: 'Vega IT',
    period: 'Jun 2024 – Jan 2026',
    points: [
      'Built and ran 20+ ETL/ELT pipelines on Azure Data Factory and Airflow, with reconciliation and data-quality controls gating every load.',
      'Architected warehouses on AWS Redshift and Databricks Delta Lake over 5+ billion records: partitioning, distribution keys, and incremental models sized to the query patterns.',
      'Shipped 25+ Power BI dashboards and ran the platform DevOps: ECS/EKS with Docker and Kubernetes, Terraform IaC, multi-cloud CI/CD.',
    ],
  },
  {
    role: 'Data Analyst',
    org: 'Gemini Software',
    period: 'Jul 2022 – Jun 2024',
    points: [
      'Automated transformation and ingestion workflows in Python (Pandas, NumPy), replacing steps that had been run by hand.',
      'Handled cleansing and collation from internal and external sources. Wrote complex SQL with advanced joins, window functions, and CTEs.',
      'Integrated third-party APIs and contributed to AWS/Azure cloud-migration work.',
    ],
  },
];

// --- skills ---------------------------------------------------------
// Confirm each line is something you’d be comfortable being questioned on.
export const SKILLS = [
  {
    group: 'Ingestion & orchestration',
    items: ['Azure Data Factory', 'Apache Airflow', 'AWS Glue', 'AWS DMS', 'Python'],
  },
  {
    group: 'Processing',
    items: ['Apache Spark', 'PySpark', 'Databricks', 'Microsoft Fabric'],
  },
  {
    group: 'Storage & modelling',
    items: [
      'Delta Lake',
      'Medallion architecture',
      'AWS Redshift',
      'Azure Synapse',
      'BigQuery',
      'Advanced SQL',
    ],
  },
  {
    group: 'Platform, DevOps & BI',
    items: ['Docker', 'Kubernetes', 'Terraform', 'Multi-cloud CI/CD', 'Power BI'],
  },
];

export const SOCIALS = [
  { label: 'GitHub', href: 'https://github.com/aleksamilic-dev', icon: 'github' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/aleksa-milic', icon: 'linkedin' },
  { label: 'Email', href: 'mailto:aleksa@aleksa-milic.com', icon: 'mail' },
];

export const CONTACT = {
  email: 'aleksa@aleksa-milic.com',
  // Lives in public/, which Vite copies into docs/ verbatim — so the file the
  // site serves and the file you edit are the same one.
  cv: { href: '/Aleksa_Milic_CV.pdf', label: 'Download CV', type: 'PDF' },
  blurb:
    'I’m at Ingsoftware these days, on ASML’s data platform. Open to work on ' +
    'data platforms, Spark performance, or multi-cloud. Email is the quickest ' +
    'way to reach me.',
};

// --- education & certifications --------------------------------------
export const EDUCATION = [
  {
    degree: 'MSc, Data Science and Engineering',
    org: 'Faculty of Electronic Engineering, Niš',
    period: '2023 – 2025',
    note: 'GPA 9.7 / 10. Thesis: optimising distributed data-pipeline architectures on cloud platforms.',
  },
  {
    degree: 'BSc, Computer Science and Informatics',
    org: 'Faculty of Electronic Engineering, Niš',
    period: '2019 – 2023',
    note: 'GPA 8.7 / 10. Thesis: benchmarking distributed data-processing frameworks for large-scale analytics.',
  },
];

// `issuer` picks the brand mark shown on the card (see src/ui/brands.jsx);
// `level` is the small tag beside it. Each renders as a card linking to the
// public credential.
export const CERTIFICATIONS = [
  {
    name: 'Microsoft Certified: Fabric Analytics Engineer Associate',
    issuer: 'Microsoft',
    level: 'Associate',
    href: 'https://learn.microsoft.com/en-us/users/aleksamilic-9741/credentials/328a5c1dcc0a9804',
  },
  {
    name: 'Microsoft Certified: SQL AI Developer Associate',
    issuer: 'Microsoft',
    level: 'Associate',
    href: 'https://learn.microsoft.com/en-us/users/aleksamilic-9741/credentials/972a8900a661e357',
  },
  {
    name: 'Microsoft Certified: Fabric Data Engineer Associate',
    issuer: 'Microsoft',
    level: 'Associate',
    href: 'https://learn.microsoft.com/en-us/users/aleksamilic-9741/credentials/2f8a1b129206564',
  },
  {
    name: 'Databricks Platform Fundamentals',
    issuer: 'Databricks',
    level: 'Fundamentals',
    href: 'https://credentials.databricks.com/df903b21-ba0e-47cf-ad70-b3bfb4e866fb#acc.UPA5rqcN',
  },
];

// Section order — drives the nav panel and the progress rail.
export const SECTIONS = [
  { id: 'hero', num: '01', nav: 'Top' },
  { id: 'work', num: '02', nav: 'Selected work' },
  { id: 'skills', num: '03', nav: 'Skills & experience' },
  { id: 'contact', num: '04', nav: 'Contact' },
];

// ---------------------------------------------------------------------------
// Ambient scene layout — the "factory" that sits dim and mostly still behind
// the content. No longer a tour: the camera holds near the entrance.
// ---------------------------------------------------------------------------

// Distance between consecutive machines along -Z.
export const STATION_GAP = 16;

// The central conveyor "spine" that threads the machines together.
export const SPINE = { startZ: 8, endZ: -72, y: 0.34 };

// The five machines, front to back. Only the front few are ever in frame;
// the rest sit past the fog and exist so the corridor has depth. `id` is the
// React key; `z` is the position along the corridor.
export const MACHINES = ['01', '02', '03', '04', '05'].map((id, i) => ({
  id,
  z: -i * STATION_GAP,
}));

// Which part of the page each machine belongs to, by element id: the camera
// holds on a machine while its part of the page fills the middle of the
// screen, and moves on to the next one across the join. Measured from the
// page itself (beats.js), so it stays right at every width and whatever
// height the embeds end up.
//
//   intake silo      the hero, and the Niš project, which ingests open data
//   processing drum  the engine benchmark
//   storage vault    the warehouse
//   control room     skills and experience: governance, quality checks
//   shipping gate    contact. Value out.
export const STOPS = [
  ['sec-hero', 'project-1'],
  ['project-2'],
  ['project-3'],
  ['sec-skills'],
  ['sec-contact'],
];

// Each machine's zone has its own light, following the data down the line:
// raw amber at the intake, refined blue in processing, gold for the
// medallion vault, green where the quality checks run, and daylight through
// the shipping gate. The ceiling strips and the pool on the floor at each
// machine take its zone's colour, and the haze and sky light shift toward
// the zone the camera is in (Zones in scene/Scene.jsx).
// The gold is kept yellow, well clear of the intake's orange.
export const ZONE_COLORS = [PALETTE.amber, PALETTE.blue, '#f2cc5c', PALETTE.green, '#ffe3bf'];

// What the sign over each zone's doorway says (scene/hall.jsx). The intake
// is the entrance itself, its sign fixed over the opening.
export const ZONE_NAMES = ['Ingestion', 'Processing', 'Storage', 'Control', 'Shipping'];

// Camera path. On load it eases WIDE -> keyframe 0 (the push-in), from
// outside the building in through the entrance (z 14), with the doorway and
// its sign in view below the topbar as it starts. After that it glides
// slowly down the corridor as you scroll — one keyframe per beat,
// interpolated by `beat` (see STOPS) and heavily damped, so each machine
// drifts past behind the copy in turn. Deliberately languid, not a tour.
export const CAMERA_WIDE = { pos: [-3.2, 3.6, 22.5], look: [-1.3, 0.9, -6] };

// Keyframe 0 frames the hero (machinery low and right of the copy). From
// there the camera pans left as it descends, so from the work section on
// the machinery sits in the right ~40% of the screen — clear of the text
// column and behind where the project visuals go.
export const CAMERA_KEYFRAMES = [
  { pos: [-2.7, 3.3, 11.2], look: [-1.7, 0.5, -5.5] }, // hero    · ingestion  (z 0)
  { pos: [-1.4, 2.4, -3.0], look: [-4.8, 1.1, -16] }, //  work    · processing (z -16)
  { pos: [-2.5, 2.35, -19], look: [-3.3, 1.15, -31] }, //   skills  · storage    (z -32)
  { pos: [-1.6, 2.2, -34], look: [-4.7, 1.4, -48] }, //   skills  · control    (z -48)
  // contact · shipping (z -64). Closer and lower than the stops before it,
  // looking into the gate as it rolls up: the doorway fills a fifth of the
  // screen height, right of the copy.
  { pos: [-3.4, 1.7, -56.5], look: [-3.4, 0.8, -68] },
];

// Portrait camera path. The landscape keyframes above pan left so machinery
// sits in the right ~40% of a wide screen — a tall screen has no right 40%.
// This one is the same walk turned round for a narrow frame: it keeps to the
// lane right of the belt, at eye level as the landscape path does, and looks
// across at each machine rather than past it, so the machine sits in the
// middle of the screen with the hall going on behind it. Each stop is about
// 2.5 units short of the next doorway and tilted a little down, which puts
// the sign hanging there above the top of the screen, through the whole
// hold, at every portrait aspect. From further back, and higher (it rode at
// 3.6 to 3.9), that sign ran across the top of the screen at every stop,
// cut off by its left edge. Machine i sits at z = -STATION_GAP * i; storage
// (03) sits in the left lane.
//
// Which path a visitor gets is an ASPECT question, not a width one: three's
// `fov` is vertical, so the horizontal frustum narrows with the aspect ratio
// and nothing else. Projecting each machine's bounds through both cameras, the
// landscape path holds every beat fully in frame down to aspect 1.0 and then
// falls off fast (67% of the machine at 0.9, 33% at 0.7, nothing by 0.5),
// while this one holds the silo and vault whole at every aspect from 0.42 to
// 1.0, and the drum from 0.46 (at 0.42 it just touches both edges). The
// control room's wall is wider than a phone's view from any stop that keeps
// its doorway's sign out, so on a phone it runs past both edges.
// So the switch lives at 1/1 — see `portrait` in App.jsx. It used to key off
// `max-width: 720px`, which is the same thing on a phone but leaves the band
// above it wrong: a 768x1024 tablet is over 720px wide and gets the landscape
// path at aspect 0.75, which cuts 33-44% off three of the five machines.
// Via points: where the camera goes between keyframes so it passes the
// machines instead of through them. `{ i: [...] }` lists the points between
// keyframe i and keyframe i+1, in order. The route is a smooth curve through
// keyframes and vias alike (CameraRig in scene/Scene.jsx), so adding one
// changes nothing at a keyframe, only the way there.
//
// The straight lines these replace went through the storage rack and the
// control room's back wall, and passed within 0.1 of the drum: the keyframe
// on the far side of each is tucked in behind it. Each via takes the camera
// round the machine's outer end, then across behind it, where it's out of
// view. The camera rides the route exactly, at any scrolling speed (CameraRig
// damps its progress along it), so the route's clearance is the camera's.
// Checked against every part of the scene, all five machines and the hall,
// scrolled at reading pace up to a jump from the nav, at aspects 1.0 to 2.4:
// the nearest thing in view is 2.7 units away (3.1 at 16:9). The pointer's
// parallax can take up to 0.3 off that. The control room spans most of the
// hall, so its pass runs about midway between its end and the columns.
export const CAMERA_VIAS = {
  0: [[-3.0, 2.85, 0.6]], // wide of the silo
  1: [[-4.7, 2.4, -16]], // left of the drum's intake end (2.1 clear at -3.9)
  2: [
    [-5.6, 2.35, -30.2], // left of the storage rack (1.9 clear at -4.6)
    [-5.3, 2.25, -33.9], // then across behind it
  ],
  3: [
    [-6.1, 2.25, -45.3], // past the control room's left end (2.1 at -5.3)
    [-5.9, 2.15, -49.7], // then across behind its back wall
  ],
};

// The phone and tablet hero: just inside the entrance, at eye level in the
// lane right of the belt, looking down the hall as the landscape hero does,
// with the belt leading up to the silo. Projected through the camera, the
// silo spans x 38-75% and y 14-62% of a 390x844 phone, standing right of the
// photo with its foot behind the end of the name, and x 43-65% of a
// 768x1024 tablet. It used to stand outside, tilted down at the floor, which
// fitted the silo into the top corner but put the belt above the view, and
// made the first scroll a climb and then a dive in through the entrance. On
// load it pushes in from outside, with the entrance's sign and intake in
// view.
export const CAMERA_WIDE_PORTRAIT = { pos: [3.6, 4.6, 24], look: [-2, 0.4, 6] };
export const CAMERA_KEYFRAMES_PORTRAIT = [
  { pos: [2.4, 2.9, 12.5], look: [-1.6, 0.4, -4] }, //   ingestion  (z 0, from just inside the entrance at z 14)
  { pos: [2.8, 2.4, -5.3], look: [0.3, 0.2, -16] }, //   processing (z -16)
  { pos: [3.5, 2.4, -21.6], look: [-1.5, 0.3, -32.4] }, // storage  (z -32, left lane)
  { pos: [3, 2.4, -37.3], look: [0.3, 0.5, -48] }, //    control    (z -48)
  { pos: [2.2, 2.4, -55.5], look: [-0.2, 1, -69] }, //   shipping   (z -64, closer, into the gate)
];

// How far the camera walks into the hall while the first machine's part of
// the page (the hero and the first project) scrolls by: a share of the way to
// the second machine, quickest at the first scroll (routeGoal in
// scene/Scene.jsx). The rest of the way happens as the next project comes
// up, as between the other machines.
// Held at the entrance through all of that part, two and a half screens on
// a phone and nearly two on a desktop, the camera seemed not to answer the
// scroll at all. On a phone 0.3 brings it in close beside the silo. The
// landscape path walks less, 0.2: its silo is already big in the frame, and
// further in it would fill the right of the screen behind the first
// project's dashboard. There it ends at the screen's right edge.
export const CAMERA_LEAD_IN = 0.2;
export const CAMERA_LEAD_IN_PORTRAIT = 0.3;

// Same idea as CAMERA_VIAS, round each machine's right end, the camera's
// side of the belt: wide of the silo, out past the drum's outlet end, and
// out past the control room's right end and across behind it, clear of its
// valance. The vault sits in the left lane, well away. Checked as
// CAMERA_VIAS, at aspects 0.46 to 1.0: the nearest thing in view is 2.9
// units away (the drum's outlet, at 1.0), and 3.9 on the push-in.
export const CAMERA_VIAS_PORTRAIT = {
  0: [[4.2, 2.65, 0.6]],
  1: [[5.3, 2.45, -15.4]],
  3: [
    [6.4, 2.45, -45.4],
    [6.2, 2.4, -50.0],
  ],
};
