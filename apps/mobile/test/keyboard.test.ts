/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isWebKeyboardVisible,
  type KeyboardMeasurement,
} from '../components/keyboard/web-keyboard';
const measurement = (changes: Partial<KeyboardMeasurement> = {}): KeyboardMeasurement => ({
  viewport: { height: 450, width: 390, top: 0, left: 0, scale: 1 },
  layoutHeight: 844,
  baselineHeight: 844,
  editing: true,
  wasVisible: false,
  touch: true,
  ...changes,
});
test('keyboard detection covers overlay keyboards and browsers that resize the layout viewport', () => {
  assert.equal(isWebKeyboardVisible(measurement()), true);
  assert.equal(isWebKeyboardVisible(measurement({ layoutHeight: 450 })), true);
});
test('browser toolbar resizing, desktop resizing and pinch zoom do not hide navigation', () => {
  assert.equal(
    isWebKeyboardVisible(
      measurement({ viewport: { height: 770, width: 390, top: 0, left: 0, scale: 1 } }),
    ),
    false,
  );
  assert.equal(isWebKeyboardVisible(measurement({ touch: false })), false);
  assert.equal(isWebKeyboardVisible(measurement({ editing: false })), false);
  assert.equal(
    isWebKeyboardVisible(
      measurement({ viewport: { height: 450, width: 390, top: 0, left: 0, scale: 2 } }),
    ),
    false,
  );
});
test('keyboard remains visible during blur/closing and clears when the visible height recovers', () => {
  assert.equal(isWebKeyboardVisible(measurement({ editing: false, wasVisible: true })), true);
  assert.equal(
    isWebKeyboardVisible(
      measurement({
        editing: false,
        wasVisible: true,
        viewport: { height: 844, width: 390, top: 0, left: 0, scale: 1 },
      }),
    ),
    false,
  );
});
