import {
  devices,
  tiers,
  type Device,
  type Scenario,
  type Polygon,
  type Point,
} from "./types";
export const names = [
  "Governance Controls Baseline",
  "17-State Benefits Portal Cascade",
  "Local-to-Cloud Sovereignty Leak",
  "The “Move Fast” Shadow Deployment",
  "Orbital Edge Autonomy Under Blackout",
];
export function contains(points: Point[], x: number, y: number) {
  let inside = false,
    prev = points.at(-1)!;
  for (const p of points) {
    const [a, b] = p,
      [c, d] = prev;
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a)
      inside = !inside;
    prev = p;
  }
  return inside;
}
export function zone(s: Scenario, n: { x: number; y: number }) {
  return s.zones.find((z) => contains(z.points, n.x, n.y))!;
}
export function device(
  s: Scenario,
  kind: Device["kind"],
  x: number,
  y: number,
  name: string,
): Device {
  return {
    name,
    kind,
    x,
    y,
    slots: Array(9).fill(true),
    authorization: {
      jurisdiction: zone(s, { x, y }).name,
      active: true,
      expires: 525600,
    },
    hardware: true,
    power: true,
    thermal: true,
    consent: true,
    lineage: true,
    modelSigned: true,
    weights: "v1",
    packageHash: "v1",
    authenticated: true,
    roleAuthorized: true,
    rate: 1,
    limit: 100,
    override: false,
    ttl: 60,
    config: "v1",
    vendor: true,
    drift: false,
    delegation: 45,
  };
}
export function preset(id = 0): Scenario {
  const labels = [
    "Local facility",
    "Municipal zone",
    "Enterprise DC",
    "Federal zone",
    "Orbital space",
  ];
  const shapes: Point[][] = [
    [
      [4, 30],
      [20, 30],
      [23, 36],
      [23, 65],
      [17, 72],
      [4, 72],
    ],
    [
      [1, 10],
      [49, 10],
      [49, 34],
      [54, 40],
      [54, 60],
      [49, 67],
      [49, 90],
      [1, 90],
    ],
    [
      [56, 10],
      [98, 10],
      [98, 90],
      [56, 90],
      [56, 68],
      [61, 60],
      [61, 40],
      [56, 34],
    ],
    [
      [0, 2],
      [99, 2],
      [99, 98],
      [0, 98],
    ],
    [
      [-1, -1],
      [101, -1],
      [101, 101],
      [-1, 101],
    ],
  ];
  if (id === 4)
    shapes.splice(
      0,
      4,
      [],
      [],
      [],
      [
        [0, 0],
        [50, 0],
        [50, 100],
        [0, 100],
      ],
    );
  const zones: Polygon[] = shapes.map((points, i) => ({
    points,
    tier: tiers[i]!,
    name: labels[i]!,
    imports: id === 2 ? [] : [...labels],
  }));
  const s: Scenario = { nodes: [], links: [], zones, id };
  function add(k: number, x: number, y: number, name: string) {
    const n = device(s, devices[k]!, x, y, name);
    s.nodes.push(n);
    return n;
  }
  function wire(
    src: number,
    dst: number,
    kind: Scenario["links"][number]["kind"] = "attested_fiber",
  ) {
    s.links.push({ src, dst, kind });
  }
  if (id === 0) {
    add(0, 13, 49, "Edge WS-01");
    add(1, 33, 49, "Switch-01");
    add(2, 46, 25, "Civic Server");
    add(3, 46, 73, "Data Vault");
    add(4, 68, 25, "GPU Cluster");
    add(5, 68, 73, "AI Gateway");
    add(8, 87, 49, "Registry");
    wire(0, 1);
    wire(1, 2);
    wire(1, 3);
    wire(2, 4);
    wire(3, 5);
    wire(4, 6);
    wire(5, 6);
  } else if (id === 1) {
    for (let i = 0; i < 17; i++) {
      const x = 9 + (i % 5) * 14,
        y = 17 + Math.floor(i / 5) * 21;
      const n = add(2, x, y, "State " + (i + 1));
      s.zones.unshift({
        tier: "national_sovereign",
        name: n.name,
        points: [
          [x - 6, y - 9],
          [x + 6, y - 9],
          [x + 6, y + 9],
          [x - 6, y + 9],
        ],
        imports: [],
      });
      n.authorization.jurisdiction = n.name;
      if (i % 5 === 0) n.rate = 500;
      wire(i, 17);
    }
    add(8, 86, 49, "Federal Portal");
    zone(s, s.nodes[17]!).imports.push(...s.nodes.map((n) => n.name));
  } else if (id === 2) {
    add(0, 13, 49, "Clinic").slots[2] = false;
    add(4, 80, 49, "Cloud GPU").slots[2] = false;
    wire(0, 1);
  } else if (id === 3) {
    add(4, 29, 49, "Fine-tune");
    add(5, 74, 49, "Production");
    wire(0, 1, "shadow_bypass");
  } else {
    add(7, 75, 35, "LEO Relay").ttl = 240;
    add(6, 24, 61, "Ground Station");
    wire(0, 1, "orbital_rf");
  }
  return s;
}
