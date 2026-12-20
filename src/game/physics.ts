import { AABB } from './types';

export interface RayHit {
  distance: number;
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

/** Smooth horizontal circle-vs-AABB resolution with vertical step & ramp support */
export function resolveEntityCollisions(
  pos: { x: number; y: number; z: number },
  radius: number,
  height: number,
  boxes: AABB[],
  mapHalf: number
): { groundY: number; collided: boolean } {
  let groundY = 0;
  let collided = false;
  const maxStepHeight = 0.55;

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];

    // Check if entity overlaps horizontally first
    const overlapX = pos.x + radius > b.minX && pos.x - radius < b.maxX;
    const overlapZ = pos.z + radius > b.minZ && pos.z - radius < b.maxZ;
    if (!overlapX || !overlapZ) continue;

    // Handle walkable ramps (for watchtowers)
    if (b.isRamp && b.rampAxis && b.rampDir) {
      let t = 0;
      if (b.rampAxis === 'x') {
        t = (pos.x - b.minX) / Math.max(0.001, b.maxX - b.minX);
      } else {
        t = (pos.z - b.minZ) / Math.max(0.001, b.maxZ - b.minZ);
      }
      t = Math.max(0, Math.min(1, t));
      const rampY = b.rampDir === 1 ? b.minY + t * (b.maxY - b.minY) : b.maxY - t * (b.maxY - b.minY);
      if (pos.y >= rampY - 0.85) {
        if (rampY > groundY) groundY = rampY;
      }
      continue;
    }

    // Check if standing on top of the box
    if (pos.y >= b.maxY - maxStepHeight && pos.y <= b.maxY + 0.25) {
      if (b.maxY > groundY) groundY = b.maxY;
      continue;
    }

    // Check vertical overlap (only block if body intersects box height)
    if (pos.y + height <= b.minY || pos.y >= b.maxY) continue;

    // Push out along minimum penetration horizontal axis
    const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      collided = true;
      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      } else {
        // Inside box center — push out nearest face
        const dLeft = pos.x - b.minX;
        const dRight = b.maxX - pos.x;
        const dBack = pos.z - b.minZ;
        const dFront = b.maxZ - pos.z;
        const min = Math.min(dLeft, dRight, dBack, dFront);
        if (min === dLeft) pos.x = b.minX - radius;
        else if (min === dRight) pos.x = b.maxX + radius;
        else if (min === dBack) pos.z = b.minZ - radius;
        else pos.z = b.maxZ + radius;
      }
    }
  }

  // Clamp inside perimeter bounds
  const limit = mapHalf - radius - 1.2;
  if (pos.x < -limit) { pos.x = -limit; collided = true; }
  if (pos.x > limit) { pos.x = limit; collided = true; }
  if (pos.z < -limit) { pos.z = -limit; collided = true; }
  if (pos.z > limit) { pos.z = limit; collided = true; }

  return { groundY, collided };
}

/** Slab method ray-vs-AABB intersection returning hit point & outward normal */
export function raycastAABB(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  maxDist: number,
  box: AABB
): RayHit | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  let nx = 0, ny = 0, nz = 0;

  if (Math.abs(dx) < 1e-8) {
    if (ox < box.minX || ox > box.maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (box.minX - ox) * inv;
    let t2 = (box.maxX - ox) * inv;
    let n1 = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; n1 = 1; }
    if (t1 > tmin) { tmin = t1; nx = n1; ny = 0; nz = 0; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < box.minY || oy > box.maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (box.minY - oy) * inv;
    let t2 = (box.maxY - oy) * inv;
    let n1 = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; n1 = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = n1; nz = 0; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < box.minZ || oz > box.maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (box.minZ - oz) * inv;
    let t2 = (box.maxZ - oz) * inv;
    let n1 = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; n1 = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = 0; nz = n1; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (tmin < 0 || tmin > maxDist) return null;

  return {
    distance: tmin,
    x: ox + dx * tmin,
    y: oy + dy * tmin,
    z: oz + dz * tmin,
    nx, ny, nz,
  };
}

/** Find nearest solid world hit along a ray (ignoring ramps) */
export function raycastWorld(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  maxDist: number,
  boxes: AABB[]
): RayHit | null {
  let closest: RayHit | null = null;
  let best = maxDist;

  // Ground plane y=0
  if (dy < -1e-6) {
    const tGround = -oy / dy;
    if (tGround >= 0 && tGround < best) {
      best = tGround;
      closest = {
        distance: tGround,
        x: ox + dx * tGround,
        y: 0,
        z: oz + dz * tGround,
        nx: 0, ny: 1, nz: 0,
      };
    }
  }

  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.isRamp) continue;
    const hit = raycastAABB(ox, oy, oz, dx, dy, dz, best, b);
    if (hit && hit.distance < best) {
      best = hit.distance;
      closest = hit;
    }
  }

  return closest;
}

/** Line of sight check between two 3D points */
export function hasLineOfSight(
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  boxes: AABB[]
): boolean {
  const vx = bx - ax;
  const vy = by - ay;
  const vz = bz - az;
  const dist = Math.hypot(vx, vy, vz);
  if (dist < 0.05) return true;
  const inv = 1 / dist;
  const dx = vx * inv, dy = vy * inv, dz = vz * inv;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.isRamp) continue;
    const hit = raycastAABB(ax, ay, az, dx, dy, dz, dist - 0.15, b);
    if (hit) return false;
  }
  return true;
}

/** Fast ray-vs-sphere test for headshot detection */
export function raycastSphere(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  cx: number, cy: number, cz: number,
  radius: number,
  maxDist: number
): number | null {
  const lx = ox - cx;
  const ly = oy - cy;
  const lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t >= 0 && t <= maxDist) return t;
  return null;
}
