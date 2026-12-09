import React from 'react';
import { DraftContext, useDraftRegistryState } from './draftContext';

const SaveRegistryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = useDraftRegistryState();
  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
};

export default SaveRegistryProvider;
