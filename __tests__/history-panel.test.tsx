import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import { HistoryPanel } from '@/components/history-panel';
import { LanguageProvider, type AppLanguage } from '@/lib/language';
import type { HistoryWindow } from '@/lib/reading-api';

import {
  API_BASE_URL,
  HISTORY_30D_ES,
  HISTORY_7D_ES,
  jsonResponse,
  mockApi,
  requestedUrls,
} from './support/harness';

const MINUS = '−';
const FREE: HistoryWindow[] = ['7d'];
const PREMIUM: HistoryWindow[] = ['7d', '30d', '90d'];

function panel(allowedWindows: HistoryWindow[], onOpenPaywall = jest.fn(), latestEdition = '2026-12-11') {
  return <HistoryPanel latestEdition={latestEdition} allowedWindows={allowedWindows} onOpenPaywall={onOpenPaywall} />;
}

function renderPanel(
  allowedWindows: HistoryWindow[],
  { language = 'es' as AppLanguage, onOpenPaywall = jest.fn() } = {},
) {
  const view = render(
    <LanguageProvider initialLanguage={language}>{panel(allowedWindows, onOpenPaywall)}</LanguageProvider>,
  );
  return {
    onOpenPaywall,
    rerenderWith: (nextWindows: HistoryWindow[], latestEdition?: string) =>
      view.rerender(
        <LanguageProvider initialLanguage={language}>
          {panel(nextWindows, onOpenPaywall, latestEdition)}
        </LanguageProvider>,
      ),
  };
}

