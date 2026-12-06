import * as THREE from 'three';

export interface WaypointNode {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
  faceDir?: [number, number];
}

export const WAYPOINTS: Record<string, WaypointNode> = {
  outside_left: {
    id: 'outside_left',
    x: -2.0,
    z: 7.1,
    neighbors: ['door_outside'],
  },
  outside_right: {
    id: 'outside_right',
    x: 2.8,
    z: 7.1,
    neighbors: ['door_outside'],
  },
  door_outside: {
    id: 'door_outside',
    x: 0.72,
    z: 6.1,
    neighbors: ['outside_left', 'outside_right', 'door_inside'],
  },
  door_inside: {
    id: 'door_inside',
    x: 0.72,
    z: 4.2,
    neighbors: ['door_outside', 'lobby_center', 'shelf_es'],
  },
  lobby_center: {
    id: 'lobby_center',
    x: 0.5,
    z: 2.3,
    neighbors: ['door_inside', 'lobby_left', 'aisle_mid_south', 'shelf_es'],
  },
  lobby_left: {
    id: 'lobby_left',
    x: -1.9,
    z: 2.3,
    neighbors: ['lobby_center', 'queue_3', 'worker_south'],
  },
  queue_3: {
    id: 'queue_3',
    x: -2.05,
    z: 1.5,
    neighbors: ['lobby_left', 'queue_2', 'shelf_baterai'],
    faceDir: [-1, 0],
  },
  queue_2: {
    id: 'queue_2',
    x: -2.05,
    z: 0.5,
    neighbors: ['queue_3', 'queue_1', 'shelf_baterai', 'shelf_mie'],
    faceDir: [-1, 0],
  },
  queue_1: {
    id: 'queue_1',
    x: -2.05,
    z: -0.5,
    neighbors: ['queue_2', 'queue_0', 'shelf_mie'],
    faceDir: [-1, 0],
  },
  queue_0: {
    id: 'queue_0',
    x: -2.05,
    z: -1.6,
    neighbors: ['queue_1', 'aisle_back_west', 'shelf_mie'],
    faceDir: [-1, 0],
  },
  // Worker area behind counter
  worker_home: {
    id: 'worker_home',
    x: -4.18,
    z: -1.6,
    neighbors: ['worker_north', 'worker_south', 'shelf_rokok'],
    faceDir: [1, 0],
  },
  shelf_rokok: {
    id: 'shelf_rokok',
    x: -4.32,
    z: -1.6,
    neighbors: ['worker_home'],
    faceDir: [-1, 0],
  },
  worker_north: {
    id: 'worker_north',
    x: -4.18,
    z: -3.55,
    neighbors: ['worker_home', 'aisle_back_west'],
  },
  worker_south: {
    id: 'worker_south',
    x: -4.15,
    z: 1.55,
    neighbors: ['worker_home', 'lobby_left', 'shelf_baterai'],
  },
  shelf_baterai: {
    id: 'shelf_baterai',
    x: -2.45,
    z: 0.65,
    neighbors: ['queue_3', 'queue_2', 'worker_south'],
    faceDir: [-1, 0],
  },
  aisle_back_west: {
    id: 'aisle_back_west',
    x: -2.2,
    z: -3.55,
    neighbors: ['worker_north', 'queue_0', 'shelf_minuman', 'aisle_back_mid'],
  },
  shelf_minuman: {
    id: 'shelf_minuman',
    x: -2.2,
    z: -3.68,
    neighbors: ['aisle_back_west', 'aisle_back_mid'],
    faceDir: [0, -1],
  },
  aisle_back_mid: {
    id: 'aisle_back_mid',
    x: 0.2,
    z: -3.35,
    neighbors: ['aisle_back_west', 'shelf_minuman', 'shelf_kopi', 'aisle_mid_north'],
  },
  shelf_kopi: {
    id: 'shelf_kopi',
    x: 1.95,
    z: -3.5,
    neighbors: ['aisle_back_mid', 'shelf_roti', 'aisle_right_north'],
    faceDir: [0, -1],
  },
  shelf_roti: {
    id: 'shelf_roti',
    x: 3.55,
    z: -3.5,
    neighbors: ['shelf_kopi', 'aisle_right_north'],
    faceDir: [0, -1],
  },
  aisle_mid_north: {
    id: 'aisle_mid_north',
    x: 0.2,
    z: -2.3,
    neighbors: ['aisle_back_mid', 'aisle_right_north'],
  },
  aisle_mid_south: {
    id: 'aisle_mid_south',
    x: 0.2,
    z: 0.2,
    neighbors: ['lobby_center', 'shelf_mie', 'shelf_snack'],
  },
  shelf_mie: {
    id: 'shelf_mie',
    x: 0.2,
    z: -0.25,
    neighbors: ['aisle_mid_south', 'queue_1', 'queue_0', 'queue_2'],
    faceDir: [0, -1],
  },
  aisle_right_north: {
    id: 'aisle_right_north',
    x: 1.95,
    z: -2.1,
    neighbors: ['shelf_kopi', 'shelf_roti', 'aisle_mid_north', 'shelf_snack'],
  },
  shelf_snack: {
    id: 'shelf_snack',
    x: 1.9,
    z: -0.4,
    neighbors: ['aisle_right_north', 'aisle_mid_south', 'lobby_center'],
    faceDir: [1, 0],
  },
  shelf_es: {
    id: 'shelf_es',
    x: 2.35,
    z: 2.6,
    neighbors: ['lobby_center', 'door_inside'],
    faceDir: [1, 0],
  },
};

export const QUEUE_SLOTS = ['queue_0', 'queue_1', 'queue_2', 'queue_3'] as const;

export const BROWSE_WAYPOINTS = [
  'shelf_minuman',
  'shelf_kopi',
  'shelf_roti',
  'shelf_mie',
  'shelf_snack',
  'shelf_es',
  'shelf_baterai',
] as const;

export function findNearestWaypointId(x: number, z: number): string {
  let bestId = 'lobby_center';
  let bestDist = Infinity;
  for (const node of Object.values(WAYPOINTS)) {
    const dx = node.x - x;
    const dz = node.z - z;
    const dist = dx * dx + dz * dz;
    if (dist < bestDist) {
      bestDist = dist;
      bestId = node.id;
    }
  }
  return bestId;
}

export function findWaypointPath(startId: string, goalId: string): WaypointNode[] {
  if (startId === goalId) {
    return WAYPOINTS[goalId] ? [WAYPOINTS[goalId]] : [];
  }

  const queue: string[][] = [[startId]];
  const visited = new Set<string>([startId]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const currentId = path[path.length - 1];
    const currentNode = WAYPOINTS[currentId];
    if (!currentNode) continue;

    for (const nextId of currentNode.neighbors) {
      if (visited.has(nextId)) continue;
      const nextPath = [...path, nextId];
      if (nextId === goalId) {
        return nextPath.slice(1).map((id) => WAYPOINTS[id]).filter(Boolean);
      }
      visited.add(nextId);
      queue.push(nextPath);
    }
  }

  return WAYPOINTS[goalId] ? [WAYPOINTS[goalId]] : [];
}

export function setVectorFromWaypoint(target: THREE.Vector3, wp: WaypointNode): void {
  target.set(wp.x, 0, wp.z);
}
