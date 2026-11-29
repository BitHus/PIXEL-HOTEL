// 3D: a game facing as a yaw around the up axis (models are built facing +z = 'down').
import type { Facing } from '@pixel-hotel/shared';

export const YAW: Record<Facing, number> = { down: 0, right: Math.PI / 2, up: Math.PI, left: -Math.PI / 2 };
