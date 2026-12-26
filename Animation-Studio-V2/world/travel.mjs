import * as T from 'three';
import { smooth } from './land.mjs';
import { travelPresets } from './connection-plan.mjs';

// Evaluate against the same route clock as actor placement and moving scenery.
export function travelView(
  plan,
  progress,
  aspect = 9 / 16,
  camera = new T.PerspectiveCamera(),
  style,
  follow = false,
) {
  if (
    !Number.isFinite(progress) ||
    !Number.isFinite(aspect) ||
    aspect <= 0 ||
    (style && !travelPresets.includes(style))
  )
    throw RangeError('Invalid travel view');
  const p = plan.pose(progress),
    { link, s, x, y, u, near } = p;
  const id = style ?? link.travel;
  const wave = Math.sin(Math.PI * u) ** 2;
  const local = s - near.s;
  const heightAt = (q) => {
    if (q.link.lift) return y;
    if (q.link.stairs) return q.link.a.y + q.u * q.link.rise;
    return q.y;
  };
  const room = near.indoor ? smooth(near.pad + 5, near.pad, Math.abs(local)) : 0;
  const riding = typeof follow === 'number' && follow > 0;
  const behind = riding ? Math.max(7.8, follow + 5.2) : follow ? 4.35 : 0;
  const track = plan.profile(s - behind);
  const advance = follow ? 1.1 : 5;
  const ahead = plan.profile(s + advance);
  const base = riding ? 3.32 : follow ? 1.69 : 1.61;
  const eye = new T.Vector3(track.x, y + base, -s + behind);
  const aim = new T.Vector3(ahead.x, y + 1.43, -s - advance);
  const amplitude = follow ? 0.42 : 1;
  let fov = riding ? 53 : follow ? 48 : 59;
  const movement = wave * amplitude;
  switch (id) {
    case 'followThroughDoor':
      eye.x += movement * 0.31;
      eye.y += movement * 0.34;
      fov += movement * 5;
      break;
    case 'continuousTracking':
      eye.x -= 0.41 * movement;
      eye.y += 0.13 * movement;
      break;
    case 'vehicleTravel':
      eye.x += 0.65 * movement;
      eye.y -= 0.46 * movement;
      aim.x += 0.41 * movement;
      fov += movement * 7;
      break;
    case 'droneTransition':
      eye.y += 6.9 * movement;
      eye.x -= 2.91 * movement;
      aim.z -= 5.2 * movement;
      fov += 3 * movement;
      break;
    case 'bridgeCrossing':
      eye.y += 1.82 * movement;
      eye.x += 0.81 * movement;
      aim.z -= 2.1 * movement;
      break;
    case 'diveUnderwater':
      eye.y += 0.39 * movement;
      aim.y -= 1.6 * movement;
      fov += 6 * movement;
      break;
    case 'overMountainReveal':
      eye.y += 4.61 * movement;
      eye.x += 1.28 * movement;
      aim.z -= 4 * movement;
      break;
    case 'aroundCornerReveal':
      eye.x += 0.68 * movement;
      aim.x -= 1.46 * movement;
      fov += 4 * movement;
      break;
    case 'hiddenTransition':
      eye.x += 0.36 * movement;
      fov -= 4 * movement;
      break;
  }
  const nominal = heightAt(p);
  eye.y += nominal - y + (heightAt(track) - nominal) * (follow ? 0.88 : 0);
  aim.y += heightAt(ahead) - y;
  if (riding) {
    eye.x += movement * 1.49;
    aim.y -= 0.16;
  }

  // Lead the subject through each doorway, looking across the open arcade
  // as a lateral venue comes into view. The envelope dies out at both ends.
  if (near.placed && (!near.indoor || !near.terminal)) {
    const reveal =
      smooth(-near.pad, -near.pad * 0.34, local) * smooth(near.pad * 0.62, near.pad * 0.03, local);
    aim.x -= reveal * (follow ? 0.76 : near.indoor ? 4.2 : 6.61);
    eye.x += reveal * (follow ? 0.21 : 0.56);
    aim.y += reveal * (follow ? 0.08 : 0.58);
    fov += reveal * 6;
  }
  eye.y -= p.sub * 5.32;
  aim.y -= p.sub * 5.32;
  if (room) fov += room * 4;
  if (!follow && near.indoor && near.terminal && near.i > 0) aim.z += smooth(-5, 0, local) * 1.62;
  camera.position.copy(eye);
  camera.aspect = aspect;
  camera.near = 0.045;
  camera.far = 300;
  camera.fov = fov + (aspect < 0.8 ? 4 : 0);
  camera.focus = eye.distanceTo(aim);
  camera.userData.aperture = 0.19;
  camera.lookAt(aim);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}
