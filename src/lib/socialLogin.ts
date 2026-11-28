/** "of met e-mail" alleen tonen als er minstens één sociale knop zichtbaar is. */
export function socialDividerVisible(s: { apple: boolean; google: boolean }): boolean {
  return s.apple || s.google;
}
