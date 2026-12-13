// Where each scene sits along the route (world units: the server room is drawn at 10x real size).
import { Vector3 } from 'three';

export const SCENE_CENTERS = {
  serverRoom: new Vector3(0, 0, 0),
  globe: new Vector3(0, -320, -520), // the Earth's centre (radius 300): the sea off Marseille is at its top
  firewall: new Vector3(0, 0, -130),
  network: new Vector3(-40, -4, -200),
  desk: new Vector3(0, 0, -270),
};
