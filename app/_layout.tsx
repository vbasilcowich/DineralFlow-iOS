import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { FloatingAppDock } from '@/components/floating-app-dock';
import { WelcomeOverlay } from '@/components/welcome-overlay';
import { shellPalette } from '@/constants/shell';
import { MonetizationProvider } from '@/hooks/use-monetization';
import { LanguageProvider } from '@/lib/language';
import { purgeLegacyStorage } from '@/lib/legacy-storage';
import { WelcomeProvider } from '@/lib/welcome';

// A screen opened from a link keeps the reading underneath, so "back" works.
export const unstable_settings = {
  anchor: 'index',
};

// The app has a single, light appearance.
const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: shellPalette.bg,
  },
};

export default function RootLayout() {
  useEffect(() => {
    void purgeLegacyStorage();
  }, []);

  return (
    <ThemeProvider value={navigationTheme}>
      <LanguageProvider>
        <MonetizationProvider>
          <WelcomeProvider>
            <View style={styles.appShell}>
              <View style={styles.navigator}>
                <Stack screenOptions={{ headerShown: false, contentStyle: styles.screen }} />
              </View>
              <FloatingAppDock />
              <WelcomeOverlay />
            </View>
          </WelcomeProvider>
          <StatusBar style="dark" />
        </MonetizationProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  appShell: {
    flex: 1,
    backgroundColor: shellPalette.bg,
  },
  navigator: {
    flex: 1,
  },
  screen: {
    backgroundColor: shellPalette.bg,
  },
});
