import fs from 'fs';
import path from 'path';

const pin = fs.readFileSync(path.join(__dirname, '../app/(tabs)/settings/pin.tsx'), 'utf8');
const form = fs.readFileSync(path.join(__dirname, '../src/components/SetFirstPinForm.tsx'), 'utf8');
const card = fs.readFileSync(path.join(__dirname, '../src/components/LocalSafetyCodeCard.tsx'), 'utf8');
const pad = fs.readFileSync(path.join(__dirname, '../src/components/PinPad.tsx'), 'utf8');

describe('safety code entry points', () => {
  it('lets someone set a first code when none is stored', () => {
    expect(pin).toContain('setPin({ pin: next, confirmPin: confirm })');
    expect(pin).toContain('SetFirstPinForm');
    expect(form).toContain('flow.pin.setTitle');
    expect(form).toContain('flow.pin.setBody');
  });

  it('shows a forgot-code link on the pad and on the local device code', () => {
    expect(pad).toContain('onForgot');
    expect(pad).toContain('flow.pinReset.link');
    expect(card).toContain('flow.pinReset.link');
    expect(card).toContain('recoverWithDeviceAuth');
  });
});
