import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';

import { askForReview, noteReadingDay } from '@/lib/review-prompt';

// Long enough for the reader to have read the top of the screen first.
export const REVIEW_PROMPT_DELAY_MS = 6000;

// Counts the days on which a reading was on screen and, when the time comes,
// asks for a rating a few seconds later, if the reader is still looking at
// the reading: never over the subscription page or any other one.
//
// `shownAt` is when the reading on screen was received, or null while there
// is none. A newer one counts again, so a day on which the app was only
// brought back to the front is a day of use too.
export function useReviewPrompt(shownAt: string | null) {
  useFocusEffect(
    useCallback(() => {
      if (!shownAt) {
        return;
      }

      let isCancelled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;

      noteReadingDay()
        .then((isDue) => {
          if (!isDue || isCancelled) {
            return;
          }
          timer = setTimeout(() => {
            const state = AppState.currentState;
            if (state === 'background' || state === 'inactive') {
              return;
            }
            void askForReview().catch(() => {});
          }, REVIEW_PROMPT_DELAY_MS);
        })
        .catch(() => {
          // The rating prompt is never worth an error on screen.
        });

      return () => {
        isCancelled = true;
        if (timer) {
          clearTimeout(timer);
        }
      };
    }, [shownAt]),
  );
}
