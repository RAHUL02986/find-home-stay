import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { WishlistCollection } from '../types';
import { useApp } from './AppContext';

interface WishlistContextValue {
  collections: WishlistCollection[];
  loading: boolean;
  isWishlisted: (propertyId: string) => boolean;
  toggle: (propertyId: string, collectionId?: string) => Promise<void>;
  createCollection: (name: string) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { client, token, toast } = useApp();
  const [collections, setCollections] = useState<WishlistCollection[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!token) {
      setCollections([]);
      return;
    }
    setLoading(true);
    try {
      setCollections(await client.getWishlist(token));
    } catch {
      /* keep last known state */
    } finally {
      setLoading(false);
    }
  }, [client, token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const isWishlisted = useCallback(
    (propertyId: string) => collections.some((c) => c.propertyIds.includes(propertyId)),
    [collections],
  );

  const toggle = useCallback(
    async (propertyId: string, collectionId?: string) => {
      if (!token) {
        toast('Sign in to save stays', 'info');
        return;
      }
      const wasSaved = collections.some((c) => c.propertyIds.includes(propertyId));
      try {
        setCollections(await client.toggleWishlist(token, propertyId, collectionId));
        toast(wasSaved ? 'Removed from saved' : 'Saved to your wishlist', 'success');
      } catch (err: any) {
        toast(err?.message ?? 'Could not update wishlist', 'error');
      }
    },
    [client, token, collections, toast],
  );

  const createCollection = useCallback(
    async (name: string) => {
      if (!token) return;
      try {
        setCollections(await client.createCollection(token, name));
        toast(`Created “${name}”`, 'success');
      } catch (err: any) {
        toast(err?.message ?? 'Could not create list', 'error');
      }
    },
    [client, token, toast],
  );

  const deleteCollection = useCallback(
    async (id: string) => {
      if (!token) return;
      try {
        setCollections(await client.deleteCollection(token, id));
      } catch (err: any) {
        toast(err?.message ?? 'Could not delete list', 'error');
      }
    },
    [client, token, toast],
  );

  const value = useMemo(
    () => ({ collections, loading, isWishlisted, toggle, createCollection, deleteCollection, refresh }),
    [collections, loading, isWishlisted, toggle, createCollection, deleteCollection, refresh],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}