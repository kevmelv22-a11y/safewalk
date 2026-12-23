import React, { createContext, useContext } from 'react';

/** True while the bottom tab bar is on screen, so content does not add a second home-indicator inset. */
const TabBarInsetContext = createContext(false);

export function TabBarInsetProvider({ children }: { children: React.ReactNode }) {
  return <TabBarInsetContext.Provider value={true}>{children}</TabBarInsetContext.Provider>;
}

export function useTabBarInset(): boolean {
  return useContext(TabBarInsetContext);
}
