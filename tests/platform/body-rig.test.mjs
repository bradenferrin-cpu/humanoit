import test from 'node:test'
import assert from 'node:assert/strict'
import {createRig} from '../../src/body/rig.js'

// Original numerical fixture: three points and two active joints in the
// evaluator's 127-slot archive layout. No character packages or mesh data.
function packed(key, count, rows = []) {
  const ranges = [], offsets = new Uint32Array(count + 1)
  const scales = new Float32Array(count).fill(1), values = []
  const byRow = new Map(rows.map(([row, index, value]) => [row, [index, value]]))
  for (let row = 0; row < count; row++) {
    offsets[row] = ranges.length
    const entry = byRow.get(row)
    if (entry) {
      const [index, value] = entry
      ranges.push(index, index + 1)
      values.push(value)
    }
  }
  offsets[count] = ranges.length
  return {
    [key + 'Ranges']: new Uint32Array(ranges),
    [key + 'Offsets']: offsets,
    [key + 'Scales']: scales,
    [key + 'Data']: new Int16Array(values)
  }
}

function fixture() {
  const base = new Float32Array([0, 0, 0, 20, 0, 0, 10, 5, 0])
  const parents = new Int16Array(127).fill(-1)
  parents[1] = 0
  const offset = new Float32Array(127 * 3)
  offset[3] = 10
  const preRot = new Float32Array(127 * 4), inverse = new Float32Array(127 * 8)
  for (let j = 0; j < 127; j++) {
    preRot[j * 4 + 3] = 1
    inverse[j * 8 + 6] = 1
    inverse[j * 8 + 7] = 1
  }
  inverse[8] = -10
  const weights = new Float32Array(3 * 8), jointIds = new Uint8Array(3 * 8)
  weights.set([1], 0)
  weights.set([1], 8)
  jointIds[8] = 1
  weights.set([.75, .25], 16)
  jointIds[16] = 1
  // Parameter 0 translates joint zero along X; 1 rotates its child about Z.
  return {
    base, parents, offset, preRot, inverse, weights, jointIds,
    jointNames: Array.from({length: 127}, (_, i) => 'synthetic-' + i),
    paramRow: new Uint32Array([0, 12]),
    paramCol: new Uint32Array([0, 1]),
    paramData: new Float32Array([1, 1]),
    nnRow: new Uint32Array(0), nnCol: new Uint32Array(0), nnData: new Float32Array(0),
    ...packed('shapes', 46, [[0, 0, 2], [45, 1, 3]]),
    ...packed('pose', 3000)
  }
}

function near(actual, expected, tolerance = 1e-5) {
  assert.equal(actual.length, expected.length)
  for (let i = 0; i < expected.length; i++) {
    assert.ok(Number.isFinite(actual[i]))
    assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance,
      'component ' + i + ': ' + actual[i] + ' != ' + expected[i])
  }
}

test('synthetic neutral bind reproduces input points and joint locations', () => {
  const data = fixture(), rig = createRig(data)
  const out = new Float32Array(data.base.length)
  rig.state(new Float64Array(2), rig.rest)
  rig.skin(rig.rest, data.base, out)
  near(out, data.base)
  near(rig.rest.joints.subarray(0, 6), [0, 0, 0, 10, 0, 0])
})

test('synthetic articulated skinning respects parent movement, bind pivot and blended weights', () => {
  const data = fixture(), rig = createRig(data)
  const out = new Float32Array(data.base.length)
  rig.state(new Float64Array([4, Math.PI / 2]), rig.posed)
  rig.skin(rig.posed, data.base, out)
  near(rig.posed.joints.subarray(0, 6), [4, 0, 0, 14, 0, 0])
  near(out, [4, 0, 0, 14, 10, 0, 10.25, 1.25, 0])
  near(data.base, [0, 0, 0, 20, 0, 0, 10, 5, 0])
  // A neutral re-evaluation must not retain any prior pose.
  rig.state(new Float64Array(2), rig.posed)
  rig.skin(rig.posed, data.base, out)
  near(out, data.base)
})

test('synthetic expression is transient and identity changes invalidate the cached blend', () => {
  const data = fixture(), rig = createRig(data)
  const identity = new Float32Array(45), expression = new Float32Array([1])
  const out = new Float32Array(data.base.length)
  identity[0] = 2
  rig.blend(identity, expression, out)
  near(out.subarray(0, 3), [4, 3, 0])
  rig.blend(identity, null, out)
  near(out.subarray(0, 3), [4, 0, 0])
  identity[0] = -1
  rig.blend(identity, expression, out)
  near(out.subarray(0, 3), [-2, 3, 0])
  identity[0] = 0
  rig.blend(identity, null, out)
  near(out, data.base)
  near(data.base, [0, 0, 0, 20, 0, 0, 10, 5, 0])
})

test('synthetic skinning retains all eight supported influences', () => {
  const data = fixture()
  // Vertex zero receives eight equal weights; only the eighth joint moves.
  // A four-weight truncation would produce zero X displacement.
  data.weights.set(new Float32Array(8).fill(1 / 8), 0)
  data.jointIds.set([0, 1, 2, 3, 4, 5, 6, 7], 0)
  data.paramRow = new Uint32Array([7 * 7])
  data.paramCol = new Uint32Array([0])
  data.paramData = new Float32Array([1])
  const rig = createRig(data), out = new Float32Array(data.base.length)
  rig.state(new Float64Array([16]), rig.posed)
  rig.skin(rig.posed, data.base, out)
  near(out, [2, 0, 0, 20, 0, 0, 10, 5, 0])
})
