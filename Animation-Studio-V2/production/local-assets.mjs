import { Matrix4, Vector3 } from 'three';
import { createObject, imageSlot } from './object-kit.mjs';
import { solidMesh } from './spatial.mjs';

export function buildLocalProp(lib, recipe) {
  const asset = createObject(lib, recipe, true);
  try {
    const size = asset.bounds.getSize(new Vector3());
    if (!size.toArray().every((v) => Number.isFinite(v) && v > 0))
      throw RangeError('Invalid geometry ' + recipe.id);
    const matrix = new Matrix4();
    asset.panels = [];
    asset.root.traverse((node) => {
      if (!node.matrix.elements.every(Number.isFinite)) throw RangeError('Invalid position ' + node.name);
      if (!node.isInstancedMesh || !solidMesh(node)) return;
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, matrix);
        if (asset.joints.length || recipe.phases) {
          if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
          asset.panels.push({ node, index: i, box: node.geometry.boundingBox });
        }
        if (!matrix.elements.every(Number.isFinite) || !(matrix.determinant() > 0))
          throw RangeError('Invalid dimensions ' + recipe.id);
      }
    });
    for (const key of recipe.anchors ?? [])
      if (!asset.anchors.has(key)) throw RangeError('Missing anchor ' + recipe.id + '.' + key);
    return imageSlot(asset);
  } catch (error) {
    asset.dispose();
    throw error;
  }
}
