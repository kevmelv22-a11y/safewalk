/** Primary tabs. Order is the on-screen order in LTR; RTL mirrors the row. */
export const TAB_ROUTES = [
  { name: 'dashboard', href: '/dashboard', labelKey: 'tabs.home', testID: 'tab-home', icon: 'home' },
  { name: 'nieuwe-reis', href: '/nieuwe-reis', labelKey: 'tabs.newTrip', hintKey: 'tabs.newTripHint', testID: 'tab-new-trip', icon: 'trip' },
  { name: 'contacts', href: '/contacts', labelKey: 'tabs.contacts', testID: 'tab-contacts', icon: 'people' },
  { name: 'noodinfo', href: '/noodinfo', labelKey: 'tabs.ice', hintKey: 'tabs.iceHint', testID: 'tab-ice', icon: 'ice' },
  { name: 'settings', href: '/settings', labelKey: 'tabs.settings', testID: 'tab-settings', icon: 'settings' },
] as const;

export type TabRouteName = (typeof TAB_ROUTES)[number]['name'];
export type TabIconName = (typeof TAB_ROUTES)[number]['icon'];

export function tabRouteByName(name: string) {
  return TAB_ROUTES.find((route) => route.name === name);
}
