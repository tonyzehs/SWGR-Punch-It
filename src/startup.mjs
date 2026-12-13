import { TARGETS } from './game.mjs';
import { sha256 } from './decoder.mjs';

// Offsets are relative to exports in the inspected cooked widgets, not executable
// addresses. Serialized offsets differ from the bytecode VM's branch addresses.
function expectBytes(bytes, at, hex) {
  const expected = Buffer.from(hex, 'hex');
  if (!bytes.subarray(at, at + expected.length).equals(expected))
    throw new Error('Unexpected startup instruction at ' + at);
}

export function patchWidget(key, input, keepTitle = false) {
  const target = TARGETS[key];
  if (!target || sha256(input) !== target.hash) throw new Error('Unsupported original widget: ' + key);
  const data = Buffer.from(input);
  if (key === 'intro') {
    const graph = 22690;
    // EX_JumpIfNot at VM 2283 normally chooses Fuse movie setup (2388)
    // or the native save-readiness path (2297). Use the latter on both edges.
    // Keep the load-complete check, OnLoadEndedEvent and preload gate intact.
    expectBytes(data, graph + 0x178d, '075409000000010000002a0000000000000004000000');
    expectBytes(data, graph + 0x17a3, '5f00010000001b0000000300000004000000');
    expectBytes(data, graph + 0x17ff, '07850a0000');
    expectBytes(data, graph + 0x1815, '069b000000');
    // Alternate path for diagnosing a stalled preload. OnBrandIntroNearlyFinished
    // (1917) clears the timer, runs the reveal and restores the normal UI flow.
    if (keepTitle) expectBytes(data, graph + 0x159b, '68b1ffffff17000100000023000000000000000400000016');
    data.writeUInt32LE(keepTitle ? 1917 : 2297, graph + 0x178e);
  } else if (key === 'tools') {
    // The tools card calls Delay(AutoAdvanceTime), then ContinueToNextState.
    // Leave it asynchronous to avoid changing states inside OnInitialized.
    const defaults = 6616;
    expectBytes(data, defaults + 12, '010000404001');
    data.writeFloatLE(0.05, defaults + 13);
  } else if (key === 'warning') {
    // Explicit opt-in only. Reuse the existing exit animation and its completion
    // handler, including HasNextState. No synthetic click or acceptance event.
    const graph = 11256;
    expectBytes(data, graph + 0x41d, '06980000000616010000040b53');
    expectBytes(data, graph + 0x34f, '0f010000000c00000002000000');
    data.writeUInt32LE(278, graph + 0x41e);
  }
  return data;
}
