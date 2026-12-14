import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { describeError } from './api';
import { competitionFromAPI, type PublishedCompetition } from './competition-data';
import { invalidateResources } from './query';
import { useResource } from './resources';
import { useApp } from './store';

function useFavoritesValue() {
  const { api, account } = useApp();
  const accountId = account?.id ?? null;
  const favorites = useResource<{ items: PublishedCompetition[] }>(api, accountId ? '/favorites' : null, accountId);
  const favoriteItems = useMemo(() => (favorites.data?.items ?? []).map(competitionFromAPI), [favorites.data]);
  const [favoriteFailure, setFavoriteFailure] = useState<{ accountId: string | null; message: string }>();
  const favoriteLock = useRef(new Set<string>());

  async function toggleFavorite(id: string) {
    const key = `${accountId}:${id}`;
    if (favorites.loading || favorites.error || favoriteLock.current.has(key)) return false;
    favoriteLock.current.add(key);
    setFavoriteFailure(undefined);
    try {
      await api<void>(`/favorites/competitions/${encodeURIComponent(id)}`, {
        method: favoriteItems.some((item) => item.id === id) ? 'DELETE' : 'POST',
      });
      void invalidateResources('/favorites', '/home');
      return true;
    } catch (error) {
      setFavoriteFailure({ accountId, message: describeError(error) });
      return false;
    } finally {
      favoriteLock.current.delete(key);
    }
  }

  return {
    favoriteItems,
    favorites,
    toggleFavorite,
    favoriteError: favoriteFailure?.accountId === accountId ? favoriteFailure.message : undefined,
    retryFavorites: () => { setFavoriteFailure(undefined); favorites.reload(); },
  };
}

const FavoritesContext = createContext<ReturnType<typeof useFavoritesValue> | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const value = useFavoritesValue();
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function usePlan() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('usePlan 必须在 FavoritesProvider 里使用');
  const { favoriteItems, favorites, toggleFavorite, favoriteError, retryFavorites } = value;
  return {
    items: favoriteItems,
    has: (id: string) => favoriteItems.some((item) => item.id === id),
    toggle: toggleFavorite,
    loading: favorites.loading,
    error: favoriteError ?? favorites.error,
    reload: retryFavorites,
  };
}
