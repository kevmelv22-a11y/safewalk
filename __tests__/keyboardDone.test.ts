import { Keyboard, Platform } from 'react-native';
import { KEYBOARD_DONE_LABEL, KEYBOARD_DONE_NATIVE_ID, keyboardDoneAccessoryProps } from '../src/components/KeyboardDoneBar';
import { normalizeCode } from '../src/lib/safety';

describe('iOS toetsenbord: Gereed-balk', () => {
  it('heeft een Nederlandse knop (geen i18n op deze branch)', () => {
    expect(KEYBOARD_DONE_LABEL).toBe('Gereed');
    expect(KEYBOARD_DONE_NATIVE_ID).toBe('safewalk.keyboardDone');
  });

  it('koppelt TextInputs alleen op iOS aan de balk', () => {
    expect(keyboardDoneAccessoryProps('ios')).toEqual({ inputAccessoryViewID: KEYBOARD_DONE_NATIVE_ID });
    expect(keyboardDoneAccessoryProps('android')).toEqual({});
    expect(keyboardDoneAccessoryProps('web')).toEqual({});
  });
});

describe('e-mailcode: toetsenbord weg na 6 cijfers', () => {
  it('herkent een complete code (inclusief spaties/streepjes)', () => {
    expect(normalizeCode('123456')).toBe('123456');
    expect(normalizeCode('123-456')).toBe('123456');
    expect(Boolean(normalizeCode('12345'))).toBe(false);
    expect(Boolean(normalizeCode('abcdef'))).toBe(false);
  });

  it('sluit het toetsenbord als de code compleet is, anders niet', () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    const onChange = (v: string) => {
      if (normalizeCode(v)) Keyboard.dismiss();
    };
    onChange('12345');
    expect(dismiss).not.toHaveBeenCalled();
    onChange('123456');
    expect(dismiss).toHaveBeenCalledTimes(1);
    dismiss.mockRestore();
  });
});

describe('platformhulp', () => {
  it('laat de echte Platform.OS met rust (default-argument is de runtime)', () => {
    const expected = Platform.OS === 'ios'
      ? { inputAccessoryViewID: KEYBOARD_DONE_NATIVE_ID }
      : {};
    expect(keyboardDoneAccessoryProps()).toEqual(expected);
  });
});
