import { useRouter } from 'expo-router';

import { ActionButton } from '@/components/shell';
import { useCopy } from '@/lib/copy';

// Goes back, or to the reading when the screen was opened directly.
export function BackButton() {
  const router = useRouter();
  const copy = useCopy();

  return (
    <ActionButton
      label={copy.common.back}
      icon="chevron.left"
      onPress={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/');
        }
      }}
      testID="back-button"
    />
  );
}
