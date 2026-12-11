import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';

// A link to a page that does not exist opens the reading.
export default function NotFoundScreen() {
  const router = useRouter();

  useFocusEffect(
    useCallback(() => {
      router.dismissTo('/');
    }, [router]),
  );

  return null;
}