describe('history panel', () => {
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_BASE_URL = API_BASE_URL;
    jest.clearAllMocks();
  });

  it('lists the editions of the last week, newest first, as the server sent them', async () => {
    const api = mockApi();
    renderPanel(FREE);

    await screen.findByTestId('history-edition-2026-12-11');

    expect(within(screen.getByTestId('history-editions')).getByText('5')).toBeOnTheScreen();
    expect(within(screen.getByTestId('history-changes')).getByText('1')).toBeOnTheScreen();

    const rows = screen.getAllByTestId(/^history-edition-/);
    expect(rows.map((row) => row.props.testID)).toEqual(
      [...HISTORY_7D_ES.points].reverse().map((point) => `history-edition-${point.edition_date}`),
    );

    const latest = screen.getByTestId('history-edition-2026-12-11');
    expect(within(latest).getByText('11 dic')).toBeOnTheScreen();
    expect(within(latest).getByText('Lectura mixta')).toBeOnTheScreen();
    expect(within(latest).getByText('Sin dirección clara')).toBeOnTheScreen();
    expect(within(latest).getByText('+9')).toBeOnTheScreen();
    expect(within(latest).queryByText('Reconstruida')).toBeNull();

    // The edition where the regime changed, rebuilt afterwards.
    const turn = screen.getByTestId('history-edition-2026-12-08');
    expect(within(turn).getByText('La lectura pasa a ser mixta')).toBeOnTheScreen();
    expect(within(turn).getByText(`${MINUS}1`)).toBeOnTheScreen();
    expect(within(turn).getByText('Cambio de régimen')).toBeOnTheScreen();
    expect(within(turn).getByText('Reconstruida')).toBeOnTheScreen();

    expect(within(screen.getByTestId('history-edition-2026-12-04')).getByText(`${MINUS}20`)).toBeOnTheScreen();
    expect(screen.getByText('Lectura mixta · 3')).toBeOnTheScreen();
    expect(screen.getByText('Aversión al riesgo · 2')).toBeOnTheScreen();
    expect(screen.getByText(/^3 de estas ediciones se reconstruyeron después/)).toBeOnTheScreen();

    // Five editions fit without a "show all" button.
    expect(screen.queryByTestId('history-toggle')).toBeNull();
    expect(requestedUrls(api)).toEqual([`${API_BASE_URL}/api/dashboard/history?window=7d&lang=es`]);
  });

  it('sends a free reader to Premium instead of loading a longer window', async () => {
    const api = mockApi();
    const { onOpenPaywall } = renderPanel(FREE);
    await screen.findByTestId('history-edition-2026-12-11');

    expect(screen.getByTestId('history-window-30d')).toHaveProp('accessibilityLabel', '30 días, Premium');
    expect(screen.getByTestId('history-window-30d')).toHaveProp('accessibilityHint', 'Abre Premium');
    expect(screen.getByTestId('history-window-7d')).toHaveProp('accessibilityLabel', '7 días');

    fireEvent.press(screen.getByTestId('history-window-30d'));
    fireEvent.press(screen.getByTestId('history-window-90d'));

    expect(onOpenPaywall).toHaveBeenCalledTimes(2);
    expect(onOpenPaywall).toHaveBeenCalledWith('full_archive');
    expect(api).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('history-window-7d')).toBeSelected();
    expect(screen.getByTestId('history-edition-2026-12-11')).toBeOnTheScreen();
  });

  it('opens the longer windows to a subscriber', async () => {
    const api = mockApi();
    const { onOpenPaywall } = renderPanel(PREMIUM);
    await screen.findByTestId('history-edition-2026-12-11');

    expect(screen.getByTestId('history-window-30d')).toHaveProp('accessibilityLabel', '30 días');
    fireEvent.press(screen.getByTestId('history-window-30d'));

    await waitFor(() =>
      expect(within(screen.getByTestId('history-editions')).getByText('22')).toBeOnTheScreen(),
    );
    expect(onOpenPaywall).not.toHaveBeenCalled();
    expect(screen.getByTestId('history-window-30d')).toBeSelected();
    expect(within(screen.getByTestId('history-changes')).getByText('3')).toBeOnTheScreen();
    expect(requestedUrls(api)).toContain(`${API_BASE_URL}/api/dashboard/history?window=30d&lang=es`);

    fireEvent.press(screen.getByTestId('history-window-90d'));
    await waitFor(() => {
      expect(requestedUrls(api)).toContain(`${API_BASE_URL}/api/dashboard/history?window=90d&lang=es`);
    });
  });

  it('shows five editions of a long window until asked for all of them', async () => {
    mockApi();
    renderPanel(PREMIUM);
    await screen.findByTestId('history-edition-2026-12-11');
    fireEvent.press(screen.getByTestId('history-window-30d'));
    await screen.findByTestId('history-toggle');

    const newestFirst = [...HISTORY_30D_ES.points].reverse();
    expect(screen.getAllByTestId(/^history-edition-/)).toHaveLength(5);
    expect(screen.getByTestId(`history-edition-${newestFirst[4].edition_date}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`history-edition-${newestFirst[5].edition_date}`)).toBeNull();
    expect(within(screen.getByTestId('history-toggle')).getByText('Ver las 22')).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('history-toggle'));
    expect(screen.getAllByTestId(/^history-edition-/)).toHaveLength(22);
    expect(within(screen.getByTestId('history-toggle')).getByText('Ver menos')).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('history-toggle'));
    expect(screen.getAllByTestId(/^history-edition-/)).toHaveLength(5);
  });

  it('goes back to the last week when the subscription ends', async () => {
    const api = mockApi();
    const { rerenderWith } = renderPanel(PREMIUM);
    await screen.findByTestId('history-edition-2026-12-11');
    fireEvent.press(screen.getByTestId('history-window-30d'));
    await waitFor(() =>
      expect(within(screen.getByTestId('history-editions')).getByText('22')).toBeOnTheScreen(),
    );

    rerenderWith(FREE);

    await waitFor(() => expect(within(screen.getByTestId('history-editions')).getByText('5')).toBeOnTheScreen());
    expect(screen.getByTestId('history-window-7d')).toBeSelected();
    expect(screen.getByTestId('history-window-30d')).toHaveProp('accessibilityLabel', '30 días, Premium');
    expect(requestedUrls(api).at(-1)).toBe(`${API_BASE_URL}/api/dashboard/history?window=7d&lang=es`);
  });

  it('reads the archive again when a new edition is on screen', async () => {
    const api = mockApi();
    const { rerenderWith } = renderPanel(FREE);
    await screen.findByTestId('history-edition-2026-12-11');
    expect(api).toHaveBeenCalledTimes(1);

    rerenderWith(FREE, '2026-12-12');

    await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
    await screen.findByTestId('history-edition-2026-12-11');
  });

  it('explains a failure and loads on retry', async () => {
    let online = false;
    mockApi({
      history: () => {
        if (!online) {
          throw new TypeError('Network request failed');
        }
        return jsonResponse(HISTORY_7D_ES);
      },
    });
    renderPanel(FREE);

    const error = await screen.findByTestId('history-error');
    expect(within(error).getByText(/No se ha podido cargar el archivo\. No hay conexión con el servidor/))
      .toBeOnTheScreen();
    expect(screen.queryByTestId('history-editions')).toBeNull();

    online = true;
    fireEvent.press(within(error).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByTestId('history-edition-2026-12-11')).toBeOnTheScreen();
    expect(screen.queryByTestId('history-error')).toBeNull();
  });

  it('says so when the period has no editions yet', async () => {
    mockApi({
      history: () =>
        jsonResponse({
          ...HISTORY_7D_ES,
          points: [],
          stats: { editions: 0, reconstructed: 0, regime_changes: 0, editions_by_regime: { risk_on: 0, mixed: 0, risk_off: 0 } },
        }),
    });
    renderPanel(FREE);

    expect(await screen.findByText('Todavía no hay ediciones en este periodo.')).toBeOnTheScreen();
    expect(screen.queryByTestId('history-editions')).toBeNull();
  });

  it('speaks English when the app does', async () => {
    mockApi();
    renderPanel(FREE, { language: 'en' });

    const latest = await screen.findByTestId('history-edition-2026-12-11');
    expect(within(latest).getByText('Dec 11')).toBeOnTheScreen();
    expect(within(latest).getByText('Mixed reading')).toBeOnTheScreen();
    expect(within(latest).getByText('No clear direction')).toBeOnTheScreen();
    expect(screen.getByText('Past editions')).toBeOnTheScreen();
    expect(screen.getByTestId('history-window-90d')).toHaveProp('accessibilityLabel', '90 days, Premium');
    expect(screen.getByText(/^3 of these editions were reconstructed afterwards/)).toBeOnTheScreen();
  });
});
